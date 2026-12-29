(() => {
  const SUPABASE_URL = "https://dvbynvdipszkgctoxsjn.supabase.co";
  const SUPABASE_KEY = "sb_publishable_igj9_9Et5LbP3kAsqlfl_A_ic0erAq3";
  const BUCKET_NAME = "recipe-images";
  const PENDING_OFFLINE_KEY = "spizarnia_pending_offline_push_v1";
  const LOCAL_UPDATED_AT_KEY = "spizarnia_local_updated_at_v1";
  const LAST_REMOTE_UPDATED_AT_KEY = "spizarnia_remote_updated_at_v1";
  const SIGNED_URL_TTL_SECONDS = 3600;
  const SIGNED_URL_REFRESH_MS = 50 * 60 * 1000;

  let client = null;
  let currentUser = null;
  let realtimeChannel = null;
  let pushTimer = null;
  let pushInFlightPromise = null;
  let initSessionPending = false;
  let lastSyncAt = null;
  let syncStatus = "local"; // local | syncing | synced | offline | error
  let pendingOfflinePush = false;
  let localUpdatedAt = 0;
  let lastKnownRemoteUpdatedAt = 0;
  let localMutationRev = 0;
  try {
    pendingOfflinePush = localStorage.getItem(PENDING_OFFLINE_KEY) === "1";
    localUpdatedAt = Number(localStorage.getItem(LOCAL_UPDATED_AT_KEY)) || 0;
    lastKnownRemoteUpdatedAt = Number(localStorage.getItem(LAST_REMOTE_UPDATED_AT_KEY)) || 0;
  } catch {}
  const recentSentSyncIds = new Set();
  let activeSignInPromise = null;
  let activeSignInUserId = null;
  let completedSignInUserId = null;
  const signedUrlCache = new Map(); // imagePath -> { url, expiresAt }
  const signedUrlInflight = new Map(); // imagePath -> Promise<string>
  let refreshImagesTimer = null;

  function setPendingOfflinePush(flag) {
    pendingOfflinePush = Boolean(flag);
    try {
      if (pendingOfflinePush) localStorage.setItem(PENDING_OFFLINE_KEY, "1");
      else localStorage.removeItem(PENDING_OFFLINE_KEY);
    } catch {}
  }

  function setLocalUpdatedAt(tsMs) {
    localUpdatedAt = Number(tsMs) || 0;
    try {
      if (localUpdatedAt > 0) localStorage.setItem(LOCAL_UPDATED_AT_KEY, String(localUpdatedAt));
      else localStorage.removeItem(LOCAL_UPDATED_AT_KEY);
    } catch {}
  }

  function setLastKnownRemoteUpdatedAt(tsMs) {
    lastKnownRemoteUpdatedAt = Number(tsMs) || 0;
    try {
      if (lastKnownRemoteUpdatedAt > 0) {
        localStorage.setItem(LAST_REMOTE_UPDATED_AT_KEY, String(lastKnownRemoteUpdatedAt));
      } else {
        localStorage.removeItem(LAST_REMOTE_UPDATED_AT_KEY);
      }
    } catch {}
  }

  function rememberSentSyncId(syncId) {
    if (!syncId) return;
    recentSentSyncIds.add(syncId);
    if (recentSentSyncIds.size > 25) {
      const oldest = recentSentSyncIds.values().next().value;
      if (oldest) recentSentSyncIds.delete(oldest);
    }
  }

  function isLocalStateCompletelyEmpty(stateObj) {
    if (!stateObj || typeof stateObj !== "object") return true;
    return (
      (!Array.isArray(stateObj.products) || stateObj.products.length === 0) &&
      (!Array.isArray(stateObj.recipes) || stateObj.recipes.length === 0) &&
      (!Array.isArray(stateObj.shoppingList) || stateObj.shoppingList.length === 0)
    );
  }

  function isSignedUrlFresh(imagePath) {
    if (!imagePath) return false;
    const entry = signedUrlCache.get(imagePath);
    return Boolean(entry && entry.url && entry.expiresAt > Date.now());
  }

  let callbacks = {
    getState: () => null,
    applyRemoteState: () => {},
    onStatusChange: () => {},
    onImagesResolved: () => {},
    showToast: () => {}
  };

  function getClient() {
    if (client) return client;
    if (typeof window.supabase !== "undefined" && typeof window.supabase.createClient === "function") {
      client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
    }
    return client;
  }

  function setStatus(status, extra = "") {
    syncStatus = status;
    callbacks.onStatusChange({
      status,
      user: currentUser,
      lastSyncAt,
      extra
    });
  }

  function dataUrlToBlob(dataUrl) {
    const parts = dataUrl.split(",");
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const bin = atob(parts[1]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  async function uploadImage(key, dataUrl) {
    const sb = getClient();
    if (!sb || !currentUser || !dataUrl || !dataUrl.startsWith("data:image/")) return null;
    try {
      const path = `${currentUser.id}/${key}.jpg`;
      const blob = dataUrlToBlob(dataUrl);
      const { error } = await sb.storage.from(BUCKET_NAME).upload(path, blob, {
        contentType: blob.type || "image/jpeg",
        upsert: true
      });
      if (error) {
        console.error("Storage upload error:", error);
        return null;
      }
      const url = await getSignedImageUrl(path, true);
      return { path, url };
    } catch (err) {
      console.error("uploadImage error:", err);
      return null;
    }
  }

  async function uploadRecipeImage(recipeId, dataUrl) {
    return uploadImage(recipeId, dataUrl);
  }

  async function uploadShopImage(itemId, dataUrl) {
    return uploadImage(`shop_${itemId}`, dataUrl);
  }

  async function uploadProductImage(productId, dataUrl) {
    return uploadImage(`prod_${productId}`, dataUrl);
  }

  async function copyRecipeImage(sourcePath, targetRecipeId) {
    const sb = getClient();
    if (!sb || !currentUser || !sourcePath || !targetRecipeId) return null;
    try {
      const targetPath = `${currentUser.id}/${targetRecipeId}.jpg`;
      if (sourcePath === targetPath) {
        const url = await getSignedImageUrl(targetPath, false);
        return { path: targetPath, url };
      }
      const { error } = await sb.storage.from(BUCKET_NAME).copy(sourcePath, targetPath);
      if (error) {
        console.error("Storage copy error:", error);
        return null;
      }
      const url = await getSignedImageUrl(targetPath, true);
      return { path: targetPath, url };
    } catch (err) {
      console.error("copyRecipeImage error:", err);
      return null;
    }
  }

  async function fetchRecipeFromUrl(url) {
    const sb = getClient();
    if (!sb) {
      throw new Error("Brak połączenia z chmurą (sprawdź internet)");
    }
    const { data: sessionData } = await sb.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    if (!accessToken) {
      throw new Error("Aby pobierać przepisy z linku URL, zaloguj się najpierw do ☁️ Chmury.");
    }
    const resp = await fetch(`${SUPABASE_URL}/functions/v1/fetch-recipe-url`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({ url })
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 401) {
      throw new Error("Sesja w chmurze wygasła — zaloguj się ponownie w ☁️ Chmura.");
    }
    if (!resp.ok || data.error) {
      throw new Error(data.error || `Nie udało się pobrać strony (${resp.status})`);
    }
    return data;
  }

  async function deleteRecipeImage(imagePath) {
    const sb = getClient();
    if (!sb || !currentUser || !imagePath) return;
    try {
      await sb.storage.from(BUCKET_NAME).remove([imagePath]);
      signedUrlCache.delete(imagePath);
    } catch (err) {
      console.error("deleteRecipeImage error:", err);
    }
  }

  async function getSignedImageUrl(imagePath, forceRefresh = false) {
    if (!imagePath) return "";
    if (!forceRefresh && isSignedUrlFresh(imagePath)) {
      return signedUrlCache.get(imagePath).url;
    }
    if (!forceRefresh && signedUrlInflight.has(imagePath)) {
      return signedUrlInflight.get(imagePath);
    }
    const sb = getClient();
    if (!sb || !currentUser) return "";
    const req = (async () => {
      try {
        const { data, error } = await sb.storage
          .from(BUCKET_NAME)
          .createSignedUrl(imagePath, SIGNED_URL_TTL_SECONDS);
        if (error || !data?.signedUrl) return "";
        signedUrlCache.set(imagePath, {
          url: data.signedUrl,
          expiresAt: Date.now() + SIGNED_URL_REFRESH_MS
        });
        return data.signedUrl;
      } catch {
        return "";
      } finally {
        signedUrlInflight.delete(imagePath);
      }
    })();
    signedUrlInflight.set(imagePath, req);
    return req;
  }

  function scheduleExpiredImageRefresh(imagePath) {
    if (!currentUser || !navigator.onLine || !imagePath) return;
    getSignedImageUrl(imagePath, true).then((url) => {
      if (!url) return;
      clearTimeout(refreshImagesTimer);
      refreshImagesTimer = setTimeout(() => {
        callbacks.onImagesResolved();
      }, 80);
    });
  }

  function getCachedImageUrl(recipe) {
    if (!recipe) return "";
    if (recipe.imagePath) {
      if (isSignedUrlFresh(recipe.imagePath)) {
        return signedUrlCache.get(recipe.imagePath).url;
      }
      if (currentUser && navigator.onLine) {
        scheduleExpiredImageRefresh(recipe.imagePath);
      }
      return "";
    }
    return recipe.imageDataUrl || "";
  }

  async function resolveRecipeImages(stateObj) {
    if (!currentUser || !stateObj) return;
    const recipePaths = Array.isArray(stateObj.recipes)
      ? stateObj.recipes.map((r) => r.imagePath).filter((p) => p && !isSignedUrlFresh(p))
      : [];
    const shopPaths = Array.isArray(stateObj.shoppingList)
      ? stateObj.shoppingList.map((i) => i.imagePath).filter((p) => p && !isSignedUrlFresh(p))
      : [];
    const prodPaths = Array.isArray(stateObj.products)
      ? stateObj.products.map((p) => p.imagePath).filter((p) => p && !isSignedUrlFresh(p))
      : [];
    const paths = [...new Set([...recipePaths, ...shopPaths, ...prodPaths])];
    if (paths.length === 0) return;
    await Promise.all(paths.map((p) => getSignedImageUrl(p, true)));
    callbacks.onImagesResolved();
  }

  async function migrateLocalImagesToStorage(stateObj) {
    if (!currentUser || !stateObj) return false;
    let changed = false;
    if (Array.isArray(stateObj.recipes)) {
      for (const rec of stateObj.recipes) {
        if (rec.imageDataUrl && rec.imageDataUrl.startsWith("data:image/") && !rec.imagePath) {
          const uploaded = await uploadRecipeImage(rec.id, rec.imageDataUrl);
          if (uploaded?.path) {
            rec.imagePath = uploaded.path;
            rec.imageDataUrl = "";
            changed = true;
          }
        }
      }
    }
    if (Array.isArray(stateObj.shoppingList)) {
      for (const item of stateObj.shoppingList) {
        if (item.imageDataUrl && item.imageDataUrl.startsWith("data:image/") && !item.imagePath) {
          const uploaded = await uploadShopImage(item.id, item.imageDataUrl);
          if (uploaded?.path) {
            item.imagePath = uploaded.path;
            item.imageDataUrl = "";
            changed = true;
          }
        }
      }
    }
    if (Array.isArray(stateObj.products)) {
      for (const prod of stateObj.products) {
        if (prod.imageDataUrl && prod.imageDataUrl.startsWith("data:image/") && !prod.imagePath) {
          const uploaded = await uploadProductImage(prod.id, prod.imageDataUrl);
          if (uploaded?.path) {
            prod.imagePath = uploaded.path;
            prod.imageDataUrl = "";
            changed = true;
          }
        }
      }
    }
    return changed;
  }

  function buildCloudPayload(stateObj, syncId, updatedAtMs) {
    const cleanProducts = (stateObj.products || []).map((p) => {
      if (p.imagePath) {
        return { ...p, imageDataUrl: "" };
      }
      return p;
    });
    const cleanRecipes = (stateObj.recipes || []).map((r) => {
      if (r.imagePath) {
        return { ...r, imageDataUrl: "" };
      }
      return r;
    });
    const cleanShopping = (stateObj.shoppingList || []).map((i) => {
      if (i.imagePath) {
        return { ...i, imageDataUrl: "" };
      }
      return i;
    });
    return {
      products: cleanProducts,
      recipes: cleanRecipes,
      shoppingList: cleanShopping,
      shoppingLists: stateObj.shoppingLists || [],
      familyMembers: stateObj.familyMembers || [],
      mealPlan: stateObj.mealPlan || [],
      categoryMemory: stateObj.categoryMemory || {},
      customCategories: stateObj.customCategories || [],
      categoryRecipeFlags: stateObj.categoryRecipeFlags || {},
      customRecipeCategories: stateObj.customRecipeCategories || [],
      pantryStaples: Array.isArray(stateObj.pantryStaples) ? stateObj.pantryStaples : null,
      shelves: stateObj.shelves || [],
      kitchenCabinets: stateObj.kitchenCabinets || [],
      zoneSectionOverrides: stateObj.zoneSectionOverrides || {},
      zoneSectionOrders: stateObj.zoneSectionOrders || {},
      customSpiceGroups: stateObj.customSpiceGroups || [],
      spiceGroupOverrides: stateObj.spiceGroupOverrides || {},
      spiceGroupOrder: stateObj.spiceGroupOrder || [],
      categoryOverrides: stateObj.categoryOverrides || {},
      recipeCategoryOverrides: stateObj.recipeCategoryOverrides || {},
      pantryCategoryOrder: stateObj.pantryCategoryOrder || [],
      shoppingCategoryOrders: stateObj.shoppingCategoryOrders || {},
      shoppingHistory: Array.isArray(stateObj.shoppingHistory) ? stateObj.shoppingHistory : [],
      kitchenEquipment: Array.isArray(stateObj.kitchenEquipment) ? stateObj.kitchenEquipment : null,
      recipeRules:
        stateObj.recipeRules && typeof stateObj.recipeRules === "object"
          ? stateObj.recipeRules
          : null,
      bathroomMedicineMigratedV1: Boolean(stateObj.bathroomMedicineMigratedV1),
      _syncId: syncId,
      _updatedAt: updatedAtMs || localUpdatedAt || Date.now()
    };
  }

  async function runSinglePush() {
    const sb = getClient();
    if (!sb || !currentUser) return { status: "signed_out" };
    if (!navigator.onLine) {
      setPendingOfflinePush(true);
      setStatus("offline");
      return { status: "offline" };
    }
    const initialStateObj = callbacks.getState();
    if (!initialStateObj) return { status: "error", message: "Brak danych do synchronizacji" };

    setStatus("syncing");
    try {
      await migrateLocalImagesToStorage(initialStateObj);
      const latestStateObj = callbacks.getState() || initialStateObj;
      const revSent = localMutationRev;
      const nowMs = Date.now();
      const sentIso = new Date(nowMs).toISOString();
      const syncId = `${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      rememberSentSyncId(syncId);
      const payload = buildCloudPayload(latestStateObj, syncId, nowMs);
      const { error } = await sb.from("pantry_state").upsert(
        {
          user_id: currentUser.id,
          data: payload,
          updated_at: sentIso
        },
        { onConflict: "user_id" }
      );
      if (error) throw error;
      setLastKnownRemoteUpdatedAt(nowMs);
      lastSyncAt = new Date(nowMs);
      if (localMutationRev === revSent) {
        setPendingOfflinePush(false);
        setLocalUpdatedAt(nowMs);
        setStatus("synced");
      } else {
        setPendingOfflinePush(true);
        schedulePush({ skipMarkDirty: true });
      }
      return { status: "synced" };
    } catch (err) {
      console.error("Cloud push error:", err);
      setPendingOfflinePush(true);
      const msg = err.message || "Błąd synchronizacji";
      setStatus("error", msg);
      return { status: "error", message: msg };
    }
  }

  async function pushStateNow() {
    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }
    if (pushInFlightPromise) {
      const prevRes = await pushInFlightPromise;
      if (!pendingOfflinePush) return prevRes;
    }
    pushInFlightPromise = runSinglePush().finally(() => {
      pushInFlightPromise = null;
    });
    return pushInFlightPromise;
  }

  function schedulePush({ skipMarkDirty = false } = {}) {
    if (!skipMarkDirty) {
      localMutationRev += 1;
      setLocalUpdatedAt(Date.now());
    }
    if (!currentUser) {
      if (initSessionPending) {
        setPendingOfflinePush(true);
      }
      return;
    }
    setPendingOfflinePush(true);
    if (!navigator.onLine) {
      setStatus("offline");
      return;
    }
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushTimer = null;
      pushStateNow();
    }, 650);
  }

  async function pullOrInitCloudState({ forcePull = false } = {}) {
    const sb = getClient();
    if (!sb || !currentUser) return;
    if (!forcePull && (pendingOfflinePush || pushTimer)) {
      await pushStateNow();
      await resolveRecipeImages(callbacks.getState());
      return;
    }
    const revBeforePull = localMutationRev;
    setStatus("syncing");
    try {
      const { data, error } = await sb
        .from("pantry_state")
        .select("data, updated_at")
        .eq("user_id", currentUser.id)
        .maybeSingle();

      if (error) throw error;

      if (!forcePull && (localMutationRev !== revBeforePull || pendingOfflinePush || pushTimer)) {
        await pushStateNow();
        await resolveRecipeImages(callbacks.getState());
        return;
      }

      if (data && data.data && Array.isArray(data.data.products)) {
        const remote = data.data;
        const remoteMs = Math.max(
          Date.parse(data.updated_at || "") || 0,
          Number(remote._updatedAt) || 0
        );
        if (
          !forcePull &&
          localUpdatedAt > 0 &&
          remoteMs > 0 &&
          localUpdatedAt > remoteMs + 1000 &&
          !isLocalStateCompletelyEmpty(callbacks.getState())
        ) {
          await pushStateNow();
          await resolveRecipeImages(callbacks.getState());
          return;
        }
        const appliedMs = remoteMs || Date.now();
        setLastKnownRemoteUpdatedAt(appliedMs);
        setLocalUpdatedAt(appliedMs);
        setPendingOfflinePush(false);
        callbacks.applyRemoteState(remote);
        await resolveRecipeImages(remote);
        lastSyncAt = new Date();
        setStatus("synced");
      } else {
        // First time in cloud — upload current local state
        await pushStateNow();
      }
    } catch (err) {
      console.error("Cloud pull error:", err);
      setStatus("error", err.message || "Nie udało się pobrać danych");
    }
  }

  let foregroundCheckInFlight = false;
  async function checkRemoteOnForeground() {
    const sb = getClient();
    if (!sb || !currentUser || !navigator.onLine || foregroundCheckInFlight) return;
    if (
      !realtimeChannel ||
      realtimeChannel.state === "closed" ||
      realtimeChannel.state === "errored"
    ) {
      subscribeRealtime();
    }
    resolveRecipeImages(callbacks.getState());
    if (pendingOfflinePush || pushTimer || pushInFlightPromise) {
      if (!pushInFlightPromise) {
        pushStateNow();
      }
      return;
    }
    foregroundCheckInFlight = true;
    const revBeforeCheck = localMutationRev;
    try {
      const { data: meta, error } = await sb
        .from("pantry_state")
        .select("updated_at")
        .eq("user_id", currentUser.id)
        .maybeSingle();
      if (error || !meta?.updated_at) return;
      const remoteMs = Date.parse(meta.updated_at) || 0;
      if (
        remoteMs > lastKnownRemoteUpdatedAt + 500 &&
        !pendingOfflinePush &&
        !pushTimer &&
        !pushInFlightPromise &&
        localMutationRev === revBeforeCheck
      ) {
        await pullOrInitCloudState();
      }
    } catch {
      // Ignore transient foreground check failures
    } finally {
      foregroundCheckInFlight = false;
    }
  }

  function flushPendingPushOnHide() {
    if (!currentUser) return;
    if (pushTimer || pendingOfflinePush) {
      setPendingOfflinePush(true);
      if (pushTimer) {
        clearTimeout(pushTimer);
        pushTimer = null;
      }
      if (navigator.onLine && !pushInFlightPromise) {
        pushStateNow();
      }
    }
  }

  function unsubscribeRealtime() {
    const sb = getClient();
    if (realtimeChannel && sb) {
      sb.removeChannel(realtimeChannel);
    }
    realtimeChannel = null;
  }

  function subscribeRealtime() {
    const sb = getClient();
    if (!sb || !currentUser) return;
    unsubscribeRealtime();
    realtimeChannel = sb
      .channel(`pantry_state_${currentUser.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "pantry_state",
          filter: `user_id=eq.${currentUser.id}`
        },
        async (payload) => {
          const remote = payload?.new?.data;
          if (!remote || !Array.isArray(remote.products)) return;
          if (remote._syncId && recentSentSyncIds.has(remote._syncId)) return;
          if (pendingOfflinePush || pushTimer || pushInFlightPromise) return;
          const remoteMs =
            Math.max(
              Date.parse(payload?.new?.updated_at || "") || 0,
              Number(remote._updatedAt) || 0
            ) || Date.now();
          setLastKnownRemoteUpdatedAt(remoteMs);
          setLocalUpdatedAt(remoteMs);
          setPendingOfflinePush(false);
          callbacks.applyRemoteState(remote);
          await resolveRecipeImages(remote);
          lastSyncAt = new Date();
          setStatus("synced");
        }
      )
      .subscribe();
  }

  async function handleSignedIn(user) {
    if (!user?.id) return;
    if (activeSignInPromise && activeSignInUserId === user.id) {
      return activeSignInPromise;
    }
    if (completedSignInUserId === user.id && currentUser?.id === user.id) {
      return;
    }
    activeSignInUserId = user.id;
    activeSignInPromise = (async () => {
      currentUser = user;
      if (!navigator.onLine) {
        setStatus("offline");
        completedSignInUserId = user.id;
        return;
      }
      if (pendingOfflinePush) {
        await pushStateNow();
        await resolveRecipeImages(callbacks.getState());
      } else {
        await pullOrInitCloudState();
      }
      subscribeRealtime();
      completedSignInUserId = user.id;
    })().finally(() => {
      activeSignInPromise = null;
      activeSignInUserId = null;
    });
    return activeSignInPromise;
  }

  function handleSignedOut() {
    if (!currentUser && !completedSignInUserId && syncStatus === "local") return;
    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }
    currentUser = null;
    completedSignInUserId = null;
    activeSignInPromise = null;
    activeSignInUserId = null;
    unsubscribeRealtime();
    signedUrlCache.clear();
    signedUrlInflight.clear();
    recentSentSyncIds.clear();
    lastSyncAt = null;
    setPendingOfflinePush(false);
    setLocalUpdatedAt(0);
    setLastKnownRemoteUpdatedAt(0);
    setStatus("local");
  }

  async function init(cbs) {
    callbacks = { ...callbacks, ...cbs };
    const sb = getClient();
    if (!sb) {
      setStatus("local");
      return;
    }

    window.addEventListener("online", async () => {
      if (currentUser) {
        if (pendingOfflinePush || pushTimer) {
          await pushStateNow();
          await resolveRecipeImages(callbacks.getState());
        } else {
          await pullOrInitCloudState();
        }
        if (
          !realtimeChannel ||
          realtimeChannel.state === "closed" ||
          realtimeChannel.state === "errored"
        ) {
          subscribeRealtime();
        }
      }
    });

    window.addEventListener("offline", () => {
      if (currentUser) setStatus("offline");
    });

    window.addEventListener("pagehide", flushPendingPushOnHide);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        flushPendingPushOnHide();
      } else if (document.visibilityState === "visible" && currentUser && navigator.onLine) {
        checkRemoteOnForeground();
      }
    });

    initSessionPending = true;
    let sessionUser = null;
    try {
      const { data } = await sb.auth.getSession();
      sessionUser = data?.session?.user || null;
    } finally {
      initSessionPending = false;
    }
    if (sessionUser) {
      await handleSignedIn(sessionUser);
    } else {
      setStatus("local");
    }

    sb.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        if (!currentUser || currentUser.id !== session.user.id) {
          await handleSignedIn(session.user);
        }
      } else if (event === "SIGNED_OUT") {
        handleSignedOut();
      }
    });
  }

  async function signIn(email, password) {
    const sb = getClient();
    if (!sb) throw new Error("Brak połączenia z chmurą (sprawdź internet)");
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data?.user) {
      if (isLocalStateCompletelyEmpty(callbacks.getState())) {
        setPendingOfflinePush(false);
        setLocalUpdatedAt(0);
      }
      await handleSignedIn(data.user);
    }
    return data;
  }

  async function signUp(email, password) {
    const sb = getClient();
    if (!sb) throw new Error("Brak połączenia z chmurą (sprawdź internet)");
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) throw error;
    if (data?.session?.user) {
      await handleSignedIn(data.session.user);
      return { needsEmailConfirm: false };
    }
    return { needsEmailConfirm: true };
  }

  async function signOut() {
    const sb = getClient();
    if (!sb) return;
    await sb.auth.signOut();
    handleSignedOut();
  }

  window.SpizarniaCloud = {
    init,
    signIn,
    signUp,
    signOut,
    schedulePush,
    pushStateNow,
    pullOrInitCloudState,
    uploadRecipeImage,
    uploadShopImage,
    uploadProductImage,
    copyRecipeImage,
    fetchRecipeFromUrl,
    deleteRecipeImage,
    getCachedImageUrl,
    getUser: () => currentUser,
    getStatus: () => ({ status: syncStatus, user: currentUser, lastSyncAt })
  };
})();
