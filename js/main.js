import {
  AI_RECENT_SUGGESTIONS_STORAGE,
  CATEGORY_ORDER,
  COMMON_KITCHEN_SPICES,
  DEDUCT_ORDER,
  DEFAULT_KITCHEN_CABINETS,
  DEFAULT_PANTRY_STAPLES,
  DEFAULT_RECIPE_CATEGORIES,
  DEFAULT_SHOPPING_LIST,
  DEFAULT_ZONE_SECTIONS,
  GEMINI_KEY_STORAGE,
  GEMINI_MODEL_STORAGE,
  LOCATIONS,
  MEAL_SLOTS,
  MEAL_SLOT_VIBES,
  STATUS_META,
  STORAGE_KEY,
  TAG_META
} from "./constants.js";
import * as Domain from "./domain.js";
import * as Gemini from "./gemini.js";
import { createBarcodeScannerController } from "./scanner.js";
import { Pantry3DScene } from "./scene3d.js";
import {
  compressImage,
  convertAmount,
  convertCulinaryUnitToExact,
  convertForProduct,
  escapeHtml,
  extractStepTimers,
  formatDateIsoLocal,
  formatDisplayQuantity,
  formatNum,
  formatPortionWord,
  formatRelativeCookedDate,
  getDateStrWithOffset,
  getDefaultCarbsBasis,
  getDefaultLocationForCategory,
  getPolishDayName,
  getStepForUnit,
  getWeekDays,
  guessDefaultPackageSize,
  moveItemInArray,
  normalizeSmartUnitAndAmount,
  normalizeText,
  normSimple,
  parseSingleIngredientInput,
  parseVoiceShoppingInput,
  pluralizePl,
  polishWordsMatch,
  scaleRecipeStepText,
  splitRecipeSteps,
  tokenizeMeaningful,
  uid
} from "./utils.js";
import { createVoiceController } from "./voice.js";

window.__SPIZARNIA_BOOTED__ = true;

  const {
    createSeedState,
    createEmptyState,
    createEmptyStock,
    isFlatZone,
    pruneShoppingHistory,
    normalizeState,
    isUntouchedSeedState,
    guessRecipeMealCategory,
    isChildMember,
    getPreferredLocation,
    getTotalStock,
    isStatusJarLow,
    isProductLow,
    isProductOut,
    formatPreparedPortionWord,
    formatStockValue,
    getProductExpiryEntries,
    getExpiryStatus,
    formatLocationBreakdown,
    calculateIngredientCarbs,
    deductProductStockForCooking,
    getMealPlanItemDateStr,
    getOnePackageInProductUnit,
    openOneFromPantryToFridge,
    transferFrozenToFridge,
    classifySpiceForRack,
    guessSpiceGroupIcon,
    guessZoneSectionIcon,
    guessEquipmentIcon
  } = Domain;

  const getOrderedSpiceGroups = () => Domain.getOrderedSpiceGroups(state);
  const resolveProductSpiceGroup = (prod) => Domain.resolveProductSpiceGroup(state, prod);
  const compareSpicesByRackOrder = (a, b) => Domain.compareSpicesByRackOrder(a, b, state);
  const groupSpicesByRackOrder = (items, opts) => Domain.groupSpicesByRackOrder(items, state, opts);

  const getAllCategories = () => Domain.getAllCategories(state);
  const getCategoryDisplayName = (catKey) => Domain.getCategoryDisplayName(state, catKey);
  const isCategoryIncludedInRecipes = (catKey) => Domain.isCategoryIncludedInRecipes(state, catKey);
  const getAllRecipeCategories = () => Domain.getAllRecipeCategories(state);
  const getRecipeCategoryDisplayName = (catKey) => Domain.getRecipeCategoryDisplayName(state, catKey);
  const getKitchenEquipment = () => Domain.getKitchenEquipment(state);
  const getKitchenCabinets = () => Domain.getKitchenCabinets(state);
  const guessKitchenCabinetIdForCategory = (cat) => Domain.guessKitchenCabinetIdForCategory(cat);
  const resolveProductKitchenCabinetId = (prod) => Domain.resolveProductKitchenCabinetId(state, prod);
  const getZoneSections = (locId) => Domain.getZoneSections(state, locId);
  const resolveProductZoneSectionId = (prod, locId) => Domain.resolveProductZoneSectionId(state, prod, locId);
  const getProductZoneSectionMeta = (prod, locId) => Domain.getProductZoneSectionMeta(state, prod, locId);
  const setProductZoneSection = (prod, locId, secId) => Domain.setProductZoneSection(prod, locId, secId);
  const getPantryStaples = () => Domain.getPantryStaples(state);
  const isPantryStapleName = (name) => Domain.isPantryStapleName(state, name);
  const findMatchingStaple = (name) => Domain.findMatchingStaple(state, name);
  const migrateCategoryName = (cat, itemName = "") => Domain.migrateCategoryName(state, cat, itemName);
  const findMatchingProduct = (rawName) => Domain.findMatchingProduct(state, rawName);
  const guessCategoryByName = (name) => Domain.guessCategoryByName(state, name);
  const getOrderedCategoriesByKeys = (orderKeys) => Domain.getOrderedCategoriesByKeys(state, orderKeys);
  const calculatePortionsForMembers = (memberIds) => Domain.calculatePortionsForMembers(state, memberIds);
  const calculateRecipeCarbs = (recipe, targetPortions = null) =>
    Domain.calculateRecipeCarbs(state, recipe, targetPortions);
  const evaluateRecipe = (recipe, targetPortions = null) => Domain.evaluateRecipe(state, recipe, targetPortions);
  const doesRecipeMatchAudience = (r, audienceKey) => Domain.doesRecipeMatchAudience(state, r, audienceKey);
  const evaluateMealPlan = (items = null) => Domain.evaluateMealPlan(state, items);
  const getRecipeRulesSummaryText = () => Domain.getRecipeRulesSummaryText(state);
  const resolveIngredientProd = (ing) => Domain.resolveRecipeIngredientProduct(state, ing);
  const getIngredientName = (ing) => Domain.getRecipeIngredientName(state, ing);
  const findZeroProducts = () => Domain.findEmptyZeroStockProducts(state);
  const storePreparedMealPortions = (recipe, opts) => Domain.storePreparedMealPortions(state, recipe, opts);
  const getCookedFridgeItemsForDecide = () => Domain.getCookedFridgeItemsForDecide(state);
  const canOpenOneFromPantryToFridge = (prod) => Domain.canOpenOneFromPantryToFridge(state, prod);
  const getDefrostReminders = () => Domain.getDefrostReminders(state);

  const callGeminiTextOrJson = Gemini.callGeminiTextOrJson;
  const normalizeAiRecipePayload = Gemini.normalizeAiRecipePayload;
  const callGeminiEstimateCarbs = Gemini.callGeminiEstimateCarbs;
  const callGeminiVision = (apiKey, dataUrls) => Gemini.callGeminiVision(state, apiKey, dataUrls);
  const callGeminiFromUrl = (apiKey, fetchedPage) => Gemini.callGeminiFromUrl(state, apiKey, fetchedPage);
  const callGeminiFromPastedText = (apiKey, rawText) => Gemini.callGeminiFromPastedText(state, apiKey, rawText);
  const callGeminiEstimateRecipeMacros = (apiKey, recipe) =>
    Gemini.callGeminiEstimateRecipeMacros(state, apiKey, recipe);
  const callGeminiGenerateMealIdeas = (apiKey, opts) =>
    Gemini.callGeminiGenerateMealIdeas(state, apiKey, opts);
  const callGeminiExpandIdeaToRecipe = (apiKey, idea, opts) =>
    Gemini.callGeminiExpandIdeaToRecipe(state, apiKey, idea, opts);
  const callGeminiGenerateFilteredRecipe = (apiKey, opts) =>
    Gemini.callGeminiGenerateFilteredRecipe(state, apiKey, opts);
  const callGeminiGenerateMealPlan = (apiKey, opts) =>
    Gemini.callGeminiGenerateMealPlan(state, apiKey, opts);
  const callGeminiAuditPantry = (apiKey) =>
    Gemini.callGeminiAuditPantry(state, apiKey, getAiAudienceInstruction(null, { mode: "single" }));
  const callGeminiAssistantChat = (apiKey, history, userMsg, extraOpts = {}) =>
    Gemini.callGeminiAssistantChat(state, apiKey, history, userMsg, getAiAudienceInstruction(), {
      activeFiltersSummary: buildActiveAiBuilderFiltersSummary(),
      ingredientSource: aiFilterSource,
      rejectedNames: getCombinedRejectedAiNames(rejectedAiRecipeNames),
      ...extraOpts
    });
  const callGeminiModifyRecipe = (apiKey, currentRecipeObj, instruction, explicitAudienceInstr = null) =>
    Gemini.callGeminiModifyRecipe(
      state,
      apiKey,
      currentRecipeObj,
      instruction,
      explicitAudienceInstr || getAiAudienceInstruction(null, { mode: "modify" })
    );
  const callGeminiKidsSideSuggestion = (apiKey, recipe, kids) =>
    Gemini.callGeminiKidsSideSuggestion(state, apiKey, recipe, kids);
  const callGeminiCookingStepHelp = (apiKey, recipe, stepIdx, stepText, question) =>
    Gemini.callGeminiCookingStepHelp(state, apiKey, recipe, stepIdx, stepText, question);
  const callGeminiGenerateFullMenu = (apiKey, opts) =>
    Gemini.callGeminiGenerateFullMenu(state, apiKey, opts);
  const callGeminiReplaceSingleMenuMeal = (apiKey, opts) =>
    Gemini.callGeminiReplaceSingleMenuMeal(state, apiKey, opts);
  const callGeminiFillMissingDaySlots = (apiKey, opts) =>
    Gemini.callGeminiFillMissingDaySlots(state, apiKey, opts);
  const callGeminiReceipt = (apiKey, dataUrls) =>
    Gemini.callGeminiReceipt(state, apiKey, dataUrls);
  const callGeminiReceiptVoiceEdit = (apiKey, rows, cmd) =>
    Gemini.callGeminiReceiptVoiceEdit(apiKey, rows, cmd);
  const buildAiContextSummary = (audInstr = null) =>
    Gemini.buildAiContextSummary(state, audInstr || getAiAudienceInstruction(null, { mode: "single" }));

  function archiveShoppingItem(item, reason = "removed") {
    if (!item || !item.name) return;
    if (!Array.isArray(state.shoppingHistory)) state.shoppingHistory = [];
    state.shoppingHistory.unshift({
      id: uid("sh"),
      name: String(item.name).trim(),
      category: item.category || getProductById(item.productId)?.category || "Inne",
      amount: item.amount ?? null,
      unit: item.unit || null,
      productId: item.productId || null,
      reason,
      archivedAt: Date.now()
    });
    state.shoppingHistory = pruneShoppingHistory(state.shoppingHistory);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyState();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.products) || !Array.isArray(parsed.recipes) || !Array.isArray(parsed.shoppingList)) {
        return createEmptyState();
      }
      if (!Array.isArray(parsed.familyMembers)) {
        parsed.familyMembers = [];
      }
      if (!Array.isArray(parsed.mealPlan)) {
        parsed.mealPlan = [];
      }
      if (!localStorage.getItem("spizarnia_cleared_demo_v1") && isUntouchedSeedState(parsed)) {
        localStorage.setItem("spizarnia_cleared_demo_v1", "1");
        const empty = createEmptyState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
        return empty;
      }
      return normalizeState(parsed);
    } catch {
      return createEmptyState();
    }
  }

  let state = loadState();
  let activeTab = "pantry";
  let locationFilter = "all";
  let pantryScopeFilter = "all"; // all | food | nonfood
  let pantryGroupMode = "view3d"; // view3d | categories | shelves
  let activeOpenShelfId = null; // currently slid-out drawer in Shelves cabinet view
  let active3DZone = null; // currently opened furniture zone in 3D view (lodowka | zamrazarka | kuchnia | spizarnia)
  let activeZoneShelf = {}; // zone -> sectionId | "all"
  let activeKitchenCabinetId = "all"; // legacy alias synced with activeZoneShelf.kuchnia
  let quickShelfContext = null; // { productId, locId }
  let openShopLocPickerId = null; // shopping item id with open destination picker
  let pantry3DInstance = null;

  function destroyPantry3D() {
    if (pantry3DInstance) {
      try {
        pantry3DInstance.destroy();
      } catch {}
      pantry3DInstance = null;
    }
  }
  let pantrySearch = "";
  let recipeSearch = "";
  let recipeFilter = "all";
  let recipeCategoryFilter = "all";
  let recipeSort = "default";
  let memberFilter = "all"; // all | diet_keto | diet_standard | diet_shared | memberId
  let activeShoppingListId = "all";
  let shoppingHistoryExpanded = false;
  let manualCatTouched = false;
  let pantryCompactView = false;
  let recipeCompactView = false;
  let recipePortionsMap = {};
  let lastRenderedRecipeId = null;
  let recipeEatersMap = {};
  let kidsAiSuggestionsMap = {};
  let pendingRecipeImages = []; // array of dataUrls (1-5)
  let pendingRecipeImage = "";
  let pendingRecipeImagePath = "";
  let pendingRecipeFavorite = false;
  let pendingRecipeMacros = null;
  let recipesSubTab = "cookbook"; // cookbook | plan | decide
  let activeCookbookCategory = null; // null = chapter tiles home, or category key
  let recipeReturnSubTab = null; // optional sub-tab ("plan" | "decide") to return to when closing recipe detail
  const recipeDetailMoreOpen = new Set(); // recipeIds with expanded "Więcej opcji i AI"
  let recipeModalStep = "choose"; // choose | voice | paste | loading | preview | form
  let recipeModalPrevStep = "choose";
  let recipeModalAdvancedOpen = false;
  let recipeModalCameFromPhoto = false;
  let decideMealSlot = "obiad"; // sniadanie | obiad | kolacja | przekaska | caly_dzien (no clock auto-guess)
  let decideAudience = "all"; // all (mixed choice) | diet_standard | diet_keto | diet_shared | memberId
  let decideVibeId = "";
  let decideUseCooked = false; // subtle optional toggle in Składniki row (default false = fresh dishes)
  let decideAiIdeas = [];
  let decideAiDraft = null;
  let decideAiLoading = false;
  let decideAiExpandingIdx = -1;
  let decideCravingText = "";
  let decideEquipmentStyle = "";
  let decideIngredientSource = "mixed";
  let decideRejectedNames = [];
  let decideDayIncludeSnack = false;
  let decideDayTargetDate = "";
  let decideDayPlan = null; // { slots: { [slotId]: { kind: "recipe" | "ai" | "empty", recipeId?: string, idea?: object } } }
  let decideDayLoading = false;
  let decideDayLoadingLabel = "";
  let decideDayRejectedBySlot = { sniadanie: [], obiad: [], kolacja: [], przekaska: [] };
  let productModalSpiceOrigin = false;
  let productModalManualModeLock = false;
  let productModalManualCatLock = false;
  let productModalManualStockTouched = false;
  let productModalOriginLocation = "";
  let productModalActiveKind = "food"; // "food" | "household" | "medicine"
  let productModalChemLoc = "spizarnia"; // "spizarnia" | "lazienka"
  let entityEditContext = null;
  const preppedIngsByRecipe = {}; // recipeId -> Set<number>
  const doneStepsByRecipe = {}; // recipeId -> Set<number>
  const inlineRecipeAiOpen = new Set(); // recipeIds with open inline AI bar
  const inlineRecipeAiDraftMap = {}; // recipeId -> modified recipe preview object
  let pendingShopImage = "";
  let pendingShopImagePath = "";
  let pendingProductImage = "";
  let pendingProductImagePath = "";
  let pendingProductEan = "";
  let selectedRecipeId = null;
  const collapsedSections = new Set(); // session-only collapsible section keys (default expanded)
  const expandedKitchenGroups = new Set(); // session-only collapsible spice/kitchen drawers (default collapsed)
  const SPICE_GROUP_ICONS = {
    "Podstawowe i papryki": "🌶️",
    "Zioła w pojemnikach": "🌿",
    "Do zup, mięs i korzenne": "🍲",
    "Mieszanki przypraw": "🍗",
    "Własne przyprawy": "🧂"
  };

  // Screen Wake Lock ("🔆 Nie wygaszaj ekranu") for Cooking Mode
  let wakeLockSentinel = null;
  let wakeLockActive = false;

  async function requestCookingWakeLock() {
    if (!("wakeLock" in navigator)) {
      showToast("Twoja przeglądarka nie obsługuje blokady wygaszania ekranu");
      return false;
    }
    try {
      wakeLockSentinel = await navigator.wakeLock.request("screen");
      wakeLockActive = true;
      wakeLockSentinel.addEventListener("release", () => {
        wakeLockSentinel = null;
        if (!document.hidden) {
          wakeLockActive = false;
          if (activeTab === "recipes") renderRecipes();
        }
      });
      return true;
    } catch {
      wakeLockActive = false;
      showToast("Nie udało się włączyć blokady ekranu");
      return false;
    }
  }

  async function releaseCookingWakeLock() {
    wakeLockActive = false;
    if (wakeLockSentinel) {
      try {
        await wakeLockSentinel.release();
      } catch {}
      wakeLockSentinel = null;
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && wakeLockActive && !wakeLockSentinel && activeTab === "recipes") {
      requestCookingWakeLock();
    }
  });

  // Kitchen Timers (active countdowns with Web Audio chime)
  let kitchenTimers = [];
  let kitchenTimerInterval = null;

  function playKitchenTimerChime() {
    try {
      if (navigator.vibrate) navigator.vibrate([220, 100, 220, 100, 320]);
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [587.33, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.18;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.45);
      });
    } catch {}
  }

  function formatTimerClock(sec) {
    const s = Math.max(0, Math.round(sec));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  function renderKitchenTimers() {
    const bar = document.getElementById("kitchen-timers-bar");
    if (!bar) return;
    if (kitchenTimers.length === 0) {
      bar.classList.add("hidden");
      bar.innerHTML = "";
      return;
    }
    bar.classList.remove("hidden");
    bar.innerHTML = kitchenTimers
      .map(
        (t) => `
          <div class="timer-pill ${t.done ? "is-done" : ""}" data-timer-id="${t.id}">
            <span>${t.done ? "🔔" : "⏱️"}</span>
            <strong>${escapeHtml(t.label)}</strong>
            <span class="timer-clock">${t.done ? "GOTOWE!" : formatTimerClock(t.remainingSec)}</span>
            ${
              !t.done
                ? `<button type="button" class="timer-mini-btn" data-timer-act="toggle">${t.running ? "⏸" : "▶"}</button>`
                : ""
            }
            <button type="button" class="timer-mini-btn" data-timer-act="plus1" title="Dodaj 1 minutę">+1m</button>
            <button type="button" class="timer-mini-btn" data-timer-act="remove" title="Zamknij minutnik">✕</button>
          </div>
        `
      )
      .join("");
  }

  function syncKitchenTimersTick() {
    let anyChanged = false;
    const now = Date.now();
    kitchenTimers.forEach((t) => {
      if (t.running && !t.done) {
        if (!t.endAt) t.endAt = now + t.remainingSec * 1000;
        const nextRem = Math.max(0, Math.ceil((t.endAt - now) / 1000));
        if (nextRem !== t.remainingSec) {
          t.remainingSec = nextRem;
          anyChanged = true;
        }
        if (t.remainingSec === 0) {
          t.running = false;
          t.endAt = null;
          t.done = true;
          anyChanged = true;
          playKitchenTimerChime();
          showToast(`🔔 Minutnik zakończony: ${t.label}!`);
        }
      }
    });
    if (anyChanged) renderKitchenTimers();
    if (!kitchenTimers.some((t) => t.running) && kitchenTimerInterval) {
      clearInterval(kitchenTimerInterval);
      kitchenTimerInterval = null;
    }
  }

  function ensureKitchenTimerLoop() {
    if (kitchenTimerInterval) return;
    kitchenTimerInterval = setInterval(syncKitchenTimersTick, 1000);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && kitchenTimers.some((t) => t.running && !t.done)) {
      syncKitchenTimersTick();
    }
  });

  function startKitchenTimer(seconds, label) {
    const cleanSec = Math.max(5, Math.round(Number(seconds) || 60));
    kitchenTimers.push({
      id: uid("tmr"),
      label: label || "Minutnik",
      totalSec: cleanSec,
      remainingSec: cleanSec,
      endAt: Date.now() + cleanSec * 1000,
      running: true,
      done: false
    });
    renderKitchenTimers();
    ensureKitchenTimerLoop();
    showToast(`⏱️ Uruchomiono minutnik: ${label} (${formatTimerClock(cleanSec)})`);
  }

  document.getElementById("kitchen-timers-bar")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-timer-act]");
    if (!btn) return;
    const pill = btn.closest("[data-timer-id]");
    const t = kitchenTimers.find((x) => x.id === pill?.dataset.timerId);
    if (!t) return;
    const act = btn.dataset.timerAct;
    if (act === "toggle") {
      if (t.running) {
        if (t.endAt) t.remainingSec = Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000));
        t.running = false;
        t.endAt = null;
      } else {
        t.running = true;
        t.endAt = Date.now() + t.remainingSec * 1000;
        ensureKitchenTimerLoop();
      }
    } else if (act === "plus1") {
      if (t.running && t.endAt) {
        t.remainingSec = Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000));
      }
      t.remainingSec += 60;
      t.done = false;
      t.running = true;
      t.endAt = Date.now() + t.remainingSec * 1000;
      ensureKitchenTimerLoop();
    } else if (act === "remove") {
      kitchenTimers = kitchenTimers.filter((x) => x.id !== t.id);
    }
    renderKitchenTimers();
  });

  function isSectionCollapsed(key) {
    return collapsedSections.has(key);
  }

  function toggleSectionCollapsed(key) {
    if (collapsedSections.has(key)) collapsedSections.delete(key);
    else collapsedSections.add(key);
  }

  function getProductImageSrc(prod) {
    if (!prod) return "";
    if (window.SpizarniaCloud && typeof window.SpizarniaCloud.getCachedImageUrl === "function") {
      return window.SpizarniaCloud.getCachedImageUrl(prod);
    }
    return prod.imageDataUrl || "";
  }

  function getOrderedPantryCategories() {
    return getOrderedCategoriesByKeys(state?.pantryCategoryOrder);
  }

  function getOrderedShoppingCategories(listId = activeShoppingListId) {
    const orders = state?.shoppingCategoryOrders || {};
    const listOrder = orders[listId] || orders[DEFAULT_SHOPPING_LIST.id] || state?.pantryCategoryOrder || [];
    return getOrderedCategoriesByKeys(listOrder);
  }

  function createCustomSectionInZone(locId, rawName, explicitIcon = "") {
    const clean = String(rawName || "").trim();
    if (!clean || !locId) return null;
    const chosenIcon = (explicitIcon && String(explicitIcon).trim()) || guessZoneSectionIcon(clean, locId);
    if (locId === "kuchnia") {
      if (!Array.isArray(state.kitchenCabinets)) state.kitchenCabinets = [];
      const existing = getZoneSections("kuchnia").find((s) => normSimple(s.name) === normSimple(clean));
      if (existing) return existing;
      const newCab = { id: uid("cab"), name: clean, icon: chosenIcon };
      state.kitchenCabinets.push(newCab);
      populateKitchenCabinetSelect();
      return { ...newCab, location: "kuchnia", builtIn: false };
    }
    if (!Array.isArray(state.shelves)) state.shelves = [];
    const existing = getZoneSections(locId).find((s) => normSimple(s.name) === normSimple(clean));
    if (existing) return existing;
    const newShelf = { id: uid("sh"), name: clean, icon: chosenIcon, location: locId };
    state.shelves.push(newShelf);
    populateShelfSelect();
    return { ...newShelf, builtIn: false };
  }

  function populateShelfSelect() {
    const sel = document.getElementById("prod-shelf");
    if (!sel) return;
    const prev = sel.value;
    const nonKitchenLocs = LOCATIONS.filter((l) => l.id !== "kuchnia" && !isFlatZone(l.id));
    const validValues = new Set([""]);
    const groupsHtml = nonKitchenLocs
      .map((loc) => {
        const secs = getZoneSections(loc.id);
        const opts = secs
          .map((s) => {
            validValues.add(s.id);
            return `<option value="${escapeHtml(s.id)}">${escapeHtml(s.icon || "🗄️")} ${escapeHtml(s.name)}</option>`;
          })
          .join("");
        return `<optgroup label="${loc.icon} ${escapeHtml(loc.label)}">${opts}</optgroup>`;
      })
      .join("");
    sel.innerHTML = `<option value="">(Automatycznie wg produktu)</option>${groupsHtml}`;
    sel.value = prev && validValues.has(prev) ? prev : "";
  }

  function populateKitchenCabinetSelect() {
    const sel = document.getElementById("prod-kitchen-cabinet");
    if (!sel) return;
    const prev = sel.value;
    const cabs = getKitchenCabinets();
    sel.innerHTML = [
      `<option value="">(Automatycznie wg kategorii)</option>`,
      ...cabs.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.icon || "🗄️")} ${escapeHtml(c.name)}</option>`)
    ].join("");
    if (prev && cabs.some((c) => c.id === prev)) {
      sel.value = prev;
    } else {
      sel.value = "";
    }
  }

  function populateSpiceGroupSelects() {
    const groups = getOrderedSpiceGroups();
    const optsHtml = groups
      .map((g) => `<option value="${escapeHtml(g.key)}">${escapeHtml(g.icon || "🧂")} ${escapeHtml(g.name)}</option>`)
      .join("");
    const prodSel = document.getElementById("prod-spice-group");
    if (prodSel) {
      const prev = prodSel.value;
      prodSel.innerHTML = `<option value="">(Automatycznie wg nazwy)</option>${optsHtml}`;
      prodSel.value = prev && groups.some((g) => g.key === prev) ? prev : "";
    }
    const rackSel = document.getElementById("spice-rack-target-group");
    if (rackSel) {
      const prev = rackSel.value;
      rackSel.innerHTML = `<option value="">(Automatycznie / Własne przyprawy)</option>${optsHtml}`;
      rackSel.value = prev && groups.some((g) => g.key === prev) ? prev : "";
    }
  }

  function createCustomSpiceGroup(rawName, explicitIcon = "") {
    const cleanName = String(rawName || "").trim();
    if (!cleanName) return null;
    if (!Array.isArray(state.customSpiceGroups)) state.customSpiceGroups = [];
    const existing = getOrderedSpiceGroups().find((g) => normSimple(g.name) === normSimple(cleanName));
    if (existing) return existing;
    const created = {
      id: uid("sgrp"),
      name: cleanName,
      icon: (explicitIcon && String(explicitIcon).trim()) || guessSpiceGroupIcon(cleanName)
    };
    state.customSpiceGroups.push(created);
    if (Array.isArray(state.spiceGroupOrder) && state.spiceGroupOrder.length > 0) {
      const fbIdx = state.spiceGroupOrder.indexOf("Własne przyprawy");
      if (fbIdx >= 0) state.spiceGroupOrder.splice(fbIdx, 0, created.id);
      else state.spiceGroupOrder.push(created.id);
    }
    populateSpiceGroupSelects();
    return { ...created, key: created.id, builtIn: false };
  }

  function populateCategorySelects() {
    populateShelfSelect();
    populateKitchenCabinetSelect();
    populateSpiceGroupSelects();
    const cats = getAllCategories();
    const html = cats
      .map((c) => {
        const tag = c.includeInRecipes === false ? " (bez przepisów)" : "";
        return `<option value="${escapeHtml(c.key)}">${escapeHtml(c.icon)} ${escapeHtml(c.label || c.key)}${tag}</option>`;
      })
      .join("");
    ["prod-category", "manual-item-cat", "shop-edit-cat"].forEach((id) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = html;
      if (prev && cats.some((c) => c.key === prev)) {
        sel.value = prev;
      } else if (id === "manual-item-cat") {
        sel.value = "Inne";
      }
    });

    const recCatSel = document.getElementById("rec-category");
    if (recCatSel) {
      const recCats = getAllRecipeCategories();
      const prevRec = recCatSel.value;
      recCatSel.innerHTML = recCats
        .map((c) => `<option value="${escapeHtml(c.key)}">${escapeHtml(c.icon)} ${escapeHtml(c.label || c.key)}</option>`)
        .join("");
      if (prevRec && recCats.some((c) => c.key === prevRec)) {
        recCatSel.value = prevRec;
      } else {
        recCatSel.value = "Obiady";
      }
    }
  }

  function getRecipeImageSrc(recipe) {
    if (!recipe) return "";
    if (window.SpizarniaCloud && typeof window.SpizarniaCloud.getCachedImageUrl === "function") {
      return window.SpizarniaCloud.getCachedImageUrl(recipe);
    }
    return recipe.imageDataUrl || "";
  }

  function getShopImageSrc(item) {
    if (!item) return "";
    if (window.SpizarniaCloud && typeof window.SpizarniaCloud.getCachedImageUrl === "function") {
      return window.SpizarniaCloud.getCachedImageUrl(item);
    }
    return item.imageDataUrl || "";
  }

  function getTargetShoppingListId() {
    if (activeShoppingListId !== "all" && state.shoppingLists.some((l) => l.id === activeShoppingListId)) {
      return activeShoppingListId;
    }
    return state.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;
  }

  function getShoppingListById(id) {
    return state.shoppingLists.find((l) => l.id === id) || state.shoppingLists[0] || DEFAULT_SHOPPING_LIST;
  }

  function getPantryKidsSideSuggestions() {
    const sideKeywords = [
      "makaron", "ryz", "ziemniak", "batat", "kasza", "kuskus", "chleb", "bulki", "bulka",
      "tortill", "kluski", "kopytka", "pyzy", "frytk", "platki", "pieczyw", "bagietk", "nalesnik"
    ];
    return state.products
      .filter((p) => {
        if (p.mode === "status") return false;
        if (getTotalStock(p) <= 0) return false;
        const n = normSimple(p.name);
        return sideKeywords.some((kw) => n.includes(kw));
      })
      .slice(0, 6);
  }

  function saveState(skipCloud = false) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (!skipCloud && window.SpizarniaCloud) {
        window.SpizarniaCloud.schedulePush();
      }
      return true;
    } catch (err) {
      console.error("saveState error:", err);
      showToast("⚠️ Pamięć przeglądarki jest pełna — usuń zbędne zdjęcia przepisów lub pobierz kopię JSON");
      return false;
    }
  }

  // Helpers
  function getProductById(id) {
    return state.products.find((p) => p.id === id) || null;
  }

  let toastTimer = null;
  let toastUndoHandler = null;
  const pendingCloudImageDeletes = new Set();
  let cloudImageCleanupTimer = null;
  function askDialog({
    message,
    withInput = false,
    okLabel = "OK",
    altLabel = "",
    cancelLabel = "Anuluj",
    danger = false
  }) {
  return new Promise((resolve) => {
    const wrap = document.createElement("div");
    wrap.className = "ask-dialog-backdrop";
    const box = document.createElement("div");
    box.className = "ask-dialog";
    box.setAttribute("role", "dialog");
    const msg = document.createElement("p");
    msg.className = "ask-dialog-msg";
    msg.textContent = message;
    box.appendChild(msg);
    let input = null;
    if (withInput) {
      input = document.createElement("input");
      input.type = "text";
      input.className = "ask-dialog-input";
      box.appendChild(input);
    }
    const row = document.createElement("div");
    row.className = altLabel ? "ask-dialog-actions is-stacked" : "ask-dialog-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "btn";
    cancel.dataset.askCancel = "1";
    cancel.textContent = cancelLabel;
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "btn " + (danger ? "btn-danger" : "btn-primary");
    ok.textContent = okLabel;
    if (altLabel) {
      const alt = document.createElement("button");
      alt.type = "button";
      alt.className = "btn btn-secondary";
      alt.textContent = altLabel;
      row.append(ok, alt, cancel);
      alt.addEventListener("click", () => done("alt"));
    } else {
      row.append(cancel, ok);
    }
    box.appendChild(row);
    wrap.appendChild(box);
    document.body.appendChild(wrap);
    const done = (val) => {
      wrap.remove();
      resolve(val);
    };
    cancel.addEventListener("click", () => done(withInput ? null : false));
    ok.addEventListener("click", () => done(withInput ? input.value : altLabel ? "ok" : true));
    wrap.addEventListener("click", (ev) => {
      if (ev.target === wrap) done(withInput ? null : false);
    });
    wrap.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") done(withInput ? null : false);
      if (ev.key === "Enter" && withInput) done(input.value);
    });
    (input || ok).focus();
  });
}

function askConfirm(message) {
  const isDelete = /^(Usuń|Wyczyść|Czy na pewno)/.test(message);
  return askDialog({ message, okLabel: isDelete ? "Tak, usuń" : "Tak", cancelLabel: isDelete ? "Anuluj" : "Nie", danger: isDelete });
}

function askPrompt(message) {
  return askDialog({ message, withInput: true, okLabel: "Dodaj" });
}

function showToast(msg, onUndo = null, actionLabel = "Cofnij") {
    const el = document.getElementById("toast");
    const msgEl = document.getElementById("toast-msg");
    const undoBtn = document.getElementById("toast-undo");
    const hadPreviousUndo = typeof toastUndoHandler === "function" && !onUndo;
    msgEl.textContent = msg;
    toastUndoHandler = onUndo;
    undoBtn.textContent = actionLabel || "Cofnij";
    undoBtn.classList.toggle("hidden", !onUndo);
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add("hidden");
      toastUndoHandler = null;
      flushPendingCloudImageDeletes();
    }, onUndo ? 5500 : 2800);
    if (hadPreviousUndo) {
      flushPendingCloudImageDeletes();
    }
  }

  function inferSlotFromMealCategory(catKey) {
    if (catKey === "Śniadania") return "sniadanie";
    if (catKey === "Kolacje") return "kolacja";
    if (catKey === "Przekąski" || catKey === "Desery i wypieki" || catKey === "Lunchbox / Do pracy i szkoły") {
      return "przekaska";
    }
    return "obiad";
  }

  function doesRecipeFitDecideSlot(recipe, slotId) {
    const mc = recipe?.mealCategory || guessRecipeMealCategory(recipe);
    if (slotId === "sniadanie") return mc === "Śniadania";
    if (slotId === "obiad") return mc === "Obiady" || mc === "Zupy";
    if (slotId === "kolacja") return mc === "Kolacje" || mc === "Lunchbox / Do pracy i szkoły" || mc === "Zupy";
    if (slotId === "przekaska") {
      return mc === "Przekąski" || mc === "Desery i wypieki" || mc === "Lunchbox / Do pracy i szkoły";
    }
    return true;
  }

  function syncRecipesSubnavUI() {
    document.querySelectorAll("#recipes-subnav [data-rsub]").forEach((btn) => {
      const isAct = btn.dataset.rsub === recipesSubTab;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
    });
    document.getElementById("recipes-sub-cookbook")?.classList.toggle("hidden", recipesSubTab !== "cookbook");
    document.getElementById("recipes-sub-plan")?.classList.toggle("hidden", recipesSubTab !== "plan");
    document.getElementById("recipes-sub-decide")?.classList.toggle("hidden", recipesSubTab !== "decide");
  }

  function scrollPageToTop() {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    } catch {
      window.scrollTo(0, 0);
    }
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }

  function cleanClassicSideNote(raw) {
    let s = String(raw || "").trim();
    if (!s) return "";
    const prefixRe =
      /^(?:👶\s*|🥖\s*|✅\s*)*(?:dla\s+dzieci(?:\s*(?:\/|i|oraz|,|\+|&)\s*[\p{L}\s,]+)?|dla\s+nie-?keto(?:\s*(?:\/|i|oraz|,|\+|&)\s*[\p{L}\s,]+)?|dodatek\s+klasyczny(?:\s*\([^)]*\))?|dodatek\s+węglowodanowy|dodatek\s+dla\s+reszty(?:\s+domu)?)\s*:\s*/iu;
    for (let i = 0; i < 3; i++) {
      const next = s.replace(prefixRe, "").trim();
      if (next === s) break;
      s = next;
    }
    return s;
  }

  function setRecipesSubTab(subTab) {
    recipesSubTab = ["cookbook", "plan", "decide"].includes(subTab) ? subTab : "cookbook";
    if (recipesSubTab !== "cookbook") {
      recipeReturnSubTab = null;
      if (wakeLockActive) releaseCookingWakeLock();
    }
    syncRecipesSubnavUI();
    renderRecipes();
    scrollPageToTop();
  }

  function focusMealPlanBox() {
    recipeReturnSubTab = null;
    recipesSubTab = "plan";
    switchTab("recipes");
    syncRecipesSubnavUI();
    renderMealPlan();
    requestAnimationFrame(() => {
      const box = document.getElementById("meal-plan-box");
      if (box) {
        box.scrollIntoView({ behavior: "smooth", block: "start" });
        box.classList.remove("meal-plan-pulse");
        void box.offsetWidth;
        box.classList.add("meal-plan-pulse");
      }
    });
  }

  document.getElementById("toast-undo").addEventListener("click", () => {
    document.getElementById("toast").classList.add("hidden");
    if (typeof toastUndoHandler === "function") {
      const fn = toastUndoHandler;
      toastUndoHandler = null;
      fn();
      flushPendingCloudImageDeletes();
    }
  });

  // Layered Navigation History (Android / Browser Back button: Modal -> Przepis -> Dział -> Zakładka -> Spiżarnia)
  let navHistoryDepth = 0;
  let pendingHistoryGoCount = 0;
  let isApplyingPopState = false;
  let navSyncQueued = false;
  let openModalStack = [];

  function buildRootNavEntry() {
    return {
      spizarniaNav: true,
      depth: 0,
      tab: "pantry",
      zone3d: null,
      pantryLocFilter: "all",
      recipesSubTab: "cookbook",
      cookbookCat: null,
      recipeCatFilter: "all",
      recipeFilter: "all",
      memberFilter: "all",
      recipeSort: "default",
      recipeId: null,
      returnSubTab: null,
      openModals: [],
      hash: "#pantry"
    };
  }

  function buildDesiredNavStack() {
    const root = buildRootNavEntry();
    const rawEntries = [];

    if (activeTab === "pantry") {
      if (active3DZone || (locationFilter && locationFilter !== "all")) {
        rawEntries.push({
          ...root,
          tab: "pantry",
          zone3d: active3DZone || null,
          pantryLocFilter: locationFilter || "all",
          hash: active3DZone ? `#pantry-${active3DZone}` : `#pantry-${locationFilter}`
        });
      }
    } else if (activeTab === "shopping") {
      rawEntries.push({
        ...root,
        tab: "shopping",
        hash: "#shopping"
      });
    } else if (activeTab === "recipes") {
      if (recipesSubTab !== "cookbook") {
        rawEntries.push({
          ...root,
          tab: "recipes",
          recipesSubTab,
          hash: `#recipes-${recipesSubTab}`
        });
      } else if (selectedRecipeId && recipeReturnSubTab && recipeReturnSubTab !== "cookbook") {
        rawEntries.push({
          ...root,
          tab: "recipes",
          recipesSubTab: recipeReturnSubTab,
          hash: `#recipes-${recipeReturnSubTab}`
        });
        rawEntries.push({
          ...root,
          tab: "recipes",
          recipesSubTab: "cookbook",
          cookbookCat: activeCookbookCategory || null,
          recipeCatFilter: recipeCategoryFilter || "all",
          recipeFilter: recipeFilter || "all",
          memberFilter: memberFilter || "all",
          recipeSort: recipeSort || "default",
          recipeId: selectedRecipeId,
          returnSubTab: recipeReturnSubTab,
          hash: "#recipe"
        });
      } else {
        rawEntries.push({
          ...root,
          tab: "recipes",
          recipesSubTab: "cookbook",
          hash: "#recipes"
        });
        const hasCookbookListLevel = Boolean(
          activeCookbookCategory ||
            recipeCategoryFilter !== "all" ||
            recipeFilter !== "all" ||
            memberFilter !== "all" ||
            recipeSort !== "default"
        );
        if (hasCookbookListLevel) {
          rawEntries.push({
            ...root,
            tab: "recipes",
            recipesSubTab: "cookbook",
            cookbookCat: activeCookbookCategory || null,
            recipeCatFilter: recipeCategoryFilter || "all",
            recipeFilter: recipeFilter || "all",
            memberFilter: memberFilter || "all",
            recipeSort: recipeSort || "default",
            recipeId: null,
            hash: "#recipes-list"
          });
        }
        if (selectedRecipeId) {
          rawEntries.push({
            ...root,
            tab: "recipes",
            recipesSubTab: "cookbook",
            cookbookCat: activeCookbookCategory || null,
            recipeCatFilter: recipeCategoryFilter || "all",
            recipeFilter: recipeFilter || "all",
            memberFilter: memberFilter || "all",
            recipeSort: recipeSort || "default",
            recipeId: selectedRecipeId,
            hash: "#recipe"
          });
        }
      }
    }

    const activeModals = openModalStack.filter((id) => {
      const el = document.getElementById(id);
      return Boolean(el && !el.classList.contains("hidden"));
    });
    if (activeModals.length > 0) {
      const baseView = rawEntries.length > 0 ? rawEntries[rawEntries.length - 1] : root;
      for (let i = 0; i < activeModals.length; i++) {
        rawEntries.push({
          ...baseView,
          openModals: activeModals.slice(0, i + 1),
          hash: baseView.hash || "#pantry"
        });
      }
    }

    return rawEntries.map((entry, idx) => ({
      ...entry,
      spizarniaNav: true,
      depth: idx + 1
    }));
  }

  function flushNavHistorySync() {
    navSyncQueued = false;
    if (isApplyingPopState || pendingHistoryGoCount > 0) return;

    const stack = buildDesiredNavStack();
    const targetDepth = stack.length;

    if (targetDepth < navHistoryDepth) {
      const delta = navHistoryDepth - targetDepth;
      navHistoryDepth = targetDepth;
      pendingHistoryGoCount++;
      try {
        history.go(-delta);
      } catch {
        pendingHistoryGoCount = Math.max(0, pendingHistoryGoCount - 1);
      }
      return;
    }

    if (targetDepth === navHistoryDepth) {
      const topEntry = targetDepth === 0 ? buildRootNavEntry() : stack[targetDepth - 1];
      try {
        history.replaceState(topEntry, "", topEntry.hash);
      } catch {}
      return;
    }

    // targetDepth > navHistoryDepth: ensure parent entry matches stack before pushing deeper layers
    const parentEntry = navHistoryDepth === 0 ? buildRootNavEntry() : stack[navHistoryDepth - 1];
    try {
      history.replaceState(parentEntry, "", parentEntry.hash);
    } catch {}
    for (let d = navHistoryDepth + 1; d <= targetDepth; d++) {
      const entry = stack[d - 1];
      try {
        history.pushState(entry, "", entry.hash);
      } catch {}
    }
    navHistoryDepth = targetDepth;
  }

  function scheduleNavHistorySync() {
    if (isApplyingPopState || navSyncQueued) return;
    navSyncQueued = true;
    queueMicrotask(flushNavHistorySync);
  }

  try {
    history.replaceState(buildRootNavEntry(), "", "#pantry");
  } catch {}

  function applyTabUI(tab) {
    if (tab !== "pantry") {
      destroyPantry3D();
    }
    if (tab !== "recipes" && wakeLockActive) {
      releaseCookingWakeLock();
    }
    activeTab = tab;
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    document.getElementById(`tab-${tab}`).classList.add("active");

    document.querySelectorAll(".nav-btn, .mobile-nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    renderAll();
    scheduleNavHistorySync();
  }

  function switchTab(tab) {
    applyTabUI(tab);
    scrollPageToTop();
  }

  window.addEventListener("popstate", (e) => {
    if (pendingHistoryGoCount > 0) {
      pendingHistoryGoCount--;
      if (pendingHistoryGoCount === 0) {
        flushNavHistorySync();
      }
      return;
    }

    // Cancel any open transient confirmation/prompt dialog cleanly without also navigating underneath
    const askCancelBtn = document.querySelector(".ask-dialog [data-ask-cancel='1'], .ask-dialog .ask-dialog-actions .btn");
    if (askCancelBtn) {
      askCancelBtn.click();
      try {
        history.pushState(buildCurrentNavEntry(), "");
        navHistoryDepth++;
      } catch {}
      return;
    }

    isApplyingPopState = true;
    try {
      const st = e.state && e.state.spizarniaNav ? e.state : buildRootNavEntry();
      navHistoryDepth = typeof st.depth === "number" ? st.depth : 0;

      const targetModals = Array.isArray(st.openModals) ? st.openModals : [];
      if (targetModals.length === 0) {
        closeAllModals();
      } else {
        const keep = new Set(targetModals);
        document.querySelectorAll(".modal").forEach((m) => {
          if (keep.has(m.id)) {
            m.classList.remove("hidden");
          } else if (!m.classList.contains("hidden")) {
            closeModal(m.id);
          }
        });
        openModalStack = targetModals.filter((id) => Boolean(document.getElementById(id)));
        updateBgAiPill();
      }

      const targetTab = st.tab || "pantry";
      if (targetTab === "pantry") {
        active3DZone = st.zone3d || null;
        locationFilter = st.pantryLocFilter || "all";
        expandedKitchenGroups.clear();
        pantry3DInstance?.setActiveZone(active3DZone, true);
        syncPantryFilterUI();
      } else if (targetTab === "recipes") {
        recipesSubTab = ["cookbook", "plan", "decide"].includes(st.recipesSubTab) ? st.recipesSubTab : "cookbook";
        activeCookbookCategory = st.cookbookCat || null;
        recipeCategoryFilter = st.recipeCatFilter || "all";
        recipeFilter = st.recipeFilter || "all";
        memberFilter = st.memberFilter || "all";
        recipeSort = st.recipeSort || "default";
        selectedRecipeId = st.recipeId || null;
        recipeReturnSubTab = st.returnSubTab || null;
        if (!selectedRecipeId) {
          recipeSearch = "";
          const rs = document.getElementById("recipe-search");
          if (rs) rs.value = "";
        }
        const fSel = document.getElementById("family-filter-select");
        if (fSel) fSel.value = memberFilter;
        const sSel = document.getElementById("recipe-sort-select");
        if (sSel) sSel.value = recipeSort;
        if ((!selectedRecipeId || recipesSubTab !== "cookbook") && wakeLockActive) {
          releaseCookingWakeLock();
        }
        syncRecipesSubnavUI();
      }

      applyTabUI(targetTab);
    } finally {
      isApplyingPopState = false;
    }
  });

  let barcodeScanner = null;

  // Background AI Job Tracker (keeps running if user closes modal to browse Pantry/Shopping!)
  let bgAiJob = null; // { targetModal, status: "running" | "ready" | "error", label }
  let recipeModalSessionId = 0;
  let pendingBgRecipeResult = null;

  function applyPendingBgRecipeResultIfAny() {
    if (!pendingBgRecipeResult) return false;
    const res = pendingBgRecipeResult;
    pendingBgRecipeResult = null;
    openRecipeModal(res.recId || null);
    if (Array.isArray(res.photos) && res.photos.length > 0) {
      pendingRecipeImages = [...res.photos];
      pendingRecipeImage =
        pendingRecipeImages.find((u) => typeof u === "string" && u.startsWith("data:image/")) || "";
      renderRecipeImagesStrip();
    }
    if (res.sourceUrl && document.getElementById("rec-source-url")) {
      document.getElementById("rec-source-url").value = res.sourceUrl;
    }
    applyParsedRecipeToForm(res.parsed, res.toastMsg);
    if (res.targetStep) setRecipeModalStep(res.targetStep);
    return true;
  }

  function isBgTargetVisible(targetId) {
    if (targetId === "tab-decide") {
      return activeTab === "recipes" && recipesSubTab === "decide";
    }
    const targetEl = document.getElementById(targetId);
    return Boolean(targetEl && !targetEl.classList.contains("hidden"));
  }

  function focusBgTarget(targetId) {
    if (targetId === "tab-decide") {
      recipesSubTab = "decide";
      switchTab("recipes");
      updateBgAiPill();
      return;
    }
    if (targetId === "modal-recipe" && pendingBgRecipeResult) {
      applyPendingBgRecipeResultIfAny();
      updateBgAiPill();
      return;
    }
    openModal(targetId);
  }

  function updateBgAiPill() {
    const pill = document.getElementById("ai-bg-pill");
    const iconEl = document.getElementById("ai-bg-pill-icon");
    const textEl = document.getElementById("ai-bg-pill-text");
    if (!pill) return;
    if (!bgAiJob) {
      pill.classList.add("hidden");
      pill.classList.remove("is-ready", "is-error");
      return;
    }
    const isTargetOpen = isBgTargetVisible(bgAiJob.targetModal);
    if (isTargetOpen) {
      pill.classList.add("hidden");
      if (bgAiJob.status !== "running") bgAiJob = null;
      return;
    }
    pill.classList.remove("hidden");
    pill.classList.toggle("is-ready", bgAiJob.status === "ready");
    pill.classList.toggle("is-error", bgAiJob.status === "error");
    if (bgAiJob.status === "running") {
      if (iconEl) iconEl.textContent = "⏳";
      if (textEl) textEl.textContent = bgAiJob.label || "AI analizuje w tle...";
    } else if (bgAiJob.status === "ready") {
      if (iconEl) iconEl.textContent = "✨";
      if (textEl) textEl.textContent = bgAiJob.readyLabel || "Wynik AI gotowy — wróć";
    } else {
      if (iconEl) iconEl.textContent = "⚠️";
      if (textEl) textEl.textContent = "AI zakończyło z błędem — sprawdź";
    }
  }

  // Global Elegant AI Top Loading Bar controller
  let activeAiCallCount = 0;
  let activeBgJobLoading = false;
  let aiTopLoaderTimerId = null;
  let aiTopLoaderHideId = null;
  let aiTopLoaderStartedAt = 0;
  let aiTopLoaderCustomLabel = "";

  const AI_STAGE_SEQUENCES = {
    receipt: [
      "Rozszyfrowuję skróty sklepowe",
      "Przeliczam wagi i gramatury",
      "Dopasowuję produkty do Spiżarni",
      "Sprawdzam listę zakupów"
    ],
    menu: [
      "Analizuję zapasy i otwarte produkty",
      "Dobieram różnorodne kuchnie i smaki",
      "Układam posiłki na kolejne dni",
      "Sumuję ewentualne braki zakupowe"
    ],
    ideas: [
      "Sprawdzam otwarte produkty i terminy",
      "Łączę składniki w 4 różne style kuchni",
      "Dobieram sosy, przyprawy i chrupiące dodatki",
      "Weryfikuję braki w Spiżarni"
    ],
    recipe: [
      "Dobieram dokładne proporcje w g i ml",
      "Sprawdzam dostępne przyprawy w Kuchni",
      "Układam czytelne kroki przygotowania",
      "Szacuję węglowodany i wskazówkę szefa kuchni"
    ],
    generic: [
      "Analizuję dane Twojej kuchni",
      "Przetwarzam zapytanie w modelu AI",
      "Dopracowuję odpowiedź"
    ]
  };

  function pickAiStageSequence(label) {
    const l = String(label || "").toLowerCase();
    if (l.includes("paragon")) return AI_STAGE_SEQUENCES.receipt;
    if (l.includes("jadłospis") || l.includes("plan")) return AI_STAGE_SEQUENCES.menu;
    if (l.includes("4 ") || l.includes("pomysł")) return AI_STAGE_SEQUENCES.ideas;
    if (l.includes("przepis") || l.includes("rozpis")) return AI_STAGE_SEQUENCES.recipe;
    return AI_STAGE_SEQUENCES.generic;
  }

  function renderInlineAiLoaderHtml(label, hint = "") {
    const safeLabel = label || "AI szuka przepisu…";
    const stages = pickAiStageSequence(safeLabel);
    const initialStage = stages[0] || "Analizuję dane Twojej kuchni";
    return `
      <div class="ai-inline-loader-wrap">
        <div class="ai-inline-loader" role="status" aria-live="polite" aria-busy="true">
          <div class="ai-top-loader-rail ai-inline-loader-rail">
            <div class="ai-top-loader-fill ai-inline-loader-fill"></div>
          </div>
          <div class="ai-top-loader-badge ai-inline-loader-badge">
            <span class="ai-top-loader-spark" aria-hidden="true">✦</span>
            <div class="ai-top-loader-copy">
              <span class="ai-top-loader-label ai-inline-loader-label">${escapeHtml(safeLabel)}</span>
              <span class="ai-top-loader-stage ai-inline-loader-stage">${escapeHtml(initialStage)}</span>
            </div>
            <span class="ai-top-loader-timer ai-inline-loader-timer">1s</span>
          </div>
        </div>
        ${hint ? `<p class="muted ai-inline-loader-hint">${escapeHtml(hint)}</p>` : ""}
      </div>
    `;
  }

  function syncAiTopLoaderTick() {
    const elapsedMs = Math.max(0, Date.now() - aiTopLoaderStartedAt);
    const elapsedSec = Math.max(1, Math.floor(elapsedMs / 1000) + 1);
    // Smooth asymptotic curve: quickly reaches ~40%, glides toward 92% without freezing
    const pct = Math.min(93, Math.round(10 + 83 * (1 - Math.exp(-elapsedMs / 6500))));
    const activeLabel = (bgAiJob?.status === "running" && bgAiJob.label) || aiTopLoaderCustomLabel || "AI szuka przepisu…";

    document.querySelectorAll(".ai-inline-loader").forEach((box) => {
      const fillEl = box.querySelector(".ai-inline-loader-fill");
      const labelEl = box.querySelector(".ai-inline-loader-label");
      const stageEl = box.querySelector(".ai-inline-loader-stage");
      const timerEl = box.querySelector(".ai-inline-loader-timer");
      if (fillEl) fillEl.style.width = `${pct}%`;
      const boxLabel = (labelEl?.textContent || "").trim() || activeLabel;
      const stages = pickAiStageSequence(boxLabel);
      const stageText = stages[Math.min(stages.length - 1, Math.floor(elapsedMs / 2600))] || stages[0];
      if (stageEl) stageEl.textContent = stageText;
      if (timerEl) timerEl.textContent = `${elapsedSec}s`;
    });

    const fallbackStages = pickAiStageSequence(activeLabel);
    const fallbackStageText =
      fallbackStages[Math.min(fallbackStages.length - 1, Math.floor(elapsedMs / 2600))] || fallbackStages[0];
    document.querySelectorAll(".ai-progress-caption").forEach((cap) => {
      cap.textContent = `${fallbackStageText}… (${elapsedSec}s)`;
    });
  }

  function refreshAiTopLoaderVisibility() {
    const isBusy = activeAiCallCount > 0 || activeBgJobLoading;

    if (isBusy) {
      if (aiTopLoaderHideId) {
        clearTimeout(aiTopLoaderHideId);
        aiTopLoaderHideId = null;
      }
      if (!aiTopLoaderTimerId) {
        aiTopLoaderStartedAt = Date.now();
        document.querySelectorAll(".ai-inline-loader-fill").forEach((f) => {
          f.style.width = "10%";
        });
        syncAiTopLoaderTick();
        aiTopLoaderTimerId = setInterval(syncAiTopLoaderTick, 250);
      } else {
        syncAiTopLoaderTick();
      }
    } else if (aiTopLoaderTimerId) {
      clearInterval(aiTopLoaderTimerId);
      aiTopLoaderTimerId = null;
      document.querySelectorAll(".ai-inline-loader-fill").forEach((f) => {
        f.style.width = "100%";
      });
      aiTopLoaderHideId = setTimeout(() => {
        document.querySelectorAll(".ai-inline-loader-fill").forEach((f) => {
          f.style.width = "0%";
        });
        document.querySelectorAll(".ai-progress-caption").forEach((cap) => {
          cap.textContent = "AI pracuje…";
        });
        aiTopLoaderHideId = null;
      }, 360);
    }
  }

  window.addEventListener("spizarnia:ai-activity", (e) => {
    const delta = Number(e.detail?.delta) || 0;
    if (e.detail?.label) aiTopLoaderCustomLabel = e.detail.label;
    activeAiCallCount = Math.max(0, activeAiCallCount + delta);
    if (activeAiCallCount === 0 && !activeBgJobLoading) {
      aiTopLoaderCustomLabel = "";
    }
    refreshAiTopLoaderVisibility();
  });

  function startBgAiJob(targetModal, label, readyLabel) {
    bgAiJob = { targetModal, status: "running", label, readyLabel };
    activeBgJobLoading = true;
    if (label) aiTopLoaderCustomLabel = label;
    updateBgAiPill();
    refreshAiTopLoaderVisibility();
  }

  function finishBgAiJob(targetModal, ok = true, { forcePill = false } = {}) {
    activeBgJobLoading = false;
    refreshAiTopLoaderVisibility();
    if (!bgAiJob || bgAiJob.targetModal !== targetModal) return;
    const isTargetOpen = !forcePill && isBgTargetVisible(targetModal);
    if (isTargetOpen) {
      bgAiJob = null;
      updateBgAiPill();
      return;
    }
    bgAiJob.status = ok ? "ready" : "error";
    updateBgAiPill();
    if (ok) {
      showToast(bgAiJob.readyLabel || "✨ Wynik AI gotowy!", () => focusBgTarget(targetModal), "Otwórz");
    }
  }

  document.getElementById("ai-bg-pill")?.addEventListener("click", () => {
    if (!bgAiJob) return;
    const modalId = bgAiJob.targetModal;
    if (bgAiJob.status !== "running") bgAiJob = null;
    focusBgTarget(modalId);
  });

  // Modals
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("hidden");
    openModalStack = openModalStack.filter((m) => m !== id);
    openModalStack.push(id);
    updateBgAiPill();
    scheduleNavHistorySync();
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.add("hidden");
    openModalStack = openModalStack.filter((m) => m !== id);
    if (id === "modal-barcode") barcodeScanner?.stopBarcodeScanner();
    if (id === "modal-cook-assistant") stopCookingSpeech();
    updateBgAiPill();
    scheduleNavHistorySync();
  }

  function closeAllModals() {
    document.querySelectorAll(".modal").forEach((m) => m.classList.add("hidden"));
    openModalStack = [];
    barcodeScanner?.stopBarcodeScanner();
    stopCookingSpeech();
    updateBgAiPill();
    scheduleNavHistorySync();
  }

  // Render: Badges
  function renderBadges() {
    const openCount = state.shoppingList.filter((i) => !i.checked).length;
    document.getElementById("shopping-badge-desktop").textContent = openCount;
    document.getElementById("shopping-badge-mobile").textContent = openCount;
  }

  // Render: Pantry
  function renderHomeStockSearchCardsHtml(rawQuery) {
    const trimmed = String(rawQuery || "").trim();
    const qNorm = normSimple(trimmed);
    if (!qNorm) {
      return `<div class="muted" style="text-align:center; padding:14px 6px;">Wpisz nazwę produktu (np. <strong>mąka</strong>, <strong>jajka</strong>, <strong>mleko</strong>), aby od razu zobaczyć gdzie i ile masz w całym domu.</div>`;
    }
    const matches = state.products.filter(
      (p) =>
        normSimple(p.name).includes(qNorm) ||
        normSimple(p.category).includes(qNorm)
    );
    if (matches.length === 0) {
      return `
        <div class="empty-state">
          Nie masz <strong>„${escapeHtml(trimmed)}”</strong> w żadnym miejscu w domu<br />
          <span class="muted">(❄️ Lodówka: brak · 🥣 Kuchnia: brak · 📦 Spiżarnia: brak · 🧊 Zamrażarka: brak)</span>
          <div style="margin-top:12px; display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-primary" data-action="add-query-to-shop" data-query="${escapeHtml(trimmed)}">🛒 Dopisz „${escapeHtml(trimmed)}” do zakupów</button>
          </div>
        </div>
      `;
    }

    return matches
      .map((p) => {
        const step = p.mode === "quantity" ? getStepForUnit(p.unit) : 1;
        const rowsHtml = LOCATIONS.map((l) => {
          if (p.mode === "status") {
            const jarLoc = p.location || "kuchnia";
            const spare = Math.max(0, Math.round(Number(p.pantrySpareCount) || 0));
            if (jarLoc === l.id) {
              const inLoc = p.status !== "out";
              const sec = !isFlatZone(l.id) ? getProductZoneSectionMeta(p, l.id) : null;
              const statusLabel = { ok: "🟢 mam", low: "🟡 kończy się", out: "🔴 brak" }[p.status] || "🟢 mam";
              return `
                <div class="search-loc-row ${inLoc ? "" : "is-none"}">
                  <span>${l.icon} ${l.label}${sec ? ` <span class="muted" style="font-size:0.78rem;">· ${escapeHtml(sec.name)} (pojemnik)</span>` : ` <span class="muted" style="font-size:0.78rem;">(pojemnik)</span>`}</span>
                  <span class="search-loc-right">
                    <strong>${statusLabel}</strong>
                  </span>
                </div>
              `;
            }
            if (l.id === "spizarnia") {
              const hasSpare = spare > 0;
              return `
                <div class="search-loc-row ${hasSpare ? "" : "is-none"}">
                  <span>${l.icon} ${l.label} <span class="muted" style="font-size:0.78rem;">· zapas torebek</span></span>
                  <span class="search-loc-right">
                    ${hasSpare ? `<button type="button" class="qty-btn" data-action="adj-spice-spare" data-delta="-1" title="Odejmij torebkę zapasu">−</button>` : ""}
                    <strong>${hasSpare ? `${spare} op.` : "brak"}</strong>
                    <button type="button" class="qty-btn" data-action="adj-spice-spare" data-delta="1" title="Dodaj torebkę zapasu w Spiżarni">+</button>
                  </span>
                </div>
              `;
            }
            return `
              <div class="search-loc-row is-none">
                <span>${l.icon} ${l.label}</span>
                <strong>brak</strong>
              </div>
            `;
          }
          const amt = Number(p.stock?.[l.id]) || 0;
          const has = amt > 0;
          const sec = has && !isFlatZone(l.id) ? getProductZoneSectionMeta(p, l.id) : null;
          const quickOpenBtn =
            l.id === "spizarnia" && canOpenOneFromPantryToFridge(p)
              ? `<button type="button" class="btn btn-sm btn-open-to-fridge" data-action="open-pantry-to-fridge" title="Przenieś 1 op. ze Spiżarni do Lodówki jako otwarte">🔓→❄️ Do Lodówki</button>`
              : "";
          return `
            <div class="search-loc-row ${has ? "" : "is-none"}">
              <span>${l.icon} ${l.label}${sec ? ` <span class="muted" style="font-size:0.78rem;">· ${escapeHtml(sec.name)}</span>` : ""}</span>
              <span class="search-loc-right">
                ${quickOpenBtn}
                ${has ? `<button type="button" class="qty-btn" data-action="adj-stock" data-loc="${l.id}" data-delta="${-step}" title="Odejmij">−</button>` : ""}
                <strong>${has ? formatStockValue(amt, p) : "brak"}</strong>
                <button type="button" class="qty-btn" data-action="adj-stock" data-loc="${l.id}" data-delta="${step}" title="Dodaj w tym miejscu">+</button>
              </span>
            </div>
          `;
        }).join("");

        return `
          <article class="product-card search-result-card" data-id="${p.id}">
            <div class="prod-top">
              <h3 class="prod-title">${escapeHtml(p.name)} ${p.isPreparedMeal ? `<span class="prepared-meal-badge">🍲 Gotowe danie</span>` : ""}</h3>
              <div style="display:flex; gap:4px;">
                <button type="button" class="btn btn-sm btn-ghost" data-action="add-to-shop" title="Dodaj na listę zakupów">🛒</button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="edit-product" title="Edytuj">✏️</button>
              </div>
            </div>
            <div class="search-loc-list">${rowsHtml}</div>
          </article>
        `;
      })
      .join("");
  }

  function renderPantry() {
    if (activeTab === "pantry") scheduleNavHistorySync();
    const summaryEl = document.getElementById("pantry-summary-line");
    const totalCount = state.products.length;
    const lowCount = state.products.filter((p) => (p.mode === "status" ? isStatusJarLow(p) : isProductLow(p))).length;
    const expCount = state.products.filter((p) => Boolean(getExpiryStatus(p)?.urgent)).length;
    if (summaryEl) {
      const parts = [`${totalCount} ${pluralizePl(totalCount, "produkt", "produkty", "produktów")}`];
      if (lowCount > 0) parts.push(`${lowCount} kończy się`);
      if (expCount > 0) parts.push(`${expCount} z krótkim terminem`);
      summaryEl.textContent = parts.join(" · ");
    }

    const prepBar = document.getElementById("pantry-prep-reminders");
    if (prepBar) {
      const todayIsoForPlan = getDateStrWithOffset(0);
      const activePlanItems = (state.mealPlan || []).filter(
        (m) => !m.done && getMealPlanItemDateStr(m) >= todayIsoForPlan
      );
      const planCount = activePlanItems.length;
      const notes = activePlanItems.filter((m) => m.prepNote && m.prepNote.trim() && !m.prepDone);
      const defrostList = getDefrostReminders();
      if (planCount === 0 && notes.length === 0 && defrostList.length === 0) {
        prepBar.classList.add("hidden");
        prepBar.innerHTML = "";
      } else {
        prepBar.classList.remove("hidden");
        const defrostHtml = renderDefrostRemindersHtml(defrostList);
        const planSummaryBtn =
          planCount > 0
            ? `<button type="button" class="prep-plan-jump" id="btn-pantry-jump-plan">📅 Zaplanowane posiłki (${planCount}) — Zobacz plan →</button>`
            : "";
        const notesHtml =
          notes.length > 0
            ? `<strong>🔔 Do zrobienia w kuchni:</strong>
               ${notes
                 .map((m) => {
                   const rec = m.recipeId ? state.recipes.find((r) => r.id === m.recipeId) : null;
                   const title = rec ? rec.name : m.customTitle || "Posiłek";
                   return `<span class="prep-reminder-pill">${escapeHtml(m.day)} (${escapeHtml(title)}): ${escapeHtml(
                     m.prepNote
                   )} <button type="button" class="prep-done-btn" data-prep-done="${escapeHtml(m.id)}">✓ Zrobione</button></span>`;
                 })
                 .join("")}`
            : "";
        prepBar.innerHTML = `${defrostHtml}${planSummaryBtn}${notesHtml}`;
      }
    }

    const listEl = document.getElementById("pantry-list");

    const q = normSimple(pantrySearch);

    // When searching by text, always search across the ENTIRE home regardless of active zone/scope filters!
    if (q) {
      destroyPantry3D();
      const matchCount = state.products.filter(
        (p) => normSimple(p.name).includes(q) || normSimple(p.category).includes(q)
      ).length;
      listEl.innerHTML = `
        <div class="pantry-search-direct-panel">
          <div class="pantry-search-direct-header">
            <strong>🔍 „${escapeHtml(pantrySearch.trim())}” — stan w całym domu (${matchCount})</strong>
            <button type="button" class="btn btn-sm btn-secondary" data-action="clear-pantry-search-3d">🧊 Wróć do Widoku 3D</button>
          </div>
          <div class="cards-grid">
            ${renderHomeStockSearchCardsHtml(pantrySearch)}
          </div>
        </div>
      `;
      return;
    }

    const filtered = state.products.filter((p) => {
      if (pantryScopeFilter === "food" && !isCategoryIncludedInRecipes(p.category)) return false;
      if (pantryScopeFilter === "nonfood" && isCategoryIncludedInRecipes(p.category)) return false;
      if (locationFilter === "all") return true;
      if (locationFilter === "opened") return Boolean(p.isOpened);
      if (locationFilter === "low") return p.mode === "status" ? isStatusJarLow(p) : isProductLow(p);
      if (locationFilter === "expiring") return Boolean(getExpiryStatus(p)?.urgent);
      if (p.mode === "status") {
        return (
          (p.location || "kuchnia") === locationFilter ||
          (locationFilter === "spizarnia" && (Number(p.pantrySpareCount) || 0) > 0)
        );
      }
      return (Number(p.stock?.[locationFilter]) || 0) > 0;
    });

    const isQuickAlertFilter =
      locationFilter === "opened" || locationFilter === "low" || locationFilter === "expiring";

    if (pantryGroupMode === "view3d" && isQuickAlertFilter && filtered.length === 0) {
      destroyPantry3D();
      const headingText =
        locationFilter === "opened"
          ? `🔓 Otwarte opakowania (0)`
          : locationFilter === "low"
          ? `⚠️ Kończy się (0)`
          : `⏰ Krótki termin (0)`;
      const emptyAlertMsg =
        locationFilter === "opened"
          ? "Brak otwartych opakowań w domu."
          : locationFilter === "low"
          ? "🎉 Nic się teraz nie kończy — wszystkie zapasy są uzupełnione!"
          : "🎉 Brak produktów z krótkim terminem ważności.";
      listEl.innerHTML = `
        <div class="pantry-search-direct-panel">
          <div class="pantry-search-direct-header">
            <strong>${headingText}</strong>
            <button type="button" class="btn btn-sm btn-secondary" data-action="clear-pantry-search-3d">← Ekran główny (Widok 3D)</button>
          </div>
          <div class="empty-state" style="display:flex; flex-direction:column; align-items:center; gap:12px;">
            <span>${emptyAlertMsg}</span>
            <button type="button" class="btn btn-primary" data-action="clear-pantry-search-3d">← Wróć do ekranu głównego (Widok 3D)</button>
          </div>
        </div>
      `;
      return;
    }

    if (filtered.length === 0 && pantryGroupMode !== "view3d") {
      destroyPantry3D();
      listEl.innerHTML = `
        <div class="empty-state" style="display:flex; flex-direction:column; align-items:center; gap:10px;">
          <span>Brak produktów pasujących do filtra.</span>
          <button type="button" class="btn btn-sm btn-secondary" data-action="clear-pantry-search-3d">← Wróć do ekranu głównego</button>
        </div>`;
      return;
    }

    const isGlobalPantryView =
      Boolean(pantrySearch.trim()) ||
      locationFilter === "opened" ||
      locationFilter === "low" ||
      locationFilter === "expiring";
    const effectiveZone = isGlobalPantryView ? null : active3DZone;

    const getRecipeCountForProduct = (prodId) =>
      state.recipes.filter((r) => (r.ingredients || []).some((i) => resolveIngredientProd(i)?.id === prodId)).length;

    function renderHouseholdProductRow(p, viewZone = "") {
      const spizAmt = Number(p.stock?.spizarnia) || 0;
      const lazAmt = Number(p.stock?.lazienka) || 0;
      let targetLoc = "spizarnia";
      if (viewZone === "lazienka" || viewZone === "spizarnia") {
        targetLoc = viewZone;
      } else if (lazAmt > 0 && spizAmt <= 0) {
        targetLoc = "lazienka";
      } else if (spizAmt <= 0 && lazAmt <= 0 && p.homeLocation === "lazienka") {
        targetLoc = "lazienka";
      }
      const qty = Number(p.stock?.[targetLoc]) || 0;
      const total = getTotalStock(p);
      const isZero = total <= 0;
      const onShopList = state.shoppingList.some(
        (s) => !s.checked && (s.productId === p.id || normSimple(s.name) === normSimple(p.name))
      );
      const otherLocHint =
        !viewZone && spizAmt > 0 && lazAmt > 0
          ? `<span class="muted" style="font-size:0.75rem;">(📦 ${formatNum(spizAmt)} · 🧺 ${formatNum(lazAmt)})</span>`
          : !viewZone
            ? `<span class="muted" style="font-size:0.75rem;">${targetLoc === "lazienka" ? "🧺 Łazienka" : "📦 Spiżarnia"}</span>`
            : "";

      return `
        <div class="household-item-row product-card-ref ${isZero ? "is-out" : ""}" data-id="${p.id}">
          <div class="household-item-info">
            <strong class="household-item-name">${escapeHtml(p.name)}</strong>
            ${otherLocHint}
            ${isZero ? `<span class="alert-pill danger">Brak</span>` : ""}
            ${onShopList ? `<span class="household-on-shop-pill" title="Produkt jest już na liście zakupów">🛒 na liście</span>` : ""}
          </div>
          <div class="household-item-actions">
            <div class="loc-qty-controls">
              <button type="button" class="qty-btn" data-action="adj-stock" data-loc="${targetLoc}" data-delta="-1" ${qty <= 0 ? "disabled" : ""} title="Odejmij 1 szt.">−</button>
              <strong class="household-qty-val ${qty <= 0 ? "is-zero" : ""}">${formatNum(qty)} ${escapeHtml(p.unit || "szt.")}</strong>
              <button type="button" class="qty-btn" data-action="adj-stock" data-loc="${targetLoc}" data-delta="1" title="Dodaj 1 szt.">+</button>
            </div>
            <button type="button" class="btn btn-sm ${isZero && !onShopList ? "btn-primary" : "btn-ghost"} household-shop-btn" data-action="add-to-shop" title="Dopisz na zakupy">${isZero && !onShopList ? "+ 🛒" : "🛒"}</button>
            <button type="button" class="btn btn-sm btn-ghost household-edit-btn" data-action="edit-product" title="Edytuj lub usuń">✏️</button>
          </div>
        </div>
      `;
    }

    const renderProductCard = (p) => {
        if (p.category === "Chemia") {
          return renderHouseholdProductRow(p, effectiveZone || "");
        }
        const low = isProductLow(p);
        const out = isProductOut(p);
        const cardClass = out ? "is-out" : low ? "is-low" : "";
        const recCount = getRecipeCountForProduct(p.id);
        const recBtnHtml =
          recCount > 0
            ? `<button class="btn btn-sm btn-ghost" data-action="find-recipes" title="Pokaż przepisy z tym produktem">🍳 Przepisy (${recCount})</button>`
            : "";

        const prodImgSrc = getProductImageSrc(p);
        const prodThumbHtml = prodImgSrc
          ? `<img src="${prodImgSrc}" alt="${escapeHtml(p.name)}" class="prod-thumb" data-action="zoom-prod-img" />`
          : "";

        const renderShelfPill = (locId, inline = false) => {
          if (isFlatZone(locId)) return "";
          const sec = getProductZoneSectionMeta(p, locId);
          const cls = inline ? "prod-shelf-pill prod-shelf-pill-inline" : "prod-shelf-pill";
          return `<button type="button" class="${cls}" data-action="quick-pick-shelf" data-loc="${escapeHtml(locId)}" title="Zmień półkę / szafkę jednym kliknięciem">${escapeHtml(sec.icon || "🗄️")} ${escapeHtml(sec.name)} ▾</button>`;
        };

        if (p.mode === "status") {
          return renderSpiceJarRow(p, effectiveZone || p.location || "kuchnia");
        }

        const total = getTotalStock(p);
        const step = getStepForUnit(p.unit);
        const expInfo = getExpiryStatus(p);
        let statusBadge = "";
        if (out) statusBadge = `<span class="alert-pill danger">Brak</span>`;
        else if (low) statusBadge = `<span class="alert-pill warn">Kończy się</span>`;
        const expBadge = expInfo ? `<span class="alert-pill ${expInfo.cls}">${expInfo.label}</span>` : "";
        let openedBadge = "";
        if (p.isOpened) {
          const openParts = [];
          if (p.openedRemaining > 0 && p.openedUnit) {
            if (p.unit === "szt." && !(p.packageAmount > 0) && p.openedRemaining === 1 && p.openedUnit === "szt.") {
              openParts.push("zaczęte");
            } else {
              openParts.push(`zostało ${formatNum(p.openedRemaining)} ${p.openedUnit}`);
            }
          } else if (p.openedFraction) {
            const fracLabel =
              p.openedFraction === 0.75
                ? "¾"
                : p.openedFraction === 0.5
                ? "½"
                : p.openedFraction === 0.25
                ? "¼"
                : p.openedFraction === 1
                ? "zaczęte"
                : `${Math.round(p.openedFraction * 100)}%`;
            openParts.push(p.openedFraction === 1 ? fracLabel : `~${fracLabel}`);
          }
          if (p.openedDate) openParts.push(`od ${p.openedDate}`);
          openedBadge = `<span class="alert-pill opened">🔓 Otwarte${openParts.length ? ` (${escapeHtml(openParts.join(" · "))})` : ""}</span>`;
        }

        const preparedBadgesHtml = p.isPreparedMeal
          ? `<span class="prepared-meal-badge">🍲 Gotowe danie</span>${p.isKetoMeal ? ` <span class="tag-pill tag-keto">🥑 Keto</span>` : ""}`
          : "";
        const preparedMacrosLine = p.isPreparedMeal ? formatPreparedMacrosLine(p) : "";
        const preparedMacrosHtml = preparedMacrosLine
          ? `<div class="prepared-meal-macros-line">${escapeHtml(preparedMacrosLine)}</div>`
          : "";

        const canOpenToFridge = canOpenOneFromPantryToFridge(p);
        const openToFridgeBtnHtml = canOpenToFridge
          ? `<button class="btn btn-sm btn-open-to-fridge" data-action="open-pantry-to-fridge" title="Odejmij 1 op. ze Spiżarni i przenieś do Lodówki ze znacznikiem 🔓 Otwarte">🫙 Otwórz ${p.unit === "szt." ? "1 szt." : "1 op."} do Lodówki</button>`
          : "";

        const hasFridgeMeal = p.isPreparedMeal && (Number(p.stock?.lodowka) || 0) > 0;
        const hasFrozenMeal = p.isPreparedMeal && (Number(p.stock?.zamrazarka) || 0) > 0;
        const hasSourceRec =
          p.isPreparedMeal && p.sourceRecipeId && state.recipes.some((r) => r.id === p.sourceRecipeId);
        const preparedActionsHtml = p.isPreparedMeal
          ? [
              hasFridgeMeal
                ? `<button class="btn btn-sm btn-primary" data-action="eat-prepared-portion" data-loc="lodowka">🍽️ Zjedz 1 porcję</button>`
                : "",
              hasFrozenMeal
                ? `<button class="btn btn-sm btn-open-to-fridge" data-action="thaw-prepared-portion" title="Przenieś 1 porcję z Zamrażarki do Lodówki">❄️ Rozmroź 1 porcję</button>`
                : "",
              !hasFridgeMeal && hasFrozenMeal
                ? `<button class="btn btn-sm btn-secondary" data-action="eat-prepared-portion" data-loc="zamrazarka">🍽️ Zjedz 1 porcję</button>`
                : "",
              hasSourceRec
                ? `<button class="btn btn-sm btn-ghost" data-action="open-source-recipe">📖 Przepis</button>`
                : ""
            ]
              .filter(Boolean)
              .join("")
          : "";

        const nonEmptyLocs = LOCATIONS.filter((l) => (Number(p.stock?.[l.id]) || 0) > 0);
        const locRowsHtml =
          nonEmptyLocs.length > 0
            ? nonEmptyLocs
                .map((l) => {
                  const val = Number(p.stock[l.id]);
                  return `
                    <div class="loc-row">
                      <div class="loc-row-left">
                        <span>${l.icon}</span>
                        <span>${l.label}</span>
                        ${!effectiveZone ? renderShelfPill(l.id, true) : ""}
                      </div>
                      <div class="loc-qty-controls">
                        <button class="qty-btn" data-action="adj-stock" data-loc="${l.id}" data-delta="${-step}" title="Odejmij">−</button>
                        <strong>${formatStockValue(val, p)}</strong>
                        <button class="qty-btn" data-action="adj-stock" data-loc="${l.id}" data-delta="${step}" title="Dodaj">+</button>
                      </div>
                    </div>
                  `;
                })
                .join("")
            : `<div class="loc-row">
                <span class="muted">Brak w żadnym miejscu</span>
                <button class="btn btn-sm btn-secondary" data-action="adj-stock" data-loc="spizarnia" data-delta="${step}">+ ${formatNum(step)} ${p.unit} do Spiżarni</button>
              </div>`;

        const expDetailsHtml =
          expInfo && (expInfo.entries.length > 1 || expInfo.entries.some((e) => e.note || e.location))
            ? `<div class="expiry-chips-list">
                ${expInfo.entries
                  .map((e) => {
                    const locObj = LOCATIONS.find((l) => l.id === e.location);
                    const metaParts = [e.note, locObj ? `${locObj.icon} ${locObj.label}` : ""].filter(Boolean).join(" · ");
                    return `<span class="expiry-chip">📅 ${escapeHtml(e.date)}${metaParts ? ` (${escapeHtml(metaParts)})` : ""}</span>`;
                  })
                  .join("")}
              </div>`
            : "";

        return `
          <article class="product-card ${cardClass}" data-id="${p.id}">
            <div class="prod-top">
              <div class="prod-title-wrap">
                ${prodThumbHtml}
                <h3 class="prod-title">${escapeHtml(p.name)}</h3>
              </div>
              <button class="btn btn-sm btn-ghost" data-action="edit-product" title="Edytuj">✏️</button>
            </div>
            <div class="prod-total-line">
              Łącznie: <strong>${formatStockValue(total, p)}</strong> ${effectiveZone ? renderShelfPill(effectiveZone, true) : ""} ${preparedBadgesHtml} ${statusBadge} ${expBadge} ${openedBadge}
            </div>
            ${preparedMacrosHtml}
            ${expDetailsHtml}
            <div class="loc-breakdown">${locRowsHtml}</div>
            <div class="prod-actions">
              ${preparedActionsHtml}
              ${openToFridgeBtnHtml}
              ${!p.isPreparedMeal && (isCategoryIncludedInRecipes(p.category) || p.isOpened) ? `<button class="btn btn-sm btn-ghost" data-action="open-package" title="Oznacz zaczęte opakowanie (¾, ½, ¼ lub g/ml)">${p.isOpened ? "🔓 Zaczęte" : "🔓 Otwórz"}</button>` : ""}
              <button class="btn btn-sm btn-ghost" data-action="transfer">🔁 Przenieś</button>
              ${recBtnHtml}
              ${!p.isPreparedMeal ? `<button class="btn btn-sm btn-ghost" data-action="add-to-shop">🛒 Zakupy</button>` : ""}
            </div>
          </article>
        `;
    };

    function renderSpiceJarRow(p, viewZone = "kuchnia") {
      const jarLoc = p.location || "kuchnia";
      const spare = Math.max(0, Math.round(Number(p.pantrySpareCount) || 0));
      const jarLow = p.status === "low";
      const jarOut = p.status === "out";
      const stateCls = jarOut ? "is-jar-out" : jarLow ? "is-jar-low" : "is-jar-ok";

      // View inside Spiżarnia when this spice's main jar is in Kuchnia and Spiżarnia holds spare sachets
      if (viewZone === "spizarnia" && jarLoc !== "spizarnia") {
        const jarBadge = STATUS_META[p.status]?.label || "🟢 Mam";
        return `
          <div class="spice-jar-row product-card-ref is-spare-view" data-id="${p.id}">
            <div class="spice-jar-main">
              <div class="spice-jar-title-group">
                <span class="spice-jar-icon">📦</span>
                <div>
                  <strong class="spice-jar-name">${escapeHtml(p.name)}</strong>
                  <div class="spice-jar-sub">Zapas do pojemnika w Kuchni (${jarBadge})</div>
                </div>
              </div>
              <button type="button" class="btn btn-sm btn-ghost" data-action="edit-product" title="Edytuj">✏️</button>
            </div>
            <div class="spice-jar-bottom">
              <span class="spice-spare-ctrl">
                <span>📦 Torebki:</span>
                <button type="button" class="qty-btn" data-action="adj-spice-spare" data-delta="-1" title="Odejmij torebkę">−</button>
                <strong>${spare} op.</strong>
                <button type="button" class="qty-btn" data-action="adj-spice-spare" data-delta="1" title="Dodaj torebkę">+</button>
              </span>
              <button type="button" class="btn btn-sm btn-primary spice-refill-btn" data-action="refill-spice-from-spare" title="Przesyp 1 torebkę ze Spiżarni do pojemnika w Kuchni">
                🔄 Dosyp do Kuchni
              </button>
            </div>
          </div>
        `;
      }

      const showRefillBtn = spare > 0 && (jarLow || jarOut);
      const showShopBtn = spare === 0 && (jarLow || jarOut);
      const secMeta = getProductZoneSectionMeta(p, jarLoc);
      const showShelfPill = !(effectiveZone === "kuchnia" && secMeta.id === "cab_przyprawy");
      const shelfPillHtml = showShelfPill
        ? `<button type="button" class="prod-shelf-pill prod-shelf-pill-inline" data-action="quick-pick-shelf" data-loc="${escapeHtml(jarLoc)}" title="Zmień szafkę">${escapeHtml(secMeta.icon || "🧂")} ${escapeHtml(secMeta.name)} ▾</button>`
        : "";
      const spiceGrpMeta = resolveProductSpiceGroup(p);
      const spiceGroupPillHtml = `<button type="button" class="prod-shelf-pill prod-shelf-pill-inline spice-move-group-pill" data-action="quick-pick-spice-group" title="Zmień dział przyprawy (teraz: ${escapeHtml(spiceGrpMeta.groupName)})">${escapeHtml(spiceGrpMeta.icon || "🧂")} Dział ▾</button>`;

      return `
        <div class="spice-jar-row product-card-ref ${stateCls}" data-id="${p.id}">
          <div class="spice-jar-main">
            <div class="spice-jar-title-group">
              <span class="spice-jar-icon">🧂</span>
              <strong class="spice-jar-name">${escapeHtml(p.name)}</strong>
              ${spare > 0 ? `<span class="spice-spare-badge" title="Zapasowe torebki w Spiżarni">📦 +${spare} w Spiżarni</span>` : ""}
              ${shelfPillHtml}
            </div>
            <div class="spice-jar-top-actions">
              ${spiceGroupPillHtml}
              <button type="button" class="btn btn-sm btn-ghost spice-edit-btn" data-action="edit-product" title="Edytuj przyprawę">✏️</button>
            </div>
          </div>
          <div class="spice-jar-bottom">
            <div class="spice-status-seg" role="group" aria-label="Stan w pojemniku">
              <button type="button" class="status-pill-btn ${p.status === "ok" ? "active-ok" : ""}" data-action="set-status" data-status="ok">🟢 Mam</button>
              <button type="button" class="status-pill-btn ${p.status === "low" ? "active-low" : ""}" data-action="set-status" data-status="low">🟡 Kończy się</button>
              <button type="button" class="status-pill-btn ${p.status === "out" ? "active-out" : ""}" data-action="set-status" data-status="out">🔴 Brak</button>
            </div>
            <div class="spice-jar-tools">
              ${
                showRefillBtn
                  ? `<button type="button" class="btn btn-sm btn-primary spice-refill-btn" data-action="refill-spice-from-spare" title="Odejmij 1 op. ze Spiżarni i ustaw pojemnik jako 🟢 Mam">🔄 Dosyp ze Spiżarni</button>`
                  : ""
              }
              ${
                showShopBtn
                  ? `<button type="button" class="btn btn-sm btn-secondary spice-shop-btn" data-action="add-to-shop">🛒 Na zakupy</button>`
                  : ""
              }
              <span class="spice-spare-ctrl" title="Zamknięte torebki na zapas w Spiżarni">
                <span>📦 Zapas:</span>
                <button type="button" class="qty-btn" data-action="adj-spice-spare" data-delta="-1" ${spare <= 0 ? "disabled" : ""} title="Mniej w Spiżarni">−</button>
                <strong>${spare}</strong>
                <button type="button" class="qty-btn" data-action="adj-spice-spare" data-delta="1" title="Dodaj zapasową torebkę w Spiżarni">+</button>
              </span>
            </div>
          </div>
        </div>
      `;
    }

    const isSpiceItem = (p) => Boolean(p && (p.mode === "status" || p.category === "Przyprawy"));

    const sortMixedItemsWithSpiceOrder = (items) => {
      const list = [...(items || [])];
      const spicePositions = [];
      const spices = [];
      list.forEach((item, idx) => {
        if (isSpiceItem(item)) {
          spicePositions.push(idx);
          spices.push(item);
        }
      });
      if (spices.length <= 1) return list;
      spices.sort(compareSpicesByRackOrder);
      spicePositions.forEach((pos, i) => {
        list[pos] = spices[i];
      });
      return list;
    };

    const renderGroupedSpiceShelfHtml = (items, renderItemFn, keyPrefix = "spice", viewZone = "kuchnia") => {
      const includeEmptyCustom = viewZone === "kuchnia";
      const groups = groupSpicesByRackOrder(items, { includeEmptyCustom });
      return `
        <div class="spice-shelf-groups">
          ${groups
            .map((grp) => {
              const collapseKey = `${keyPrefix}:${grp.key}`;
              const isExpanded = expandedKitchenGroups.has(collapseKey);
              const grpIcon = grp.icon || SPICE_GROUP_ICONS[grp.group] || "🧂";
              const isSpareView = viewZone === "spizarnia";
              const outCnt = isSpareView
                ? 0
                : grp.items.filter((p) => p.mode === "status" && p.status === "out").length;
              const lowCnt = isSpareView
                ? 0
                : grp.items.filter((p) => p.mode === "status" && p.status === "low").length;
              const alertsHtml = [
                outCnt > 0
                  ? `<span class="spice-group-alert is-out" title="Brak w pojemniku: ${outCnt}">🔴 ${outCnt}</span>`
                  : "",
                lowCnt > 0
                  ? `<span class="spice-group-alert is-low" title="Kończy się w pojemniku: ${lowCnt}">🟡 ${lowCnt}</span>`
                  : ""
              ]
                .filter(Boolean)
                .join("");
              const editBtnHtml = `<button type="button" class="spice-group-edit-btn" data-action="edit-spice-group" data-group-id="${escapeHtml(
                grp.key
              )}" title="Edytuj lub usuń dział przypraw">✏️</button>`;
              const emptyCls = grp.items.length === 0 ? "is-empty-group" : "";
              const bodyInnerHtml =
                grp.items.length > 0
                  ? grp.items.map(renderItemFn).join("")
                  : `<div class="spice-empty-group-box">
                      <span class="muted">Ten dział jest jeszcze pusty — dodaj tu nową przyprawę albo przenieś istniejącą przyciskiem <strong>Dział ▾</strong> na słoiczku.</span>
                      <button type="button" class="btn btn-sm btn-secondary" data-action="add-prod-to-loc" data-loc="kuchnia" data-cab-id="cab_przyprawy" data-spice-group="${escapeHtml(grp.key)}">+ Dodaj przyprawę do tego działu</button>
                    </div>`;

              return `
                <section class="spice-shelf-group collapsible-section ${emptyCls} ${isExpanded ? "" : "is-collapsed"}" data-drag-item="1" data-drag-scope="spice-groups" data-drag-key="${escapeHtml(grp.key)}">
                  <div role="button" tabindex="0" class="spice-shelf-group-header" data-action="toggle-default-collapsed" data-collapse-key="${escapeHtml(collapseKey)}" aria-expanded="${isExpanded ? "true" : "false"}">
                    <span class="spice-shelf-group-left">
                      <span class="collapse-chevron">▾</span>
                      <span class="spice-group-icon">${escapeHtml(grpIcon)}</span>
                      <span class="spice-rack-group-title">${escapeHtml(grp.group)}</span>
                    </span>
                    <span class="spice-shelf-group-right">
                      ${alertsHtml}
                      <span class="spice-shelf-group-count">${grp.items.length}</span>
                      ${editBtnHtml}
                      <span class="direct-drag-grip" title="Chwyć i przeciągnij, aby zmienić kolejność działu">⠿</span>
                    </span>
                  </div>
                  <div class="spice-jar-shelf collapsible-body">
                    ${bodyInnerHtml}
                  </div>
                </section>
              `;
            })
            .join("")}
        </div>
      `;
    };

    const renderCompactProductRow = (p) => {
      if (p.category === "Chemia") {
        return renderHouseholdProductRow(p, effectiveZone || "");
      }
      if (p.mode === "status") {
        return renderSpiceJarRow(p, effectiveZone || p.location || "kuchnia");
      }
      const low = isProductLow(p);
      const out = isProductOut(p);
      const rowCls = out ? "is-out" : low ? "is-low" : "";
      const step = getStepForUnit(p.unit);
      const expInfo = getExpiryStatus(p);
      const expBadge = expInfo ? `<span class="alert-pill ${expInfo.cls}">${expInfo.label}</span>` : "";
      const locsToShow = LOCATIONS.some((l) => l.id === locationFilter)
        ? LOCATIONS.filter((l) => l.id === locationFilter)
        : LOCATIONS.filter((l) => (Number(p.stock?.[l.id]) || 0) > 0);
      const compactPillLoc = effectiveZone || (locsToShow.length === 1 ? locsToShow[0].id : null);
      const shelfPillCompact =
        compactPillLoc && !isFlatZone(compactPillLoc)
          ? `<button type="button" class="prod-shelf-pill prod-shelf-pill-inline" data-action="quick-pick-shelf" data-loc="${escapeHtml(compactPillLoc)}" title="Zmień półkę">${escapeHtml(getProductZoneSectionMeta(p, compactPillLoc).icon || "🗄️")} ${escapeHtml(getProductZoneSectionMeta(p, compactPillLoc).name)} ▾</button>`
          : "";
      const ctrlHtml =
        locsToShow.length > 0
          ? locsToShow
              .map(
                (l) => `
                  <div class="loc-qty-controls">
                    <span class="muted">${l.icon}</span>
                    <button class="qty-btn" data-action="adj-stock" data-loc="${l.id}" data-delta="${-step}">−</button>
                    <strong>${formatStockValue(Number(p.stock?.[l.id]) || 0, p)}</strong>
                    <button class="qty-btn" data-action="adj-stock" data-loc="${l.id}" data-delta="${step}">+</button>
                  </div>
                `
              )
              .join("")
          : `<button class="btn btn-sm btn-secondary" data-action="adj-stock" data-loc="${getPreferredLocation(p)}" data-delta="${step}">+ ${formatNum(step)} ${p.unit}</button>`;

      const showCompactOpenToFridge =
        canOpenOneFromPantryToFridge(p) && (!effectiveZone || effectiveZone === "spizarnia");
      const compactOpenBtn = showCompactOpenToFridge
        ? `<button type="button" class="btn btn-sm btn-open-to-fridge" data-action="open-pantry-to-fridge" title="Otwórz 1 op. ze Spiżarni do Lodówki">🔓→❄️ Do Lodówki</button>`
        : "";

      return `
        <div class="compact-pantry-row product-card-ref ${rowCls}" data-id="${p.id}">
          <div class="compact-pantry-name">
            ${escapeHtml(p.name)} <span class="muted">(${formatStockValue(getTotalStock(p), p)})</span> ${p.isPreparedMeal ? `<span class="prepared-meal-badge">🍲</span>` : ""} ${shelfPillCompact} ${expBadge}
          </div>
          <div class="compact-pantry-controls">
            ${compactOpenBtn}
            ${ctrlHtml}
            <button class="btn btn-sm btn-ghost" data-action="edit-product" title="Edytuj">✏️</button>
          </div>
        </div>
      `;
    };

    if (pantryGroupMode === "view3d") {
      if (locationFilter === "opened" || locationFilter === "low" || locationFilter === "expiring") {
        destroyPantry3D();
        const headingText =
          locationFilter === "opened"
            ? `🔓 Otwarte opakowania (${filtered.length})`
            : locationFilter === "low"
            ? `⚠️ Kończy się (${filtered.length})`
            : `⏰ Krótki termin (${filtered.length})`;
        listEl.innerHTML = `
          <div class="pantry-search-direct-panel">
            <div class="pantry-search-direct-header">
              <strong>${headingText}</strong>
              <div style="display:flex; gap:6px; align-items:center;">
                <button type="button" class="btn btn-sm btn-ghost scene3d-close-btn" data-action="toggle-pantry-compact" title="Przełącz widok: Karty / Zwarta lista">${pantryCompactView ? "▦ Karty" : "☰ Lista"}</button>
                <button type="button" class="btn btn-sm btn-secondary" data-action="clear-pantry-search-3d">← Ekran główny (Widok 3D)</button>
              </div>
            </div>
            <div class="${pantryCompactView ? "compact-pantry-list" : "cards-grid"}">
              ${filtered.map(pantryCompactView ? renderCompactProductRow : renderProductCard).join("")}
            </div>
          </div>
        `;
        return;
      }

      const zoneStats = {};
      const zoneItemsMap = {};
      LOCATIONS.forEach((loc) => {
        const items = filtered.filter((p) => {
          if (p.mode === "status") {
            if ((p.location || "kuchnia") === loc.id) return true;
            if (loc.id === "spizarnia" && (Number(p.pantrySpareCount) || 0) > 0) return true;
            return false;
          }
          if (p.category === "Chemia") {
            const locAmt = Number(p.stock?.[loc.id]) || 0;
            if (locAmt > 0) return true;
            if (getTotalStock(p) <= 0 && (p.homeLocation || "spizarnia") === loc.id) return true;
            return false;
          }
          return (Number(p.stock?.[loc.id]) || 0) > 0;
        });
        zoneItemsMap[loc.id] = items;
        zoneStats[loc.id] = {
          count: items.filter((p) => (p.category === "Chemia" ? getTotalStock(p) > 0 : true)).length,
          opened: items.filter((p) => p.isOpened).length,
          low: items.filter((p) =>
            p.mode === "status"
              ? (p.location || "kuchnia") === loc.id && isStatusJarLow(p)
              : p.category === "Chemia"
                ? getTotalStock(p) <= 0
                : isProductLow(p)
          ).length,
          expiring: items.filter((p) => Boolean(getExpiryStatus(p)?.urgent)).length
        };
      });

      let trayHtml = "";
      if (active3DZone) {
        const locMeta = LOCATIONS.find((l) => l.id === active3DZone);
        const allZoneItems = zoneItemsMap[active3DZone] || [];
        const sections = getZoneSections(active3DZone);
        activeZoneShelf[active3DZone] = "all";
        const zItems = sortMixedItemsWithSpiceOrder(allZoneItems);

        const locGenitiveMap = {
          lodowka: "Lodówki",
          kuchnia: "Kuchni",
          spizarnia: "Spiżarni",
          zamrazarka: "Zamrażarki",
          lazienka: "Łazienki",
          apteczka: "Apteczki"
        };
        const locGenitive = locGenitiveMap[active3DZone] || locMeta?.label || active3DZone;
        const addBtnLabel = active3DZone === "kuchnia" ? "+ Nowa szafka" : "+ Nowy dział / półka";
        const addHereLabel = `+ Dodaj produkt do ${locGenitive}`;

        const sectionOrderIdx = new Map(sections.map((s, idx) => [s.id, idx]));
        const sortRegularZoneItems = (arr) =>
          [...arr].sort((a, b) => {
            const sa = sectionOrderIdx.get(resolveProductZoneSectionId(a, active3DZone)) ?? 999;
            const sb = sectionOrderIdx.get(resolveProductZoneSectionId(b, active3DZone)) ?? 999;
            if (sa !== sb) return sa - sb;
            const aZero = a.category === "Chemia" && getTotalStock(a) <= 0 ? 1 : 0;
            const bZero = b.category === "Chemia" && getTotalStock(b) <= 0 ? 1 : 0;
            if (aZero !== bZero) return aZero - bZero;
            return String(a.name || "").localeCompare(String(b.name || ""), "pl", { sensitivity: "base" });
          });

        const renderZoneItem = pantryCompactView ? renderCompactProductRow : renderProductCard;
        const listContainerCls = pantryCompactView ? "compact-pantry-list" : "cards-grid";

        const renderCollapsibleZoneSectionHtml = (sec, items, zoneId) => {
          const collapseKey = `kcab:${zoneId}:${sec.id}`;
          const isExpanded = expandedKitchenGroups.has(collapseKey);
          const emptyCls = items.length === 0 ? "is-empty-group" : "";
          const expCnt = items.filter((p) => p.mode !== "status" && Boolean(getExpiryStatus(p)?.urgent)).length;
          const outChemCnt = items.filter((p) => p.category === "Chemia" && getTotalStock(p) <= 0).length;
          const lowCnt = items.filter((p) =>
            p.mode === "status"
              ? (p.location || "kuchnia") === zoneId && isStatusJarLow(p)
              : p.category !== "Chemia" && isProductLow(p)
          ).length;
          const openCnt = items.filter((p) => Boolean(p.isOpened)).length;
          const alertsHtml = [
            outChemCnt > 0 ? `<span class="spice-group-alert is-out" title="Brak w zapasie: ${outChemCnt}">🔴 ${outChemCnt}</span>` : "",
            expCnt > 0 ? `<span class="spice-group-alert is-out" title="Krótki termin: ${expCnt}">⏰ ${expCnt}</span>` : "",
            lowCnt > 0 ? `<span class="spice-group-alert is-low" title="Kończy się: ${lowCnt}">⚠️ ${lowCnt}</span>` : "",
            openCnt > 0 ? `<span class="spice-group-alert is-open" title="Otwarte: ${openCnt}">🔓 ${openCnt}</span>` : ""
          ]
            .filter(Boolean)
            .join("");

          const addAttrs =
            zoneId === "kuchnia"
              ? `data-loc="kuchnia" data-cab-id="${escapeHtml(sec.id)}"`
              : `data-loc="${escapeHtml(zoneId)}" data-shelf-id="${escapeHtml(sec.id)}"`;

          const bodyInnerHtml =
            items.length > 0
              ? `${items.map(renderZoneItem).join("")}`
              : `<div class="spice-empty-group-box">
                  <span class="muted">Ten dział jest pusty — dodaj tu nowy produkt albo przenieś istniejący plakietką półki na karcie.</span>
                  <button type="button" class="btn btn-sm btn-secondary" data-action="add-prod-to-loc" ${addAttrs}>+ Dodaj produkt do „${escapeHtml(sec.name)}”</button>
                </div>`;

          return `
            <section class="spice-shelf-group collapsible-section ${emptyCls} ${isExpanded ? "" : "is-collapsed"}" data-drag-item="1" data-drag-scope="zone-sections:${escapeHtml(zoneId)}" data-drag-key="${escapeHtml(sec.id)}">
              <div role="button" tabindex="0" class="spice-shelf-group-header" data-action="toggle-default-collapsed" data-collapse-key="${escapeHtml(collapseKey)}" aria-expanded="${isExpanded ? "true" : "false"}">
                <span class="spice-shelf-group-left">
                  <span class="collapse-chevron">▾</span>
                  <span class="spice-group-icon">${escapeHtml(sec.icon || "🗄️")}</span>
                  <span class="spice-rack-group-title">${escapeHtml(sec.name)}</span>
                </span>
                <span class="spice-shelf-group-right">
                  ${alertsHtml}
                  <span class="spice-shelf-group-count">${items.length}</span>
                  <button type="button" class="spice-group-edit-btn" data-action="edit-zone-section" data-loc="${escapeHtml(zoneId)}" data-sec-id="${escapeHtml(sec.id)}" title="Edytuj lub usuń ten dział / szafkę">✏️</button>
                  <span class="direct-drag-grip" title="Chwyć i przeciągnij, aby zmienić kolejność">⠿</span>
                </span>
              </div>
              <div class="${items.length > 0 ? listContainerCls : "spice-jar-shelf"} collapsible-body">
                ${bodyInnerHtml}
              </div>
            </section>
          `;
        };

        let trayBody = "";
        let showInnerViewToggle = false;

        if (active3DZone === "kuchnia") {
          const spiceCab = sections.find((s) => s.id === "cab_przyprawy");
          const isKitchenSpiceEntry = (p) =>
            Boolean(spiceCab) &&
            (isSpiceItem(p) ||
              Boolean(p.spiceGroup) ||
              resolveProductZoneSectionId(p, "kuchnia") === "cab_przyprawy");
          const kitchenSpiceItems = zItems.filter(isKitchenSpiceEntry);
          const otherKitchenItems = sortRegularZoneItems(zItems.filter((p) => !isKitchenSpiceEntry(p)));
          const otherCabinets = sections.filter((s) => s.id !== "cab_przyprawy");
          showInnerViewToggle = otherKitchenItems.length > 0 || kitchenSpiceItems.some((p) => p.mode === "quantity");

          const spiceHeaderHtml = spiceCab
            ? `
              <div class="kitchen-review-section">
                <div class="kitchen-review-section-head">
                  <span class="kitchen-review-section-label" style="display:inline-flex; align-items:center; gap:6px;">
                    <span>${escapeHtml(spiceCab.icon || "🧂")} ${escapeHtml(spiceCab.name)} (${kitchenSpiceItems.length})</span>
                    <button type="button" class="spice-group-edit-btn" data-action="edit-zone-section" data-loc="kuchnia" data-sec-id="cab_przyprawy" title="Zmień nazwę lub ikonę sekcji Przyprawy">✏️</button>
                  </span>
                  <button type="button" class="btn btn-sm btn-ghost spice-add-group-inline-btn" data-action="open-new-spice-group">+ Dział przypraw</button>
                </div>
                ${renderGroupedSpiceShelfHtml(kitchenSpiceItems, renderZoneItem, "spice:kuchnia", "kuchnia")}
              </div>
            `
            : "";

          const otherCabinetsHtml =
            otherCabinets.length > 0
              ? `
              <div class="kitchen-review-section" style="margin-top:12px;">
                <div class="kitchen-review-section-head">
                  <span class="kitchen-review-section-label">🥣 Szafki w Kuchni (${otherKitchenItems.length})</span>
                  <button type="button" class="btn btn-sm btn-ghost spice-add-group-inline-btn" data-action="open-new-zone-section" data-loc="kuchnia">+ Szafka</button>
                </div>
                <div class="spice-shelf-groups">
                  ${otherCabinets
                    .map((sec) => {
                      const secItems = otherKitchenItems.filter((p) => resolveProductZoneSectionId(p, "kuchnia") === sec.id);
                      return renderCollapsibleZoneSectionHtml(sec, secItems, "kuchnia");
                    })
                    .join("")}
                </div>
              </div>
            `
              : "";

          trayBody = `${spiceHeaderHtml}${otherCabinetsHtml}`;
        } else if (isFlatZone(active3DZone)) {
          const sortedFlat = [...zItems].sort((a, b) => {
            const aZero = a.category === "Chemia" && getTotalStock(a) <= 0 ? 1 : 0;
            const bZero = b.category === "Chemia" && getTotalStock(b) <= 0 ? 1 : 0;
            if (aZero !== bZero) return aZero - bZero;
            return String(a.name || "").localeCompare(String(b.name || ""), "pl", { sensitivity: "base" });
          });
          showInnerViewToggle = sortedFlat.some((p) => p.mode !== "status");
          const emptyHint =
            active3DZone === "lazienka"
              ? "Brak zapisanych zapasów w Łazience — dodaj tu kapsułki do prania, kosmetyki, papier toaletowy lub środki czystości."
              : "Apteczka jest pusta — dodaj tu leki, witaminy lub opatrunki wraz z datą ważności.";
          trayBody =
            sortedFlat.length > 0
              ? `<div class="${listContainerCls}">${sortedFlat.map(renderZoneItem).join("")}</div>`
              : `<div class="spice-empty-group-box" style="margin-top:8px;">
                  <span class="muted">${emptyHint}</span>
                </div>`;
        } else {
          const sortedAll = sortRegularZoneItems(zItems);
          showInnerViewToggle = sortedAll.some((p) => p.mode !== "status");
          trayBody = `
            <div class="spice-shelf-groups">
              ${sections
                .map((sec) => {
                  const secItems = sortedAll.filter((p) => resolveProductZoneSectionId(p, active3DZone) === sec.id);
                  return renderCollapsibleZoneSectionHtml(sec, secItems, active3DZone);
                })
                .join("")}
            </div>
          `;
        }

        const topActionBtnsHtml =
          active3DZone === "kuchnia"
            ? `
              <div class="spice-cabinet-cta-row">
                <button type="button" class="btn btn-primary" data-action="add-prod-to-loc" data-loc="kuchnia">${escapeHtml(addHereLabel)}</button>
                <button type="button" class="btn btn-secondary" data-action="open-spice-rack">🧂 Szybki Przyprawnik</button>
                <button type="button" class="btn btn-secondary" data-action="add-prod-to-loc" data-loc="kuchnia" data-cab-id="cab_przyprawy">+ Jedna przyprawa</button>
              </div>
            `
            : isFlatZone(active3DZone)
            ? `
              <div class="spice-cabinet-cta-row">
                <button type="button" class="btn btn-primary" data-action="add-prod-to-loc" data-loc="${escapeHtml(active3DZone)}">${escapeHtml(addHereLabel)}</button>
              </div>
            `
            : `
              <div class="spice-cabinet-cta-row">
                <button type="button" class="btn btn-primary" data-action="add-prod-to-loc" data-loc="${escapeHtml(active3DZone)}">${escapeHtml(addHereLabel)}</button>
                <button type="button" class="btn btn-secondary" data-action="open-new-zone-section" data-loc="${escapeHtml(active3DZone)}">${addBtnLabel}</button>
              </div>
            `;

        trayHtml = `
          <div class="shelf-open-tray scene3d-open-tray" id="scene3d-open-tray">
            <div class="shelf-tray-header">
              <div class="shelf-tray-title">
                <span>${locMeta?.icon || "📦"}</span>
                <span>${escapeHtml(locMeta?.label || active3DZone)}</span>
                <span class="muted" style="font-weight:500; font-size:0.86rem;">(${zItems.length})</span>
              </div>
              <div style="display:flex; align-items:center; gap:6px;">
                ${
                  showInnerViewToggle
                    ? `<button type="button" class="btn btn-sm btn-ghost scene3d-close-btn" data-action="toggle-pantry-compact" title="Przełącz wygląd produktów: duże Karty lub zwarta Lista">${
                        pantryCompactView ? "▦ Karty" : "☰ Lista"
                      }</button>`
                    : ""
                }
                <button type="button" class="btn btn-sm btn-ghost scene3d-close-btn" data-action="close-3d-tray" title="Zamknij widok strefy">Zamknij ✕</button>
              </div>
            </div>
            ${topActionBtnsHtml}
            ${trayBody}
          </div>
        `;
      } else {
        trayHtml = `<div class="muted" style="text-align:center; font-size:0.85rem; padding:4px 0;">👆 Kliknij <strong>Apteczkę, Lodówkę, Zamrażarkę, Kuchnię, Łazienkę lub Spiżarnię</strong> na ilustracji 3D, aby zajrzeć do środka.</div>`;
      }

      const existingStage = document.getElementById("pantry-3d-stage");
      if (existingStage && pantry3DInstance) {
        const trayEl = document.getElementById("pantry-3d-tray-wrap");
        if (trayEl) trayEl.innerHTML = trayHtml;
        pantry3DInstance.updateStats(zoneStats);
        pantry3DInstance.setActiveZone(active3DZone, false);
      } else {
        destroyPantry3D();
        listEl.innerHTML = `
          <div class="scene3d-shell" id="pantry-3d-shell">
            <div class="scene3d-stage" id="pantry-3d-stage"></div>
            <div id="pantry-3d-tray-wrap">${trayHtml}</div>
          </div>
        `;
        const stageEl = document.getElementById("pantry-3d-stage");
        pantry3DInstance = new Pantry3DScene(stageEl, {
          initialZone: active3DZone,
          zoneStats,
          onSelectZone: (zoneKey) => {
            expandedKitchenGroups.clear();
            active3DZone = active3DZone === zoneKey ? null : zoneKey;
            pantry3DInstance?.setActiveZone(active3DZone, true);
            renderPantry();
            if (active3DZone) {
              setTimeout(() => {
                document.getElementById("scene3d-open-tray")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
              }, 80);
            }
          }
        });
        pantry3DInstance.init();
      }
      return;
    }

    destroyPantry3D();

    if (pantryGroupMode === "shelves") {
      const shelves = state.shelves || [];
      const validShelfIds = new Set(shelves.map((s) => s.id));
      const unassigned = filtered.filter((p) => !p.shelfId || !validShelfIds.has(p.shelfId));

      const allDrawers = [
        ...shelves.map((sh) => ({
          id: sh.id,
          icon: sh.icon || "🗄️",
          name: sh.name,
          location: sh.location || "",
          isCustom: true,
          items: filtered.filter((p) => p.shelfId === sh.id)
        })),
        ...(unassigned.length > 0
          ? [
              {
                id: "__unassigned__",
                icon: "📦",
                name: "Bez przypisanej półki",
                location: "",
                isCustom: false,
                items: unassigned
              }
            ]
          : [])
      ];

      if (activeOpenShelfId && !allDrawers.some((d) => d.id === activeOpenShelfId)) {
        activeOpenShelfId = null;
      }

      const tilesHtml = allDrawers
        .map((dr) => {
          const isOpen = activeOpenShelfId === dr.id;
          const locObj = LOCATIONS.find((l) => l.id === dr.location);
          const lowCnt = dr.items.filter(isProductLow).length;
          const expCnt = dr.items.filter((p) => Boolean(getExpiryStatus(p)?.urgent)).length;
          const openCnt = dr.items.filter((p) => Boolean(p.isOpened)).length;
          const previewNames = dr.items.slice(0, 3).map((p) => p.name).join(", ");
          const dots = [
            locObj ? `<span class="shelf-dot-pill">${locObj.icon} ${locObj.label}</span>` : "",
            expCnt > 0 ? `<span class="shelf-dot-pill danger">⏰ ${expCnt}</span>` : "",
            lowCnt > 0 ? `<span class="shelf-dot-pill warn">⚠️ ${lowCnt}</span>` : "",
            openCnt > 0 ? `<span class="shelf-dot-pill opened">🔓 ${openCnt}</span>` : ""
          ]
            .filter(Boolean)
            .join("");

          return `
            <button type="button" class="shelf-tile ${isOpen ? "is-open" : ""}" data-action="select-shelf-tile" data-shelf-id="${escapeHtml(dr.id)}" ${
              dr.isCustom ? `data-drag-item="1" data-drag-scope="pantry-shelves" data-drag-key="${escapeHtml(dr.id)}"` : ""
            }>
              ${dr.isCustom ? `<span class="direct-drag-grip" title="Chwyć i przeciągnij, aby zmienić kolejność półki">⠿</span>` : ""}
              <div class="shelf-tile-handle"></div>
              <div class="shelf-tile-top">
                <span class="shelf-tile-icon">${escapeHtml(dr.icon)}</span>
                <span class="shelf-tile-count">${dr.items.length}</span>
              </div>
              <div class="shelf-tile-name">${escapeHtml(dr.name)}</div>
              <div class="shelf-tile-preview">${previewNames ? escapeHtml(previewNames) : "Pusta szuflada"}</div>
              ${dots ? `<div class="shelf-tile-dots">${dots}</div>` : ""}
            </button>
          `;
        })
        .join("");

      const addTileHtml = `
        <button type="button" class="shelf-tile shelf-tile-add" data-action="open-new-shelf">
          <span style="font-size:1.5rem; line-height:1;">＋</span>
          <span style="font-weight:700; font-size:0.86rem;">Nowa półka / szuflada</span>
        </button>
      `;

      let openTrayHtml = "";
      if (activeOpenShelfId) {
        const dr = allDrawers.find((d) => d.id === activeOpenShelfId);
        if (dr) {
          const locObj = LOCATIONS.find((l) => l.id === dr.location);
          const locPill = locObj ? `<span class="drawer-meta-pill">${locObj.icon} ${locObj.label}</span>` : "";
          const isAllSpicesDrawer = dr.items.length > 0 && dr.items.every(isSpiceItem);
          const renderDrawerItem = pantryCompactView ? renderCompactProductRow : renderProductCard;
          const trayBody =
            dr.items.length > 0
              ? isAllSpicesDrawer
                ? renderGroupedSpiceShelfHtml(dr.items, renderDrawerItem)
                : `<div class="${pantryCompactView ? "compact-pantry-list" : "cards-grid"}">
                    ${sortMixedItemsWithSpiceOrder(dr.items).map(renderDrawerItem).join("")}
                  </div>`
              : `<div class="muted" style="font-size:0.88rem; padding:10px 2px;">Ta szuflada jest jeszcze pusta — kliknij „+ Dodaj produkt”, aby włożyć pierwszy produkt.</div>`;
          openTrayHtml = `
            <div class="shelf-open-tray" id="shelf-open-tray">
              <div class="shelf-tray-header">
                <div class="shelf-tray-title">
                  <span>${escapeHtml(dr.icon)}</span>
                  <span>${escapeHtml(dr.name)}</span>
                  <span class="muted" style="font-weight:500; font-size:0.86rem;">(${dr.items.length})</span>
                  ${locPill}
                </div>
                <div class="drawer-header-actions">
                  ${
                    dr.isCustom
                      ? `<button type="button" class="btn btn-sm btn-primary" data-action="add-prod-to-shelf" data-shelf-id="${escapeHtml(dr.id)}">+ Dodaj produkt</button>
                         <button type="button" class="btn btn-sm btn-secondary" data-action="edit-shelf" data-shelf-id="${escapeHtml(dr.id)}" title="Edytuj półkę">✏️</button>`
                      : ""
                  }
                  <button type="button" class="icon-btn" data-action="close-shelf-tray" title="Wsuń szufladę">✕</button>
                </div>
              </div>
              ${trayBody}
            </div>
          `;
        }
      } else if (allDrawers.length > 0) {
        openTrayHtml = `<div class="muted" style="text-align:center; font-size:0.85rem; padding:4px 0;">👆 Kliknij dowolną szufladę powyżej, aby ją wysunąć i zobaczyć zawartość.</div>`;
      }

      listEl.innerHTML = `<div class="shelf-cabinet-grid">${tilesHtml}${addTileHtml}</div>${openTrayHtml}`;
      return;
    }

    const allCats = getOrderedPantryCategories();
    const knownKeys = new Set(allCats.map((c) => c.key));
    const groupsHtml = allCats.map((cat) => {
      const items = filtered.filter((p) =>
        cat.key === "Inne" ? !knownKeys.has(p.category) || p.category === "Inne" : p.category === cat.key
      );
      if (items.length === 0) return "";
      const secKey = `pantry:${cat.key}`;
      const collapsed = isSectionCollapsed(secKey);
      const nonFoodBadge =
        cat.includeInRecipes === false ? `<span class="alert-pill nonfood">poza przepisami</span>` : "";
      const renderCatItem = pantryCompactView ? renderCompactProductRow : renderProductCard;
      const isSpiceCategory = cat.key === "Przyprawy";
      const catBodyHtml = isSpiceCategory
        ? renderGroupedSpiceShelfHtml(items, renderCatItem)
        : sortMixedItemsWithSpiceOrder(items).map(renderCatItem).join("");
      const catBodyCls = isSpiceCategory
        ? "collapsible-body"
        : `collapsible-body ${pantryCompactView ? "compact-pantry-list" : "cards-grid"}`;
      return `
        <div class="pantry-group drawer-section collapsible-section ${collapsed ? "is-collapsed" : ""}" data-collapse-key="${escapeHtml(secKey)}" data-drag-item="1" data-drag-scope="pantry-cats" data-drag-key="${escapeHtml(cat.key)}">
          <div class="drawer-handle-bar"></div>
          <div class="drawer-header" data-action="toggle-collapse" data-collapse-key="${escapeHtml(secKey)}">
            <span class="collapsible-title-left"><span class="collapse-chevron">▾</span> ${escapeHtml(cat.icon)} ${escapeHtml(cat.key)} (${items.length}) ${nonFoodBadge}</span>
            <span class="direct-drag-grip" title="Chwyć i przeciągnij, aby zmienić kolejność">⠿</span>
          </div>
          <div class="${catBodyCls}">
            ${catBodyHtml}
          </div>
        </div>
      `;
    }).join("");

    listEl.innerHTML = groupsHtml;
  }

  function getTargetPortions(recipe) {
    return recipePortionsMap[recipe.id] || recipe.portions || 1;
  }

  function renderFamilyFilters() {
    const sel = document.getElementById("family-filter-select");
    if (!sel) return;
    sel.innerHTML = [
      `<option value="all" ${memberFilter === "all" ? "selected" : ""}>🎲 Wszystkie (zwykłe + Keto)</option>`,
      `<option value="diet_standard" ${memberFilter === "diet_standard" ? "selected" : ""}>🍽️ Zwykłe / Klasyczne (bez Keto)</option>`,
      `<option value="diet_keto" ${memberFilter === "diet_keto" ? "selected" : ""}>🥑 Tylko Keto</option>`,
      `<option value="diet_shared" ${memberFilter === "diet_shared" ? "selected" : ""}>🤝 Wspólny posiłek (Keto + dodatek)</option>`,
      ...(state.familyMembers || []).map((m) => {
        const icon = isChildMember(m) ? "👶" : "👤";
        const ageStr = m.age !== null && m.age !== "" ? ` (${m.age} l.)` : "";
        const ketoStr = m.diet === "keto" && !isChildMember(m) ? " 🥑 (tylko Keto)" : " 🍽️ (wszystko)";
        return `<option value="${m.id}" ${memberFilter === m.id ? "selected" : ""}>${icon} ${escapeHtml(m.name)}${ageStr}${ketoStr}</option>`;
      })
    ].join("");
  }

  let calendarWeekOffset = 0;
  let calendarExpanded = true;

  function renderMealPlan() {
    const todayStr = getDateStrWithOffset(0);
    const weekDays = getWeekDays(calendarWeekOffset);
    const weekDatesSet = new Set(weekDays.map((d) => d.dateStr));
    const weekItems = (state.mealPlan || []).filter((item) => weekDatesSet.has(getMealPlanItemDateStr(item)));

    // Update top subnav count pill even if another sub-tab is active (only remaining today/future meals)
    const thisWeekDays = calendarWeekOffset === 0 ? weekDays : getWeekDays(0);
    const thisWeekSet = new Set(thisWeekDays.map((d) => d.dateStr));
    const thisWeekCount = (state.mealPlan || []).filter((item) => {
      const dStr = getMealPlanItemDateStr(item);
      return thisWeekSet.has(dStr) && !item.done && dStr >= todayStr;
    }).length;
    const planCountPill = document.getElementById("recipes-plan-count-pill");
    if (planCountPill) {
      planCountPill.textContent = String(thisWeekCount);
      planCountPill.classList.toggle("hidden", thisWeekCount === 0);
    }

    const box = document.getElementById("meal-plan-box");
    if (!box) return;
    box.classList.remove("hidden");

    const activeWeekItems = weekItems.filter((item) => !item.done && getMealPlanItemDateStr(item) >= todayStr);
    const weekHasRecipes = activeWeekItems.some((item) => Boolean(item.recipeId));
    const combinedMissing = evaluateMealPlan(activeWeekItems);
    const rangeLabel = `${weekDays[0].shortDate} – ${weekDays[6].shortDate}`;
    const plannedCount = weekItems.length;
    const doneInWeekCount = weekItems.filter((item) => Boolean(item.done)).length;

    const shopBtnHtml = weekHasRecipes
      ? `<button type="button" class="btn ${combinedMissing.length > 0 ? "btn-primary" : "btn-secondary"}" id="btn-plan-to-shop">
          ${combinedMissing.length > 0 ? `🛒 Wyślij braki na Zakupy (${combinedMissing.length})` : "✅ Masz składniki na ten tydzień"}
        </button>`
      : `<button type="button" class="btn btn-secondary" id="btn-plan-to-shop" disabled title="Zaplanuj nadchodzący przepis z bazy, aby policzyć braki">🛒 Braki z planu (0)</button>`;

    const slotOrder = { sniadanie: 0, obiad: 1, przekaska: 2, kolacja: 3 };
    const getSlotMeta = (slotId) => MEAL_SLOTS.find((s) => s.id === slotId) || MEAL_SLOTS[1];

    const daysHtml = weekDays
      .map((dayObj) => {
        const dayItems = weekItems
          .filter((item) => getMealPlanItemDateStr(item) === dayObj.dateStr)
          .sort((a, b) => (slotOrder[a.slot || "obiad"] ?? 1) - (slotOrder[b.slot || "obiad"] ?? 1));
        const itemsHtml =
          dayItems.length === 0
            ? `<div class="plan-day-empty muted">Brak zaplanowanych posiłków</div>`
            : dayItems
                .map((item) => {
                  const rec = item.recipeId ? state.recipes.find((r) => r.id === item.recipeId) : null;
                  const isIdea = !item.recipeId;
                  const hasDraft =
                    isIdea &&
                    item.draftRecipe &&
                    Array.isArray(item.draftRecipe.ingredients) &&
                    item.draftRecipe.ingredients.length > 0;
                  const isDone = Boolean(item.done);
                  const title = isIdea
                    ? hasDraft
                      ? item.draftRecipe.name || item.customTitle || "Podgląd przepisu"
                      : item.customTitle || "Pomysł na posiłek"
                    : rec
                      ? rec.name
                      : "Usunięty przepis";
                  const slotMeta = getSlotMeta(item.slot || "obiad");
                  const icon = !isIdea ? "📖" : hasDraft ? "👁️" : "💡";
                  const doneHtml = isDone ? `<span class="calendar-done-badge">✓ Zrobione</span>` : "";
                  const whoHtml = item.memberName ? `<span>👤 ${escapeHtml(item.memberName)}</span>` : "";
                  const noteHtml =
                    item.prepNote && !isDone ? `<span class="plan-note-badge">🔔 ${escapeHtml(item.prepNote)}</span>` : "";
                  const convertBtn = isIdea
                    ? !isDone
                      ? `<button type="button" class="link-mini-btn" data-action="cal-to-recipe" data-plan-id="${item.id}" title="${hasDraft ? "Otwórz zapamiętany podgląd przepisu" : "Zobacz podgląd przepisu przed zapisem"}">${hasDraft ? "👁️ Podgląd przepisu" : "👁️ Podgląd przepisu (AI)"}</button>`
                      : ""
                    : `<span class="plan-open-hint">Otwórz →</span>`;
                  return `
                    <div class="calendar-meal-item ${isIdea ? "is-idea" : "is-recipe"} ${hasDraft ? "has-draft" : ""} ${isDone ? "is-done" : ""}" data-plan-id="${item.id}" data-rec-id="${item.recipeId || ""}">
                      <div class="calendar-meal-slot-row">
                        <span class="calendar-slot-tag">${slotMeta.icon} ${slotMeta.label}</span>
                        <div class="calendar-item-btns">
                          <button type="button" class="plan-chip-edit" data-action="edit-plan" data-plan-id="${item.id}" title="Edytuj posiłek">✏️</button>
                          <button type="button" class="plan-chip-remove" data-action="remove-plan" data-plan-id="${item.id}" title="Usuń z planu">✕</button>
                        </div>
                      </div>
                      <div class="calendar-meal-top">
                        <button type="button" class="calendar-meal-check ${isDone ? "is-checked" : ""}" data-action="toggle-plan-done" data-plan-id="${item.id}" title="${isDone ? "Cofnij wykreślenie posiłku" : "Oznacz posiłek jako zrobiony"}" aria-pressed="${isDone ? "true" : "false"}">${isDone ? "✓" : ""}</button>
                        <span class="calendar-meal-name">${icon} ${escapeHtml(title)}</span>
                      </div>
                      ${doneHtml || whoHtml || noteHtml || convertBtn ? `<div class="calendar-meal-meta">${doneHtml}${whoHtml}${noteHtml}${convertBtn}</div>` : ""}
                    </div>
                  `;
                })
                .join("");

        return `
          <div class="calendar-day-card ${dayObj.isToday ? "is-today" : ""} ${dayObj.isPast ? "is-past" : ""}">
            <div class="calendar-day-top">
              <div class="calendar-day-title">
                <span class="calendar-day-name-text">
                  <strong>${dayObj.fullName}</strong>
                  <span class="muted" style="font-weight:500">${dayObj.shortDate}</span>
                </span>
                ${dayObj.isToday ? `<span class="calendar-today-dot">Dziś</span>` : ""}
                ${dayObj.isPast ? `<span class="calendar-past-dot">Minął</span>` : ""}
              </div>
              <button type="button" class="calendar-add-btn" data-action="cal-add-day" data-date="${dayObj.dateStr}" title="Zaplanuj posiłek na ${dayObj.fullName}">+ Dodaj posiłek</button>
            </div>
            <div class="calendar-day-meals">${itemsHtml}</div>
          </div>
        `;
      })
      .join("");

    const defrostPlanHtml = renderDefrostRemindersHtml(getDefrostReminders());
    const doneSummarySuffix =
      doneInWeekCount > 0
        ? ` · ✅ ${doneInWeekCount} ${pluralizePl(doneInWeekCount, "zrobiony", "zrobione", "zrobionych")}`
        : "";

    box.innerHTML = `
      <div class="plan-dedicated-shell">
        <div class="plan-top-bar">
          <div class="plan-week-switcher">
            <button type="button" class="btn btn-sm btn-secondary" id="btn-cal-prev" title="Poprzedni tydzień">◀</button>
            <div class="plan-week-title">
              <strong>${calendarWeekOffset === 0 ? "Ten tydzień" : calendarWeekOffset === 1 ? "Przyszły tydzień" : "Wybrany tydzień"}</strong>
              <span class="muted">${rangeLabel} · ${plannedCount} ${pluralizePl(plannedCount, "posiłek", "posiłki", "posiłków")}${doneSummarySuffix}</span>
            </div>
            <button type="button" class="btn btn-sm btn-secondary" id="btn-cal-next" title="Następny tydzień">▶</button>
            ${calendarWeekOffset !== 0 ? `<button type="button" class="btn btn-sm btn-secondary" id="btn-cal-today">Wróć do dziś</button>` : ""}
          </div>
          <div class="plan-main-actions">
            <button type="button" class="btn btn-primary" id="btn-open-meal-menu">✨ Uzupełnij plan z AI</button>
            ${shopBtnHtml}
          </div>
        </div>
        ${defrostPlanHtml}
        <div class="calendar-grid plan-dedicated-grid">${daysHtml}</div>
      </div>
    `;
  }

  function syncDecideCookedFridgeSelection() {
    const items = getCookedFridgeItemsForDecide();
    if (items.length === 0) {
      decideUseCooked = false;
    }
    return items;
  }

  function getVibeMetaForSlot(slotId, vibeId) {
    const list = MEAL_SLOT_VIBES[slotId] || [];
    return list.find((v) => v.id === vibeId) || null;
  }

  function getActiveDecideDaySlotIds() {
    return decideDayIncludeSnack
      ? ["sniadanie", "obiad", "kolacja", "przekaska"]
      : ["sniadanie", "obiad", "kolacja"];
  }

  function getAllowedMissingCountForSource(src) {
    if (src === "home") return 0;
    if (src === "mixed") return 2;
    return Infinity;
  }

  function scoreRecipeForDaySlot(rec, evalRes) {
    let score = 100 - Math.min(20, evalRes.missingCount) * 14 - Math.min(10, evalRes.warnCount) * 3;
    let priorityHits = 0;
    const priorityNames = [];
    (evalRes.details || []).forEach((d) => {
      const p = d.prod;
      if (!p || d.status === "out") return;
      const urgent = Boolean(p.isOpened || getExpiryStatus(p)?.urgent);
      if (urgent) {
        priorityHits++;
        if (!priorityNames.includes(p.name)) priorityNames.push(p.name);
      }
    });
    score += priorityHits * 12;
    if (rec.favorite) score += 4;
    // Gentle jitter among close candidates so rerolling gives fresh combinations
    score += Math.random() * 9;
    return { score, priorityNames };
  }

  function getCandidateRecipesForDaySlot(slotId, { enforceStockLimit = true, excludeIds = new Set() } = {}) {
    const maxMissing = enforceStockLimit ? getAllowedMissingCountForSource(decideIngredientSource) : Infinity;
    const candidates = [];
    (state.recipes || []).forEach((r) => {
      if (!r || excludeIds.has(r.id)) return;
      if (!doesRecipeFitDecideSlot(r, slotId)) return;
      if (!doesRecipeMatchAudience(r, decideAudience)) return;
      const evalRes = evaluateRecipe(r);
      if (evalRes.missingCount > maxMissing) return;
      const { score, priorityNames } = scoreRecipeForDaySlot(r, evalRes);
      candidates.push({ recipe: r, evalRes, score, priorityNames });
    });
    candidates.sort((a, b) => b.score - a.score);
    return candidates;
  }

  function collectDecideDayMissingShoppingItems() {
    if (!decideDayPlan?.slots) return [];
    const slotIds = getActiveDecideDaySlotIds();
    const byKey = new Map();
    slotIds.forEach((slotId) => {
      const entry = decideDayPlan.slots[slotId];
      if (!entry) return;
      if (entry.kind === "recipe" && entry.recipeId) {
        const rec = state.recipes.find((r) => r.id === entry.recipeId);
        if (!rec) return;
        const ev = evaluateRecipe(rec);
        (ev.details || []).forEach((d) => {
          if (d.status !== "out" && !(d.missingAmount > 0)) return;
          const name = d.displayName || getIngredientName(d.ing);
          const key = normSimple(name);
          if (!key) return;
          const isSt = d.ing.mode === "status" || d.ing.unit === "status" || d.prod?.mode === "status";
          const addAmt = isSt ? 1 : Number(d.missingAmount || d.scaledAmount) || 1;
          const unit = isSt ? "status" : d.ing.unit || d.prod?.unit || "szt.";
          const cat = d.prod?.category || d.ing.category || guessCategoryByName(name);
          if (!byKey.has(key)) {
            byKey.set(key, { name, amount: addAmt, unit, category: cat, prod: d.prod || null });
          } else {
            const prev = byKey.get(key);
            if (!isSt && prev.unit === unit) {
              prev.amount = Number((prev.amount + addAmt).toFixed(2));
            }
          }
        });
      } else if (entry.kind === "ai" && entry.draftRecipe) {
        const draftStored = buildStoredRecipeFromAiObject(entry.draftRecipe);
        const ev = evaluateRecipe(draftStored);
        (ev.details || []).forEach((d) => {
          if (d.status !== "out" && !(d.missingAmount > 0)) return;
          const name = d.displayName || getIngredientName(d.ing);
          const key = normSimple(name);
          if (!key) return;
          const isSt = d.ing.mode === "status" || d.ing.unit === "status" || d.prod?.mode === "status";
          const addAmt = isSt ? 1 : Number(d.missingAmount || d.scaledAmount) || 1;
          const unit = isSt ? "status" : d.ing.unit || d.prod?.unit || "szt.";
          const cat = d.prod?.category || d.ing.category || guessCategoryByName(name);
          if (!byKey.has(key)) {
            byKey.set(key, { name, amount: addAmt, unit, category: cat, prod: d.prod || null });
          } else {
            const prev = byKey.get(key);
            if (!isSt && prev.unit === unit) {
              prev.amount = Number((prev.amount + addAmt).toFixed(2));
            }
          }
        });
      } else if (entry.kind === "ai" && entry.idea) {
        const st = evaluateIdeaIngredientsLive(entry.idea);
        (st.missingList || []).forEach((rawName) => {
          const name = String(rawName || "").trim();
          const key = normSimple(name);
          if (!key || byKey.has(key)) return;
          const matched = findMatchingProduct(name);
          const cat = matched?.category || guessCategoryByName(name);
          const isSt = matched?.mode === "status" || cat === "Przyprawy";
          byKey.set(key, {
            name: matched ? matched.name : name,
            amount: isSt ? 1 : matched?.minThreshold || 1,
            unit: isSt ? "status" : matched?.unit || "szt.",
            category: cat,
            prod: matched || null
          });
        });
      }
    });
    return [...byKey.values()];
  }

  function renderDecideFullDayResultHtml() {
    if (!decideDayPlan?.slots) return "";
    const slotIds = getActiveDecideDaySlotIds();
    if (!decideDayTargetDate || !/^\d{4}-\d{2}-\d{2}$/.test(decideDayTargetDate)) {
      decideDayTargetDate = getDateStrWithOffset(0);
    }
    const todayIso = getDateStrWithOffset(0);
    const tomorrowIso = getDateStrWithOffset(1);
    const missingShopItems = collectDecideDayMissingShoppingItems();
    let readySlotsCount = 0;

    const cardsHtml = slotIds
      .map((slotId) => {
        const slotMeta = MEAL_SLOTS.find((s) => s.id === slotId) || MEAL_SLOTS[1];
        const entry = decideDayPlan.slots[slotId] || { kind: "empty" };
        const allSlotRecipes = (state.recipes || []).filter((r) => r && doesRecipeFitDecideSlot(r, slotId));
        const strictCandidates = getCandidateRecipesForDaySlot(slotId, { enforceStockLimit: true });

        if (entry.kind === "recipe" && entry.recipeId) {
          const rec = state.recipes.find((r) => r.id === entry.recipeId);
          if (rec) {
            readySlotsCount++;
            const evalRes = evaluateRecipe(rec);
            const isKeto = (rec.tags || []).includes("keto");
            const { priorityNames } = scoreRecipeForDaySlot(rec, evalRes);
            const missingNames = (evalRes.details || [])
              .filter((d) => d.status === "out" || d.missingAmount > 0)
              .map((d) => d.displayName);
            const cleanedSide = decideAudience === "diet_shared" ? cleanClassicSideNote(rec.kidsSideNote) : "";
            const statusBadge =
              evalRes.missingCount === 0
                ? `<span class="alert-pill ok">✅ Masz wszystko</span>`
                : `<span class="alert-pill warn">🛒 Brakuje: ${evalRes.missingCount}</span>`;

            const pickerOptions = [
              `<option value="">📋 Wybierz inny Twój przepis (${allSlotRecipes.length})...</option>`,
              ...allSlotRecipes.map((r) => {
                const ev = evaluateRecipe(r);
                const missTag = ev.missingCount === 0 ? "✅ " : `🛒 (${ev.missingCount} br.) `;
                return `<option value="${escapeHtml(r.id)}" ${r.id === rec.id ? "selected" : ""}>${missTag}${escapeHtml(r.name)}</option>`;
              })
            ].join("");

            return `
              <div class="decide-day-slot-card">
                <div class="decide-day-slot-top">
                  <div class="decide-day-slot-label">
                    <span>${slotMeta.icon} ${escapeHtml(slotMeta.label)}</span>
                    <span class="decide-day-source-pill">📖 Twój przepis</span>
                  </div>
                  ${statusBadge}
                </div>
                <h4 class="decide-day-meal-title">${escapeHtml(rec.name)}</h4>
                <div class="ai-idea-meta">
                  ${rec.prepTime ? `<span class="tag-pill">⏱️ ${escapeHtml(String(rec.prepTime))} min</span>` : ""}
                  ${isKeto ? `<span class="tag-pill tag-keto">🥑 Keto</span>` : `<span class="tag-pill tag-classic">🍽️ Klasyczne</span>`}
                </div>
                ${
                  priorityNames.length > 0
                    ? `<div class="ai-idea-priority">⏰ Zużywa: <strong>${escapeHtml(priorityNames.join(", "))}</strong></div>`
                    : ""
                }
                ${
                  missingNames.length > 0
                    ? `<div class="ai-idea-missing muted">🛒 Do dokupienia: ${escapeHtml(missingNames.join(", "))}</div>`
                    : ""
                }
                ${
                  cleanedSide
                    ? `<div class="ai-idea-kids">🥖 Dodatek klasyczny: ${escapeHtml(cleanedSide)}</div>`
                    : ""
                }
                <div class="decide-day-slot-actions">
                  <button type="button" class="btn btn-sm btn-primary" data-decide-open="${escapeHtml(rec.id)}">📖 Otwórz przepis</button>
                  ${
                    strictCandidates.length > 1
                      ? `<button type="button" class="btn btn-sm btn-secondary" data-decide-day-reroll-own="${slotId}" ${decideDayLoading ? "disabled" : ""}>🔄 Inny z moich</button>`
                      : ""
                  }
                  <button type="button" class="btn btn-sm btn-ghost" data-decide-day-ai-slot="${slotId}" ${decideDayLoading ? "disabled" : ""}>✨ Zmień na pomysł AI</button>
                  ${
                    allSlotRecipes.length > 1
                      ? `<select class="decide-day-picker-select" data-decide-day-pick="${slotId}" aria-label="Wybierz przepis na ${escapeHtml(slotMeta.label)}">${pickerOptions}</select>`
                      : ""
                  }
                </div>
              </div>
            `;
          }
        }

        if (entry.kind === "ai" && entry.idea) {
          readySlotsCount++;
          const idea = entry.idea;
          const st = evaluateIdeaIngredientsLive(idea);
          const statusBadge =
            st.missingList.length === 0
              ? `<span class="alert-pill ok">✅ Masz wszystko</span>`
              : `<span class="alert-pill warn">🛒 Brakuje: ${st.missingList.length}</span>`;
          const usesPriority = Array.isArray(idea.usesPriority) ? idea.usesPriority.filter(Boolean) : [];
          const cleanedSide = decideAudience === "diet_shared" ? cleanClassicSideNote(idea.kidsSideNote) : "";
          const ingChipsHtml = st.haveList
            .slice(0, 6)
            .map((nm) => `<span class="ai-idea-ing-ok">✓ ${escapeHtml(nm)}</span>`)
            .join("");
          const pickerHtml =
            allSlotRecipes.length > 0
              ? `<select class="decide-day-picker-select" data-decide-day-pick="${slotId}" aria-label="Wybierz Twój przepis na ${escapeHtml(slotMeta.label)}">
                  <option value="">📖 Lub wybierz z Twoich (${allSlotRecipes.length})...</option>
                  ${allSlotRecipes
                    .map((r) => {
                      const ev = evaluateRecipe(r);
                      const missTag = ev.missingCount === 0 ? "✅ " : `🛒 (${ev.missingCount} br.) `;
                      return `<option value="${escapeHtml(r.id)}">${missTag}${escapeHtml(r.name)}</option>`;
                    })
                    .join("")}
                </select>`
              : "";

          return `
            <div class="decide-day-slot-card is-ai-slot">
              <div class="decide-day-slot-top">
                <div class="decide-day-slot-label">
                  <span>${slotMeta.icon} ${escapeHtml(slotMeta.label)}</span>
                  <span class="decide-day-source-pill is-ai">${entry.draftRecipe ? "👁️ Podgląd gotowy" : "✨ Dopowiedziane przez AI"}</span>
                </div>
                ${statusBadge}
              </div>
              <h4 class="decide-day-meal-title">${escapeHtml(idea.title || "Propozycja AI")}</h4>
              <div class="ai-idea-meta">
                ${idea.styleTag ? `<span class="ai-idea-style">${escapeHtml(idea.styleTag)}</span>` : ""}
                ${idea.prepTime ? `<span class="tag-pill">⏱️ ${escapeHtml(String(idea.prepTime))} min</span>` : ""}
                ${
                  idea.isKeto
                    ? `<span class="tag-pill tag-keto">🥑 Keto${idea.estimatedCarbs !== undefined && idea.estimatedCarbs !== null ? ` ~${formatNum(idea.estimatedCarbs)}g W` : ""}</span>`
                    : `<span class="tag-pill tag-classic">🍽️ Klasyczne</span>`
                }
              </div>
              ${idea.pitch ? `<p class="ai-idea-pitch">${escapeHtml(idea.pitch)}</p>` : ""}
              ${
                usesPriority.length > 0
                  ? `<div class="ai-idea-priority">⏰ Zużywa: <strong>${escapeHtml(usesPriority.join(", "))}</strong></div>`
                  : ""
              }
              ${ingChipsHtml ? `<div class="ai-idea-ings">${ingChipsHtml}</div>` : ""}
              ${
                st.missingList.length > 0
                  ? `<div class="ai-idea-missing muted">🛒 Do dokupienia: ${escapeHtml(st.missingList.join(", "))}</div>`
                  : ""
              }
              ${
                cleanedSide
                  ? `<div class="ai-idea-kids">🥖 Dodatek klasyczny: ${escapeHtml(cleanedSide)}</div>`
                  : ""
              }
              <div class="decide-day-slot-actions">
                <button type="button" class="btn btn-sm btn-primary" data-decide-day-expand-ai="${slotId}" ${decideDayLoading ? "disabled" : ""}>${entry.draftRecipe ? "👁️ Podgląd (gotowy)" : "👁️ Podgląd przepisu"}</button>
                <button type="button" class="btn btn-sm btn-secondary" data-decide-day-ai-slot="${slotId}" ${decideDayLoading ? "disabled" : ""}>🔄 Inny pomysł AI</button>
                ${pickerHtml}
              </div>
            </div>
          `;
        }

        const fallbackPickerHtml =
          allSlotRecipes.length > 0
            ? `<select class="decide-day-picker-select" data-decide-day-pick="${slotId}" aria-label="Wybierz przepis na ${escapeHtml(slotMeta.label)}">
                <option value="">📖 Wybierz Twój przepis z większą liczbą braków (${allSlotRecipes.length})...</option>
                ${allSlotRecipes
                  .map((r) => {
                    const ev = evaluateRecipe(r);
                    return `<option value="${escapeHtml(r.id)}">🛒 (${ev.missingCount} br.) ${escapeHtml(r.name)}</option>`;
                  })
                  .join("")}
              </select>`
            : "";

        return `
          <div class="decide-day-slot-card">
            <div class="decide-day-slot-top">
              <div class="decide-day-slot-label">
                <span>${slotMeta.icon} ${escapeHtml(slotMeta.label)}</span>
              </div>
            </div>
            <p class="muted" style="margin:0; font-size:0.84rem;">Brak pasującego przepisu w Twojej bazie na tę porę dnia.</p>
            <div class="decide-day-slot-actions">
              <button type="button" class="btn btn-sm btn-primary" data-decide-day-ai-slot="${slotId}" ${decideDayLoading ? "disabled" : ""}>✨ Dopowiedz z AI</button>
              ${fallbackPickerHtml}
            </div>
          </div>
        `;
      })
      .join("");

    return `
      <div class="decide-day-plan-wrap">
        <div class="decide-day-summary-bar">
          <div class="decide-day-target-row">
            <span class="decide-equip-label" style="margin:0;">📅 Na kiedy:</span>
            <button type="button" class="chip ${decideDayTargetDate === todayIso ? "active" : ""}" data-decide-day-date="${todayIso}">Dziś</button>
            <button type="button" class="chip ${decideDayTargetDate === tomorrowIso ? "active" : ""}" data-decide-day-date="${tomorrowIso}">Jutro</button>
            <input type="date" id="decide-day-date-inp" class="decide-day-date-input" value="${escapeHtml(decideDayTargetDate)}" aria-label="Wybierz dzień planu" />
          </div>
          <div class="decide-day-save-actions">
            <button type="button" class="btn btn-sm btn-primary" data-decide-day-save="plan" ${readySlotsCount === 0 ? "disabled" : ""}>
              📅 Zapisz cały dzień do Planu (${readySlotsCount})
            </button>
            ${
              missingShopItems.length > 0
                ? `<button type="button" class="btn btn-sm btn-secondary" data-decide-day-save="shop">🛒 Dodaj braki dnia na Zakupy (${missingShopItems.length})</button>`
                : ""
            }
          </div>
        </div>
        <div class="decide-day-slots-stack">${cardsHtml}</div>
      </div>
    `;
  }

  function renderDecideMeal() {
    const box = document.getElementById("decide-meal-box");
    if (!box) return;

    const cookedItems = syncDecideCookedFridgeSelection();
    const isFullDayMode = decideMealSlot === "caly_dzien";

    const slotBtnsHtml =
      MEAL_SLOTS.map(
        (s) => `
          <button type="button" class="decide-slot-btn ${decideMealSlot === s.id ? "is-active" : ""}" data-decide-slot="${s.id}">
            <span class="decide-slot-icon">${s.icon}</span>
            <span>${escapeHtml(s.label)}</span>
          </button>
        `
      ).join("") +
      `
        <button type="button" class="decide-slot-btn decide-slot-btn-fullday ${isFullDayMode ? "is-active" : ""}" data-decide-slot="caly_dzien">
          <span class="decide-slot-icon">📅</span>
          <span>Cały dzień (z moich przepisów)</span>
        </button>
      `;

    const audChips = [
      `<button type="button" class="chip ${decideAudience === "all" ? "active" : ""}" data-decide-aud="all" title="AI zaproponuje miks do wyboru: 2 dania zwykłe i 2 Keto">🎲 Mieszane (do wyboru)</button>`,
      `<button type="button" class="chip ${decideAudience === "diet_standard" ? "active" : ""}" data-decide-aud="diet_standard" title="Normalne domowe jedzenie bez narzucania Keto">🍽️ Zwykłe (bez Keto)</button>`,
      `<button type="button" class="chip ${decideAudience === "diet_keto" ? "active" : ""}" data-decide-aud="diet_keto" title="Wyłącznie propozycje niskowęglowodanowe Keto">🥑 Tylko Keto</button>`,
      `<button type="button" class="chip ${decideAudience === "diet_shared" ? "active" : ""}" data-decide-aud="diet_shared" title="Baza 100% Keto + prosty dodatek węglowodanowy dla reszty">🤝 Wspólny (Keto + dodatek)</button>`,
      ...state.familyMembers.map((m) => {
        const icon = isChildMember(m) ? "👶" : m.diet === "keto" ? "🥑" : "👤";
        return `<button type="button" class="chip ${decideAudience === m.id ? "active" : ""}" data-decide-aud="${escapeHtml(m.id)}">${icon} ${escapeHtml(m.name)}</button>`;
      })
    ].join("");

    const cookedTooltip = cookedItems
      .map((pm) => {
        const cnt = Number(pm.stock?.lodowka) || 0;
        const unitLbl = pm.isPreparedMeal ? formatPreparedPortionWord(cnt) : pm.unit || "szt.";
        return `${pm.name} (${formatNum(cnt)} ${unitLbl})`;
      })
      .join(", ");

    const cookedOptChipHtml =
      cookedItems.length > 0
        ? `<button type="button" class="chip chip-cooked-opt ${decideUseCooked ? "active" : ""}" data-decide-toggle-use-cooked="1" title="Gotowe w Lodówce: ${escapeHtml(cookedTooltip)}">🍲 Użyj też gotowych (${cookedItems.length})</button>`
        : "";

    const cookedActiveNoteHtml =
      cookedItems.length > 0 && decideUseCooked
        ? `<div class="decide-cooked-active-note">🍲 Uwzględniam gotowe z Lodówki: ${escapeHtml(cookedTooltip)}</div>`
        : "";

    const sourceChipsHtml =
      [
        { id: "home", label: "🏠 Z tego co mam" },
        { id: "mixed", label: "🛒 Zapasy + małe zakupy" },
        { id: "free", label: "✨ Pełna swoboda" }
      ]
        .map(
          (s) =>
            `<button type="button" class="chip ${decideIngredientSource === s.id ? "active" : ""}" data-decide-source="${s.id}">${s.label}</button>`
        )
        .join("") + cookedOptChipHtml;

    if (isFullDayMode) {
      const fullDaySubHint =
        decideIngredientSource === "home"
          ? "Bierze Twoje przepisy bez braków (0 braków), a puste pory dnia dopowiada AI z tego, co masz w domu."
          : decideIngredientSource === "free"
            ? "Bierze dowolne Twoje przepisy (z podglądem co dokupić), a brakujące pory dnia dopowiada AI."
            : "Bierze Twoje przepisy z maks. 2 brakami, a jeśli na którąś porę brakuje przepisu — dopowiada ją AI.";

      box.innerHTML = `
        <div class="decide-shell">
          <div class="decide-selector-card">
            <div class="decide-section-label">1. Jaka pora dnia?</div>
            <div class="decide-slots-grid">${slotBtnsHtml}</div>
            <div class="decide-aud-row">
              <span class="decide-section-label" style="margin:0;">Styl diety / dla kogo:</span>
              <div class="filter-chips">${audChips}</div>
            </div>
          </div>

          <div class="decide-ai-box">
            <div class="decide-ai-box-head">
              <strong>📅 Skomponuj cały dzień z Twoich przepisów</strong>
              <span class="muted">${escapeHtml(fullDaySubHint)}</span>
            </div>
            <div class="decide-equip-row">
              <span class="decide-equip-label">🍽️ Posiłki:</span>
              <div class="filter-chips">
                <span class="chip active" style="pointer-events:none;">🍳 Śniadanie + 🍲 Obiad + 🌙 Kolacja</span>
                <button type="button" class="chip ${decideDayIncludeSnack ? "active" : ""}" data-decide-day-snack="1">
                  ${decideDayIncludeSnack ? "✓ 🥪 Przekąska włączona" : "+ 🥪 Przekąska"}
                </button>
              </div>
            </div>
            <div class="decide-equip-row">
              <span class="decide-equip-label">🧺 Składniki:</span>
              <div class="filter-chips">${sourceChipsHtml}</div>
              ${cookedActiveNoteHtml}
            </div>
            <button type="button" class="btn btn-primary decide-ai-submit-btn" data-decide-compose-day="1" ${decideDayLoading ? "disabled" : ""}>
              ${decideDayPlan ? "🔄 Ułóż inny zestaw na cały dzień" : "✨ Skomponuj cały dzień"}
            </button>
            ${decideDayLoading ? renderInlineAiLoaderHtml(decideDayLoadingLabel || "AI dopowiada brakujące posiłki dnia...") : ""}
            ${renderDecideFullDayResultHtml()}
          </div>
        </div>
      `;
      if (decideDayLoading) syncAiTopLoaderTick();
      return;
    }

    const vibesForSlot = MEAL_SLOT_VIBES[decideMealSlot] || [{ id: "", label: "🎲 Dowolny (miks)" }];
    if (!vibesForSlot.some((v) => v.id === decideVibeId)) {
      decideVibeId = "";
    }
    const vibeChipsHtml = vibesForSlot
      .map(
        (v) =>
          `<button type="button" class="chip ${decideVibeId === v.id ? "active" : ""}" data-decide-vibe="${escapeHtml(v.id)}">${escapeHtml(v.label)}</button>`
      )
      .join("");

    let aiResultHtml = "";
    if (decideAiLoading) {
      const loaderLabel =
        decideAiExpandingIdx >= 0
          ? "Szef kuchni rozpisuje wybrany przepis z dokładną gramaturą..."
          : "AI wymyśla 4 nowe pomysły na posiłek...";
      aiResultHtml = renderInlineAiLoaderHtml(loaderLabel);
    } else if (decideAiDraft) {
      const tempStored = buildStoredRecipeFromAiObject(decideAiDraft);
      const evalRes = evaluateRecipe(tempStored);
      const isKetoDraft = (tempStored.tags || []).includes("keto");
      const statusBadge =
        evalRes.missingCount === 0
          ? `<span class="alert-pill ok">✅ Masz wszystko w domu</span>`
          : `<span class="alert-pill warn">🛒 Brakuje: ${evalRes.missingCount}</span>`;
      const stepsPreview = splitRecipeSteps(tempStored.notes);
      const cleanedDraftSide = decideAudience === "diet_shared" ? cleanClassicSideNote(decideAiDraft.kidsSideNote) : "";
      aiResultHtml = `
        <div class="decide-ai-result-card">
          <div class="decide-pick-eyebrow">
            <span>✨ Nowy rozpisany przepis AI</span>
            ${statusBadge}
          </div>
          ${
            decideAiIdeas.length > 0
              ? `<div style="margin-bottom:4px;"><button type="button" class="btn btn-sm btn-ghost" data-decide-back-ideas="1">← Wróć do 4 pomysłów</button></div>`
              : ""
          }
          <h3>${escapeHtml(tempStored.name)}</h3>
          <div class="decide-pick-badges">
            ${tempStored.prepTime ? `<span class="tag-pill">⏱️ ${tempStored.prepTime} min</span>` : ""}
            <span class="tag-pill">🍽️ ${formatNum(tempStored.portions)} ${formatPortionWord(tempStored.portions)}</span>
            ${isKetoDraft ? `<span class="tag-pill tag-keto">🥑 Keto</span>` : `<span class="tag-pill tag-classic">🍽️ Klasyczne</span>`}
          </div>
          ${decideAiDraft.whyItFits ? `<p class="muted" style="margin:2px 0; font-size:0.84rem;">💡 ${escapeHtml(decideAiDraft.whyItFits)}</p>` : ""}
          ${decideAiDraft.chefTip ? `<div class="ai-chef-tip">👨‍🍳 <strong>Wskazówka:</strong> ${escapeHtml(decideAiDraft.chefTip)}</div>` : ""}
          ${cleanedDraftSide ? `<div class="kids-side-saved">🥖 <strong>Dodatek klasyczny:</strong> ${escapeHtml(cleanedDraftSide)}</div>` : ""}
          <div class="ai-ing-list-live">
            ${evalRes.details
              .map((d) => {
                const isSt = d.ing.mode === "status" || d.ing.unit === "status" || d.prod?.mode === "status";
                const icon = d.status === "ok" ? "✅" : d.status === "warn" ? "⚠️" : "🛒";
                const qty = isSt ? "przyprawa" : `${formatNum(d.scaledAmount)} ${d.ing.unit}`;
                const rowCls = d.status === "out" ? "is-missing" : d.status === "warn" ? "is-warn" : "";
                return `<div class="ai-ing-status-row ${rowCls}">
                  <span>${icon} <strong>${escapeHtml(d.displayName)}</strong> — ${escapeHtml(qty)}</span>
                  <span class="muted" style="font-size:0.76rem;">${escapeHtml(d.haveText)}</span>
                </div>`;
              })
              .join("")}
          </div>
          ${
            stepsPreview.length > 0
              ? `<ol class="decide-ai-steps">${stepsPreview.map((st) => `<li>${escapeHtml(st)}</li>`).join("")}</ol>`
              : ""
          }
          <div class="decide-pick-actions">
            <button type="button" class="btn btn-primary" data-decide-save-ai="open">💾 Zapisz i gotuj</button>
            <button type="button" class="btn btn-secondary" data-decide-save-ai="today">📅 Zapisz na dziś</button>
            <button type="button" class="btn btn-secondary" data-decide-save-ai="tomorrow">📅 Zapisz na jutro</button>
            <button type="button" class="btn btn-secondary" data-decide-ai-gen="reroll">🔄 Inne 4 pomysły</button>
          </div>
        </div>
      `;
    } else if (decideAiIdeas.length > 0) {
      aiResultHtml = `
        <div class="decide-ai-ideas-wrap">
          <div class="decide-pick-eyebrow">
            <span>💡 4 nowe pomysły AI — wybierz, który rozpisać w przepis</span>
            <button type="button" class="btn btn-sm btn-ghost" data-decide-ai-gen="reroll">🔄 Inne 4</button>
          </div>
          <div class="ai-ideas-grid ai-ideas-grid-2col">
            ${decideAiIdeas.map((idea, idx) => renderAiIdeaCardHtml(idea, idx, { context: "decide" })).join("")}
          </div>
        </div>
      `;
    }

    const equipList = getKitchenEquipment();
    const equipChipsHtml = [
      `<button type="button" class="chip ${!decideEquipmentStyle ? "active" : ""}" data-decide-equip="">Dowolny</button>`,
      ...equipList.map((eq) => {
        const val = `Danie z wykorzystaniem sprzętu: ${eq.name}`;
        return `<button type="button" class="chip ${decideEquipmentStyle === val ? "active" : ""}" data-decide-equip="${escapeHtml(val)}">${escapeHtml(eq.icon)} ${escapeHtml(eq.name)}</button>`;
      }),
      `<button type="button" class="chip chip-add-cab" data-decide-manage-equip="1" title="Dodaj lub edytuj sprzęt kuchenny">✏️ Sprzęt</button>`
    ].join("");

    const slotLabel = MEAL_SLOTS.find((s) => s.id === decideMealSlot)?.label || "posiłek";
    const dietShortHint =
      decideAudience === "all"
        ? "miks do wyboru (2 zwykłe + 2 Keto)"
        : decideAudience === "diet_standard"
          ? "normalne, klasyczne dania (bez Keto)"
          : decideAudience === "diet_keto"
            ? "wyłącznie dania Keto"
            : decideAudience === "diet_shared"
              ? "baza Keto + dodatek klasyczny"
              : "dopasowane do wybranej osoby";
    const decideSourceHint =
      decideIngredientSource === "home"
        ? `4 nowe pomysły na ${slotLabel.toLowerCase()} głównie z tego, co masz w domu — ${dietShortHint}`
        : decideIngredientSource === "free"
          ? `Pełna swoboda kulinarna na ${slotLabel.toLowerCase()} (z podglądem co dokupić) — ${dietShortHint}`
          : `4 nowe pomysły na ${slotLabel.toLowerCase()} łączące Twoje zapasy z szybkimi zakupami — ${dietShortHint}`;

    box.innerHTML = `
      <div class="decide-shell">
        <div class="decide-selector-card">
          <div class="decide-section-label">1. Jaka pora dnia?</div>
          <div class="decide-slots-grid">${slotBtnsHtml}</div>
          <div class="decide-aud-row">
            <span class="decide-section-label" style="margin:0;">Styl diety / dla kogo:</span>
            <div class="filter-chips">${audChips}</div>
          </div>
        </div>

        <div class="decide-ai-box">
          <div class="decide-ai-box-head">
            <strong>💡 Wymyśl nowe pomysły na: ${escapeHtml(slotLabel)}</strong>
            <span class="muted">${escapeHtml(decideSourceHint)}</span>
          </div>
          <div class="decide-equip-row">
            <span class="decide-equip-label">✨ Klimat:</span>
            <div class="filter-chips">${vibeChipsHtml}</div>
          </div>
          <div class="decide-equip-row">
            <span class="decide-equip-label">🧺 Składniki:</span>
            <div class="filter-chips">${sourceChipsHtml}</div>
            ${cookedActiveNoteHtml}
          </div>
          <div class="decide-equip-row">
            <span class="decide-equip-label">🍳 Sprzęt:</span>
            <div class="filter-chips">${equipChipsHtml}</div>
          </div>
          <div class="decide-craving-row">
            <div class="voice-input-wrap decide-craving-input-wrap">
              <input
                type="text"
                id="decide-craving-input"
                value="${escapeHtml(decideCravingText)}"
                placeholder="Opcjonalnie: na co masz ochotę? (np. na ciepło, chrupiące, w 15 min)..."
                autocomplete="off"
              />
              <button type="button" class="voice-btn" id="btn-decide-craving-voice" title="Powiedz głosowo" aria-label="Powiedz zachciankę">🎤</button>
            </div>
            <button type="button" class="btn btn-primary decide-ai-submit-btn" data-decide-ai-gen="fresh" ${decideAiLoading ? "disabled" : ""}>
              💡 Zaproponuj 4 nowe pomysły (AI)
            </button>
          </div>
          ${aiResultHtml}
        </div>
      </div>
    `;
    if (decideAiLoading) syncAiTopLoaderTick();
  }

  function renderFamilySettings() {
    const listEl = document.getElementById("family-members-list");
    if (!listEl) return;
    if (state.familyMembers.length === 0) {
      listEl.innerHTML = `<span class="muted">Brak dodanych domowników.</span>`;
      return;
    }
    listEl.innerHTML = state.familyMembers
      .map((m) => {
        const child = isChildMember(m);
        const icon = child ? "👶" : "👤";
        const ageStr = m.age !== null && m.age !== "" ? ` (${m.age} l.)` : "";
        const dietBtn = child
          ? `<span class="member-diet-tag">bez keto</span>`
          : `<button type="button" class="member-diet-toggle ${m.diet === "keto" ? "is-keto" : ""}" data-action="toggle-member-keto" data-id="${m.id}" title="Przełącz dietę Keto">${
              m.diet === "keto" ? "🥑 Keto" : "Standard"
            }</button>`;
        return `
          <span class="family-pill">
            ${icon} ${escapeHtml(m.name)}${ageStr}
            ${dietBtn}
            <button type="button" data-action="edit-member" data-id="${m.id}" title="Edytuj domownika">✏️</button>
            <button type="button" data-action="remove-member" data-id="${m.id}" title="Usuń">✕</button>
          </span>
        `;
      })
      .join("");
  }

  function normalizeMacrosObj(m) {
    if (!m || typeof m !== "object") return null;
    const num = (v) =>
      v !== null && v !== undefined && v !== "" && !Number.isNaN(Number(v)) ? Number(Number(v).toFixed(1)) : null;
    const obj = {
      kcal: num(m.kcal),
      protein: num(m.protein),
      fat: num(m.fat),
      netCarbs: num(m.netCarbs)
    };
    if (obj.kcal === null && obj.protein === null && obj.fat === null && obj.netCarbs === null) return null;
    return obj;
  }

  function formatSourceDomain(rawUrl) {
    if (!rawUrl) return "";
    try {
      const u = new URL(rawUrl);
      return u.hostname.replace(/^www\./i, "");
    } catch {
      return "Źródło przepisu";
    }
  }

  function renderRecipeCategoryFilterChips() {
    const wrap = document.getElementById("recipe-cat-filters");
    if (!wrap) return;
    const cats = getAllRecipeCategories();
    if (recipeCategoryFilter !== "all" && !cats.some((c) => c.key === recipeCategoryFilter)) {
      recipeCategoryFilter = "all";
    }
    wrap.innerHTML = [
      `<button type="button" class="chip ${recipeCategoryFilter === "all" ? "active" : ""}" data-rcat="all">Wszystkie</button>`,
      ...cats.map(
        (c) =>
          `<button type="button" class="chip ${recipeCategoryFilter === c.key ? "active" : ""}" data-rcat="${escapeHtml(
            c.key
          )}">${escapeHtml(c.icon)} ${escapeHtml(c.label || c.key)}</button>`
      )
    ].join("");
  }

  function updateRecipeFilterBadges() {
    const badge = document.getElementById("recipe-filter-badge");
    const activeWrap = document.getElementById("recipe-active-filters");
    const pills = [];
    if (recipeCategoryFilter !== "all") {
      const cObj = getAllRecipeCategories().find((c) => c.key === recipeCategoryFilter);
      pills.push({
        type: "cat",
        label: `${cObj?.icon || "🍽️"} ${cObj?.label || recipeCategoryFilter}`
      });
    }
    if (memberFilter !== "all") {
      const sel = document.getElementById("family-filter-select");
      const optLabel = sel?.selectedOptions?.[0]?.textContent || memberFilter;
      pills.push({ type: "member", label: optLabel });
    }
    if (recipeFilter !== "all") {
      const labelMap = {
        favorite: "⭐ Ulubione",
        ready: "✅ Mam wszystko",
        szybkie: "⚡ Szybkie",
        czasochlonne: "🍲 Czasochłonne",
        keto: "🥑 Keto",
        slodkie: "🍰 Na słodko"
      };
      pills.push({ type: "tag", label: labelMap[recipeFilter] || recipeFilter });
    }
    if (recipeSort !== "default") {
      const sortSel = document.getElementById("recipe-sort-select");
      const sLabel = sortSel?.selectedOptions?.[0]?.textContent || recipeSort;
      pills.push({ type: "sort", label: sLabel });
    }
    if (badge) {
      badge.textContent = String(pills.length);
      badge.classList.toggle("hidden", pills.length === 0);
    }
    document.getElementById("btn-recipe-filters")?.classList.toggle("has-active", pills.length > 0);
    if (activeWrap) {
      if (pills.length === 0) {
        activeWrap.classList.add("hidden");
        activeWrap.innerHTML = "";
      } else {
        activeWrap.classList.remove("hidden");
        activeWrap.innerHTML =
          pills
            .map(
              (p) =>
                `<button type="button" class="active-filter-pill" data-clear-rfilter="${escapeHtml(p.type)}">${escapeHtml(
                  p.label
                )} <span>✕</span></button>`
            )
            .join("") +
          (pills.length > 1
            ? `<button type="button" class="active-filter-pill clear-all-pill" data-clear-rfilter="all">Wyczyść wszystko</button>`
            : "");
      }
    }
  }

  // Render: Recipes Hub (Cookbook | Meal Plan | What to Eat Today)
  function renderRecipes() {
    if (activeTab === "recipes") scheduleNavHistorySync();
    syncRecipesSubnavUI();
    renderMealPlan();

    if (recipesSubTab === "plan") {
      return;
    }
    if (recipesSubTab === "decide") {
      renderDecideMeal();
      return;
    }

    renderFamilyFilters();
    renderRecipeCategoryFilterChips();
    updateRecipeFilterBadges();

    const sortSel = document.getElementById("recipe-sort-select");
    if (sortSel && sortSel.value !== recipeSort) {
      sortSel.value = recipeSort;
    }
    document.querySelectorAll("#recipe-filters .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.rfilter === recipeFilter);
    });

    // Update quick pills counts ("✅ Mam wszystko w domu" & "⭐ Ulubione")
    const readyTotal = state.recipes.filter((r) => evaluateRecipe(r).missingCount === 0).length;
    const favTotal = state.recipes.filter((r) => Boolean(r.favorite)).length;
    const readyCntEl = document.getElementById("quick-ready-count");
    const favCntEl = document.getElementById("quick-fav-count");
    if (readyCntEl) readyCntEl.textContent = String(readyTotal);
    if (favCntEl) favCntEl.textContent = String(favTotal);
    document.getElementById("btn-quick-rfilter-ready")?.classList.toggle("is-active", recipeFilter === "ready");
    document.getElementById("btn-quick-rfilter-fav")?.classList.toggle("is-active", recipeFilter === "favorite");

    const listEl = document.getElementById("recipes-list");
    const detailEl = document.getElementById("recipe-detail");
    const layoutEl = document.getElementById("recipes-layout");
    const topToolbarEl = document.getElementById("cookbook-top-toolbar");
    const q = normSimple(recipeSearch);

    const allRecCats = getAllRecipeCategories();
    const knownRecKeys = new Set(allRecCats.map((c) => c.key));
    if (activeCookbookCategory && !knownRecKeys.has(activeCookbookCategory)) {
      activeCookbookCategory = null;
    }

    const isChaptersHome =
      !q &&
      activeCookbookCategory === null &&
      recipeCategoryFilter === "all" &&
      recipeFilter === "all" &&
      memberFilter === "all" &&
      recipeSort === "default" &&
      !selectedRecipeId;

    listEl.classList.toggle("compact-list", recipeCompactView && !isChaptersHome);
    layoutEl?.classList.toggle("is-chapters-home", isChaptersHome);
    layoutEl?.classList.toggle("has-open-detail", Boolean(selectedRecipeId));

    // When a recipe is opened on mobile (or from chapters home), hide top toolbar & list so recipe is clean and right at the top
    const hideListForFocusedDetail = Boolean(selectedRecipeId) && (window.innerWidth <= 900 || activeCookbookCategory === null);
    layoutEl?.classList.toggle("is-split-detail", Boolean(selectedRecipeId) && !hideListForFocusedDetail);
    topToolbarEl?.classList.toggle("hidden", hideListForFocusedDetail);
    listEl.classList.toggle("hidden", hideListForFocusedDetail);

    if (isChaptersHome) {
      detailEl.classList.add("hidden");
      const getCatItems = (catKey) =>
        state.recipes.filter((r) => {
          const mc = r.mealCategory || guessRecipeMealCategory(r);
          return catKey === "Inne" ? !knownRecKeys.has(mc) || mc === "Inne" : mc === catKey;
        });

      const chaptersHtml = allRecCats
        .map((cat) => {
          const items = getCatItems(cat.key);
          if (cat.key === "Inne" && items.length === 0 && cat.label === "Inne") return "";
          const readyInCat = items.filter((r) => evaluateRecipe(r).missingCount === 0).length;
          const countLabel =
            items.length === 0
              ? "Brak przepisów"
              : `${items.length} ${pluralizePl(items.length, "przepis", "przepisy", "przepisów")}`;
          return `
            <div class="cookbook-chapter-tile-wrap">
              <button type="button" class="cookbook-chapter-tile ${items.length === 0 ? "is-empty" : ""}" data-action="open-chapter" data-cat="${escapeHtml(cat.key)}">
                <span class="cookbook-chapter-icon">${escapeHtml(cat.icon)}</span>
                <div class="cookbook-chapter-info">
                  <strong>${escapeHtml(cat.label || cat.key)}</strong>
                  <span class="cookbook-chapter-count">${countLabel}</span>
                  ${readyInCat > 0 ? `<span class="cookbook-chapter-ready">✅ ${readyInCat} masz w domu</span>` : ""}
                </div>
              </button>
              <button type="button" class="cookbook-chapter-edit-btn" data-action="edit-rec-chapter" data-cat="${escapeHtml(cat.key)}" title="Edytuj lub usuń dział">✏️</button>
            </div>
          `;
        })
        .join("");

      const emptyIntroHtml =
        state.recipes.length === 0
          ? `<div class="cookbook-welcome-banner">
              <strong>👋 Twój domowy przepiśnik jest gotowy!</strong>
              <span class="muted">Kliknij <strong>+ Dodaj przepis</strong> powyżej — możesz zrobić zdjęcie z zeszytu lub telefonu, podyktować własnymi słowami albo wkleić link z internetu.</span>
            </div>`
          : "";

      listEl.innerHTML = `
        ${emptyIntroHtml}
        <div class="cookbook-chapters-grid">
          ${chaptersHtml}
          <button type="button" class="cookbook-chapter-tile is-add-tile" data-action="add-custom-rec-cat">
            <span class="cookbook-chapter-icon">➕</span>
            <div class="cookbook-chapter-info">
              <strong>Nowy dział</strong>
              <span class="cookbook-chapter-count">Dodaj własną kategorię</span>
            </div>
          </button>
        </div>
      `;
      return;
    }

    const effectiveCatFilter = recipeCategoryFilter !== "all" ? recipeCategoryFilter : activeCookbookCategory || "all";

    const filtered = state.recipes.filter((r) => {
      if (q) {
        const nameMatch = normSimple(r.name).includes(q);
        const ingMatch = (r.ingredients || []).some((ing) => {
          const dispName = getIngredientName(ing);
          return dispName && normSimple(dispName).includes(q);
        });
        if (!nameMatch && !ingMatch) return false;
      }
      if (memberFilter !== "all") {
        if (!doesRecipeMatchAudience(r, memberFilter)) return false;
      }
      if (effectiveCatFilter !== "all") {
        const mc = r.mealCategory || guessRecipeMealCategory(r);
        const matchesCat =
          effectiveCatFilter === "Inne" ? !knownRecKeys.has(mc) || mc === "Inne" : mc === effectiveCatFilter;
        if (!matchesCat) return false;
      }
      if (recipeFilter === "all") return true;
      if (recipeFilter === "favorite") return Boolean(r.favorite);
      if (recipeFilter === "ready") return evaluateRecipe(r).missingCount === 0;
      return Array.isArray(r.tags) && r.tags.includes(recipeFilter);
    });

    const sortRecipesArray = (arr) => {
      const copy = [...arr];
      if (recipeSort === "ready") {
        copy.sort((a, b) => {
          const ea = evaluateRecipe(a);
          const eb = evaluateRecipe(b);
          if (ea.missingCount !== eb.missingCount) return ea.missingCount - eb.missingCount;
          return ea.warnCount - eb.warnCount;
        });
      } else if (recipeSort === "favorites") {
        copy.sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)));
      } else if (recipeSort === "fast") {
        copy.sort((a, b) => (a.prepTime || 999) - (b.prepTime || 999));
      } else if (recipeSort === "uncooked") {
        copy.sort((a, b) => (a.lastCookedAt || 0) - (b.lastCookedAt || 0));
      } else if (recipeSort === "alpha") {
        copy.sort((a, b) => (a.name || "").localeCompare(b.name || "", "pl"));
      }
      return copy;
    };

    const sortedFiltered = sortRecipesArray(filtered);

    // If selectedRecipeId exists directly in state.recipes, keep it open even if filters changed unless deleted
    const activeRecipe = selectedRecipeId ? state.recipes.find((r) => r.id === selectedRecipeId) : null;
    if (selectedRecipeId && !activeRecipe) {
      selectedRecipeId = null;
    }

    // Build clean header above the recipe cards list
    let viewHeading = "Wszystkie przepisy";
    if (q) {
      viewHeading = `🔍 Wyniki szukania (${sortedFiltered.length})`;
    } else if (effectiveCatFilter !== "all") {
      const cObj = allRecCats.find((c) => c.key === effectiveCatFilter);
      viewHeading = `${cObj?.icon || "🍽️"} ${cObj?.label || effectiveCatFilter} (${sortedFiltered.length})`;
    } else if (recipeFilter === "ready") {
      viewHeading = `✅ Mam wszystko w domu (${sortedFiltered.length})`;
    } else if (recipeFilter === "favorite") {
      viewHeading = `⭐ Ulubione (${sortedFiltered.length})`;
    } else {
      viewHeading = `📖 Przepisy (${sortedFiltered.length})`;
    }

    const showCatOnCard = effectiveCatFilter === "all";

    const renderCleanRecipeCard = (r) => {
      const evalRes = evaluateRecipe(r);
      let badge = `<span class="alert-pill ok">✅ Masz wszystko</span>`;
      if (evalRes.missingCount > 0) {
        badge = `<span class="alert-pill danger">🛒 Brakuje: ${evalRes.missingCount}</span>`;
      } else if (evalRes.warnCount > 0) {
        badge = `<span class="alert-pill warn">⚠️ Kończy się</span>`;
      }
      const isKeto = Array.isArray(r.tags) && r.tags.includes("keto");
      const mc = r.mealCategory || guessRecipeMealCategory(r);
      const catObj = allRecCats.find((c) => c.key === mc);
      const catMeta = showCatOnCard
        ? `<span class="clean-rec-meta">${escapeHtml(catObj?.icon || "🍽️")} ${escapeHtml(catObj?.label || mc)}</span>`
        : "";
      const timeMeta = r.prepTime ? `<span class="clean-rec-meta">⏱️ ${r.prepTime} min</span>` : "";
      const ketoMeta = isKeto ? `<span class="tag-pill tag-keto">🥑 Keto</span>` : "";

      return `
        <article class="recipe-card clean-recipe-card ${r.id === selectedRecipeId ? "selected" : ""}" data-recipe-id="${r.id}">
          <div class="recipe-card-head">
            <h3>${escapeHtml(r.name)}</h3>
            <button
              type="button"
              class="fav-star-btn ${r.favorite ? "is-fav" : ""}"
              data-action="toggle-fav-card"
              data-id="${r.id}"
              title="${r.favorite ? "Usuń z ulubionych" : "Dodaj do ulubionych"}"
            >${r.favorite ? "⭐" : "☆"}</button>
          </div>
          <div class="clean-recipe-card-bottom">
            <div class="clean-recipe-meta-left">
              ${catMeta}
              ${timeMeta}
              ${ketoMeta}
              ${badge}
            </div>
            <button
              type="button"
              class="btn btn-sm btn-secondary clean-plan-card-btn"
              data-action="quick-plan-card"
              data-id="${r.id}"
              title="Wstaw ten przepis do Planu posiłków"
            >📅 Zaplanuj</button>
          </div>
        </article>
      `;
    };

    const listHeaderHtml = `
      <div class="cookbook-list-header">
        <button type="button" class="btn btn-sm btn-secondary" data-action="back-to-chapters">← Wszystkie działy</button>
        <strong class="cookbook-list-title">${escapeHtml(viewHeading)}</strong>
        <div class="cookbook-list-actions">
          ${
            effectiveCatFilter !== "all"
              ? `<button type="button" class="btn btn-sm btn-ghost" data-action="edit-rec-chapter" data-cat="${escapeHtml(effectiveCatFilter)}" title="Edytuj nazwę lub ikonę działu">✏️</button>
                 <button type="button" class="btn btn-sm btn-primary" data-action="add-rec-in-cat" data-cat="${escapeHtml(effectiveCatFilter)}">+ Dodaj przepis</button>`
              : ""
          }
          <button type="button" class="btn btn-sm btn-secondary" data-action="toggle-compact-list">${recipeCompactView ? "🗂️ Karty" : "📋 Spis"}</button>
        </div>
      </div>
    `;

    if (sortedFiltered.length === 0) {
      const addInCatBtn =
        effectiveCatFilter !== "all" && !q && recipeFilter === "all"
          ? `<div style="margin-top:10px;"><button type="button" class="btn btn-primary" data-action="add-rec-in-cat" data-cat="${escapeHtml(effectiveCatFilter)}">+ Dodaj pierwszy przepis do „${escapeHtml(effectiveCatFilter)}”</button></div>`
          : "";
      listEl.innerHTML = `${listHeaderHtml}<div class="empty-state">Brak przepisów spełniających te kryteria.${addInCatBtn}</div>`;
    } else {
      listEl.innerHTML = `${listHeaderHtml}<div class="recipe-group-grid">${sortedFiltered.map(renderCleanRecipeCard).join("")}</div>`;
    }

    if (selectedRecipeId !== lastRenderedRecipeId) {
      recipePortionsMap = {};
      recipeEatersMap = {};
      lastRenderedRecipeId = selectedRecipeId;
    }

    if (!activeRecipe) {
      detailEl.classList.add("hidden");
      return;
    }

    const targetPortions = getTargetPortions(activeRecipe);
    const evalRes = evaluateRecipe(activeRecipe, targetPortions);
    const isActiveKeto = Array.isArray(activeRecipe.tags) && activeRecipe.tags.includes("keto");
    const carbsInfo = calculateRecipeCarbs(activeRecipe, targetPortions);
    const mac = activeRecipe.macrosPerPortion;
    const netCarbsPerPortion = carbsInfo.hasAny ? carbsInfo.perPortion : mac?.netCarbs ?? null;
    const hasMissingCarbs = carbsInfo.missingProds.length > 0 || carbsInfo.missingIngNames.length > 0;
    const tilde = carbsInfo.hasAny && hasMissingCarbs ? "~" : "";

    const activeTagsHtml = (activeRecipe.tags || [])
      .map((t) => (TAG_META[t] ? `<span class="tag-pill ${TAG_META[t].cls}">${TAG_META[t].label}</span>` : ""))
      .join("");
    const activeMembersHtml = (activeRecipe.memberIds || [])
      .map((mid) => {
        const m = state.familyMembers.find((fm) => fm.id === mid);
        if (!m) return "";
        const icon = isChildMember(m) ? "👶" : "👤";
        const ageStr = m.age !== null && m.age !== "" ? ` (${m.age} l.)` : "";
        return `<span class="tag-pill tag-member">${icon} ${escapeHtml(m.name)}${ageStr}</span>`;
      })
      .join("");

    // Family portion matcher strip (inside collapsible "Więcej opcji i AI")
    let familyMatchHtml = "";
    if (state.familyMembers.length > 0) {
      const selectedEaters = recipeEatersMap[activeRecipe.id] || [];
      const allIds = state.familyMembers.map((m) => m.id);
      const isAllSelected =
        selectedEaters.length === allIds.length && allIds.every((id) => selectedEaters.includes(id));
      familyMatchHtml = `
        <div class="family-match-bar">
          <span class="muted" style="font-size:0.8rem">Dopasuj porcje dla:</span>
          <button type="button" class="chip ${isAllSelected ? "active" : ""}" data-action="select-eaters-all" data-id="${activeRecipe.id}">👥 Cała rodzina</button>
          ${state.familyMembers
            .map((m) => {
              const active = selectedEaters.includes(m.id);
              const icon = isChildMember(m) ? "👶" : "👤";
              const ageStr = m.age !== null && m.age !== "" ? ` ${m.age}l.` : "";
              return `<button type="button" class="chip ${active ? "active" : ""}" data-action="toggle-eater" data-id="${activeRecipe.id}" data-member-id="${m.id}">${icon} ${escapeHtml(m.name)}${ageStr}</button>`;
            })
            .join("")}
        </div>
      `;
    }

    // Kids side dish generator (inside collapsible "Więcej", while saved note shows cleanly above ingredients!)
    const childMembers = state.familyMembers.filter(isChildMember);
    const savedCleanSide = cleanClassicSideNote(activeRecipe.kidsSideNote);
    const savedKidsBannerHtml =
      isActiveKeto && savedCleanSide
        ? `<div class="kids-side-saved-inline">🥖 <strong>Dodatek klasyczny:</strong> ${escapeHtml(savedCleanSide)}</div>`
        : "";

    let kidsSideBoxHtml = "";
    if (isActiveKeto && (childMembers.length > 0 || activeRecipe.kidsSideNote)) {
      const kidsLabel =
        childMembers.length > 0
          ? childMembers.map((k) => `${k.name} (${k.age} l.)`).join(", ")
          : "dzieci";
      const pantrySides = getPantryKidsSideSuggestions();
      const pantryChipsHtml =
        pantrySides.length > 0
          ? `<div class="kids-side-pantry">
              <span class="muted">📦 Masz w domu na dodatek:</span>
              ${pantrySides
                .map(
                  (p) =>
                    `<button type="button" class="chip" data-action="apply-kids-side" data-id="${activeRecipe.id}" data-side="Dla dzieci ugotować: ${escapeHtml(
                      p.name
                    )}">${escapeHtml(p.name)} (${formatNum(getTotalStock(p))} ${p.unit})</button>`
                )
                .join("")}
            </div>`
          : "";
      const aiIdeas = kidsAiSuggestionsMap[activeRecipe.id] || [];
      const aiIdeasHtml =
        aiIdeas.length > 0
          ? `<div class="kids-ai-list">
              ${aiIdeas
                .map(
                  (idea) => `
                  <div class="kids-ai-item">
                    <span>💡 ${escapeHtml(idea)}</span>
                    <button type="button" class="btn btn-sm btn-secondary" data-action="apply-kids-side" data-id="${activeRecipe.id}" data-side="${escapeHtml(
                      idea
                    )}">Zapisz</button>
                  </div>
                `
                )
                .join("")}
            </div>`
          : "";
      const savedNoteHtml = savedCleanSide
        ? `<div class="kids-side-saved">✅ <strong>Dodatek klasyczny:</strong> ${escapeHtml(savedCleanSide)}</div>`
        : `<div class="muted" style="font-size:0.84rem">Ten przepis jest Keto — dla domowników bez Keto (${escapeHtml(
            kidsLabel
          )}) warto podać osobny dodatek klasyczny.</div>`;

      kidsSideBoxHtml = `
        <div class="kids-side-box">
          <div class="kids-side-top">
            <strong>👶 Dodatek dla ${escapeHtml(kidsLabel)}</strong>
            <button type="button" class="btn btn-sm btn-secondary" data-action="ai-kids-side" data-id="${activeRecipe.id}">✨ Zaproponuj dodatek (AI)</button>
          </div>
          ${savedNoteHtml}
          ${pantryChipsHtml}
          ${aiIdeasHtml}
        </div>
      `;
    }

    const activeImageSrc = getRecipeImageSrc(activeRecipe);
    const mediaHtml = activeImageSrc
      ? `<div class="recipe-detail-media">
          <img src="${activeImageSrc}" alt="Zdjęcie przepisu" class="recipe-thumb" data-action="zoom-recipe-img" data-id="${activeRecipe.id}" />
          <span class="muted">Kliknij zdjęcie, aby powiększyć</span>
        </div>`
      : "";

    let macroCls = "";
    if (isActiveKeto && netCarbsPerPortion !== null) {
      if (netCarbsPerPortion > 20) macroCls = "danger";
      else if (netCarbsPerPortion > 10) macroCls = "warn";
    }

    const macroChips = [];
    if (mac?.kcal !== null && mac?.kcal !== undefined) {
      macroChips.push(`<span class="macro-chip">🔥 ${Math.round(mac.kcal)} kcal</span>`);
    }
    if (mac?.protein !== null && mac?.protein !== undefined) {
      macroChips.push(`<span class="macro-chip">🥩 B: ${formatNum(mac.protein)} g</span>`);
    }
    if (mac?.fat !== null && mac?.fat !== undefined) {
      macroChips.push(`<span class="macro-chip">🧈 T: ${formatNum(mac.fat)} g</span>`);
    }
    if (netCarbsPerPortion !== null) {
      macroChips.push(
        `<span class="macro-chip carbs-highlight">🥑 W netto: ${tilde}${formatNum(netCarbsPerPortion)} g</span>`
      );
    }

    const missingCarbsLinks =
      isActiveKeto && carbsInfo.missingProds.length > 0
        ? `<div class="keto-missing-row" style="width:100%">
            <span>Brak węgli w Spiżarni dla: ${carbsInfo.missingProds
              .map(
                (mp) =>
                  `<button type="button" class="keto-missing-link" data-action="edit-prod-carbs" data-prod-id="${mp.id}">${escapeHtml(
                    mp.name
                  )}</button>`
              )
              .join(", ")}</span>
          </div>`
        : "";

    const macrosBarHtml = `
      <div class="rec-macros-bar ${macroCls}">
        <div class="macro-pills-row">
          <strong style="font-size:0.8rem; color:var(--muted);">Na 1 porcję:</strong>
          ${
            macroChips.length > 0
              ? macroChips.join("")
              : `<span class="muted" style="font-size:0.82rem;">Brak wyliczonego makro</span>`
          }
        </div>
        <button type="button" class="btn btn-sm btn-secondary" data-action="ai-estimate-macros" data-id="${activeRecipe.id}">
          ✨ ${mac?.kcal ? "Odśwież makro (AI)" : "Przelicz makro (AI)"}
        </button>
        ${missingCarbsLinks}
      </div>
    `;

    const sourceUrlHtml =
      activeRecipe.sourceUrl && /^https?:\/\//i.test(activeRecipe.sourceUrl)
        ? `<a href="${escapeHtml(activeRecipe.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="source-url-pill" title="${escapeHtml(
            activeRecipe.sourceUrl
          )}">🌐 Źródło: ${escapeHtml(formatSourceDomain(activeRecipe.sourceUrl))} ↗</a>`
        : "";

    const inlineDraft = inlineRecipeAiDraftMap[activeRecipe.id] || null;
    const inlineAiHtml = `
      <div class="ai-modify-box recipe-inline-ai-drawer">
        <div class="ai-modify-header">
          <strong>✨ Przerób przepis z Asystentem AI (bez utraty oryginału)</strong>
          <span class="muted" style="font-size:0.78rem">Zapiszesz potem jako nowy wariant albo nadpiszesz obecny przepis</span>
        </div>
        <div class="filter-chips rec-modify-chips">
          <button type="button" class="chip" data-action="inline-ai-mod" data-id="${activeRecipe.id}" data-mod="Przerób ten przepis na ścisłą wersję Keto (poniżej 10g węglowodanów netto na porcję)">🥑 Przerób na Keto</button>
          <button type="button" class="chip" data-action="inline-ai-mod" data-id="${activeRecipe.id}" data-mod="Zamień brakujące składniki na to, co aktualnie mam w spiżarni">🔄 Zamień braki na to co mam</button>
          <button type="button" class="chip" data-action="inline-ai-mod" data-id="${activeRecipe.id}" data-mod="Uprość i skróć przygotowanie do ok. 20 minut">⚡ Uprość / szybciej</button>
          <button type="button" class="chip" data-action="inline-ai-mod" data-id="${activeRecipe.id}" data-mod="Zwiększ ilość białka i obniż kalorie oraz węglowodany">⚖️ Więcej białka</button>
        </div>
        <div class="inline-add-form" style="padding:5px; margin-bottom:0; margin-top:6px;">
          <input type="text" id="inline-rec-ai-input" placeholder="Np. bez cebuli, z piekarnika, zamień śmietanę na jogurt..." />
          <button type="button" class="btn btn-sm btn-primary" data-action="inline-ai-mod-custom" data-id="${activeRecipe.id}">✨ Przerób</button>
        </div>
        ${
          inlineDraft
            ? `
            <div class="ai-recipe-preview" style="margin-top:8px;">
              <div>
                <strong>✨ Podgląd wersji AI: ${escapeHtml(inlineDraft.name || activeRecipe.name)}</strong>
                <div class="muted" style="font-size:0.78rem;">
                  🍽️ ${escapeHtml(inlineDraft.portions || 2)} por. · ⏱️ ${escapeHtml(inlineDraft.prepTime || 20)} min${
                    inlineDraft.macrosPerPortion?.kcal
                      ? ` · 🔥 ${Math.round(inlineDraft.macrosPerPortion.kcal)} kcal · 🥑 ${formatNum(
                          inlineDraft.macrosPerPortion.netCarbs
                        )} g W`
                      : ""
                  }
                </div>
              </div>
              <ul class="ai-recipe-ings">
                ${(inlineDraft.ingredients || [])
                  .map((i) =>
                    i.mode === "status" || i.unit === "status"
                      ? `<li>${escapeHtml(i.name)} (przyprawa)</li>`
                      : `<li>${escapeHtml(i.name)} — <strong>${formatNum(i.amount)} ${escapeHtml(i.unit || "g")}</strong></li>`
                  )
                  .join("")}
              </ul>
              ${inlineDraft.notes ? `<div class="muted" style="font-size:0.82rem; white-space:pre-line;">${escapeHtml(inlineDraft.notes)}</div>` : ""}
              <div class="ai-recipe-footer-actions">
                <button type="button" class="btn btn-sm btn-primary" data-action="apply-inline-ai-variant" data-id="${activeRecipe.id}">📑 Zapisz jako nowy wariant</button>
                <button type="button" class="btn btn-sm btn-secondary" data-action="apply-inline-ai-overwrite" data-id="${activeRecipe.id}">✏️ Nadpisz obecny przepis</button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="discard-inline-ai" data-id="${activeRecipe.id}">Odrzuć</button>
              </div>
            </div>`
            : ""
        }
      </div>
    `;

    const preppedSet = preppedIngsByRecipe[activeRecipe.id] || new Set();
    const doneStepsSet = doneStepsByRecipe[activeRecipe.id] || new Set();
    const basePortions = Math.max(0.5, Number(activeRecipe.portions) || 1);
    const stepScale = targetPortions / basePortions;
    const isPortionsScaled = Math.abs(stepScale - 1) >= 0.01;
    const stepsArr = splitRecipeSteps(activeRecipe.notes).map((s) => scaleRecipeStepText(s, stepScale));
    const hasAnyChecked = preppedSet.size > 0 || doneStepsSet.size > 0;

    const stepsSectionHtml =
      stepsArr.length > 0
        ? `
          <div class="cook-steps-section">
            <div class="cook-steps-header">
              <span>👩‍🍳 Przygotowanie${isPortionsScaled ? ` <span class="muted" style="font-weight:400; font-size:0.78rem;">(przeliczono na ${formatNum(targetPortions)} ${formatPortionWord(targetPortions)})</span>` : ""}</span>
              ${
                hasAnyChecked
                  ? `<button type="button" class="link-mini-btn" data-action="reset-cook-progress" data-id="${activeRecipe.id}">Resetuj odhaczone</button>`
                  : ""
              }
            </div>
            <div class="cook-steps-list">
              ${stepsArr
                .map((stepText, sIdx) => {
                  const isDone = doneStepsSet.has(sIdx);
                  const stepTimers = extractStepTimers(stepText);
                  const timersHtml =
                    stepTimers.length > 0
                      ? `<div class="step-timers-row">
                          ${stepTimers
                            .map(
                              (tm) =>
                                `<button type="button" class="step-timer-chip" data-action="start-step-timer" data-id="${activeRecipe.id}" data-seconds="${tm.seconds}" data-label="${escapeHtml(
                                  `${activeRecipe.name} — Krok ${sIdx + 1}`
                                )}">⏱️ Minutnik ${escapeHtml(tm.label)}</button>`
                            )
                            .join("")}
                        </div>`
                      : "";
                  return `
                    <div class="cook-step-card ${isDone ? "is-done" : ""}" data-action="toggle-cook-step" data-id="${activeRecipe.id}" data-step-idx="${sIdx}">
                      <span class="step-num-badge">${isDone ? "✓" : sIdx + 1}</span>
                      <div class="cook-step-body">
                        <div class="cook-step-text">${escapeHtml(stepText)}</div>
                        ${timersHtml}
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        `
        : "";

    const cookedHistoryMeta = activeRecipe.lastCookedAt
      ? `<div class="muted" style="font-size:0.8rem;">🍳 Gotowane ${activeRecipe.cookedCount || 1}× (ostatnio: ${formatRelativeCookedDate(
          activeRecipe.lastCookedAt
        )})</div>`
      : "";

    const isMoreOpen = recipeDetailMoreOpen.has(activeRecipe.id) || Boolean(inlineDraft) || inlineRecipeAiOpen.has(activeRecipe.id);
    const ketoInlineHint =
      isActiveKeto && netCarbsPerPortion !== null
        ? `<span class="tag-pill tag-keto">🥑 ${tilde}${formatNum(netCarbsPerPortion)} g W / porcję</span>`
        : isActiveKeto
          ? `<span class="tag-pill tag-keto">🥑 Keto</span>`
          : "";

    detailEl.classList.remove("hidden");
    detailEl.innerHTML = `
      <div class="recipe-detail-topbar">
        <button type="button" class="btn btn-sm btn-secondary" data-action="close-recipe-detail">← Wróć do przepisów</button>
        <div class="recipe-detail-topbar-right">
          <button
            type="button"
            class="fav-star-btn ${activeRecipe.favorite ? "is-fav" : ""}"
            data-action="toggle-fav-detail"
            data-id="${activeRecipe.id}"
            title="${activeRecipe.favorite ? "Usuń z ulubionych" : "Dodaj do ulubionych"}"
          >${activeRecipe.favorite ? "⭐" : "☆"}</button>
          <button type="button" class="btn btn-sm btn-secondary" data-action="edit-recipe" data-id="${activeRecipe.id}">✏️ Edytuj</button>
          <button type="button" class="icon-btn" data-action="close-recipe-detail" aria-label="Zamknij przepis" title="Zamknij podgląd przepisu">✕</button>
        </div>
      </div>

      <div class="recipe-detail-header">
        <div>
          <h3>${escapeHtml(activeRecipe.name)}</h3>
          <div class="portions-stepper muted" style="margin-top:6px; flex-wrap:wrap;">
            <span>Porcje:</span>
            <button type="button" class="qty-btn" data-action="adj-portions" data-id="${activeRecipe.id}" data-delta="-1">−</button>
            <strong>${formatNum(targetPortions)}</strong>
            <button type="button" class="qty-btn" data-action="adj-portions" data-id="${activeRecipe.id}" data-delta="1">+</button>
            ${activeRecipe.prepTime ? `<span>· ⏱️ ${activeRecipe.prepTime} min</span>` : ""}
            ${ketoInlineHint}
          </div>
        </div>
      </div>

      <div class="cook-toolbar">
        ${
          stepsArr.length > 0
            ? `<button type="button" class="btn btn-primary" data-action="open-cook-assistant" data-id="${activeRecipe.id}">👩‍🍳 Gotuj krok po kroku (duże litery + lektor)</button>`
            : ""
        }
        <button
          type="button"
          class="btn btn-sm btn-secondary wake-lock-btn ${wakeLockActive ? "is-active" : ""}"
          data-action="toggle-wake-lock"
          data-id="${activeRecipe.id}"
          title="Utrzymuj włączony ekran telefonu podczas gotowania"
        >${wakeLockActive ? "🔆 Ekran nie gaśnie" : "🔆 Nie wygaszaj ekranu"}</button>
      </div>

      ${savedKidsBannerHtml}

      <div class="detail-section-title">🥕 Składniki <span class="muted" style="font-weight:400; font-size:0.78rem;">(dotknij, aby odhaczyć naszykowane)</span></div>
      <div class="ing-check-list">
        ${evalRes.details
          .map((d, idx) => {
            const isStatusMode = d.ing.mode === "status" || d.ing.unit === "status" || d.prod?.mode === "status";
            const needText = isStatusMode
              ? "Przyprawa / do smaku"
              : `${formatNum(d.scaledAmount)} ${d.ing.unit}`;
            const statusIcon = d.status === "ok" ? "✅" : d.status === "warn" ? "⚠️" : "❌";
            const isPrepped = preppedSet.has(idx);
            return `
              <div class="ing-check-row ${d.status} ${isPrepped ? "is-prepped" : ""}" data-action="toggle-prep-ing" data-id="${activeRecipe.id}" data-ing-idx="${idx}">
                <div>
                  <div class="ing-name">
                    <span class="ing-prep-box">${isPrepped ? "✓" : ""}</span>
                    ${statusIcon} <strong>${escapeHtml(needText)}</strong> — ${escapeHtml(d.displayName)}
                  </div>
                </div>
                <div class="ing-meta">${escapeHtml(d.haveText)}</div>
              </div>
            `;
          })
          .join("")}
      </div>

      ${stepsSectionHtml}

      <div class="recipe-actions">
        ${
          evalRes.missingCount > 0
            ? `<button class="btn btn-primary" data-action="add-recipe-missing" data-id="${activeRecipe.id}">🛒 Dodaj braki do zakupów (${evalRes.missingCount})</button>`
            : ""
        }
        <button class="btn btn-secondary" data-action="plan-recipe" data-id="${activeRecipe.id}">📅 Zaplanuj w kalendarzu</button>
        <button class="btn btn-secondary" data-action="cook-recipe" data-id="${activeRecipe.id}">🍳 Ugotowane (odejmij składniki)</button>
      </div>

      <div class="detail-more-collapsible ${isMoreOpen ? "is-open" : ""}">
        <button type="button" class="detail-more-toggle" data-action="toggle-detail-more" data-id="${activeRecipe.id}">
          <span>✨ Więcej i przeróbki AI (zamienniki, makro, rodzina, zdjęcie)</span>
          <span>${isMoreOpen ? "▴" : "▾"}</span>
        </button>
        <div class="detail-more-body ${isMoreOpen ? "" : "hidden"}">
          ${inlineAiHtml}
          ${familyMatchHtml}
          ${macrosBarHtml}
          ${kidsSideBoxHtml}
          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
            ${sourceUrlHtml}
            ${activeTagsHtml}
            ${activeMembersHtml}
          </div>
          ${cookedHistoryMeta}
          ${mediaHtml}
        </div>
      </div>
    `;
  }

  // Render: Shopping Lists Bar & Shopping List
  function renderShoppingListsBar() {
    const barEl = document.getElementById("shopping-lists-bar");
    if (!barEl) return;

    const totalOpen = state.shoppingList.filter((i) => !i.checked).length;
    const pills = [
      `<button type="button" class="shop-list-pill ${activeShoppingListId === "all" ? "active" : ""}" data-list-id="all">
        📋 Wszystkie <span class="pill-count">${totalOpen}</span>
      </button>`
    ];

    const defaultListId = state.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;
    if (
      activeShoppingListId !== "all" &&
      !state.shoppingLists.some((l) => l.id === activeShoppingListId)
    ) {
      activeShoppingListId = defaultListId;
    }

    state.shoppingLists.forEach((lst) => {
      const count = state.shoppingList.filter(
        (i) => !i.checked && (i.listId || defaultListId) === lst.id
      ).length;
      const isActive = activeShoppingListId === lst.id;
      const editHtml = `<span class="shop-list-edit" data-action="edit-shop-list" data-list-id="${escapeHtml(lst.id)}" title="Edytuj lub usuń listę">✏️</span>`;
      pills.push(
        `<button type="button" class="shop-list-pill ${isActive ? "active" : ""}" data-list-id="${escapeHtml(lst.id)}">
          ${escapeHtml(lst.icon || "🏪")} ${escapeHtml(lst.name)} <span class="pill-count">${count}</span>${editHtml}
        </button>`
      );
    });

    pills.push(
      `<button type="button" class="shop-list-pill shop-list-add" id="btn-add-shop-list">+ Nowa lista</button>`
    );

    barEl.innerHTML = pills.join("");
  }

  function renderShopping() {
    renderShoppingListsBar();

    const bannerEl = document.getElementById("low-stock-banner");
    const listEl = document.getElementById("shopping-list");

    const coveredProductIds = new Set();
    state.shoppingList.forEach((i) => {
      if (i.productId) {
        coveredProductIds.add(i.productId);
      } else if (i.name) {
        const matched = findMatchingProduct(i.name);
        if (matched) coveredProductIds.add(matched.id);
      }
    });
    const missingLowProducts = state.products.filter((p) => isProductLow(p) && !coveredProductIds.has(p.id));

    if (missingLowProducts.length > 0) {
      const names = missingLowProducts.slice(0, 4).map((p) => p.name).join(", ");
      const more = missingLowProducts.length > 4 ? ` i ${missingLowProducts.length - 4} inne` : "";
      bannerEl.classList.remove("hidden");
      bannerEl.innerHTML = `
        <div>
          <strong>⚠️ W domu kończy się ${missingLowProducts.length} prod.:</strong>
          <span>${escapeHtml(names)}${more}</span>
        </div>
        <button class="btn btn-sm btn-primary" id="btn-sync-low">Dodaj wszystkie na listę</button>
      `;
    } else {
      bannerEl.classList.add("hidden");
    }

    const defaultListId = state.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;
    const visibleItems =
      activeShoppingListId === "all"
        ? state.shoppingList
        : state.shoppingList.filter((i) => (i.listId || defaultListId) === activeShoppingListId);

    const resolveShoppingItemTargetLoc = (item) => {
      const prod = (item.productId && getProductById(item.productId)) || findMatchingProduct(item.name);
      if (prod?.mode === "status") {
        const chosen =
          item.targetLocation && LOCATIONS.some((l) => l.id === item.targetLocation)
            ? item.targetLocation
            : prod.status === "ok"
            ? "spizarnia"
            : prod.location || "kuchnia";
        return LOCATIONS.find((l) => l.id === chosen) || LOCATIONS[1];
      }
      const locId =
        item.targetLocation && LOCATIONS.some((l) => l.id === item.targetLocation)
          ? item.targetLocation
          : prod
          ? getPreferredLocation(prod)
          : getDefaultLocationForCategory(migrateCategoryName(item.category, item.name), item.name);
      return LOCATIONS.find((l) => l.id === locId) || LOCATIONS.find((l) => l.id === "spizarnia") || LOCATIONS[2];
    };

    const buildHistoryHtml = () => {
      const hist = pruneShoppingHistory(state.shoppingHistory || []);
      if (hist.length === 0) return "";
      const rows = hist
        .map((h) => {
          const dt = h.archivedAt
            ? new Date(h.archivedAt).toLocaleDateString("pl-PL", { day: "2-digit", month: "2-digit" })
            : "";
          const badge = h.reason === "bought" ? "✅ Kupiono" : "🗑️ Usunięto";
          const qty = h.amount && h.unit && h.unit !== "status" ? ` · ${formatNum(h.amount)} ${escapeHtml(h.unit)}` : "";
          return `
            <div class="shop-history-row" data-hist-id="${h.id}">
              <div class="shop-history-info">
                <strong>${escapeHtml(h.name)}</strong>
                <span class="muted">${badge}${qty}${dt ? ` · ${dt}` : ""}</span>
              </div>
              <div class="shop-history-actions">
                <button type="button" class="btn btn-sm btn-secondary" data-action="restore-history-item" data-hist-id="${h.id}">+ Dodaj</button>
                <button type="button" class="icon-btn" data-action="delete-history-item" data-hist-id="${h.id}" title="Usuń z historii">✕</button>
              </div>
            </div>
          `;
        })
        .join("");
      return `
        <div class="shop-group shop-history-group collapsible-section ${shoppingHistoryExpanded ? "" : "is-collapsed"}">
          <div class="collapsible-header shop-group-title" data-action="toggle-shop-history">
            <span class="collapsible-title-left"><span class="collapse-chevron">▾</span> 📜 Historia / Archiwum zakupów (${hist.length})</span>
            <button type="button" class="btn btn-sm btn-secondary" id="btn-clear-shop-history" title="Usuń całą historię zakupów">🧹 Wyczyść</button>
          </div>
          <div class="collapsible-body">
            <p class="field-hint" style="margin:0 0 8px">Trzyma automatycznie ostatnie 30 dni (maks. 100 pozycji) — starsze same znikają.</p>
            <div class="shop-history-list">${rows}</div>
          </div>
        </div>
      `;
    };

    if (visibleItems.length === 0) {
      const activeListObj = activeShoppingListId === "all" ? null : getShoppingListById(activeShoppingListId);
      const emptyLabel = activeListObj
        ? `Lista „${escapeHtml(activeListObj.name)}” jest pusta 🎉`
        : "Lista zakupów jest pusta 🎉";
      listEl.innerHTML = `<div class="empty-state">${emptyLabel}</div>${buildHistoryHtml()}`;
      return;
    }

    const showListTag = activeShoppingListId === "all" && state.shoppingLists.length > 1;

    const renderShopItem = (item) => {
      const isStatus = item.unit === "status";
      const displayUnit = item.unit && item.unit !== "status" ? item.unit : "szt.";
      const step = getStepForUnit(displayUnit);
      const qtyControlsHtml = !isStatus
        ? `<div class="shop-qty-stepper">
            <button type="button" class="qty-btn" data-action="adj-shop-qty" data-delta="${-step}" title="Zmniejsz ilość">−</button>
            <span class="shop-qty-val" data-action="edit-shop-item" title="Kliknij, aby edytować">${
              item.amount ? `${formatNum(item.amount)} ${escapeHtml(displayUnit)}` : "—"
            }</span>
            <button type="button" class="qty-btn" data-action="adj-shop-qty" data-delta="${step}" title="Zwiększ ilość">+</button>
          </div>`
        : "";
      const listObj = showListTag ? getShoppingListById(item.listId) : null;
      const listTagHtml = listObj
        ? `<span class="shop-list-badge">${escapeHtml(listObj.icon || "🏪")} ${escapeHtml(listObj.name)}</span>`
        : "";
      const noteHtml = item.note
        ? `<div class="shop-note">📝 ${escapeHtml(item.note)}</div>`
        : "";
      const imgSrc = getShopImageSrc(item);
      const thumbHtml = imgSrc
        ? `<img src="${imgSrc}" alt="Zdjęcie produktu" class="shop-thumb" data-action="zoom-shop-img" />`
        : "";

      const targetLocMeta = resolveShoppingItemTargetLoc(item);
      const isLocPickerOpen = item.checked && openShopLocPickerId === item.id;
      const targetLocHtml = item.checked
        ? `
          <button type="button" class="shop-target-loc-pill" data-action="pick-shop-target-loc" title="Kliknij, aby zmienić gdzie trafi po zakupach">
            Do domu: → ${targetLocMeta.icon} ${escapeHtml(targetLocMeta.label)} ▾
          </button>
          ${
            isLocPickerOpen
              ? `<div class="shop-loc-picker-inline">
                  ${LOCATIONS.map(
                    (l) =>
                      `<button type="button" class="chip ${l.id === targetLocMeta.id ? "active" : ""}" data-action="set-shop-target-loc" data-loc="${l.id}">${l.icon} ${escapeHtml(l.label)}</button>`
                  ).join("")}
                </div>`
              : ""
          }
        `
        : "";

      return `
        <div class="shop-item ${item.checked ? "checked" : ""}" data-shop-id="${item.id}">
          <div class="shop-left">
            <input type="checkbox" class="shop-checkbox" ${item.checked ? "checked" : ""} />
            ${thumbHtml}
            <div class="shop-item-info">
              <div class="shop-item-name">${escapeHtml(item.name)} ${listTagHtml}</div>
              <div class="shop-source">${escapeHtml(item.sourceLabel || "Zakupy")}</div>
              ${targetLocHtml}
              ${noteHtml}
            </div>
          </div>
          <div class="shop-right">
            ${qtyControlsHtml}
            <button class="icon-btn" data-action="edit-shop-item" title="Edytuj (kategoria, ilość, notatka, zdjęcie)">✏️</button>
            <button class="btn btn-sm btn-secondary" data-action="restock-item" title="Dodaj kupione do spiżarni/lodówki">📥 Do zapasów</button>
            <button class="icon-btn" data-action="remove-shop-item" title="Usuń z listy">🗑️</button>
          </div>
        </div>
      `;
    };

    const unchecked = visibleItems.filter((i) => !i.checked);
    const checked = visibleItems.filter((i) => i.checked);

    const allCats = getOrderedShoppingCategories(activeShoppingListId);
    const knownKeys = new Set(allCats.map((c) => c.key));
    const groupsHtml = allCats.map((cat) => {
      const items = unchecked.filter((item) => {
        const rawCat = item.category || getProductById(item.productId)?.category || "Inne";
        const c = migrateCategoryName(rawCat, item.name);
        return cat.key === "Inne" ? !knownKeys.has(c) || c === "Inne" : c === cat.key;
      });
      if (items.length === 0) return "";
      const secKey = `shop:${cat.key}`;
      const collapsed = isSectionCollapsed(secKey);
      return `
        <div class="shop-group collapsible-section ${collapsed ? "is-collapsed" : ""}" data-collapse-key="${escapeHtml(secKey)}" data-drag-item="1" data-drag-scope="shopping-cats" data-drag-key="${escapeHtml(cat.key)}">
          <div class="collapsible-header shop-group-title" data-action="toggle-collapse" data-collapse-key="${escapeHtml(secKey)}">
            <span class="collapsible-title-left"><span class="collapse-chevron">▾</span> ${escapeHtml(cat.icon)} ${escapeHtml(cat.key)} (${items.length})</span>
            <span class="direct-drag-grip" title="Chwyć i przeciągnij, aby ustawić kolejność działów w sklepie">⠿</span>
          </div>
          <div class="collapsible-body">
            ${items.map(renderShopItem).join("")}
          </div>
        </div>
      `;
    }).join("");

    const checkedRestockable = checked;
    const checkedSecKey = "shop:__checked__";
    const checkedCollapsed = isSectionCollapsed(checkedSecKey);
    const destCounts = {};
    checked.forEach((it) => {
      const tl = resolveShoppingItemTargetLoc(it);
      destCounts[tl.id] = (destCounts[tl.id] || 0) + 1;
    });
    const destSummaryText = LOCATIONS.filter((l) => destCounts[l.id] > 0)
      .map((l) => `${l.icon} ${l.label} (${destCounts[l.id]})`)
      .join(" · ");

    const bulkTopBarHtml =
      checked.length > 0 || unchecked.length > 1
        ? `
          <div class="shop-bulk-toolbar">
            ${
              checked.length > 0
                ? `<button type="button" class="btn btn-sm btn-secondary" data-action="clear-checked-shop" title="Usuń wszystkie kupione pozycje z listy bez ponownego dodawania ich do Spiżarni (np. po dodaniu paragonu)">🗑️ Usuń wszystkie kupione (${checked.length})</button>`
                : ""
            }
            ${
              unchecked.length > 1
                ? `<button type="button" class="btn btn-sm btn-ghost" data-action="clear-unchecked-shop" title="Przenieś wszystkie pozostałe pozycje z tej listy do kosza / Historii">🗑️ Wyczyść listę (${unchecked.length})</button>`
                : ""
            }
          </div>
        `
        : "";

    const checkedHtml =
      checked.length > 0
        ? `
          <div class="shop-group collapsible-section ${checkedCollapsed ? "is-collapsed" : ""}" data-collapse-key="${checkedSecKey}">
            <div class="collapsible-header shop-group-title checked-title" data-action="toggle-collapse" data-collapse-key="${checkedSecKey}">
              <span class="collapsible-title-left"><span class="collapse-chevron">▾</span> ✅ Kupione (${checked.length})</span>
              <button type="button" class="btn btn-sm btn-secondary" data-action="clear-checked-shop" title="Usuń wszystkie kupione pozycje jednym kliknięciem">🗑️ Usuń wszystkie (${checked.length})</button>
            </div>
            <div class="collapsible-body">
              ${checked.map(renderShopItem).join("")}
              <div class="checked-footer-actions">
                ${destSummaryText ? `<div class="checked-dest-summary">📍 Trafią do domu: <strong>${destSummaryText}</strong> <span class="muted">(kliknij plakietkę wyżej, aby zmienić)</span></div>` : ""}
                ${
                  checkedRestockable.length > 0
                    ? `<button type="button" class="btn btn-sm btn-primary" id="btn-restock-all-checked">📥 Dodaj wszystkie kupione do domu (${checkedRestockable.length})</button>`
                    : ""
                }
                <button type="button" class="btn btn-sm btn-secondary" id="btn-clear-checked" data-action="clear-checked-shop">🗑️ Usuń kupione (${checked.length})</button>
              </div>
            </div>
          </div>
        `
        : "";

    listEl.innerHTML = bulkTopBarHtml + groupsHtml + checkedHtml + buildHistoryHtml();
  }

  function renderAll() {
    renderBadges();
    if (activeTab === "pantry") {
      renderPantry();
    } else if (activeTab === "recipes") {
      renderRecipes();
    } else if (activeTab === "shopping") {
      renderShopping();
    }
    scheduleNavHistorySync();
  }

  // Product Modal — Multiple expiry rows helper
  function addExpiryRow(entry = null) {
    const container = document.getElementById("prod-expiry-rows");
    if (!container) return;
    const row = document.createElement("div");
    row.className = "expiry-row";
    const locOptionsHtml = LOCATIONS.map(
      (l) =>
        `<option value="${escapeHtml(l.id)}" ${entry?.location === l.id ? "selected" : ""}>${l.icon} ${escapeHtml(l.label)}</option>`
    ).join("");
    row.innerHTML = `
      <input type="date" class="exp-date-input" value="${escapeHtml(entry?.date || "")}" />
      <input type="text" class="exp-note-input" placeholder="np. 1 op. / notatka" value="${escapeHtml(entry?.note || "")}" />
      <select class="exp-loc-select" title="Gdzie leży ta partia?">
        <option value="">Dowolne miejsce</option>
        ${locOptionsHtml}
      </select>
      <button type="button" class="icon-btn exp-remove-btn" title="Usuń datę">✕</button>
    `;
    row.querySelector(".exp-remove-btn").addEventListener("click", () => row.remove());
    container.appendChild(row);
  }

  // Product Modal
  function findShelfSectionById(shelfId) {
    if (!shelfId) return null;
    for (const loc of LOCATIONS) {
      const found = getZoneSections(loc.id).find((s) => s.id === shelfId);
      if (found) return found;
    }
    return (state.shelves || []).find((s) => s.id === shelfId) || null;
  }

  function isHouseholdShelfId(shelfId) {
    if (!shelfId) return false;
    if (shelfId === "sec_spi_dom") return true;
    const sec = findShelfSectionById(shelfId);
    const n = normSimple(sec?.name || "");
    if (!n) return false;
    return /\b(chemi|dom\s+i\s+czyst|czystosc|srodki\s+czyst|sprzatan|prani|kosmetyk|higien|lazienk)\b/.test(n);
  }

  function isMedicineShelfId(shelfId) {
    if (!shelfId) return false;
    const sec = findShelfSectionById(shelfId);
    const n = normSimple(sec?.name || "");
    if (!n) return false;
    return /\b(apteczk|leki|lekarstw|suplement)\b/.test(n);
  }

  function inferFoodCategoryFromShelfId(shelfId) {
    const map = {
      sec_spi_sypkie: "Sypkie",
      sec_spi_przetwory: "Przetwory",
      sec_spi_przyprawy: "Przyprawy",
      sec_spi_napoje: "Napoje",
      sec_spi_slodycze: "Słodycze",
      sec_spi_warzywa: "Warzywa",
      sec_lod_nabial: "Nabiał",
      sec_lod_warzywa: "Warzywa",
      sec_lod_wedliny: "Wędliny",
      sec_lod_napoje: "Napoje",
      sec_lod_sloiki: "Przetwory",
      sec_zam_mieso: "Mięso i ryby",
      sec_zam_warzywa: "Mrożonki",
      sec_zam_gotowe: "Mrożonki",
      sec_zam_slodkie: "Mrożonki",
      sec_zam_pieczywo: "Pieczywo"
    };
    if (map[shelfId]) return map[shelfId];
    const sec = findShelfSectionById(shelfId);
    if (sec?.name) {
      const exactCat = getAllCategories().find((c) => normSimple(c.key) === normSimple(sec.name));
      if (exactCat) return exactCat.key;
    }
    return "";
  }

  function getProductFormProfile() {
    if (productModalActiveKind === "household") return "household";
    if (productModalActiveKind === "medicine") return "medicine";
    const mode = document.getElementById("prod-mode")?.value || "quantity";
    if (mode === "status") return "spice";
    return "food";
  }

  function syncChemLocButtonsUI() {
    document.querySelectorAll("#chem-loc-switch [data-chem-loc]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.chemLoc === productModalChemLoc);
    });
  }

  function syncKindTopSwitchUI() {
    document.querySelectorAll("#prod-kind-top-switch [data-prod-kind]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.prodKind === productModalActiveKind);
    });
  }

  function setSingleDefaultLocationStock(targetLocId) {
    if (!targetLocId) return;
    LOCATIONS.forEach((loc) => {
      const inp = document.getElementById(`stock-${loc.id}`);
      if (inp) inp.value = loc.id === targetLocId ? 1 : 0;
    });
  }

  function openProductModal(productId = null, focusCarbs = false, prefill = null) {
    populateCategorySelects();
    const form = document.getElementById("form-product");
    form.reset();
    const moreDetails = document.getElementById("prod-more-details");
    if (moreDetails) moreDetails.open = Boolean(focusCarbs);
    const expContainer = document.getElementById("prod-expiry-rows");
    if (expContainer) expContainer.innerHTML = "";
    const deleteBtn = document.getElementById("btn-delete-product");
    pendingProductImage = "";
    pendingProductImagePath = "";
    pendingProductEan = "";
    const imgWrap = document.getElementById("prod-image-preview-wrap");
    if (imgWrap) imgWrap.classList.add("hidden");
    const openedCb = document.getElementById("prod-is-opened");
    const openedDetails = document.getElementById("prod-opened-details");
    if (openedCb) openedCb.checked = false;
    if (openedDetails) {
      openedDetails.classList.add("hidden");
      delete openedDetails.dataset.selectedFrac;
    }
    if (document.getElementById("prod-opened-rem")) document.getElementById("prod-opened-rem").value = "";
    if (document.getElementById("prod-opened-date")) document.getElementById("prod-opened-date").value = "";
    productModalSpiceOrigin = false;
    productModalManualModeLock = false;
    productModalManualCatLock = false;
    productModalManualStockTouched = false;
    productModalOriginLocation = prefill?.location || "";
    productModalActiveKind = "food";
    productModalChemLoc = "spizarnia";
    if (document.getElementById("chem-qty-input")) {
      document.getElementById("chem-qty-input").value = 1;
    }

    if (productId) {
      const p = getProductById(productId);
      if (!p) return;
      productModalManualModeLock = true;
      productModalManualCatLock = true;
      productModalManualStockTouched = true;
      productModalSpiceOrigin = Boolean(
        p.mode === "status" || p.category === "Przyprawy" || p.kitchenCabinetId === "cab_przyprawy"
      );
      pendingProductEan = p.ean || "";
      const normCat = migrateCategoryName(p.category, p.name);
      if (normCat === "Chemia" || isHouseholdShelfId(p.shelfId) || isHouseholdShelfId(p.zoneShelves?.spizarnia)) {
        productModalActiveKind = "household";
        const lazAmt = Number(p.stock?.lazienka) || 0;
        const spiAmt = Number(p.stock?.spizarnia) || 0;
        productModalChemLoc =
          (lazAmt > 0 && spiAmt <= 0) || (lazAmt <= 0 && spiAmt <= 0 && p.homeLocation === "lazienka")
            ? "lazienka"
            : "spizarnia";
        if (document.getElementById("chem-qty-input")) {
          document.getElementById("chem-qty-input").value = Math.max(0, Math.round(spiAmt + lazAmt));
        }
      } else if (normCat === "Apteczka") {
        productModalActiveKind = "medicine";
        if (document.getElementById("chem-qty-input")) {
          document.getElementById("chem-qty-input").value = Math.max(0, Math.round(getTotalStock(p)));
        }
      }
      document.getElementById("modal-product-title").textContent = "Edytuj produkt";
      document.getElementById("prod-id").value = p.id;
      document.getElementById("prod-name").value = p.name;
      document.getElementById("prod-category").value =
        productModalActiveKind === "household" ? "Chemia" : productModalActiveKind === "medicine" ? "Apteczka" : normCat;
      document.getElementById("prod-mode").value = productModalActiveKind === "food" ? p.mode : "quantity";
      if (document.getElementById("prod-shelf")) {
        document.getElementById("prod-shelf").value = p.shelfId || "";
      }
      if (document.getElementById("prod-kitchen-cabinet")) {
        document.getElementById("prod-kitchen-cabinet").value = p.kitchenCabinetId || "";
      }
      deleteBtn.classList.remove("hidden");

      const existingImg = getProductImageSrc(p);
      if (existingImg || p.imagePath) {
        pendingProductImage = p.imageDataUrl || "";
        pendingProductImagePath = p.imagePath || "";
        if (existingImg && imgWrap && productModalActiveKind === "food") {
          document.getElementById("prod-image-preview").src = existingImg;
          imgWrap.classList.remove("hidden");
        }
      }

      if (p.mode === "quantity") {
        document.getElementById("prod-unit").value = p.unit;
        document.getElementById("prod-min").value = p.minThreshold ?? 0;
        document.getElementById("prod-pkg-amt").value = p.packageAmount || "";
        document.getElementById("prod-pkg-unit").value = p.packageUnit || "ml";
        const entries = getProductExpiryEntries(p);
        if (entries.length > 0) {
          entries.forEach((e) => addExpiryRow(e));
        } else {
          addExpiryRow();
        }
        document.getElementById("prod-carbs").value =
          p.carbsPerBase !== null && p.carbsPerBase !== undefined && p.carbsPerBase !== "" ? p.carbsPerBase : "";
        document.getElementById("prod-carbs-basis").value =
          p.carbsBasis || getDefaultCarbsBasis(p.unit, p.packageAmount, p.packageUnit);
        LOCATIONS.forEach((loc) => {
          const inp = document.getElementById(`stock-${loc.id}`);
          if (inp) inp.value = p.stock?.[loc.id] ?? 0;
        });

        if (p.isOpened && openedCb) {
          openedCb.checked = true;
          openedDetails?.classList.remove("hidden");
          if (document.getElementById("prod-opened-rem")) {
            document.getElementById("prod-opened-rem").value = p.openedRemaining > 0 ? p.openedRemaining : "";
          }
          if (document.getElementById("prod-opened-unit")) {
            document.getElementById("prod-opened-unit").value =
              p.openedUnit || p.packageUnit || p.unit || "g";
          }
          if (document.getElementById("prod-opened-date")) {
            document.getElementById("prod-opened-date").value = p.openedDate || "";
          }
        }
      } else {
        document.getElementById("prod-status-loc").value = p.location || "kuchnia";
        document.getElementById("prod-status-val").value = p.status || "ok";
        if (document.getElementById("prod-pantry-spare")) {
          document.getElementById("prod-pantry-spare").value = Math.max(0, Math.round(Number(p.pantrySpareCount) || 0));
        }
        populateSpiceGroupSelects();
        if (document.getElementById("prod-spice-group")) {
          const resolvedGrp = p.spiceGroup ? resolveProductSpiceGroup(p) : null;
          document.getElementById("prod-spice-group").value =
            resolvedGrp && resolvedGrp.isExplicit ? resolvedGrp.groupKey : "";
        }
      }
    } else {
      document.getElementById("modal-product-title").textContent = "Dodaj produkt";
      document.getElementById("prod-id").value = "";
      document.getElementById("prod-mode").value = "quantity";
      document.getElementById("prod-unit").value = "szt.";
      document.getElementById("prod-carbs").value = "";
      if (document.getElementById("prod-pantry-spare")) document.getElementById("prod-pantry-spare").value = 0;
      if (document.getElementById("prod-status-loc")) document.getElementById("prod-status-loc").value = "kuchnia";
      if (document.getElementById("prod-status-val")) document.getElementById("prod-status-val").value = "ok";
      populateSpiceGroupSelects();
      if (document.getElementById("prod-spice-group")) document.getElementById("prod-spice-group").value = "";
      if (prefill) {
        if (prefill.ean) pendingProductEan = String(prefill.ean).replace(/\D/g, "");
        if (prefill.name) document.getElementById("prod-name").value = prefill.name;
        const isSpicePrefill =
          prefill.kitchenCabinetId === "cab_przyprawy" ||
          prefill.category === "Przyprawy" ||
          prefill.mode === "status" ||
          Boolean(prefill.spiceGroup);
        if (isSpicePrefill) {
          productModalSpiceOrigin = true;
          productModalManualModeLock = true;
          productModalActiveKind = "food";
          document.getElementById("prod-category").value = "Przyprawy";
          document.getElementById("prod-mode").value = "status";
          if (document.getElementById("prod-kitchen-cabinet")) {
            document.getElementById("prod-kitchen-cabinet").value = "cab_przyprawy";
          }
          if (document.getElementById("prod-status-loc")) {
            document.getElementById("prod-status-loc").value = prefill.location || "kuchnia";
          }
          if (prefill.spiceGroup && document.getElementById("prod-spice-group")) {
            document.getElementById("prod-spice-group").value = prefill.spiceGroup;
          }
        } else if (
          prefill.category === "Chemia" ||
          prefill.location === "lazienka" ||
          isHouseholdShelfId(prefill.shelfId)
        ) {
          productModalActiveKind = "household";
          productModalChemLoc = prefill.location === "lazienka" ? "lazienka" : "spizarnia";
          document.getElementById("prod-category").value = "Chemia";
        } else if (
          prefill.category === "Apteczka" ||
          prefill.location === "apteczka" ||
          isMedicineShelfId(prefill.shelfId)
        ) {
          productModalActiveKind = "medicine";
          document.getElementById("prod-category").value = "Apteczka";
        } else if (prefill.category) {
          document.getElementById("prod-category").value = migrateCategoryName(prefill.category, prefill.name);
        } else if (prefill.shelfId) {
          const inferredShelfCat = inferFoodCategoryFromShelfId(prefill.shelfId);
          if (inferredShelfCat) {
            document.getElementById("prod-category").value = inferredShelfCat;
          }
        }
        if (prefill.shelfId && document.getElementById("prod-shelf")) {
          document.getElementById("prod-shelf").value = prefill.shelfId;
        }
        if (prefill.kitchenCabinetId && document.getElementById("prod-kitchen-cabinet")) {
          document.getElementById("prod-kitchen-cabinet").value = prefill.kitchenCabinetId;
        }
        if (prefill.unit) document.getElementById("prod-unit").value = prefill.unit;
        if (prefill.packageAmount) document.getElementById("prod-pkg-amt").value = prefill.packageAmount;
        if (prefill.packageUnit) document.getElementById("prod-pkg-unit").value = prefill.packageUnit;
        if (prefill.carbsPerBase !== undefined && prefill.carbsPerBase !== null) {
          document.getElementById("prod-carbs").value = prefill.carbsPerBase;
        }
        if (prefill.carbsBasis) document.getElementById("prod-carbs-basis").value = prefill.carbsBasis;
        const defLoc =
          prefill.location ||
          (prefill.shelfId ? findShelfSectionById(prefill.shelfId)?.location : "") ||
          getDefaultLocationForCategory(document.getElementById("prod-category").value, prefill.name || "");
        setSingleDefaultLocationStock(defLoc);
        addExpiryRow(defLoc === "apteczka" ? { date: "", note: "", location: "apteczka" } : null);
      } else {
        document.getElementById("prod-carbs-basis").value = getDefaultCarbsBasis(
          document.getElementById("prod-unit").value,
          0,
          "ml"
        );
        addExpiryRow();
      }
      deleteBtn.classList.add("hidden");
    }
    const backSpiceBar = document.getElementById("prod-back-spice-bar");
    if (backSpiceBar) {
      backSpiceBar.classList.toggle("hidden", Boolean(productId) || !productModalSpiceOrigin);
    }
    syncKindTopSwitchUI();
    syncChemLocButtonsUI();
    toggleProductModeFields();
    openModal("modal-product");
    if (focusCarbs) {
      setTimeout(() => document.getElementById("prod-carbs")?.focus(), 40);
    }
  }

  function syncCarbsBasisFromUnit() {
    const carbsInput = document.getElementById("prod-carbs");
    if (carbsInput && carbsInput.value.trim() !== "") return;
    const unit = document.getElementById("prod-unit").value;
    const pkgAmt = Number(document.getElementById("prod-pkg-amt").value) || 0;
    const pkgUnit = document.getElementById("prod-pkg-unit").value;
    document.getElementById("prod-carbs-basis").value = getDefaultCarbsBasis(unit, pkgAmt, pkgUnit);
  }

  function syncShelfFieldVisibility() {
    const cabSel = document.getElementById("prod-kitchen-cabinet");
    const shSel = document.getElementById("prod-shelf");
    const shelvesRow = document.getElementById("prod-shelves-row");
    const expiryWrap = document.getElementById("prod-expiry-wrap");
    if (!cabSel || !shSel) return;
    const cabField = cabSel.closest(".field");
    const shField = shSel.closest(".field");
    const mode = document.getElementById("prod-mode").value;
    const profile = getProductFormProfile();
    const isHousehold = profile === "household";
    const isMedicine = profile === "medicine";
    const isSimpleKind = isHousehold || isMedicine;

    syncKindTopSwitchUI();
    syncChemLocButtonsUI();

    document.getElementById("prod-household-panel")?.classList.toggle("hidden", !isSimpleKind);
    document.getElementById("chem-loc-field")?.classList.toggle("hidden", !isHousehold);
    const qtyLbl = document.getElementById("chem-qty-label");
    if (qtyLbl) {
      qtyLbl.textContent = isMedicine ? "Ile opakowań w Apteczce?" : "Ile zamkniętych sztuk?";
    }
    const qtyUnitLbl = document.getElementById("chem-qty-unit-label");
    if (qtyUnitLbl) {
      qtyUnitLbl.textContent = isMedicine ? "op." : "szt.";
    }

    const nameLabel = document.getElementById("prod-name-label");
    if (nameLabel) {
      nameLabel.textContent = isHousehold ? "Nazwa chemii / kosmetyku" : isMedicine ? "Nazwa leku / produktu" : "Nazwa produktu";
    }
    const nameInput = document.getElementById("prod-name");
    if (nameInput) {
      if (isHousehold) {
        nameInput.placeholder = "np. Coccolino, Żel pod prysznic, Płyn do naczyń";
      } else if (isMedicine) {
        nameInput.placeholder = "np. Ibuprom, Witamina D, Plastry";
      } else if (profile === "spice") {
        nameInput.placeholder = "np. Papryka wędzona, Oregano, Kurkuma";
      } else {
        nameInput.placeholder = "np. Mleko 3,2%, Mąka pszenna, Pierś z kurczaka";
      }
    }

    // Hide all culinary panels when Chemia or Apteczka is active
    document.getElementById("prod-mode-top-switch")?.classList.toggle("hidden", isSimpleKind);
    document.getElementById("prod-quantity-fields")?.classList.toggle("hidden", isSimpleKind || mode !== "quantity");
    document.getElementById("prod-status-fields")?.classList.toggle("hidden", isSimpleKind || mode !== "status");
    document.getElementById("prod-more-details")?.classList.toggle("hidden", isSimpleKind);
    document.getElementById("prod-photo-field")?.classList.toggle("hidden", isHousehold);
    if (isHousehold) {
      document.getElementById("prod-image-preview-wrap")?.classList.add("hidden");
    }

    if (isSimpleKind) {
      shelvesRow?.classList.add("hidden");
      if (expiryWrap) {
        expiryWrap.classList.toggle("hidden", isHousehold);
      }
      return;
    }

    let kitchen = false;
    let otherWithShelves = false;
    let flatZoneStock = false;
    const stockValues = {};
    LOCATIONS.forEach((l) => {
      stockValues[l.id] = Number(document.getElementById(`stock-${l.id}`)?.value) || 0;
    });

    if (mode === "status") {
      const loc = document.getElementById("prod-status-loc").value;
      if (loc === "kuchnia") kitchen = true;
      else if (isFlatZone(loc)) flatZoneStock = true;
      else otherWithShelves = true;
    } else {
      LOCATIONS.forEach((l) => {
        const v = stockValues[l.id];
        if (v > 0) {
          if (l.id === "kuchnia") kitchen = true;
          else if (isFlatZone(l.id)) flatZoneStock = true;
          else otherWithShelves = true;
        }
      });
    }
    if (!kitchen && !otherWithShelves && !flatZoneStock) {
      kitchen = true;
      otherWithShelves = true;
    }
    cabField.classList.toggle("hidden", !kitchen);
    shField.classList.toggle("hidden", !otherWithShelves);
    shelvesRow?.classList.toggle("hidden", !kitchen && !otherWithShelves);

    document.querySelectorAll("#prod-stock-grid [data-loc-field]").forEach((el) => {
      const locId = el.dataset.locField;
      const hasStock = (stockValues[locId] || 0) > 0;
      const show = (locId !== "lazienka" && locId !== "apteczka") || hasStock;
      el.classList.toggle("hidden", !show);
    });

    const unitVal = document.getElementById("prod-unit")?.value || "szt.";
    document.getElementById("prod-unit-row")?.classList.remove("hidden");
    document.getElementById("prod-mode-field")?.classList.remove("hidden");
    document.getElementById("prod-carbs-row")?.classList.toggle("hidden", mode !== "quantity");
    document.getElementById("prod-opened-box")?.classList.toggle("hidden", mode !== "quantity");
    document.getElementById("prod-package-fields")?.classList.toggle("hidden", mode !== "quantity" || unitVal !== "szt.");
    const moreSummary = document.getElementById("prod-more-summary");
    if (moreSummary) {
      moreSummary.textContent = "⚙️ Więcej opcji (kategoria, alert, opakowanie, węglowodany)";
    }

    if (expiryWrap) {
      expiryWrap.classList.toggle("hidden", mode !== "quantity");
    }
  }

  function toggleProductModeFields() {
    const mode = document.getElementById("prod-mode").value;
    document.querySelectorAll("#prod-mode-top-switch [data-set-prod-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.setProdMode === mode);
    });
    document.getElementById("prod-quantity-more")?.classList.toggle("hidden", mode !== "quantity");
    syncCarbsBasisFromUnit();
    syncShelfFieldVisibility();
  }

  document.getElementById("form-product")?.addEventListener("input", syncShelfFieldVisibility);
  document.getElementById("form-product")?.addEventListener("change", syncShelfFieldVisibility);

  // Recipe Modal — Smart Ingredient Rows (culinary autocomplete + custom names + unit conversion)
  function getCulinaryPantryProducts() {
    return (state.products || []).filter((p) => isCategoryIncludedInRecipes(p.category));
  }

  function renderFormMacrosPreview() {
    const bar = document.getElementById("rec-macros-form-bar");
    if (!bar) return;
    if (!pendingRecipeMacros) {
      bar.classList.add("hidden");
      bar.innerHTML = "";
      return;
    }
    const m = pendingRecipeMacros;
    const chips = [];
    if (m.kcal !== null && m.kcal !== undefined) chips.push(`<span class="macro-chip">🔥 ${Math.round(m.kcal)} kcal</span>`);
    if (m.protein !== null && m.protein !== undefined) chips.push(`<span class="macro-chip">🥩 B: ${formatNum(m.protein)} g</span>`);
    if (m.fat !== null && m.fat !== undefined) chips.push(`<span class="macro-chip">🧈 T: ${formatNum(m.fat)} g</span>`);
    if (m.netCarbs !== null && m.netCarbs !== undefined) {
      chips.push(`<span class="macro-chip carbs-highlight">🥑 W netto: ${formatNum(m.netCarbs)} g</span>`);
    }
    if (!chips.length) {
      bar.classList.add("hidden");
      bar.innerHTML = "";
      return;
    }
    bar.classList.remove("hidden");
    bar.innerHTML = `
      <div class="macro-pills-row">
        <strong style="font-size:0.78rem; color:var(--muted);">Szacowane makro na porcję:</strong>
        ${chips.join("")}
      </div>
    `;
  }

  function setRecipeModalAdvanced(open) {
    recipeModalAdvancedOpen = Boolean(open);
    const body = document.getElementById("rec-advanced-body");
    const btn = document.getElementById("btn-toggle-rec-advanced");
    body?.classList.toggle("hidden", !recipeModalAdvancedOpen);
    btn?.setAttribute("aria-expanded", recipeModalAdvancedOpen ? "true" : "false");
    btn?.classList.toggle("is-open", recipeModalAdvancedOpen);
  }

  function setRecipeModalStep(step) {
    const prevStep = recipeModalStep;
    if (recipeModalStep && recipeModalStep !== "loading" && step !== recipeModalStep) {
      recipeModalPrevStep = recipeModalStep;
    }
    recipeModalStep = step;
    if (step === "loading" && prevStep !== "loading") {
      document.getElementById("rec-loading-spinner-box")?.classList.remove("hidden");
      document.getElementById("rec-loading-error-box")?.classList.add("hidden");
    }
    const views = ["choose", "voice", "paste", "loading", "preview", "form"];
    views.forEach((v) => {
      document.getElementById(`rec-step-${v}`)?.classList.toggle("hidden", v !== step);
    });

    const isEditingExisting = Boolean(document.getElementById("rec-id")?.value);
    const backBtn = document.getElementById("btn-rec-step-back");
    const favBtn = document.getElementById("btn-rec-form-fav");
    const titleEl = document.getElementById("modal-recipe-title");

    if (backBtn) {
      const showBack = !isEditingExisting && step !== "choose" && step !== "loading";
      backBtn.classList.toggle("hidden", !showBack);
    }
    if (favBtn) {
      favBtn.classList.toggle("hidden", step !== "form" && step !== "preview");
    }
    if (titleEl) {
      if (isEditingExisting) {
        titleEl.textContent = "Edytuj przepis";
      } else if (step === "choose") {
        titleEl.textContent = "Jak dodać przepis?";
      } else if (step === "voice") {
        titleEl.textContent = "🎤 Powiedz własnymi słowami";
      } else if (step === "paste") {
        titleEl.textContent = "🌐 Wklej link lub tekst";
      } else if (step === "loading") {
        titleEl.textContent = "✨ Układam przepis...";
      } else if (step === "preview") {
        titleEl.textContent = "✨ Sprawdź i zapisz";
      } else {
        titleEl.textContent = "✍️ Wpisz przepis";
      }
    }

    if (step === "preview") {
      renderRecipeAiPreview();
    }
  }

  function renderRecipeAiPreview() {
    const current = collectCurrentRecipeFormObj();
    const titleEl = document.getElementById("rec-preview-title");
    const metaEl = document.getElementById("rec-preview-meta");
    const catWrap = document.getElementById("rec-preview-cat-chips");
    const ingsEl = document.getElementById("rec-preview-ings");
    const stepsEl = document.getElementById("rec-preview-steps");
    const morePhotosEl = document.getElementById("rec-preview-more-photos");

    if (titleEl) titleEl.textContent = current.name || "Nowy przepis";
    if (metaEl) {
      const badges = [];
      if (current.prepTime) badges.push(`⏱️ ${current.prepTime} min`);
      if (current.portions) badges.push(`🍽️ ${formatNum(current.portions)} ${formatPortionWord(current.portions)}`);
      if ((current.tags || []).includes("keto")) badges.push(`🥑 Keto`);
      if (current.macrosPerPortion?.kcal) badges.push(`🔥 ~${Math.round(current.macrosPerPortion.kcal)} kcal/por.`);
      metaEl.innerHTML = badges.map((b) => `<span class="tag-pill">${escapeHtml(b)}</span>`).join("");
    }

    if (catWrap) {
      const cats = getAllRecipeCategories();
      catWrap.innerHTML = cats
        .map(
          (c) =>
            `<button type="button" class="chip ${current.mealCategory === c.key ? "active" : ""}" data-preview-cat="${escapeHtml(c.key)}">${escapeHtml(c.icon)} ${escapeHtml(c.key)}</button>`
        )
        .join("");
    }

    renderOcrAudienceQuickBar();

    if (ingsEl) {
      ingsEl.innerHTML =
        current.ingredients.length === 0
          ? `<li class="muted">Brak składników — kliknij „Popraw coś ręcznie”, aby dopisać</li>`
          : current.ingredients
              .map((ing) => {
                const isSt = ing.mode === "status" || ing.unit === "status";
                return isSt
                  ? `<li>🧂 ${escapeHtml(ing.name)} <span class="muted">(przyprawa)</span></li>`
                  : `<li><strong>${formatNum(ing.amount)} ${escapeHtml(ing.unit)}</strong> — ${escapeHtml(ing.name)}</li>`;
              })
              .join("");
    }

    if (stepsEl) {
      const steps = splitRecipeSteps(current.notes);
      stepsEl.innerHTML =
        steps.length === 0
          ? `<p class="muted" style="margin:0;">Brak opisu przygotowania.</p>`
          : `<ol class="rec-preview-steps-list">${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>`;
    }

    morePhotosEl?.classList.toggle("hidden", !recipeModalCameFromPhoto || pendingRecipeImages.length >= 5);
  }

  function syncRecipeFormFavBtn() {
    const btn = document.getElementById("btn-rec-form-fav");
    if (!btn) return;
    btn.textContent = pendingRecipeFavorite ? "⭐" : "☆";
    btn.classList.toggle("is-fav", pendingRecipeFavorite);
    btn.setAttribute("aria-pressed", String(pendingRecipeFavorite));
  }

  function addIngredientRow(ing = null) {
    const container = document.getElementById("recipe-ingredients-rows");
    if (!container) return;
    const row = document.createElement("div");
    row.className = "ing-row-edit";

    const matchedProd = ing ? resolveIngredientProd(ing) : null;
    const initialName = ing ? getIngredientName(ing) : "";
    const isStatus = Boolean(
      ing
        ? ing.mode === "status" || ing.unit === "status" || (!ing.unit && matchedProd?.mode === "status")
        : false
    );
    const defaultUnit = isStatus
      ? "status"
      : ing?.unit ||
        (matchedProd?.unit === "szt." && matchedProd?.packageUnit ? matchedProd.packageUnit : matchedProd?.unit || "g");

    if (matchedProd) row.dataset.productId = matchedProd.id;
    if (ing?.category) row.dataset.category = ing.category;
    if (ing?.carbsPerBase !== undefined && ing?.carbsPerBase !== null && ing?.carbsPerBase !== "") {
      row.dataset.carbsPerBase = String(ing.carbsPerBase);
      if (ing.carbsBasis) row.dataset.carbsBasis = ing.carbsBasis;
    }

    const unitOptions = [
      { val: "g", label: "g" },
      { val: "kg", label: "kg" },
      { val: "ml", label: "ml" },
      { val: "l", label: "l" },
      { val: "szt.", label: "szt." },
      { val: "status", label: "🧂 przyprawa" }
    ];

    row.innerHTML = `
      <div class="ing-name-wrap">
        <input
          type="text"
          class="ing-name-input"
          placeholder="Składnik lub np. „2 łyżki oliwy”..."
          value="${escapeHtml(initialName)}"
          autocomplete="off"
        />
        <div class="ing-pantry-status"></div>
        <div class="ing-suggest-menu hidden"></div>
      </div>
      <input
        type="number"
        class="ing-amt-input ${isStatus ? "hidden" : ""}"
        min="0.01"
        step="any"
        value="${isStatus ? 1 : ing?.amount ?? 100}"
      />
      <select class="ing-unit-select" title="Jednostka miary lub przyprawa bez ważenia">
        ${unitOptions
          .map((u) => `<option value="${u.val}" ${defaultUnit === u.val ? "selected" : ""}>${u.label}</option>`)
          .join("")}
      </select>
      <button type="button" class="icon-btn btn-remove-ing" title="Usuń składnik">✕</button>
    `;

    const nameInput = row.querySelector(".ing-name-input");
    const statusBox = row.querySelector(".ing-pantry-status");
    const menuBox = row.querySelector(".ing-suggest-menu");
    const amtInput = row.querySelector(".ing-amt-input");
    const unitSel = row.querySelector(".ing-unit-select");

    const updatePantryLinkBadge = () => {
      const val = nameInput.value.trim();
      if (!val) {
        delete row.dataset.productId;
        statusBox.innerHTML = "";
        return;
      }
      const exactIdProd = row.dataset.productId ? getProductById(row.dataset.productId) : null;
      const prod =
        exactIdProd && normSimple(exactIdProd.name) === normSimple(val) ? exactIdProd : findMatchingProduct(val);
      if (prod && isCategoryIncludedInRecipes(prod.category)) {
        row.dataset.productId = prod.id;
        row.dataset.category = prod.category;
        const have = prod.mode === "status" ? prod.status !== "out" : getTotalStock(prod) > 0;
        statusBox.innerHTML = `<span class="ing-pantry-badge in-pantry">${
          have ? "🟢 W Spiżarni" : "📦 Znany produkt"
        } (${escapeHtml(prod.name)})</span>`;
      } else {
        delete row.dataset.productId;
        if (isPantryStapleName(val)) {
          statusBox.innerHTML = `<span class="ing-pantry-badge in-pantry">🧂 Baza kuchenna</span>`;
        } else {
          statusBox.innerHTML = `<span class="ing-pantry-badge new-ing">🆕 Spoza Spiżarni</span>`;
        }
      }
    };

    const applyProductChoice = (prod) => {
      nameInput.value = prod.name;
      row.dataset.productId = prod.id;
      row.dataset.category = prod.category;
      if (prod.carbsPerBase !== undefined && prod.carbsPerBase !== null && prod.carbsPerBase !== "") {
        row.dataset.carbsPerBase = String(prod.carbsPerBase);
        row.dataset.carbsBasis = prod.carbsBasis || getDefaultCarbsBasis(prod.unit, prod.packageAmount, prod.packageUnit);
      } else {
        delete row.dataset.carbsPerBase;
        delete row.dataset.carbsBasis;
      }
      if (prod.mode === "status") {
        unitSel.value = "status";
        amtInput.classList.add("hidden");
      } else {
        unitSel.value = prod.unit === "szt." && prod.packageUnit ? prod.packageUnit : prod.unit || "g";
        amtInput.classList.remove("hidden");
      }
      menuBox.classList.add("hidden");
      updatePantryLinkBadge();
    };

    const renderSuggestions = () => {
      const q = normSimple(nameInput.value);
      const culinary = getCulinaryPantryProducts();
      const matches = culinary
        .filter((p) => !q || normSimple(p.name).includes(q) || normSimple(p.category).includes(q))
        .sort((a, b) => {
          const ha = a.mode === "status" ? (a.status !== "out" ? 1 : 0) : getTotalStock(a) > 0 ? 1 : 0;
          const hb = b.mode === "status" ? (b.status !== "out" ? 1 : 0) : getTotalStock(b) > 0 ? 1 : 0;
          if (hb !== ha) return hb - ha;
          return a.name.localeCompare(b.name, "pl");
        })
        .slice(0, 8);

      if (matches.length === 0) {
        menuBox.classList.add("hidden");
        menuBox.innerHTML = "";
        return;
      }

      menuBox.innerHTML = matches
        .map((p) => {
          const stockTxt =
            p.mode === "status"
              ? STATUS_META[p.status]?.label || "Status"
              : getTotalStock(p) > 0
              ? `🟢 masz ${formatNum(getTotalStock(p))} ${p.unit}`
              : "0 w domu";
          return `
            <button type="button" class="ing-suggest-item" data-pick-prod="${p.id}">
              <span>${escapeHtml(p.name)}</span>
              <span class="ing-suggest-meta">${escapeHtml(p.category)} · ${escapeHtml(stockTxt)}</span>
            </button>
          `;
        })
        .join("");
      menuBox.classList.remove("hidden");
    };

    nameInput.addEventListener("focus", () => renderSuggestions());
    nameInput.addEventListener("input", () => {
      delete row.dataset.productId;
      delete row.dataset.category;
      delete row.dataset.carbsPerBase;
      delete row.dataset.carbsBasis;
      renderSuggestions();
      updatePantryLinkBadge();
    });

    nameInput.addEventListener("blur", () => {
      setTimeout(() => {
        menuBox.classList.add("hidden");
        // Check if user typed an inline culinary measure like "2 łyżki oliwy" or "1/2 szklanki mąki"
        const raw = nameInput.value.trim();
        const linkedProd = row.dataset.productId ? getProductById(row.dataset.productId) : null;
        const alreadyMatchesLinked = linkedProd && normSimple(linkedProd.name) === normSimple(raw);
        if (raw && !alreadyMatchesLinked && /\d/.test(raw)) {
          const parsed = parseSingleIngredientInput(raw);
          if (parsed && parsed.name && parsed.amount !== null && parsed.unit) {
            const matchedProdOnBlur = findMatchingProduct(parsed.name);
            const matchedStapleOnBlur = !matchedProdOnBlur ? findMatchingStaple(parsed.name) : null;
            nameInput.value = matchedProdOnBlur?.name || matchedStapleOnBlur || parsed.name;
            amtInput.value = parsed.amount;
            unitSel.value = parsed.unit;
            amtInput.classList.remove("hidden");
            if (parsed.convertedFrom) {
              showToast(`✨ Przeliczono „${parsed.convertedFrom}” → ${formatNum(parsed.amount)} ${parsed.unit}`);
            }
          }
        }
        updatePantryLinkBadge();
      }, 150);
    });

    menuBox.addEventListener("mousedown", (e) => {
      const btn = e.target.closest("[data-pick-prod]");
      if (!btn) return;
      e.preventDefault();
      const prod = getProductById(btn.dataset.pickProd);
      if (prod) applyProductChoice(prod);
    });

    unitSel.addEventListener("change", () => {
      const statusMode = unitSel.value === "status";
      amtInput.classList.toggle("hidden", statusMode);
    });

    row.querySelector(".btn-remove-ing").addEventListener("click", () => {
      row.remove();
      syncRecipeIdeaExpandBar();
    });
    container.appendChild(row);
    updatePantryLinkBadge();
    syncRecipeIdeaExpandBar();
  }

  function parseIngredientsText(text) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-•*\s]+/, "").trim())
      .filter(Boolean);

    let addedIngs = 0;

    lines.forEach((line) => {
      const parsed = parseSingleIngredientInput(line);
      if (!parsed || !parsed.name) return;

      const cleanName = parsed.name;
      const prod = findMatchingProduct(cleanName);
      const isCulinaryProd = prod && isCategoryIncludedInRecipes(prod.category) ? prod : null;
      const guessedCat = isCulinaryProd?.category || guessCategoryByName(cleanName);
      const isSpiceFallback = (parsed.amount === null || !parsed.unit) && (guessedCat === "Przyprawy" || isPantryStapleName(cleanName));
      const mode = isCulinaryProd?.mode === "status" || isSpiceFallback ? "status" : "quantity";
      const unit = mode === "status" ? "status" : parsed.unit || isCulinaryProd?.unit || "szt.";
      const amount = mode === "status" ? 1 : parsed.amount || 1;

      addIngredientRow({
        productId: isCulinaryProd ? isCulinaryProd.id : null,
        name: isCulinaryProd ? isCulinaryProd.name : cleanName,
        mode,
        amount,
        unit,
        category: guessedCat
      });
      addedIngs++;
    });

    return { addedIngs, createdProds: 0 };
  }

  function ensureProductForShoppingItem(item) {
    if (item.productId) {
      const existing = getProductById(item.productId);
      if (existing) return existing;
    }
    const matched = findMatchingProduct(item.name);
    if (matched) {
      item.productId = matched.id;
      return matched;
    }
    const cleanName = String(item.name || "").trim();
    if (!cleanName) return null;
    const cat = migrateCategoryName(item.category || guessCategoryByName(cleanName), cleanName);
    const isStatus = item.unit === "status" || cat === "Przyprawy";
    const unit = isStatus ? "szt." : item.unit && ["g", "kg", "ml", "l", "szt."].includes(item.unit) ? item.unit : "szt.";
    const prod = isStatus
      ? {
          id: uid("p"),
          name: cleanName,
          category: cat,
          mode: "status",
          location: "kuchnia",
          kitchenCabinetId: cat === "Przyprawy" ? "cab_przyprawy" : "",
          zoneShelves: cat === "Przyprawy" ? { kuchnia: "cab_przyprawy" } : {},
          status: "out",
          pantrySpareCount: 0
        }
      : {
          id: uid("p"),
          name: cleanName,
          category: cat,
          mode: "quantity",
          unit,
          minThreshold: 0,
          stock: createEmptyStock()
        };
    if (item.imageDataUrl) prod.imageDataUrl = item.imageDataUrl;
    if (item.imagePath) prod.imagePath = item.imagePath;
    state.products.push(prod);
    item.productId = prod.id;
    return prod;
  }

  let pendingRecipeSaveCallback = null;

  function openRecipeModal(recipeId = null, prefill = null) {
    recipeModalSessionId++;
    pendingRecipeSaveCallback = typeof prefill?.onSavedCallback === "function" ? prefill.onSavedCallback : null;
    populateCategorySelects();
    const form = document.getElementById("form-recipe");
    form.reset();
    document.getElementById("recipe-ingredients-rows").innerHTML = "";
    if (document.getElementById("rec-quick-ing-input")) document.getElementById("rec-quick-ing-input").value = "";
    document.getElementById("rec-quick-ing-suggest")?.classList.add("hidden");
    if (document.getElementById("rec-free-voice-text")) document.getElementById("rec-free-voice-text").value = "";
    if (document.getElementById("rec-unified-paste-input")) document.getElementById("rec-unified-paste-input").value = "";
    if (document.getElementById("rec-source-url")) document.getElementById("rec-source-url").value = "";
    if (document.getElementById("rec-ai-modify-input")) document.getElementById("rec-ai-modify-input").value = "";
    pendingRecipeImages = [];
    pendingRecipeImage = "";
    pendingRecipeImagePath = "";
    pendingRecipeFavorite = false;
    pendingRecipeMacros = null;
    recipeModalCameFromPhoto = false;
    setRecipeModalAdvanced(false);
    renderRecipeImagesStrip();
    document.querySelectorAll("#rec-tags input[type='checkbox']").forEach((cb) => (cb.checked = false));
    const delBtn = document.getElementById("btn-delete-recipe");
    const variantBtn = document.getElementById("btn-save-recipe-variant");
    const ideaBar = document.getElementById("rec-idea-expand-bar");
    ideaBar?.classList.add("hidden");

    const recMembersBox = document.getElementById("rec-members");
    recMembersBox.innerHTML = state.familyMembers
      .map((m) => {
        const icon = isChildMember(m) ? "👶" : "👤";
        const ageStr = m.age !== null && m.age !== "" ? ` (${m.age} l.)` : "";
        return `<label class="tag-check"><input type="checkbox" value="${m.id}" /> ${icon} ${escapeHtml(m.name)}${ageStr}</label>`;
      })
      .join("");

    if (recipeId) {
      const r = state.recipes.find((rec) => rec.id === recipeId);
      if (!r) return;
      document.getElementById("rec-id").value = r.id;
      document.getElementById("rec-name").value = r.name;
      document.getElementById("rec-portions").value = r.portions;
      document.getElementById("rec-time").value = r.prepTime || "";
      document.getElementById("rec-kids-side").value = r.kidsSideNote || "";
      document.getElementById("rec-notes").value = r.notes || "";
      pendingRecipeFavorite = Boolean(r.favorite);
      pendingRecipeMacros = r.macrosPerPortion ? { ...r.macrosPerPortion } : null;
      if (document.getElementById("rec-source-url")) document.getElementById("rec-source-url").value = r.sourceUrl || "";
      if (document.getElementById("rec-category")) {
        document.getElementById("rec-category").value = r.mealCategory || guessRecipeMealCategory(r);
      }
      (r.tags || []).forEach((t) => {
        const cb = document.querySelector(`#rec-tags input[value="${t}"]`);
        if (cb) cb.checked = true;
      });
      (r.memberIds || []).forEach((mid) => {
        const cb = document.querySelector(`#rec-members input[value="${mid}"]`);
        if (cb) cb.checked = true;
      });
      const existingImgSrc = getRecipeImageSrc(r);
      if (existingImgSrc || r.imagePath) {
        pendingRecipeImage =
          r.imageDataUrl && r.imageDataUrl.startsWith("data:image/") ? r.imageDataUrl : "";
        pendingRecipeImagePath = r.imagePath || "";
        if (existingImgSrc) {
          pendingRecipeImages = [existingImgSrc];
        }
        renderRecipeImagesStrip();
      }
      (r.ingredients || []).forEach((ing) => addIngredientRow(ing));
      delBtn.classList.remove("hidden");
      variantBtn?.classList.remove("hidden");
      setRecipeModalStep("form");
    } else {
      document.getElementById("rec-id").value = "";
      const defaultCat = prefill?.mealCategory || activeCookbookCategory || "Obiady";
      if (document.getElementById("rec-category")) {
        const sel = document.getElementById("rec-category");
        if (Array.from(sel.options).some((o) => o.value === defaultCat)) {
          sel.value = defaultCat;
        }
      }
      delBtn.classList.add("hidden");
      variantBtn?.classList.add("hidden");

      if (prefill && (prefill.name || prefill.fromCalendarIdea || prefill.forceForm)) {
        if (prefill.name) document.getElementById("rec-name").value = prefill.name;
        if (prefill.notes) document.getElementById("rec-notes").value = prefill.notes;
        if (prefill.fromCalendarIdea && prefill.name) {
          ideaBar?.classList.remove("hidden");
        }
        setRecipeModalStep("form");
      } else {
        setRecipeModalStep("choose");
      }
    }
    syncRecipeFormFavBtn();
    renderFormMacrosPreview();
    updateRecipeFormRulesHint();
    openModal("modal-recipe");
  }

  function resetPantryToHome3D() {
    pantrySearch = "";
    const sInput = document.getElementById("pantry-search");
    if (sInput) sInput.value = "";
    locationFilter = "all";
    pantryScopeFilter = "all";
    active3DZone = null;
    expandedKitchenGroups.clear();
    pantry3DInstance?.setActiveZone(null, false);
    syncPantryFilterUI();
  }

  // Event Wiring
  document.getElementById("brand-home-btn")?.addEventListener("click", () => {
    closeAllModals();
    resetPantryToHome3D();
    switchTab("pantry");
  });
  document.getElementById("brand-home-btn")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      closeAllModals();
      resetPantryToHome3D();
      switchTab("pantry");
    }
  });

  document.querySelectorAll(".nav-btn, .mobile-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.tab === "pantry") {
        resetPantryToHome3D();
      }
      switchTab(btn.dataset.tab);
    });
  });

  document.querySelectorAll(".modal-close, .modal-backdrop").forEach((el) => {
    el.addEventListener("click", () => {
      const parentModal = el.closest(".modal");
      if (parentModal?.id) {
        closeModal(parentModal.id);
      } else {
        closeAllModals();
      }
    });
  });

  document.getElementById("pantry-search").addEventListener("input", (e) => {
    pantrySearch = e.target.value;
    renderPantry();
  });

  function syncPantryFilterUI() {
    const quickLabels = {
      opened: "🔓 Otwarte",
      low: "⚠️ Kończy się",
      expiring: "⏰ Krótki termin"
    };
    document.querySelectorAll("#pantry-quick-alerts .quick-alert-pill").forEach((b) => {
      const qKey = b.dataset.quickLoc;
      const isAct = qKey === locationFilter;
      b.classList.toggle("active", isAct);
      if (quickLabels[qKey]) {
        b.innerHTML = isAct
          ? `${quickLabels[qKey]} <span class="quick-alert-close-x" title="Wyłącz filtr i wróć">✕</span>`
          : quickLabels[qKey];
      }
    });
  }

  document.getElementById("pantry-quick-alerts")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-loc]");
    if (!btn) return;
    const target = btn.dataset.quickLoc;
    locationFilter = locationFilter === target ? "all" : target;
    if (locationFilter !== "all") {
      active3DZone = null;
      pantry3DInstance?.setActiveZone(null, false);
    }
    syncPantryFilterUI();
    renderPantry();
    scrollPageToTop();
  });

  function computeOpenedFromFraction(frac, { unit, pkgAmt, pkgUnit, totalStock }) {
    const f = Number(frac) || 0;
    const pAmt = Number(pkgAmt) || 0;
    if (pAmt > 0) {
      const pUnit = pkgUnit || (unit && unit !== "szt." ? unit : "g");
      if (pUnit === "kg") return { rem: Math.max(1, Math.round(pAmt * 1000 * f)), unit: "g" };
      if (pUnit === "l") return { rem: Math.max(1, Math.round(pAmt * 1000 * f)), unit: "ml" };
      if (pUnit === "g" || pUnit === "ml") return { rem: Math.max(1, Math.round(pAmt * f)), unit: pUnit };
      return { rem: Number((pAmt * f).toFixed(2)), unit: pUnit };
    }
    if (unit && unit !== "szt.") {
      const tot = Number(totalStock) || 0;
      if (tot > 0) {
        if (unit === "kg") {
          return tot <= 5
            ? { rem: Math.max(1, Math.round(tot * 1000 * f)), unit: "g" }
            : { rem: Number((tot * f).toFixed(2)), unit: "kg" };
        }
        if (unit === "l") {
          return tot <= 5
            ? { rem: Math.max(1, Math.round(tot * 1000 * f)), unit: "ml" }
            : { rem: Number((tot * f).toFixed(2)), unit: "l" };
        }
        return { rem: Math.max(1, Math.round(tot * f)), unit };
      }
      return { rem: "", unit };
    }
    return { rem: Number(f.toFixed(2)), unit: "szt." };
  }

  document.getElementById("prod-is-opened")?.addEventListener("change", (e) => {
    const checked = e.target.checked;
    document.getElementById("prod-opened-details")?.classList.toggle("hidden", !checked);
    if (checked && !document.getElementById("prod-opened-date").value) {
      document.getElementById("prod-opened-date").value = getDateStrWithOffset(0);
    }
  });

  document.getElementById("prod-opened-details")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-open-frac]");
    if (!chip) return;
    const frac = Number(chip.dataset.openFrac);
    const pkgAmt = Number(document.getElementById("prod-pkg-amt").value) || 0;
    const pkgUnit = document.getElementById("prod-pkg-unit").value || "ml";
    const unit = document.getElementById("prod-unit").value;
    const formTotalStock = LOCATIONS.reduce(
      (sum, loc) => sum + (Number(document.getElementById(`stock-${loc.id}`)?.value) || 0),
      0
    );
    const computed = computeOpenedFromFraction(frac, { unit, pkgAmt, pkgUnit, totalStock: formTotalStock });
    document.getElementById("prod-opened-rem").value = computed.rem;
    document.getElementById("prod-opened-unit").value = computed.unit;
    document.getElementById("prod-opened-details").dataset.selectedFrac = String(frac);
    showToast(`Ustawiono ~${Math.round(frac * 100)}% w otwartym opakowaniu`);
  });

  document.getElementById("prod-opened-rem")?.addEventListener("input", () => {
    const det = document.getElementById("prod-opened-details");
    if (det) delete det.dataset.selectedFrac;
  });

  document.getElementById("prod-image-input")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      pendingProductImage = await compressImage(file, 800);
      pendingProductImagePath = "";
      document.getElementById("prod-image-preview").src = pendingProductImage;
      document.getElementById("prod-image-preview-wrap").classList.remove("hidden");
    } catch {
      showToast("Nie udało się wczytać zdjęcia");
    }
    e.target.value = "";
  });

  document.getElementById("btn-remove-prod-image")?.addEventListener("click", () => {
    pendingProductImage = "";
    pendingProductImagePath = "";
    document.getElementById("prod-image-preview-wrap")?.classList.add("hidden");
  });

  document.getElementById("btn-quick-add-cat")?.addEventListener("click", async () => {
    const name = await askPrompt("Nazwa nowej kategorii Spiżarni (np. Suplementy, Dla zwierząt, Kosmetyki):");
    if (!name || !name.trim()) return;
    const clean = name.trim();
    const includeInRecipes = await askConfirm(`Czy produkty z kategorii „${clean}” mają się wliczać do przepisów i Analityka AI?\n\nTak = jedzenie, Nie = np. apteczka, chemia, dom`);
    if (!state.customCategories.some((c) => normSimple(c.key) === normSimple(clean))) {
      state.customCategories.push({ key: clean, icon: includeInRecipes ? "🍽️" : "🧴", includeInRecipes });
      state.categoryRecipeFlags[clean] = includeInRecipes;
      saveState();
    }
    populateCategorySelects();
    document.getElementById("prod-category").value = clean;
    showToast(`Dodano kategorię „${clean}”`);
  });

  document.getElementById("btn-quick-add-rec-cat")?.addEventListener("click", async () => {
    const name = await askPrompt("Nazwa nowej kategorii przepisów (np. Koktajle, Grill, Lunchbox):");
    if (!name || !name.trim()) return;
    const clean = name.trim();
    if (!state.customRecipeCategories.some((c) => normSimple(c.key) === normSimple(clean))) {
      const defIcon = normSimple(clean).includes("salatk") ? "🥗" : "🍽️";
      state.customRecipeCategories.push({ key: clean, icon: defIcon });
      saveState();
    }
    populateCategorySelects();
    document.getElementById("rec-category").value = clean;
    showToast(`Dodano kategorię przepisów „${clean}”`);
  });

  document.getElementById("btn-add-product").addEventListener("click", () => {
    openProductModal(null, false, active3DZone ? { location: active3DZone } : null);
  });
  document.getElementById("btn-prod-voice-name")?.addEventListener("click", (e) => {
    const inp = document.getElementById("prod-name");
    if (!inp) return;
    startVoiceDictation(inp, e.currentTarget, false, (txt) => {
      inp.value = txt;
      inp.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });
  document.getElementById("prod-kind-top-switch")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-prod-kind]");
    if (!btn) return;
    const nextKind = btn.dataset.prodKind;
    if (!nextKind) return;
    productModalActiveKind = nextKind;
    productModalManualCatLock = true;
    if (nextKind === "household") {
      document.getElementById("prod-category").value = "Chemia";
      document.getElementById("prod-mode").value = "quantity";
      document.getElementById("prod-unit").value = "szt.";
      if (!productModalChemLoc || (productModalChemLoc !== "lazienka" && productModalChemLoc !== "spizarnia")) {
        productModalChemLoc = productModalOriginLocation === "lazienka" ? "lazienka" : "spizarnia";
      }
    } else if (nextKind === "medicine") {
      document.getElementById("prod-category").value = "Apteczka";
      document.getElementById("prod-mode").value = "quantity";
      document.getElementById("prod-unit").value = "szt.";
      const hasExpRows = document.querySelectorAll("#prod-expiry-rows .expiry-row").length > 0;
      if (!hasExpRows) addExpiryRow({ date: "", note: "", location: "apteczka" });
    } else {
      const curCat = document.getElementById("prod-category").value;
      if (curCat === "Chemia" || curCat === "Apteczka") {
        const curName = document.getElementById("prod-name")?.value || "";
        const guessed = curName ? guessCategoryByName(curName) : "";
        document.getElementById("prod-category").value =
          guessed && guessed !== "Chemia" && guessed !== "Apteczka" ? guessed : "Warzywa";
      }
      const hasExpRows = document.querySelectorAll("#prod-expiry-rows .expiry-row").length > 0;
      if (!hasExpRows) addExpiryRow();
    }
    toggleProductModeFields();
  });
  document.getElementById("chem-loc-switch")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-chem-loc]");
    if (!btn) return;
    productModalChemLoc = btn.dataset.chemLoc === "lazienka" ? "lazienka" : "spizarnia";
    syncChemLocButtonsUI();
  });
  document.getElementById("prod-household-panel")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-chem-step]");
    if (!btn) return;
    const step = Number(btn.dataset.chemStep) || 0;
    const inp = document.getElementById("chem-qty-input");
    if (!inp) return;
    const cur = Math.max(0, Math.round(Number(inp.value) || 0));
    inp.value = Math.max(0, cur + step);
  });
  document.getElementById("btn-add-expiry-row")?.addEventListener("click", () => addExpiryRow());
  document.getElementById("prod-stock-grid")?.addEventListener("input", () => {
    productModalManualStockTouched = true;
  });
  document.getElementById("prod-shelf")?.addEventListener("change", (e) => {
    if (document.getElementById("prod-id").value) {
      syncShelfFieldVisibility();
      return;
    }
    const pickedShelf = e.target.value;
    if (!productModalManualCatLock) {
      if (isHouseholdShelfId(pickedShelf)) {
        productModalActiveKind = "household";
        productModalChemLoc = "spizarnia";
        document.getElementById("prod-category").value = "Chemia";
        document.getElementById("prod-mode").value = "quantity";
        document.getElementById("prod-unit").value = "szt.";
      } else if (isMedicineShelfId(pickedShelf)) {
        productModalActiveKind = "medicine";
        document.getElementById("prod-category").value = "Apteczka";
        document.getElementById("prod-mode").value = "quantity";
        document.getElementById("prod-unit").value = "szt.";
      } else {
        productModalActiveKind = "food";
        const curName = document.getElementById("prod-name")?.value || "";
        const guessedByName = curName ? guessCategoryByName(curName) : "";
        const inferredCat =
          guessedByName && guessedByName !== "Inne" ? guessedByName : inferFoodCategoryFromShelfId(pickedShelf);
        if (inferredCat) {
          document.getElementById("prod-category").value = inferredCat;
        }
      }
    }
    toggleProductModeFields();
  });
  document.getElementById("prod-name").addEventListener("input", (e) => {
    if (document.getElementById("prod-id").value) return;
    const isLockedSpiceContext =
      productModalManualModeLock ||
      productModalSpiceOrigin ||
      document.getElementById("prod-kitchen-cabinet")?.value === "cab_przyprawy";
    if (isLockedSpiceContext || productModalManualCatLock) return;
    const curShelf = document.getElementById("prod-shelf")?.value || "";
    const lockedToHouseholdContext =
      productModalOriginLocation === "lazienka" || isHouseholdShelfId(curShelf);
    const lockedToMedicineContext =
      productModalOriginLocation === "apteczka" || isMedicineShelfId(curShelf);
    const guessed = guessCategoryByName(e.target.value);
    if (guessed && guessed !== "Inne") {
      if (lockedToHouseholdContext && guessed !== "Apteczka") {
        productModalActiveKind = "household";
        document.getElementById("prod-category").value = "Chemia";
        toggleProductModeFields();
        return;
      }
      if (lockedToMedicineContext && guessed !== "Chemia") {
        productModalActiveKind = "medicine";
        document.getElementById("prod-category").value = "Apteczka";
        toggleProductModeFields();
        return;
      }
      document.getElementById("prod-category").value = guessed;
      if (guessed === "Chemia") {
        productModalActiveKind = "household";
        productModalChemLoc = productModalOriginLocation === "lazienka" ? "lazienka" : "spizarnia";
        document.getElementById("prod-mode").value = "quantity";
        document.getElementById("prod-unit").value = "szt.";
        toggleProductModeFields();
      } else if (guessed === "Apteczka") {
        productModalActiveKind = "medicine";
        document.getElementById("prod-mode").value = "quantity";
        document.getElementById("prod-unit").value = "szt.";
        toggleProductModeFields();
      } else if (guessed === "Przyprawy") {
        productModalActiveKind = "food";
        document.getElementById("prod-mode").value = "status";
        if (document.getElementById("prod-status-loc")) document.getElementById("prod-status-loc").value = "kuchnia";
        if (document.getElementById("prod-kitchen-cabinet")) {
          document.getElementById("prod-kitchen-cabinet").value = "cab_przyprawy";
        }
        toggleProductModeFields();
      } else {
        productModalActiveKind = "food";
        if (document.getElementById("prod-mode").value === "status") {
          document.getElementById("prod-mode").value = "quantity";
        }
        if (!productModalManualStockTouched && !productModalOriginLocation) {
          setSingleDefaultLocationStock(getDefaultLocationForCategory(guessed, e.target.value));
        }
        toggleProductModeFields();
      }
    } else if (!lockedToHouseholdContext && !lockedToMedicineContext && productModalActiveKind !== "food") {
      productModalActiveKind = "food";
      const shelfCat = inferFoodCategoryFromShelfId(curShelf) || "Inne";
      document.getElementById("prod-category").value = shelfCat;
      toggleProductModeFields();
    }
  });
  document.getElementById("prod-mode-top-switch")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-set-prod-mode]");
    if (!btn) return;
    const nextMode = btn.dataset.setProdMode;
    if (!nextMode) return;
    productModalManualModeLock = true;
    document.getElementById("prod-mode").value = nextMode;
    if (nextMode === "status") {
      if (document.getElementById("prod-category")?.value !== "Przyprawy") {
        document.getElementById("prod-category").value = "Przyprawy";
      }
      if (!document.getElementById("prod-status-loc")?.value) {
        document.getElementById("prod-status-loc").value = "kuchnia";
      }
      if (
        document.getElementById("prod-status-loc")?.value === "kuchnia" &&
        document.getElementById("prod-kitchen-cabinet") &&
        !document.getElementById("prod-kitchen-cabinet").value
      ) {
        document.getElementById("prod-kitchen-cabinet").value = "cab_przyprawy";
      }
      populateSpiceGroupSelects();
    } else {
      const hasExpRows = document.querySelectorAll("#prod-expiry-rows .expiry-row").length > 0;
      if (!hasExpRows) addExpiryRow();
    }
    toggleProductModeFields();
  });
  document.getElementById("btn-back-to-spice-rack")?.addEventListener("click", () => {
    closeModal("modal-product");
    openSpiceRackModal();
  });
  document.getElementById("prod-category")?.addEventListener("change", (e) => {
    productModalManualCatLock = true;
    if (document.getElementById("prod-id").value) {
      toggleProductModeFields();
      return;
    }
    if (productModalManualModeLock && e.target.value !== "Chemia" && e.target.value !== "Apteczka") {
      toggleProductModeFields();
      return;
    }
    if (e.target.value === "Przyprawy") {
      document.getElementById("prod-mode").value = "status";
      if (document.getElementById("prod-status-loc")) document.getElementById("prod-status-loc").value = "kuchnia";
      if (document.getElementById("prod-kitchen-cabinet")) {
        document.getElementById("prod-kitchen-cabinet").value = "cab_przyprawy";
      }
    } else {
      document.getElementById("prod-mode").value = "quantity";
      if (e.target.value === "Chemia" || e.target.value === "Apteczka") {
        document.getElementById("prod-unit").value = "szt.";
        if (!productModalManualStockTouched) {
          const curName = document.getElementById("prod-name")?.value || "";
          const targetLoc =
            e.target.value === "Chemia" && productModalOriginLocation === "spizarnia"
              ? "spizarnia"
              : getDefaultLocationForCategory(e.target.value, curName);
          setSingleDefaultLocationStock(targetLoc);
        }
      }
    }
    toggleProductModeFields();
  });
  document.getElementById("btn-open-spice-rack-from-prod")?.addEventListener("click", () => {
    closeModal("modal-product");
    openSpiceRackModal();
  });
  document.getElementById("prod-mode").addEventListener("change", toggleProductModeFields);
  document.getElementById("prod-unit").addEventListener("change", toggleProductModeFields);
  document.getElementById("prod-pkg-amt").addEventListener("input", syncCarbsBasisFromUnit);
  document.getElementById("prod-pkg-unit").addEventListener("change", syncCarbsBasisFromUnit);

  let productSaveInFlight = false;
  document.getElementById("form-product").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (productSaveInFlight) return;
    productSaveInFlight = true;
    const submitBtn = document.querySelector("#form-product button[type='submit']");
    if (submitBtn) submitBtn.disabled = true;
    try {
    const id = document.getElementById("prod-id").value;
    const prevProd = id ? getProductById(id) : null;
    const prodId = id || uid("p");
    const isHouseholdSubmit = productModalActiveKind === "household";
    const isMedicineSubmit = productModalActiveKind === "medicine";
    const mode = isHouseholdSubmit || isMedicineSubmit ? "quantity" : document.getElementById("prod-mode").value;
    const resolvedCategory = isHouseholdSubmit
      ? "Chemia"
      : isMedicineSubmit
        ? "Apteczka"
        : document.getElementById("prod-category").value;
    const base = {
      id: prodId,
      name: document.getElementById("prod-name").value.trim(),
      category: resolvedCategory,
      shelfId: isHouseholdSubmit
        ? "sec_spi_dom"
        : isMedicineSubmit
          ? ""
          : document.getElementById("prod-shelf")?.value || "",
      kitchenCabinetId: isHouseholdSubmit || isMedicineSubmit
        ? ""
        : document.getElementById("prod-kitchen-cabinet")?.value || "",
      zoneShelves: prevProd?.zoneShelves && typeof prevProd.zoneShelves === "object" ? { ...prevProd.zoneShelves } : {},
      mode
    };
    if (isHouseholdSubmit) {
      base.zoneShelves = { spizarnia: "sec_spi_dom" };
      const chosenLoc = productModalChemLoc === "lazienka" ? "lazienka" : "spizarnia";
      const simpleQty = Math.max(0, Number(document.getElementById("chem-qty-input")?.value) || 0);
      base.unit = "szt.";
      base.minThreshold = 0;
      base.chemZeroThresholdMigrated = true;
      base.homeLocation = chosenLoc;
      base.stock = createEmptyStock();
      base.stock[chosenLoc] = simpleQty;
      base.expiryEntries = [];
      base.isOpened = false;
      pendingProductImage = "";
      pendingProductImagePath = "";
    } else if (isMedicineSubmit) {
      base.zoneShelves = {};
      const simpleQty = Math.max(0, Number(document.getElementById("chem-qty-input")?.value) || 0);
      base.unit = "szt.";
      base.minThreshold = 0;
      base.homeLocation = "apteczka";
      base.stock = createEmptyStock();
      base.stock.apteczka = simpleQty;
      const expiryEntries = Array.from(document.querySelectorAll("#prod-expiry-rows .expiry-row"))
        .map((row) => ({
          date: row.querySelector(".exp-date-input")?.value || "",
          note: row.querySelector(".exp-note-input")?.value.trim() || "",
          location: "apteczka"
        }))
        .filter((en) => en.date)
        .sort((a, b) => a.date.localeCompare(b.date));
      base.expiryEntries = expiryEntries;
      if (expiryEntries.length > 0) base.expiryDate = expiryEntries[0].date;
      base.isOpened = false;
    } else {
    if (base.kitchenCabinetId) base.zoneShelves.kuchnia = base.kitchenCabinetId;
    else delete base.zoneShelves.kuchnia;
    if (base.shelfId) {
      LOCATIONS.filter((l) => l.id !== "kuchnia").forEach((l) => {
        if (getZoneSections(l.id).some((s) => s.id === base.shelfId)) {
          base.zoneShelves[l.id] = base.shelfId;
        }
      });
    } else if (prevProd?.shelfId) {
      LOCATIONS.filter((l) => l.id !== "kuchnia").forEach((l) => {
        if (base.zoneShelves[l.id] === prevProd.shelfId) {
          delete base.zoneShelves[l.id];
        }
      });
    }
    if (prevProd?.isPreparedMeal) {
      base.isPreparedMeal = true;
      if (prevProd.sourceRecipeId) base.sourceRecipeId = prevProd.sourceRecipeId;
      if (prevProd.mealCategory) base.mealCategory = prevProd.mealCategory;
      if (typeof prevProd.isKetoMeal === "boolean") base.isKetoMeal = prevProd.isKetoMeal;
      if (prevProd.macrosPerPortion) base.macrosPerPortion = { ...prevProd.macrosPerPortion };
    }
    }
    if (pendingProductEan || prevProd?.ean) {
      base.ean = pendingProductEan || prevProd.ean;
    }
    if (!isHouseholdSubmit && !isMedicineSubmit && mode === "quantity") {
      base.unit = document.getElementById("prod-unit").value;
      base.minThreshold = Math.max(0, Number(document.getElementById("prod-min").value) || 0);
      const pkgAmt = Number(document.getElementById("prod-pkg-amt").value);
      if (base.unit === "szt.") {
        if (pkgAmt > 0) {
          base.packageAmount = pkgAmt;
          base.packageUnit = document.getElementById("prod-pkg-unit").value;
        } else {
          const guessedPkg = guessDefaultPackageSize(base.name, base.category);
          if (guessedPkg) {
            base.packageAmount = guessedPkg.amount;
            base.packageUnit = guessedPkg.unit;
          }
        }
      }
      const expiryEntries = Array.from(document.querySelectorAll("#prod-expiry-rows .expiry-row"))
        .map((row) => ({
          date: row.querySelector(".exp-date-input")?.value || "",
          note: row.querySelector(".exp-note-input")?.value.trim() || "",
          location: row.querySelector(".exp-loc-select")?.value || ""
        }))
        .filter((e) => e.date)
        .sort((a, b) => a.date.localeCompare(b.date));
      if (expiryEntries.length > 0) {
        base.expiryEntries = expiryEntries;
        base.expiryDate = expiryEntries[0].date;
      } else {
        base.expiryEntries = [];
      }
      const carbsRaw = document.getElementById("prod-carbs").value.trim();
      if (carbsRaw !== "") {
        const carbsNum = Number(carbsRaw);
        if (!Number.isNaN(carbsNum) && carbsNum >= 0) {
          base.carbsPerBase = Number(carbsNum.toFixed(1));
          base.carbsBasis = document.getElementById("prod-carbs-basis").value;
        }
      }
      base.stock = createEmptyStock();
      LOCATIONS.forEach((loc) => {
        base.stock[loc.id] = Math.max(0, Number(document.getElementById(`stock-${loc.id}`)?.value) || 0);
      });

      const isOpened = Boolean(document.getElementById("prod-is-opened")?.checked);
      if (isOpened) {
        base.isOpened = true;
        const remVal = Number(document.getElementById("prod-opened-rem")?.value);
        if (remVal > 0) {
          base.openedRemaining = Number(remVal.toFixed(2));
          base.openedUnit = document.getElementById("prod-opened-unit")?.value || "g";
        }
        const fracStr = document.getElementById("prod-opened-details")?.dataset.selectedFrac;
        if (fracStr) base.openedFraction = Number(fracStr);
        else if (prevProd?.openedFraction) base.openedFraction = prevProd.openedFraction;
        base.openedDate = document.getElementById("prod-opened-date")?.value || getDateStrWithOffset(0);
      } else {
        base.isOpened = false;
      }
    } else if (!isHouseholdSubmit && !isMedicineSubmit) {
      base.location = document.getElementById("prod-status-loc").value || "kuchnia";
      base.status = document.getElementById("prod-status-val").value || "ok";
      base.explicitOut = base.status === "out";
      base.pantrySpareCount = Math.max(0, Math.round(Number(document.getElementById("prod-pantry-spare")?.value) || 0));
      base.spiceGroup = document.getElementById("prod-spice-group")?.value || "";
      if (base.spiceGroup) {
        expandedKitchenGroups.add(`spice:${base.location}:${base.spiceGroup}`);
      }
      if (base.category === "Przyprawy" && !base.kitchenCabinetId) {
        base.kitchenCabinetId = "cab_przyprawy";
        base.zoneShelves.kuchnia = "cab_przyprawy";
      }
    }

    let finalImgDataUrl =
      pendingProductImage && pendingProductImage.startsWith("data:image/") ? pendingProductImage : "";
    let finalImgPath = pendingProductImagePath;
    const prevProdImgPath = prevProd?.imagePath || "";
    if (finalImgDataUrl && window.SpizarniaCloud?.getUser()) {
      const uploaded = await window.SpizarniaCloud.uploadProductImage(prodId, finalImgDataUrl);
      if (uploaded?.path) {
        finalImgPath = uploaded.path;
        finalImgDataUrl = "";
      }
    }
    if (finalImgDataUrl) base.imageDataUrl = finalImgDataUrl;
    if (finalImgPath) base.imagePath = finalImgPath;

    if (id) {
      const idx = state.products.findIndex((p) => p.id === id);
      if (idx !== -1) state.products[idx] = base;
      showToast("Zaktualizowano produkt");
    } else {
      state.products.unshift(base);
      showToast("Dodano produkt");
    }
    if (prevProdImgPath && prevProdImgPath !== finalImgPath) {
      deleteCloudImageIfUnreferenced(prevProdImgPath);
    }
    if (base.category === "Chemia" && base.homeLocation === "spizarnia") {
      expandedKitchenGroups.add("kcab:spizarnia:sec_spi_dom");
    } else if (base.mode === "status") {
      const grpMeta = resolveProductSpiceGroup(base);
      expandedKitchenGroups.add(`spice:${base.location || "kuchnia"}:${grpMeta.groupKey}`);
    } else {
      LOCATIONS.forEach((l) => {
        if ((Number(base.stock?.[l.id]) || 0) > 0) {
          const secId = resolveProductZoneSectionId(base, l.id);
          if (secId) expandedKitchenGroups.add(`kcab:${l.id}:${secId}`);
        }
      });
    }
    saveState();
    closeModal("modal-product");
    renderAll();
    } finally {
      productSaveInFlight = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  document.getElementById("btn-delete-product").addEventListener("click", async () => {
    const id = document.getElementById("prod-id").value;
    if (!id) return;
    const prod = getProductById(id);
    const usedInCount = state.recipes.filter((r) => (r.ingredients || []).some((i) => i.productId === id)).length;
    const warnExtra =
      usedInCount > 0 ? ` (nazwa składnika w ${usedInCount} przepisach zostanie bezpiecznie zachowana)` : "";
    if (!(await askConfirm(`Usunąć produkt „${prod?.name || ""}” ze spiżarni${warnExtra}?`))) return;
    if (prod) {
      state.recipes.forEach((r) => {
        (r.ingredients || []).forEach((ing) => {
          if (ing.productId === id) {
            if (!ing.name) ing.name = prod.name;
            if (!ing.category) ing.category = prod.category;
            ing.productId = null;
          }
        });
      });
    }
    const removedProdImgPath = prod?.imagePath || "";
    state.products = state.products.filter((p) => p.id !== id);
    if (removedProdImgPath) {
      deleteCloudImageIfUnreferenced(removedProdImgPath);
    }
    saveState();
    closeModal("modal-product");
    showToast("Usunięto produkt ze Spiżarni");
    renderAll();
  });

  // Pantry card actions
  document.getElementById("pantry-list").addEventListener("click", async (e) => {
    if (e.target.closest(".direct-drag-grip")) return;
    const toggleCompactBtn = e.target.closest("[data-action='toggle-pantry-compact']");
    if (toggleCompactBtn) {
      pantryCompactView = !pantryCompactView;
      renderPantry();
      return;
    }
    const openSpiceRackBtn = e.target.closest("[data-action='open-spice-rack']");
    if (openSpiceRackBtn) {
      openSpiceRackModal();
      return;
    }
    const select3DZoneBtn = e.target.closest("[data-action='select-3d-zone']");
    if (select3DZoneBtn) {
      const loc = select3DZoneBtn.dataset.loc;
      expandedKitchenGroups.clear();
      active3DZone = active3DZone === loc ? null : loc;
      pantry3DInstance?.setActiveZone(active3DZone, true);
      renderPantry();
      if (active3DZone) {
        setTimeout(() => {
          document.getElementById("scene3d-open-tray")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 80);
      }
      return;
    }
    const reset3DBtn = e.target.closest("[data-action='reset-3d-camera']");
    if (reset3DBtn) {
      expandedKitchenGroups.clear();
      active3DZone = null;
      pantry3DInstance?.setActiveZone(null, true);
      pantry3DInstance?.resetView();
      renderPantry();
      scrollPageToTop();
      return;
    }
    const close3DTrayBtn = e.target.closest("[data-action='close-3d-tray']");
    if (close3DTrayBtn) {
      expandedKitchenGroups.clear();
      active3DZone = null;
      pantry3DInstance?.setActiveZone(null, true);
      renderPantry();
      scrollPageToTop();
      return;
    }
    const clearSearch3dBtn = e.target.closest("[data-action='clear-pantry-search-3d']");
    if (clearSearch3dBtn) {
      pantrySearch = "";
      const sInput = document.getElementById("pantry-search");
      if (sInput) sInput.value = "";
      locationFilter = "all";
      syncPantryFilterUI();
      renderPantry();
      return;
    }
    const addQueryShopBtn = e.target.closest("[data-action='add-query-to-shop']");
    if (addQueryShopBtn) {
      const qName = (addQueryShopBtn.dataset.query || "").trim();
      if (qName) {
        const cat = guessCategoryByName(qName);
        state.shoppingList.unshift({
          id: uid("s"),
          productId: null,
          name: qName,
          category: cat,
          listId: getTargetShoppingListId(),
          amount: 1,
          unit: "szt.",
          source: "manual",
          sourceLabel: "Z wyszukiwarki",
          checked: false,
          targetLocation: getDefaultLocationForCategory(cat, qName)
        });
        saveState();
        renderAll();
        showToast(`🛒 Dopisano „${qName}” do listy zakupów`);
      }
      return;
    }
    const selCabBtn = e.target.closest("[data-action='select-kitchen-cabinet']");
    if (selCabBtn) {
      activeZoneShelf.kuchnia = selCabBtn.dataset.cabId || "all";
      renderPantry();
      return;
    }
    const selZoneShelfBtn = e.target.closest("[data-action='select-zone-shelf']");
    if (selZoneShelfBtn) {
      activeZoneShelf[active3DZone] = selZoneShelfBtn.dataset.shelfId || "all";
      renderPantry();
      return;
    }
    const addZoneShelfBtn = e.target.closest("[data-action='add-zone-shelf']");
    if (addZoneShelfBtn) {
      const targetLoc = addZoneShelfBtn.dataset.loc || active3DZone || "spizarnia";
      const isKitchen = targetLoc === "kuchnia";
      const zname = await askPrompt(
        isKitchen
          ? "Nazwa nowej szafki w Kuchni (np. Warzywa, Kawa i herbata, Makarony):"
          : "Nazwa nowej półki / szuflady (np. Warzywa, Nabiał, Szuflada na mięso):"
      );
      if (!zname || !zname.trim()) return;
      const created = createCustomSectionInZone(targetLoc, zname.trim());
      if (!created) return;
      activeZoneShelf[targetLoc] = created.id;
      saveState();
      renderPantry();
      showToast(`Dodano ${isKitchen ? "szafkę" : "półkę"} „${created.name}”`);
      return;
    }
    const addCabBtn = e.target.closest("[data-action='add-kitchen-cabinet']");
    if (addCabBtn) {
      const name = await askPrompt("Nazwa nowej szafki w Kuchni (np. Warzywa, Kawa i herbata, Makarony):");
      if (!name || !name.trim()) return;
      const created = createCustomSectionInZone("kuchnia", name.trim());
      if (!created) return;
      activeZoneShelf.kuchnia = created.id;
      saveState();
      renderPantry();
      showToast(`Dodano szafkę „${created.name}” w Kuchni`);
      return;
    }
    const openNewZoneSecBtn = e.target.closest("[data-action='open-new-zone-section']");
    if (openNewZoneSecBtn) {
      e.stopPropagation();
      openShelfModal(null, openNewZoneSecBtn.dataset.loc || active3DZone || "spizarnia");
      return;
    }
    const editZoneSecBtn = e.target.closest("[data-action='edit-zone-section']");
    if (editZoneSecBtn) {
      e.stopPropagation();
      openShelfModal(editZoneSecBtn.dataset.secId, editZoneSecBtn.dataset.loc || active3DZone || "");
      return;
    }
    const addToLocBtn = e.target.closest("[data-action='add-prod-to-loc']");
    if (addToLocBtn) {
      e.stopPropagation();
      openProductModal(null, false, {
        location: addToLocBtn.dataset.loc,
        shelfId: addToLocBtn.dataset.shelfId || "",
        kitchenCabinetId: addToLocBtn.dataset.cabId || "",
        spiceGroup: addToLocBtn.dataset.spiceGroup || ""
      });
      return;
    }
    const newSpiceGroupBtn = e.target.closest("[data-action='open-new-spice-group']");
    if (newSpiceGroupBtn) {
      e.stopPropagation();
      openSpiceGroupModal();
      return;
    }
    const editSpiceGroupBtn = e.target.closest("[data-action='edit-spice-group']");
    if (editSpiceGroupBtn) {
      e.stopPropagation();
      openSpiceGroupModal(editSpiceGroupBtn.dataset.groupId);
      return;
    }
    const shelfTile = e.target.closest("[data-action='select-shelf-tile']");
    if (shelfTile) {
      const id = shelfTile.dataset.shelfId;
      activeOpenShelfId = activeOpenShelfId === id ? null : id;
      renderPantry();
      if (activeOpenShelfId) {
        setTimeout(() => {
          document.getElementById("shelf-open-tray")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 40);
      }
      return;
    }
    const closeTrayBtn = e.target.closest("[data-action='close-shelf-tray']");
    if (closeTrayBtn) {
      activeOpenShelfId = null;
      renderPantry();
      return;
    }
    const addToShelfBtn = e.target.closest("[data-action='add-prod-to-shelf']");
    if (addToShelfBtn) {
      e.stopPropagation();
      const shelfId = addToShelfBtn.dataset.shelfId;
      openProductModal(null, false, { shelfId });
      return;
    }
    const editShelfBtn = e.target.closest("[data-action='edit-shelf']");
    if (editShelfBtn) {
      e.stopPropagation();
      openShelfModal(editShelfBtn.dataset.shelfId);
      return;
    }
    const newShelfBtn = e.target.closest("[data-action='open-new-shelf']");
    if (newShelfBtn) {
      openShelfModal();
      return;
    }
    const defCollapseHdr = e.target.closest("[data-action='toggle-default-collapsed']");
    if (defCollapseHdr && defCollapseHdr.dataset.collapseKey) {
      const key = defCollapseHdr.dataset.collapseKey;
      if (expandedKitchenGroups.has(key)) expandedKitchenGroups.delete(key);
      else expandedKitchenGroups.add(key);
      const nowExpanded = expandedKitchenGroups.has(key);
      defCollapseHdr.closest(".collapsible-section")?.classList.toggle("is-collapsed", !nowExpanded);
      defCollapseHdr.setAttribute("aria-expanded", nowExpanded ? "true" : "false");
      return;
    }
    const collapseHdr = e.target.closest("[data-action='toggle-collapse']");
    if (collapseHdr && collapseHdr.dataset.collapseKey) {
      toggleSectionCollapsed(collapseHdr.dataset.collapseKey);
      collapseHdr.closest(".collapsible-section")?.classList.toggle("is-collapsed");
      return;
    }

    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const card = btn.closest(".product-card, .product-card-ref");
    const prod = card ? getProductById(card.dataset.id) : null;
    if (!prod) return;

    const action = btn.dataset.action;
    if (action === "zoom-prod-img") {
      const src = getProductImageSrc(prod);
      if (src) {
        document.getElementById("lightbox-title").textContent = `Zdjęcie: ${prod.name}`;
        document.getElementById("lightbox-img").src = src;
        openModal("modal-image");
      }
      return;
    } else if (action === "open-package") {
      document.getElementById("open-pkg-prod-id").value = prod.id;
      document.getElementById("open-pkg-prod-name").textContent = `${prod.name} (łącznie: ${formatStockValue(getTotalStock(prod), prod)})`;
      document.getElementById("open-pkg-rem").value = prod.openedRemaining > 0 ? prod.openedRemaining : "";
      document.getElementById("open-pkg-unit").value =
        prod.openedUnit || prod.packageUnit || prod.unit || "g";
      document.getElementById("open-pkg-date").value = prod.openedDate || getDateStrWithOffset(0);
      document.getElementById("form-open-package").dataset.selectedFrac = prod.openedFraction ? String(prod.openedFraction) : "";
      openModal("modal-open-package");
      return;
    } else if (action === "adj-stock") {
      const loc = btn.dataset.loc;
      const delta = Number(btn.dataset.delta);
      applyStockAdjustmentWithPreparedCleanup(prod, loc, delta);
    } else if (action === "open-pantry-to-fridge") {
      handleOpenOneFromPantryToFridge(prod);
    } else if (action === "eat-prepared-portion") {
      const loc = btn.dataset.loc || ((Number(prod.stock?.lodowka) || 0) > 0 ? "lodowka" : "zamrazarka");
      applyStockAdjustmentWithPreparedCleanup(prod, loc, -1, { explicitEatToast: true });
    } else if (action === "thaw-prepared-portion") {
      handleThawPreparedPortion(prod);
    } else if (action === "open-source-recipe") {
      if (prod.sourceRecipeId && state.recipes.some((r) => r.id === prod.sourceRecipeId)) {
        recipeReturnSubTab = null;
        selectedRecipeId = prod.sourceRecipeId;
        recipesSubTab = "cookbook";
        switchTab("recipes");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } else if (action === "set-status") {
      const nextStatus = btn.dataset.status;
      prod.status = nextStatus;
      prod.explicitOut = nextStatus === "out";
      saveState();
      renderAll();
      if (nextStatus === "low" || nextStatus === "out") {
        const spare = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0));
        if (spare > 0) {
          showToast(
            `🧂 „${prod.name}” ${nextStatus === "out" ? "skończyło się" : "kończy się"} w pojemniku — masz ${spare} op. w Spiżarni!`,
            () => refillSpiceFromSpare(prod.id),
            "🔄 Dosyp ze Spiżarni"
          );
        } else {
          const alreadyOnShop = state.shoppingList.some((s) => s.productId === prod.id && !s.checked);
          if (!alreadyOnShop) {
            showToast(
              `🧂 „${prod.name}” — ${nextStatus === "out" ? "pusty pojemnik" : "kończy się"} (brak zapasu w Spiżarni)`,
              () => quickAddProductToShoppingList(prod),
              "+ Dopisz na zakupy"
            );
          }
        }
      }
    } else if (action === "adj-spice-spare") {
      const delta = Number(btn.dataset.delta) || 0;
      const curr = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0));
      prod.pantrySpareCount = Math.max(0, curr + delta);
      saveState();
      renderAll();
    } else if (action === "refill-spice-from-spare") {
      refillSpiceFromSpare(prod.id);
    } else if (action === "edit-product") {
      openProductModal(prod.id);
    } else if (action === "find-recipes") {
      recipesSubTab = "cookbook";
      selectedRecipeId = null;
      activeCookbookCategory = null;
      recipeCategoryFilter = "all";
      recipeSearch = prod.name;
      document.getElementById("recipe-search").value = prod.name;
      recipeFilter = "all";
      memberFilter = "all";
      document.querySelectorAll("#recipe-filters .chip").forEach((c) => {
        c.classList.toggle("active", c.dataset.rfilter === "all");
      });
      switchTab("recipes");
      showToast(`Przepisy z produktem: ${prod.name}`);
    } else if (action === "quick-pick-spice-group") {
      e.stopPropagation();
      openQuickSpiceGroupModal(prod.id);
      return;
    } else if (action === "quick-pick-shelf") {
      e.stopPropagation();
      openQuickShelfModal(prod.id, btn.dataset.loc || active3DZone || getPreferredLocation(prod));
      return;
    } else if (action === "transfer") {
      document.getElementById("transfer-prod-id").value = prod.id;
      document.getElementById("transfer-prod-name").textContent = `${prod.name} (${formatLocationBreakdown(prod)})`;
      document.getElementById("transfer-unit-label").textContent = prod.unit;
      const nonEmpty = LOCATIONS.find((l) => (prod.stock?.[l.id] || 0) > 0);
      if (nonEmpty) document.getElementById("transfer-from").value = nonEmpty.id;
      const defTo = nonEmpty?.id === "kuchnia" ? "spizarnia" : "kuchnia";
      document.getElementById("transfer-to").value = defTo;
      document.getElementById("transfer-amount").value = getStepForUnit(prod.unit);
      populateTransferShelfSelect(defTo, prod);
      openModal("modal-transfer");
    } else if (action === "add-to-shop") {
      const existing = state.shoppingList.find((s) => s.productId === prod.id && !s.checked);
      if (existing) {
        showToast("Ten produkt jest już na liście zakupów");
        return;
      }
      state.shoppingList.unshift({
        id: uid("s"),
        productId: prod.id,
        name: prod.name,
        category: migrateCategoryName(prod.category, prod.name),
        listId: getTargetShoppingListId(),
        amount: prod.mode === "quantity" ? Math.max(prod.minThreshold || 1, getStepForUnit(prod.unit)) : null,
        unit: prod.mode === "quantity" ? prod.unit : "status",
        source: "manual",
        sourceLabel: "Dodane ze spiżarni",
        checked: false,
        targetLocation: getPreferredLocation(prod)
      });
      saveState();
      renderAll();
      showToast(`Dodano „${prod.name}” do zakupów`);
    }
  });

  function populateTransferShelfSelect(toLoc, prod = null) {
    const sel = document.getElementById("transfer-to-shelf");
    const fieldWrap = document.getElementById("transfer-shelf-field");
    if (!sel) return;
    if (isFlatZone(toLoc)) {
      sel.innerHTML = `<option value="">(Brak podziału na półki)</option>`;
      sel.value = "";
      fieldWrap?.classList.add("hidden");
      return;
    }
    fieldWrap?.classList.remove("hidden");
    const secs = getZoneSections(toLoc);
    const currentId = prod ? resolveProductZoneSectionId(prod, toLoc) : "";
    sel.innerHTML = [
      `<option value="">(Automatycznie)</option>`,
      ...secs.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.icon || "🗄️")} ${escapeHtml(s.name)}</option>`)
    ].join("");
    sel.value = currentId && secs.some((s) => s.id === currentId) ? currentId : "";
  }

  document.getElementById("transfer-to")?.addEventListener("change", (e) => {
    const prod = getProductById(document.getElementById("transfer-prod-id")?.value);
    populateTransferShelfSelect(e.target.value, prod);
  });

  document.getElementById("btn-transfer-new-shelf")?.addEventListener("click", async () => {
    const toLoc = document.getElementById("transfer-to")?.value || "kuchnia";
    const locLabel = LOCATIONS.find((l) => l.id === toLoc)?.label || toLoc;
    const name = await askPrompt(`Nazwa nowej półki / szafki w „${locLabel}” (np. Warzywa):`);
    if (!name || !name.trim()) return;
    const created = createCustomSectionInZone(toLoc, name.trim());
    if (!created) return;
    saveState();
    const prod = getProductById(document.getElementById("transfer-prod-id")?.value);
    populateTransferShelfSelect(toLoc, prod);
    document.getElementById("transfer-to-shelf").value = created.id;
    showToast(`Dodano półkę „${created.name}”`);
  });

  document.getElementById("pantry-list")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const hdr = e.target.closest("[data-action='toggle-default-collapsed']");
    if (!hdr || e.target.closest("button")) return;
    e.preventDefault();
    const key = hdr.dataset.collapseKey;
    if (!key) return;
    if (expandedKitchenGroups.has(key)) expandedKitchenGroups.delete(key);
    else expandedKitchenGroups.add(key);
    const nowExpanded = expandedKitchenGroups.has(key);
    hdr.closest(".collapsible-section")?.classList.toggle("is-collapsed", !nowExpanded);
    hdr.setAttribute("aria-expanded", nowExpanded ? "true" : "false");
  });

  function openQuickShelfModal(productId, locId) {
    const prod = getProductById(productId);
    if (!prod || !locId) return;
    quickShelfContext = { mode: "shelf", productId, locId };
    const locMeta = LOCATIONS.find((l) => l.id === locId) || LOCATIONS[1];
    const titleEl = document.getElementById("quick-shelf-title");
    const subEl = document.getElementById("quick-shelf-subtitle");
    const gridEl = document.getElementById("quick-shelf-options");
    const newInput = document.getElementById("quick-shelf-new-name");
    if (titleEl) titleEl.textContent = `${locMeta.icon} Półka w: ${locMeta.label}`;
    if (subEl) subEl.innerHTML = `Wybierz półkę dla <strong>${escapeHtml(prod.name)}</strong> (1 kliknięcie):`;
    if (newInput) {
      newInput.value = "";
      newInput.placeholder = "Nowa półka (np. Warzywa)...";
    }
    const secs = getZoneSections(locId);
    const curId = resolveProductZoneSectionId(prod, locId);
    if (gridEl) {
      gridEl.innerHTML = secs
        .map(
          (s) => `
          <button type="button" class="quick-shelf-option ${s.id === curId ? "is-current" : ""}" data-quick-sec="${escapeHtml(s.id)}">
            <span>${escapeHtml(s.icon || "🗄️")} ${escapeHtml(s.name)}</span>
            ${s.id === curId ? "<span>✓</span>" : ""}
          </button>`
        )
        .join("");
    }
    openModal("modal-quick-shelf");
  }

  function openQuickSpiceGroupModal(productId) {
    const prod = getProductById(productId);
    if (!prod) return;
    quickShelfContext = { mode: "spice-group", productId };
    const titleEl = document.getElementById("quick-shelf-title");
    const subEl = document.getElementById("quick-shelf-subtitle");
    const gridEl = document.getElementById("quick-shelf-options");
    const newInput = document.getElementById("quick-shelf-new-name");
    if (titleEl) titleEl.textContent = `🧂 Dział przyprawy`;
    if (subEl) subEl.innerHTML = `Wybierz dział dla <strong>${escapeHtml(prod.name)}</strong> (1 kliknięcie):`;
    if (newInput) {
      newInput.value = "";
      newInput.placeholder = "Nowy dział (np. Do wypieków, Azjatyckie)...";
    }
    const groups = getOrderedSpiceGroups();
    const curMeta = resolveProductSpiceGroup(prod);
    if (gridEl) {
      gridEl.innerHTML = groups
        .map(
          (g) => `
          <button type="button" class="quick-shelf-option ${g.key === curMeta.groupKey ? "is-current" : ""}" data-quick-sec="${escapeHtml(g.key)}">
            <span>${escapeHtml(g.icon || "🧂")} ${escapeHtml(g.name)}</span>
            ${g.key === curMeta.groupKey ? "<span>✓</span>" : ""}
          </button>`
        )
        .join("");
    }
    openModal("modal-quick-shelf");
  }

  document.getElementById("quick-shelf-options")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-sec]");
    if (!btn || !quickShelfContext) return;
    const prod = getProductById(quickShelfContext.productId);
    if (!prod) return;
    const secId = btn.dataset.quickSec;
    if (quickShelfContext.mode === "spice-group") {
      prod.spiceGroup = secId;
      const grpMeta = resolveProductSpiceGroup(prod);
      const zoneKey = active3DZone || prod.location || "kuchnia";
      expandedKitchenGroups.add(`spice:${zoneKey}:${grpMeta.groupKey}`);
      saveState();
      closeModal("modal-quick-shelf");
      renderAll();
      if (!document.getElementById("modal-global-search")?.classList.contains("hidden")) {
        renderGlobalSearchModalResults();
      }
      showToast(`🧂 „${prod.name}” → ${grpMeta.groupName}`);
      return;
    }
    setProductZoneSection(prod, quickShelfContext.locId, secId);
    if (isHouseholdShelfId(secId) && !prod.isPreparedMeal) {
      prod.category = "Chemia";
      prod.shelfId = "sec_spi_dom";
      if (!prod.zoneShelves || typeof prod.zoneShelves !== "object") prod.zoneShelves = {};
      prod.zoneShelves.spizarnia = "sec_spi_dom";
      prod.isOpened = false;
      prod.minThreshold = 0;
      prod.chemZeroThresholdMigrated = true;
      prod.homeLocation = "spizarnia";
    }
    const secMeta = getProductZoneSectionMeta(prod, quickShelfContext.locId);
    expandedKitchenGroups.add(`kcab:${quickShelfContext.locId}:${secMeta.id}`);
    saveState();
    closeModal("modal-quick-shelf");
    renderAll();
    if (!document.getElementById("modal-global-search")?.classList.contains("hidden")) {
      renderGlobalSearchModalResults();
    }
    showToast(`🗄️ „${prod.name}” → ${secMeta.name}`);
  });

  document.getElementById("form-quick-shelf-create")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!quickShelfContext) return;
    const prod = getProductById(quickShelfContext.productId);
    const inp = document.getElementById("quick-shelf-new-name");
    const clean = (inp?.value || "").trim();
    if (!prod || !clean) return;
    if (quickShelfContext.mode === "spice-group") {
      const created = createCustomSpiceGroup(clean);
      if (!created) return;
      prod.spiceGroup = created.key;
      const zoneKey = active3DZone || prod.location || "kuchnia";
      expandedKitchenGroups.add(`spice:${zoneKey}:${created.key}`);
      saveState();
      closeModal("modal-quick-shelf");
      renderAll();
      showToast(`🧂 Utworzono dział „${created.name}” i przeniesiono „${prod.name}”`);
      return;
    }
    const created = createCustomSectionInZone(quickShelfContext.locId, clean);
    if (!created) return;
    setProductZoneSection(prod, quickShelfContext.locId, created.id);
    activeZoneShelf[quickShelfContext.locId] = created.id;
    saveState();
    closeModal("modal-quick-shelf");
    renderAll();
    showToast(`🗄️ Utworzono półkę „${created.name}” i przeniesiono „${prod.name}”`);
  });

  function quickAddProductToShoppingList(prod) {
    if (!prod) return;
    const existing = state.shoppingList.find((s) => s.productId === prod.id && !s.checked);
    if (existing) {
      showToast(`„${prod.name}” jest już na liście zakupów`);
      return;
    }
    state.shoppingList.unshift({
      id: uid("s"),
      productId: prod.id,
      name: prod.name,
      category: migrateCategoryName(prod.category, prod.name),
      listId: getTargetShoppingListId(),
      amount: prod.mode === "quantity" ? Math.max(prod.minThreshold || 1, getStepForUnit(prod.unit)) : 1,
      unit: prod.mode === "quantity" ? prod.unit : "szt.",
      source: "manual",
      sourceLabel: prod.mode === "status" ? "Kończy się w pojemniku" : "Dodane ze spiżarni",
      checked: false,
      targetLocation: prod.mode === "status" ? prod.location || "kuchnia" : getPreferredLocation(prod)
    });
    saveState();
    renderAll();
    showToast(`🛒 Dopisano „${prod.name}” na zakupy`);
  }

  function refillSpiceFromSpare(prodId) {
    const prod = getProductById(prodId);
    if (!prod) return;
    const spare = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0));
    if (spare <= 0) {
      showToast("Brak zapasowej torebki w Spiżarni");
      return;
    }
    const prevStatus = prod.status;
    const prevExplicitOut = Boolean(prod.explicitOut);
    prod.pantrySpareCount = spare - 1;
    prod.status = "ok";
    prod.explicitOut = false;
    saveState();
    renderAll();
    if (!document.getElementById("modal-global-search")?.classList.contains("hidden")) {
      renderGlobalSearchModalResults();
    }
    showToast(
      `🧂 Dosypano „${prod.name}” ze Spiżarni — w Kuchni znów 🟢 Mam${prod.pantrySpareCount > 0 ? ` (zostało ${prod.pantrySpareCount} op. zapasu)` : ""}`,
      () => {
        prod.pantrySpareCount = spare;
        prod.status = prevStatus;
        prod.explicitOut = prevExplicitOut;
        saveState();
        renderAll();
      }
    );
  }

  // Quick Spice Rack Modal (🧂 Szybki Przyprawnik)
  const spiceRackSelected = new Set();

  function parseCustomSpiceNames(raw) {
    return String(raw || "")
      .split(/[,;\n]+|\s+oraz\s+/i)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function findExactExistingSpice(name) {
    const target = normSimple(name);
    if (!target) return null;
    const direct = state.products.find((p) => normSimple(p.name) === target);
    if (direct) return direct;
    const targetMeta = classifySpiceForRack(name);
    if (!targetMeta.isCustom && targetMeta.canonicalName) {
      return (
        state.products.find((p) => {
          if (p.category !== "Przyprawy" && p.mode !== "status") return false;
          const pMeta = classifySpiceForRack(p.name);
          return !pMeta.isCustom && pMeta.canonicalName === targetMeta.canonicalName;
        }) || null
      );
    }
    return null;
  }

  function updateSpiceRackSubmitLabel() {
    const btn = document.getElementById("btn-spice-rack-submit");
    if (!btn) return;
    const customNames = parseCustomSpiceNames(document.getElementById("spice-rack-custom-input")?.value || "");
    const total = spiceRackSelected.size + customNames.length;
    btn.textContent = total > 0 ? `💾 Dodaj do Kuchni (${total})` : "💾 Dodaj do Kuchni";
  }

  function renderSpiceRackGroups() {
    const container = document.getElementById("spice-rack-groups");
    if (!container) return;
    const builtInItemsByGroup = new Map(COMMON_KITCHEN_SPICES.map((g) => [g.group, [...g.items]]));
    const existingSpices = state.products
      .filter((p) => p.category === "Przyprawy" || p.mode === "status")
      .sort(compareSpicesByRackOrder);

    const groupsToRender = getOrderedSpiceGroups()
      .map((grpMeta) => {
        const baseNames = builtInItemsByGroup.get(grpMeta.name) || [];
        const baseNorms = new Set(baseNames.map(normSimple));
        const extraNames = existingSpices
          .filter((p) => resolveProductSpiceGroup(p).groupKey === grpMeta.key && !baseNorms.has(normSimple(p.name)))
          .map((p) => p.name);
        return {
          key: grpMeta.key,
          group: `${grpMeta.icon || "🧂"} ${grpMeta.name}`,
          items: [...baseNames, ...extraNames]
        };
      })
      .filter((g) => g.items.length > 0);
    container.innerHTML = groupsToRender.map((grp) => {
      const chipsHtml = grp.items
        .map((spName) => {
          const existing = findExactExistingSpice(spName);
          const isChosen = spiceRackSelected.has(spName);
          if (existing && (existing.mode !== "status" || existing.status === "ok")) {
            return `
              <button type="button" class="spice-pick-chip is-existing" disabled title="Masz już ten pojemnik w domu">
                <span>✓</span>
                <span>${escapeHtml(existing.name)}</span>
              </button>
            `;
          }
          const subBadge =
            existing && existing.status !== "ok"
              ? ` <small>(uzupełnij)</small>`
              : "";
          return `
            <button type="button" class="spice-pick-chip ${isChosen ? "is-selected" : ""}" data-spice-pick="${escapeHtml(spName)}">
              <span>${isChosen ? "🟢" : "🧂"}</span>
              <span>${escapeHtml(spName)}${subBadge}</span>
            </button>
          `;
        })
        .join("");
      return `
        <div class="spice-rack-group">
          <div class="spice-rack-group-title">${escapeHtml(grp.group)}</div>
          <div class="spice-pick-grid">${chipsHtml}</div>
        </div>
      `;
    }).join("");
    updateSpiceRackSubmitLabel();
  }

  function openSpiceRackModal() {
    spiceRackSelected.clear();
    const inp = document.getElementById("spice-rack-custom-input");
    if (inp) inp.value = "";
    populateSpiceGroupSelects();
    const grpSel = document.getElementById("spice-rack-target-group");
    if (grpSel) grpSel.value = "";
    renderSpiceRackGroups();
    openModal("modal-spice-rack");
  }

  document.getElementById("spice-rack-groups")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-spice-pick]");
    if (!chip) return;
    const spName = chip.dataset.spicePick;
    if (!spName) return;
    if (spiceRackSelected.has(spName)) spiceRackSelected.delete(spName);
    else spiceRackSelected.add(spName);
    chip.classList.toggle("is-selected", spiceRackSelected.has(spName));
    const iconSpan = chip.querySelector("span:first-child");
    if (iconSpan) iconSpan.textContent = spiceRackSelected.has(spName) ? "🟢" : "🧂";
    updateSpiceRackSubmitLabel();
  });

  document.getElementById("spice-rack-custom-input")?.addEventListener("input", updateSpiceRackSubmitLabel);

  document.getElementById("btn-spice-rack-voice")?.addEventListener("click", (e) => {
    const inp = document.getElementById("spice-rack-custom-input");
    if (!inp) return;
    startVoiceDictation(inp, e.currentTarget, true, (transcript) => {
      const prev = inp.value.trim();
      inp.value = prev ? `${prev}, ${transcript}` : transcript;
      updateSpiceRackSubmitLabel();
      showToast(`🎤 Podyktowano: „${transcript}”`);
    });
  });

  document.getElementById("form-spice-rack")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const customRaw = parseCustomSpiceNames(document.getElementById("spice-rack-custom-input")?.value || "");
    const customNormSet = new Set(customRaw.map((n) => normSimple(n)).filter(Boolean));
    const chosenTargetGroup = document.getElementById("spice-rack-target-group")?.value || "";
    const allNames = [...spiceRackSelected, ...customRaw];
    if (allNames.length === 0) {
      showToast("Zaznacz przynajmniej jedną przyprawę lub wpisz własną");
      return;
    }
    let addedCount = 0;
    let updatedCount = 0;
    const seen = new Set();

    const newlyCreatedSpices = [];

    allNames.forEach((rawName) => {
      const clean = rawName.trim();
      if (!clean) return;
      const key = normSimple(clean);
      if (!key || seen.has(key)) return;
      seen.add(key);

      const prettyName = clean.charAt(0).toUpperCase() + clean.slice(1);
      const assignGroup = customNormSet.has(key) && chosenTargetGroup ? chosenTargetGroup : "";
      const existing = findExactExistingSpice(prettyName);
      if (existing) {
        if (existing.mode === "status") {
          existing.status = "ok";
          existing.explicitOut = false;
          existing.location = "kuchnia";
          existing.kitchenCabinetId = "cab_przyprawy";
          if (!existing.zoneShelves || typeof existing.zoneShelves !== "object") existing.zoneShelves = {};
          existing.zoneShelves.kuchnia = "cab_przyprawy";
          if (assignGroup) existing.spiceGroup = assignGroup;
          updatedCount++;
        }
        return;
      }

      newlyCreatedSpices.push({
        id: uid("p"),
        name: prettyName,
        category: "Przyprawy",
        mode: "status",
        location: "kuchnia",
        kitchenCabinetId: "cab_przyprawy",
        zoneShelves: { kuchnia: "cab_przyprawy" },
        shelfId: "",
        spiceGroup: assignGroup,
        status: "ok",
        explicitOut: false,
        pantrySpareCount: 0
      });
      addedCount++;
    });

    if (newlyCreatedSpices.length > 0) {
      newlyCreatedSpices.sort(compareSpicesByRackOrder);
      state.products.push(...newlyCreatedSpices);
    }

    active3DZone = "kuchnia";
    activeZoneShelf.kuchnia = "cab_przyprawy";
    locationFilter = "all";
    pantryScopeFilter = "all";
    syncPantryFilterUI();
    saveState();
    closeModal("modal-spice-rack");
    renderAll();

    if (addedCount > 0 && updatedCount > 0) {
      showToast(
        `🧂 Dodano ${addedCount} i uzupełniono ${updatedCount} ${pluralizePl(updatedCount, "pojemnik", "pojemniki", "pojemników")} w Kuchni`
      );
    } else if (addedCount > 0) {
      showToast(
        `🧂 Dodano ${addedCount} ${pluralizePl(addedCount, "pojemnik", "pojemniki", "pojemników")} z przyprawami do Kuchni`
      );
    } else if (updatedCount > 0) {
      showToast(
        `🧂 Uzupełniono ${updatedCount} ${pluralizePl(updatedCount, "pojemnik", "pojemniki", "pojemników")} w Kuchni (🟢 Mam)`
      );
    } else {
      showToast("Te przyprawy są już w Twojej Kuchni");
    }
  });

  // Global Home Stock Search Modal (🔍 in top header)
  function renderGlobalSearchModalResults() {
    const inp = document.getElementById("global-search-input");
    const box = document.getElementById("global-search-results");
    if (!box) return;
    box.innerHTML = renderHomeStockSearchCardsHtml(inp?.value || "");
  }

  document.getElementById("btn-global-search")?.addEventListener("click", () => {
    const inp = document.getElementById("global-search-input");
    if (inp && pantrySearch.trim() && !inp.value.trim()) {
      inp.value = pantrySearch.trim();
    }
    renderGlobalSearchModalResults();
    openModal("modal-global-search");
    setTimeout(() => inp?.focus(), 50);
  });

  document.getElementById("global-search-input")?.addEventListener("input", () => {
    renderGlobalSearchModalResults();
  });

  document.getElementById("global-search-results")?.addEventListener("click", (e) => {
    const addQueryBtn = e.target.closest("[data-action='add-query-to-shop']");
    if (addQueryBtn) {
      const qName = (addQueryBtn.dataset.query || "").trim();
      if (qName) {
        const cat = guessCategoryByName(qName);
        state.shoppingList.unshift({
          id: uid("s"),
          productId: null,
          name: qName,
          category: cat,
          listId: getTargetShoppingListId(),
          amount: 1,
          unit: "szt.",
          source: "manual",
          sourceLabel: "Z wyszukiwarki",
          checked: false,
          targetLocation: getDefaultLocationForCategory(cat, qName)
        });
        saveState();
        renderAll();
        showToast(`🛒 Dopisano „${qName}” do listy zakupów`);
      }
      return;
    }
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const card = btn.closest(".product-card");
    const prod = card ? getProductById(card.dataset.id) : null;
    if (!prod) return;
    const action = btn.dataset.action;
    if (action === "adj-stock") {
      const loc = btn.dataset.loc;
      const delta = Number(btn.dataset.delta);
      applyStockAdjustmentWithPreparedCleanup(prod, loc, delta, {
        afterRender: () => renderGlobalSearchModalResults()
      });
    } else if (action === "open-pantry-to-fridge") {
      handleOpenOneFromPantryToFridge(prod, () => renderGlobalSearchModalResults());
    } else if (action === "adj-spice-spare") {
      const delta = Number(btn.dataset.delta) || 0;
      const curr = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0));
      prod.pantrySpareCount = Math.max(0, curr + delta);
      saveState();
      renderAll();
      renderGlobalSearchModalResults();
    } else if (action === "edit-product") {
      closeModal("modal-global-search");
      openProductModal(prod.id);
    } else if (action === "add-to-shop") {
      const existing = state.shoppingList.find((s) => s.productId === prod.id && !s.checked);
      if (existing) {
        showToast("Ten produkt jest już na liście zakupów");
        return;
      }
      state.shoppingList.unshift({
        id: uid("s"),
        productId: prod.id,
        name: prod.name,
        category: migrateCategoryName(prod.category, prod.name),
        listId: getTargetShoppingListId(),
        amount: prod.mode === "quantity" ? Math.max(prod.minThreshold || 1, getStepForUnit(prod.unit)) : null,
        unit: prod.mode === "quantity" ? prod.unit : "status",
        source: "manual",
        sourceLabel: "Z wyszukiwarki",
        checked: false,
        targetLocation: getPreferredLocation(prod)
      });
      saveState();
      renderAll();
      showToast(`🛒 Dodano „${prod.name}” do zakupów`);
    }
  });

  document.getElementById("form-transfer").addEventListener("submit", (e) => {
    e.preventDefault();
    const prod = getProductById(document.getElementById("transfer-prod-id").value);
    if (!prod) return;
    const from = document.getElementById("transfer-from").value;
    const to = document.getElementById("transfer-to").value;
    const toShelf = document.getElementById("transfer-to-shelf")?.value || "";
    const amt = Number(document.getElementById("transfer-amount").value);
    if (from === to) {
      showToast("Wybierz dwa różne miejsca");
      return;
    }
    const available = Number(prod.stock?.[from]) || 0;
    const moved = Math.min(available, amt);
    if (moved <= 0) {
      showToast("Brak produktu w wybranym miejscu źródłowym");
      return;
    }
    prod.stock[from] = Number((available - moved).toFixed(2));
    prod.stock[to] = Number(((Number(prod.stock?.[to]) || 0) + moved).toFixed(2));
    if (toShelf) {
      setProductZoneSection(prod, to, toShelf);
    }
    saveState();
    closeModal("modal-transfer");
    renderAll();
    showToast(`Przeniesiono ${formatNum(moved)} ${prod.unit}`);
  });

  // Recipes Sub-Navigation & Cookbook Events
  document.getElementById("recipes-subnav")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-rsub]");
    if (!btn) return;
    setRecipesSubTab(btn.dataset.rsub);
  });

  document.getElementById("cookbook-quick-row")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-rfilter]");
    if (!btn) return;
    const target = btn.dataset.quickRfilter;
    recipeFilter = recipeFilter === target ? "all" : target;
    selectedRecipeId = null;
    renderRecipes();
    scrollPageToTop();
  });

  document.getElementById("recipe-search").addEventListener("input", (e) => {
    recipeSearch = e.target.value;
    if (recipeSearch.trim()) {
      selectedRecipeId = null;
    }
    renderRecipes();
  });

  document.getElementById("recipe-sort-select")?.addEventListener("change", (e) => {
    recipeSort = e.target.value || "default";
    renderRecipes();
  });

  document.getElementById("btn-rec-form-fav")?.addEventListener("click", () => {
    pendingRecipeFavorite = !pendingRecipeFavorite;
    syncRecipeFormFavBtn();
  });

  document.getElementById("btn-toggle-rec-advanced")?.addEventListener("click", () => {
    setRecipeModalAdvanced(!recipeModalAdvancedOpen);
  });

  document.getElementById("btn-rec-step-back")?.addEventListener("click", () => {
    if (recipeModalStep === "preview") {
      setRecipeModalStep("choose");
    } else if (recipeModalStep === "form" && document.getElementById("rec-name")?.value.trim()) {
      setRecipeModalStep("preview");
    } else {
      setRecipeModalStep("choose");
    }
  });

  document.getElementById("rec-step-choose")?.addEventListener("click", (e) => {
    const tile = e.target.closest("[data-rec-method]");
    if (!tile) return;
    const method = tile.dataset.recMethod;
    if (method === "voice") {
      setRecipeModalStep("voice");
      setTimeout(() => document.getElementById("rec-free-voice-text")?.focus(), 60);
    } else if (method === "paste") {
      setRecipeModalStep("paste");
      setTimeout(() => document.getElementById("rec-unified-paste-input")?.focus(), 60);
    } else if (method === "manual") {
      setRecipeModalStep("form");
      setTimeout(() => document.getElementById("rec-name")?.focus(), 60);
    }
  });

  document.getElementById("btn-rec-preview-edit")?.addEventListener("click", () => {
    setRecipeModalStep("form");
  });

  document.getElementById("rec-preview-cat-chips")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-preview-cat]");
    if (!chip) return;
    const cat = chip.dataset.previewCat;
    const sel = document.getElementById("rec-category");
    if (sel && cat) {
      sel.value = cat;
      renderRecipeAiPreview();
    }
  });

  document.getElementById("btn-recipe-filters")?.addEventListener("click", (e) => {
    const drawer = document.getElementById("recipe-filters-drawer");
    if (!drawer) return;
    const isHidden = drawer.classList.toggle("hidden");
    e.currentTarget.setAttribute("aria-expanded", isHidden ? "false" : "true");
    e.currentTarget.classList.toggle("is-open", !isHidden);
  });

  document.getElementById("recipe-cat-filters")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-rcat]");
    if (!chip) return;
    recipeCategoryFilter = chip.dataset.rcat || "all";
    selectedRecipeId = null;
    renderRecipes();
    scrollPageToTop();
  });

  document.getElementById("recipe-active-filters")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-clear-rfilter]");
    if (!btn) return;
    const kind = btn.dataset.clearRfilter;
    if (kind === "cat" || kind === "all") recipeCategoryFilter = "all";
    if (kind === "member" || kind === "all") {
      memberFilter = "all";
      const fSel = document.getElementById("family-filter-select");
      if (fSel) fSel.value = "all";
    }
    if (kind === "tag" || kind === "all") {
      recipeFilter = "all";
      document.querySelectorAll("#recipe-filters .chip").forEach((c) => {
        c.classList.toggle("active", c.dataset.rfilter === "all");
      });
    }
    if (kind === "sort" || kind === "all") {
      recipeSort = "default";
      const sSel = document.getElementById("recipe-sort-select");
      if (sSel) sSel.value = "default";
    }
    renderRecipes();
  });

  document.getElementById("recipe-filters").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    recipeFilter = chip.dataset.rfilter;
    selectedRecipeId = null;
    document.querySelectorAll("#recipe-filters .chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    renderRecipes();
  });

  function renderRecipeImagesStrip() {
    const wrap = document.getElementById("rec-image-preview-wrap");
    const strip = document.getElementById("rec-images-strip");
    const rereadBtn = document.getElementById("btn-ai-reread-photos");

    const previewSources = [...pendingRecipeImages];
    if (previewSources.length === 0 && pendingRecipeImage) {
      previewSources.push(pendingRecipeImage);
    }

    const hasLocalOcrPhotos = previewSources.some((u) => typeof u === "string" && u.startsWith("data:image/"));
    rereadBtn?.classList.toggle("hidden", !hasLocalOcrPhotos);
    if (!wrap || !strip) return;

    if (previewSources.length === 0) {
      wrap.classList.add("hidden");
      strip.innerHTML = "";
      return;
    }

    wrap.classList.remove("hidden");
    strip.innerHTML = previewSources
      .map(
        (src, i) => `
          <div class="rec-thumb-item">
            <img src="${escapeHtml(src)}" alt="Zrzut ${i + 1}" />
            <button type="button" class="rec-thumb-remove" data-rec-img-idx="${i}" title="Usuń to zdjęcie">✕</button>
          </div>
        `
      )
      .join("");
  }

  async function loadRecipeImageFile(file) {
    try {
      const compressed = await compressImage(file, 1000);
      if (pendingRecipeImages.length >= 5) {
        showToast("Maksymalnie 5 zdjęć naraz — usuń jedno, aby dodać kolejne");
        return;
      }
      pendingRecipeImages.push(compressed);
      pendingRecipeImage =
        pendingRecipeImages.find((u) => typeof u === "string" && u.startsWith("data:image/")) || compressed;
      renderRecipeImagesStrip();
    } catch {
      showToast("Nie udało się wczytać zdjęcia");
    }
  }

  async function runAutoPhotoRecipeOcr() {
    const imgs = pendingRecipeImages.length > 0 ? pendingRecipeImages : pendingRecipeImage ? [pendingRecipeImage] : [];
    const dataImgs = imgs.filter((u) => typeof u === "string" && u.startsWith("data:image/"));
    if (dataImgs.length === 0) {
      showToast("Najpierw wybierz zdjęcie przepisu");
      return;
    }
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    if (!apiKey) {
      setRecipeModalStep("form");
      setRecipeModalAdvanced(true);
      requireGeminiKeyOrOpenSettings();
      return;
    }

    const sessionAtStart = recipeModalSessionId;
    const recIdAtStart = document.getElementById("rec-id")?.value || "";
    const photosSnapshot = [...dataImgs];
    recipeModalCameFromPhoto = true;
    const loadingTitle = document.getElementById("rec-loading-title");
    if (loadingTitle) {
      loadingTitle.textContent =
        dataImgs.length > 1
          ? `Czytam przepis z ${dataImgs.length} zdjęć...`
          : "Czytam przepis ze zdjęcia...";
    }
    document.getElementById("rec-loading-spinner-box")?.classList.remove("hidden");
    document.getElementById("rec-loading-error-box")?.classList.add("hidden");
    setRecipeModalStep("loading");
    startBgAiJob("modal-recipe", "Odczytuję przepis ze zdjęcia...", "✨ Przepis odczytany — kliknij aby zapisać");

    let ocrOk = false;
    let switchedSession = false;
    try {
      const parsed = await callGeminiVision(apiKey, dataImgs);
      const toastMsg =
        dataImgs.length > 1 ? `✨ Odczytano przepis z ${dataImgs.length} zdjęć!` : "✨ Przepis odczytany ze zdjęcia!";
      ocrOk = true;
      if (recipeModalSessionId !== sessionAtStart) {
        switchedSession = true;
        pendingBgRecipeResult = { parsed, toastMsg, targetStep: "preview", recId: recIdAtStart, photos: photosSnapshot };
      } else {
        applyParsedRecipeToForm(parsed, toastMsg);
        setRecipeModalStep("preview");
      }
    } catch (err) {
      showToast(`Błąd odczytu AI: ${err.message}`);
      if (recipeModalSessionId === sessionAtStart) {
        document.getElementById("rec-loading-spinner-box")?.classList.add("hidden");
        const errBox = document.getElementById("rec-loading-error-box");
        const errMsg = document.getElementById("rec-loading-error-msg");
        if (errMsg) errMsg.textContent = err?.message || "Nie udało się odczytać przepisu ze zdjęcia.";
        if (errBox) {
          errBox.classList.remove("hidden");
          setRecipeModalStep("loading");
        } else {
          setRecipeModalStep("form");
          setRecipeModalAdvanced(true);
        }
      }
    } finally {
      finishBgAiJob("modal-recipe", ocrOk, { forcePill: switchedSession });
    }
  }

  document.getElementById("btn-rec-retry-ocr")?.addEventListener("click", () => {
    runAutoPhotoRecipeOcr();
  });

  document.getElementById("btn-rec-error-manual")?.addEventListener("click", () => {
    document.getElementById("rec-loading-spinner-box")?.classList.remove("hidden");
    document.getElementById("rec-loading-error-box")?.classList.add("hidden");
    setRecipeModalStep("form");
    setRecipeModalAdvanced(true);
  });

  document.getElementById("rec-image-input").addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const cameFromEasyFlow = recipeModalStep === "choose" || recipeModalStep === "preview";
    for (const f of files.slice(0, 5)) {
      await loadRecipeImageFile(f);
    }
    e.target.value = "";
    if (cameFromEasyFlow) {
      await runAutoPhotoRecipeOcr();
    }
  });

  document.getElementById("btn-ai-reread-photos")?.addEventListener("click", () => {
    runAutoPhotoRecipeOcr();
  });

  document.getElementById("rec-images-strip")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-rec-img-idx]");
    if (!btn) return;
    const idx = Number(btn.dataset.recImgIdx);
    if (pendingRecipeImages.length > 0) {
      pendingRecipeImages.splice(idx, 1);
      pendingRecipeImage =
        pendingRecipeImages.find((u) => typeof u === "string" && u.startsWith("data:image/")) || "";
      const hasCloudPreview = pendingRecipeImages.some((u) => typeof u === "string" && !u.startsWith("data:image/"));
      if (!hasCloudPreview) pendingRecipeImagePath = "";
    } else {
      pendingRecipeImage = "";
      pendingRecipeImagePath = "";
    }
    renderRecipeImagesStrip();
  });

  document.addEventListener("paste", async (e) => {
    const modal = document.getElementById("modal-recipe");
    if (!modal || modal.classList.contains("hidden")) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          await loadRecipeImageFile(file);
          if (recipeModalStep === "choose" || recipeModalStep === "preview") {
            await runAutoPhotoRecipeOcr();
          } else {
            showToast(`Wklejono zdjęcie (${pendingRecipeImages.length}/5)`);
          }
          break;
        }
      }
    }
  });

  function normalizeAiIngredientsForRecipe(rawIngredients) {
    const validCats = new Set(getAllCategories().map((c) => c.key));
    const validUnits = new Set(["g", "kg", "ml", "l", "szt."]);
    const validCarbsBases = new Set(["100g", "100ml", "1szt"]);
    let updatedExistingCarbs = 0;

    const normalized = (Array.isArray(rawIngredients) ? rawIngredients : [])
      .map((rawIng) => {
        let ing = rawIng;
        if (typeof rawIng === "string") {
          const parsedStr = parseSingleIngredientInput(rawIng);
          if (!parsedStr?.name) return null;
          const hasQty = parsedStr.amount !== null && parsedStr.amount > 0 && parsedStr.unit;
          ing = {
            name: parsedStr.name,
            mode: hasQty ? "quantity" : "status",
            amount: hasQty ? parsedStr.amount : 1,
            unit: hasQty ? parsedStr.unit : "status"
          };
        }
        const cleanName = String(ing?.name || ing?.item || ing?.ingredient || ing?.title || "").trim();
        if (!cleanName) return null;
        const capName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
        const rawUnit = ing.unit ?? ing.jednostka;
        const rawAmt = ing.amount ?? ing.qty ?? ing.quantity ?? ing.ilosc;
        const isStatus = ing.mode === "status" || rawUnit === "status";
        const unit = isStatus ? "status" : validUnits.has(rawUnit) ? rawUnit : "g";
        const amount = isStatus ? 1 : Math.max(0.01, Number(rawAmt) || 1);
        const cat = validCats.has(ing.category) ? ing.category : isStatus ? "Przyprawy" : guessCategoryByName(capName);
        const hasValidCarbs =
          !isStatus &&
          ing.carbsPerBase !== null &&
          ing.carbsPerBase !== undefined &&
          ing.carbsPerBase !== "" &&
          !Number.isNaN(Number(ing.carbsPerBase)) &&
          Number(ing.carbsPerBase) >= 0;
        const aiCarbsVal = hasValidCarbs ? Number(Number(ing.carbsPerBase).toFixed(1)) : null;
        const aiCarbsBasis = validCarbsBases.has(ing.carbsBasis)
          ? ing.carbsBasis
          : getDefaultCarbsBasis(unit, 0, "ml");

        const matched = findMatchingProduct(capName);
        const culinaryProd = matched && isCategoryIncludedInRecipes(matched.category) ? matched : null;

        if (
          culinaryProd &&
          culinaryProd.mode === "quantity" &&
          aiCarbsVal !== null &&
          (culinaryProd.carbsPerBase === undefined ||
            culinaryProd.carbsPerBase === null ||
            culinaryProd.carbsPerBase === "")
        ) {
          culinaryProd.carbsPerBase = aiCarbsVal;
          culinaryProd.carbsBasis = validCarbsBases.has(ing.carbsBasis)
            ? ing.carbsBasis
            : getDefaultCarbsBasis(culinaryProd.unit, culinaryProd.packageAmount, culinaryProd.packageUnit);
          updatedExistingCarbs++;
        }

        const finalMode = isStatus || culinaryProd?.mode === "status" ? "status" : "quantity";
        return {
          productId: culinaryProd ? culinaryProd.id : null,
          name: culinaryProd ? culinaryProd.name : capName,
          mode: finalMode,
          amount: finalMode === "status" ? 1 : amount,
          unit: finalMode === "status" ? "status" : unit,
          category: culinaryProd ? culinaryProd.category : cat,
          ...(finalMode === "quantity" && aiCarbsVal !== null
            ? { carbsPerBase: aiCarbsVal, carbsBasis: aiCarbsBasis }
            : {})
        };
      })
      .filter(Boolean);

    if (updatedExistingCarbs > 0) saveState();
    return normalized;
  }

  function renderOcrAudienceQuickBar() {
    const chipsWrap = document.getElementById("rec-ocr-audience-chips");
    if (!chipsWrap) return;
    const checkedIds = new Set(
      Array.from(document.querySelectorAll("#rec-members input[type='checkbox']:checked")).map((cb) => cb.value)
    );
    const allActive = checkedIds.size === 0;
    const memberChips = (state.familyMembers || [])
      .map((m) => {
        const isOn = checkedIds.has(m.id);
        const badge = m.diet === "keto" && !isChildMember(m) ? " 🥑" : "";
        return `<button type="button" class="chip ${isOn ? "active" : ""}" data-ocr-member="${escapeHtml(m.id)}">👤 ${escapeHtml(
          m.name
        )}${badge}</button>`;
      })
      .join("");
    chipsWrap.innerHTML = `<button type="button" class="chip ${allActive ? "active" : ""}" data-ocr-member="__all__">👥 Dla wszystkich</button>${memberChips}`;
  }

  document.getElementById("rec-ocr-audience-chips")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-ocr-member]");
    if (!btn) return;
    const val = btn.dataset.ocrMember;
    const cbs = Array.from(document.querySelectorAll("#rec-members input[type='checkbox']"));
    if (val === "__all__") {
      cbs.forEach((cb) => {
        cb.checked = false;
      });
    } else {
      const targetCb = cbs.find((cb) => cb.value === val);
      if (targetCb) targetCb.checked = !targetCb.checked;
    }
    renderOcrAudienceQuickBar();
  });

  function applyParsedRecipeToForm(parsed, toastPrefix = "✨ Odczytano przepis!") {
    if (parsed.name) document.getElementById("rec-name").value = parsed.name;
    if (parsed.portions) document.getElementById("rec-portions").value = Math.max(1, Number(parsed.portions) || 2);
    if (parsed.prepTime) document.getElementById("rec-time").value = Math.max(1, Number(parsed.prepTime) || 15);
    if (parsed.notes !== undefined) document.getElementById("rec-notes").value = parsed.notes || "";
    if (parsed.kidsSideNote !== undefined && document.getElementById("rec-kids-side")) {
      document.getElementById("rec-kids-side").value = parsed.kidsSideNote || "";
    }
    const inferredCat = resolveValidRecipeCategory(parsed.mealCategory, { name: parsed.name, tags: parsed.tags });
    if (inferredCat) {
      const catSel = document.getElementById("rec-category");
      if (catSel && Array.from(catSel.options).some((o) => o.value === inferredCat)) {
        catSel.value = inferredCat;
      }
    }
    if (parsed.macrosPerPortion) {
      pendingRecipeMacros = normalizeMacrosObj(parsed.macrosPerPortion);
      renderFormMacrosPreview();
    }

    const inferredTags = new Set(Array.isArray(parsed.tags) ? parsed.tags : []);
    if (Number(parsed.prepTime) > 0 && Number(parsed.prepTime) <= 30) inferredTags.add("szybkie");
    const rawNetCarbs = parsed.macrosPerPortion?.netCarbs;
    if (
      rawNetCarbs !== null &&
      rawNetCarbs !== undefined &&
      rawNetCarbs !== "" &&
      !Number.isNaN(Number(rawNetCarbs)) &&
      Number(rawNetCarbs) >= 0 &&
      Number(rawNetCarbs) <= 12
    ) {
      inferredTags.add("keto");
    }
    document.querySelectorAll("#rec-tags input[type='checkbox']").forEach((cb) => {
      cb.checked = inferredTags.has(cb.value);
    });

    document.getElementById("rec-idea-expand-bar")?.classList.add("hidden");

    if (Array.isArray(parsed.ingredients) && parsed.ingredients.length > 0) {
      document.getElementById("recipe-ingredients-rows").innerHTML = "";
      const normalizedIngs = normalizeAiIngredientsForRecipe(parsed.ingredients);
      normalizedIngs.forEach((ing) => addIngredientRow(ing));
      renderOcrAudienceQuickBar();
      showToast(toastPrefix);
    } else {
      showToast("Odczytano treść, ale nie znaleziono listy składników");
    }
  }

  function requireGeminiKeyOrOpenSettings() {
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    if (!apiKey) {
      showToast("Wpisz najpierw darmowy klucz Gemini API w ⚙️ Ustawieniach");
      renderFamilySettings();
      renderGeminiKeyStatus();
      openModal("modal-settings");
      return "";
    }
    return apiKey;
  }

  // Step B1: Voice / Own-Words Recipe Builder
  document.getElementById("btn-rec-dictate-free")?.addEventListener("click", (e) => {
    const ta = document.getElementById("rec-free-voice-text");
    if (ta) startVoiceDictation(ta, e.currentTarget, true);
  });

  document.getElementById("rec-free-voice-text")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      e.target.blur();
      document.getElementById("btn-ai-build-from-voice")?.scrollIntoView({ block: "nearest" });
    }
  });

  document.getElementById("btn-voice-to-manual")?.addEventListener("click", () => {
    const raw = (document.getElementById("rec-free-voice-text")?.value || "").trim();
    if (raw) {
      const lines = raw.split(/\n+/).map((l) => l.trim()).filter(Boolean);
      const firstLine = lines[0] || "";
      if (firstLine.length <= 90 && lines.length === 1 && !/[,;].*\d/.test(firstLine)) {
        document.getElementById("rec-name").value = firstLine;
      } else if (lines.length > 1 && firstLine.length <= 80) {
        document.getElementById("rec-name").value = firstLine.replace(/[:\-–]+$/, "").trim();
        document.getElementById("rec-notes").value = lines.slice(1).join("\n");
      } else {
        document.getElementById("rec-notes").value = raw;
      }
    }
    setRecipeModalStep("form");
    syncRecipeIdeaExpandBar();
    setTimeout(() => {
      const nameInput = document.getElementById("rec-name");
      if (nameInput && !nameInput.value.trim()) nameInput.focus();
      else document.getElementById("rec-quick-ing-input")?.focus();
    }, 60);
  });

  function syncRecipeIdeaExpandBar() {
    const bar = document.getElementById("rec-idea-expand-bar");
    if (!bar) return;
    const hasName = (document.getElementById("rec-name")?.value || "").trim().length >= 3;
    const ingCount = document.querySelectorAll("#recipe-ingredients-rows .ing-row-edit").length;
    const hasNotes = (document.getElementById("rec-notes")?.value || "").trim().length > 0;
    bar.classList.toggle("hidden", !(hasName && ingCount === 0 && !hasNotes));
  }

  document.getElementById("rec-name")?.addEventListener("input", syncRecipeIdeaExpandBar);
  document.getElementById("rec-notes")?.addEventListener("input", syncRecipeIdeaExpandBar);

  document.getElementById("btn-ai-build-from-voice")?.addEventListener("click", async () => {
    const raw = (document.getElementById("rec-free-voice-text")?.value || "").trim();
    if (!raw) {
      showToast("Opowiedz głosowo lub wpisz w kilku słowach swój przepis");
      return;
    }
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;

    const sessionAtStart = recipeModalSessionId;
    const recIdAtStart = document.getElementById("rec-id")?.value || "";
    recipeModalCameFromPhoto = false;
    const loadingTitle = document.getElementById("rec-loading-title");
    if (loadingTitle) loadingTitle.textContent = "Układam Twój przepis w gramy i kroki 1. 2. 3....";
    setRecipeModalStep("loading");
    startBgAiJob("modal-recipe", "Układam podyktowany przepis...", "✨ Przepis gotowy — kliknij aby zapisać");

    let ok = false;
    let switchedSession = false;
    try {
      const parsed = await callGeminiFromPastedText(apiKey, raw);
      ok = true;
      if (recipeModalSessionId !== sessionAtStart) {
        switchedSession = true;
        pendingBgRecipeResult = { parsed, toastMsg: "✨ Ułożono kompletny przepis!", targetStep: "preview", recId: recIdAtStart };
      } else {
        applyParsedRecipeToForm(parsed, "✨ Ułożono kompletny przepis!");
        setRecipeModalStep("preview");
      }
    } catch (err) {
      showToast(`Błąd AI: ${err.message}`);
      if (recipeModalSessionId === sessionAtStart) {
        setRecipeModalStep("voice");
      }
    } finally {
      finishBgAiJob("modal-recipe", ok, { forcePill: switchedSession });
    }
  });

  // Step B2: Unified Link OR Pasted Text Importer (auto-detects URL vs text!)
  document.getElementById("btn-rec-paste-clipboard")?.addEventListener("click", async () => {
    const ta = document.getElementById("rec-unified-paste-input");
    if (!ta) return;
    if (!navigator.clipboard?.readText) {
      ta.focus();
      showToast("Przytrzymaj palcem pole tekstowe i kliknij „Wklej”");
      return;
    }
    try {
      const txt = (await navigator.clipboard.readText()) || "";
      if (!txt.trim()) {
        showToast("Schowek jest pusty — skopiuj najpierw link lub przepis");
        return;
      }
      ta.value = txt.trim();
      showToast("📋 Wklejono ze schowka!");
    } catch {
      ta.focus();
      showToast("Przytrzymaj palcem pole poniżej i wybierz „Wklej”");
    }
  });

  document.getElementById("btn-ai-read-unified")?.addEventListener("click", async () => {
    const ta = document.getElementById("rec-unified-paste-input");
    const raw = (ta?.value || "").trim();
    if (!raw) {
      showToast("Wklej najpierw link do strony albo skopiowany tekst przepisu");
      return;
    }
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;

    const sessionAtStart = recipeModalSessionId;
    const recIdAtStart = document.getElementById("rec-id")?.value || "";
    recipeModalCameFromPhoto = false;
    const isSingleUrl = /^https?:\/\/\S+$/i.test(raw);
    const firstUrlMatch = raw.match(/https?:\/\/\S+/i);
    const detectedSourceUrl = firstUrlMatch ? firstUrlMatch[0] : "";
    if (detectedSourceUrl && document.getElementById("rec-source-url")) {
      document.getElementById("rec-source-url").value = detectedSourceUrl;
    }

    const loadingTitle = document.getElementById("rec-loading-title");
    if (loadingTitle) {
      loadingTitle.textContent = isSingleUrl
        ? "Pobieram przepis z podanego linku..."
        : "Wyciągam składniki i kroki z wklejonego tekstu...";
    }
    setRecipeModalStep("loading");
    startBgAiJob("modal-recipe", "Odczytuję przepis...", "✨ Przepis gotowy — kliknij aby zapisać");

    let ok = false;
    let switchedSession = false;
    try {
      let parsed = null;
      if (isSingleUrl && window.SpizarniaCloud?.fetchRecipeFromUrl) {
        const page = await window.SpizarniaCloud.fetchRecipeFromUrl(raw);
        parsed = await callGeminiFromUrl(apiKey, page);
      } else {
        parsed = await callGeminiFromPastedText(apiKey, raw);
      }
      const toastMsg = isSingleUrl ? "🌐 Pobrano przepis z linku!" : "✨ Wyciągnięto przepis z tekstu!";
      ok = true;
      if (recipeModalSessionId !== sessionAtStart) {
        switchedSession = true;
        pendingBgRecipeResult = {
          parsed,
          toastMsg,
          targetStep: "preview",
          recId: recIdAtStart,
          sourceUrl: detectedSourceUrl
        };
      } else {
        if (ta) ta.value = "";
        applyParsedRecipeToForm(parsed, toastMsg);
        setRecipeModalStep("preview");
      }
    } catch (err) {
      showToast(`Nie udało się odczytać: ${err.message}`);
      if (recipeModalSessionId === sessionAtStart) {
        setRecipeModalStep("paste");
      }
    } finally {
      finishBgAiJob("modal-recipe", ok, { forcePill: switchedSession });
    }
  });

  // Human-Friendly Quick Ingredient Adder in Manual Form
  function addHumanIngredientsFromQuickInput(rawText) {
    const clean = String(rawText || "").trim();
    if (!clean) return 0;
    const segments = clean
      .split(/(?:\r?\n|(?<!\d),|,(?!\d))/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length === 0) return 0;

    // Remove untouched empty placeholder row if any exists
    const existingRows = Array.from(document.querySelectorAll("#recipe-ingredients-rows .ing-row-edit"));
    if (existingRows.length === 1 && !(existingRows[0].querySelector(".ing-name-input")?.value || "").trim()) {
      existingRows[0].remove();
    }

    let added = 0;
    let lastConvertedMsg = "";
    segments.forEach((seg) => {
      const parsed = parseSingleIngredientInput(seg);
      if (!parsed || !parsed.name) return;
      if (parsed.convertedFrom) {
        lastConvertedMsg = `✨ Przeliczono „${parsed.convertedFrom}” → ${formatNum(parsed.amount)} ${parsed.unit}`;
      }
      const prod = findMatchingProduct(parsed.name);
      const isCulinaryProd = prod && isCategoryIncludedInRecipes(prod.category) ? prod : null;
      const staple = !isCulinaryProd ? findMatchingStaple(parsed.name) : null;
      const displayName = isCulinaryProd ? isCulinaryProd.name : staple || parsed.name;
      const guessedCat = isCulinaryProd?.category || guessCategoryByName(displayName);
      const isSpice =
        (parsed.amount === null || !parsed.unit) &&
        (isCulinaryProd?.mode === "status" || guessedCat === "Przyprawy" || Boolean(staple));
      const mode = isCulinaryProd?.mode === "status" || isSpice ? "status" : "quantity";
      const defaultProdUnit =
        isCulinaryProd?.unit === "szt." && isCulinaryProd?.packageUnit
          ? isCulinaryProd.packageUnit
          : isCulinaryProd?.unit || "szt.";
      const unit = mode === "status" ? "status" : parsed.unit || defaultProdUnit;
      const amount = mode === "status" ? 1 : parsed.amount || (unit === "g" || unit === "ml" ? 100 : 1);

      addIngredientRow({
        productId: isCulinaryProd ? isCulinaryProd.id : null,
        name: displayName,
        mode,
        amount,
        unit,
        category: guessedCat
      });
      added++;
    });

    if (lastConvertedMsg) {
      showToast(lastConvertedMsg);
    } else if (added > 1) {
      showToast(`Dodano ${added} ${pluralizePl(added, "składnik", "składniki", "składników")}`);
    }
    return added;
  }

  function renderQuickIngSuggestions() {
    const inp = document.getElementById("rec-quick-ing-input");
    const menu = document.getElementById("rec-quick-ing-suggest");
    if (!inp || !menu) return;
    const raw = inp.value.trim();
    if (!raw || raw.includes(",")) {
      menu.classList.add("hidden");
      return;
    }
    const parsed = parseSingleIngredientInput(raw);
    const q = normSimple(parsed?.name || raw);
    if (!q) {
      menu.classList.add("hidden");
      return;
    }
    const matches = getCulinaryPantryProducts()
      .filter((p) => normSimple(p.name).includes(q))
      .sort((a, b) => {
        const ha = a.mode === "status" ? (a.status !== "out" ? 1 : 0) : getTotalStock(a) > 0 ? 1 : 0;
        const hb = b.mode === "status" ? (b.status !== "out" ? 1 : 0) : getTotalStock(b) > 0 ? 1 : 0;
        return hb - ha || a.name.localeCompare(b.name, "pl");
      })
      .slice(0, 6);

    if (matches.length === 0) {
      menu.classList.add("hidden");
      return;
    }

    menu.innerHTML = matches
      .map((p) => {
        const stockTxt =
          p.mode === "status"
            ? STATUS_META[p.status]?.label || "Przyprawa"
            : getTotalStock(p) > 0
              ? `🟢 w domu: ${formatNum(getTotalStock(p))} ${p.unit}`
              : "znany produkt";
        return `
          <button type="button" class="ing-suggest-item" data-quick-pick-prod="${p.id}">
            <span>${escapeHtml(p.name)}</span>
            <span class="ing-suggest-meta">${escapeHtml(stockTxt)}</span>
          </button>
        `;
      })
      .join("");
    menu.classList.remove("hidden");
  }

  document.getElementById("rec-quick-ing-input")?.addEventListener("input", renderQuickIngSuggestions);
  document.getElementById("rec-quick-ing-input")?.addEventListener("blur", () => {
    setTimeout(() => document.getElementById("rec-quick-ing-suggest")?.classList.add("hidden"), 150);
  });
  document.getElementById("rec-quick-ing-input")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const inp = e.currentTarget;
      if (addHumanIngredientsFromQuickInput(inp.value) > 0) {
        inp.value = "";
        document.getElementById("rec-quick-ing-suggest")?.classList.add("hidden");
      }
    }
  });

  document.getElementById("rec-quick-ing-suggest")?.addEventListener("mousedown", (e) => {
    const btn = e.target.closest("[data-quick-pick-prod]");
    if (!btn) return;
    e.preventDefault();
    const prod = getProductById(btn.dataset.quickPickProd);
    const inp = document.getElementById("rec-quick-ing-input");
    if (!prod || !inp) return;
    const parsed = parseSingleIngredientInput(inp.value.trim());
    const toAdd =
      parsed && parsed.amount !== null
        ? `${parsed.amount} ${parsed.unit || prod.unit || "szt."} ${prod.name}`
        : prod.name;
    addHumanIngredientsFromQuickInput(toAdd);
    inp.value = "";
    document.getElementById("rec-quick-ing-suggest")?.classList.add("hidden");
  });

  document.getElementById("btn-rec-quick-ing-add")?.addEventListener("click", () => {
    const inp = document.getElementById("rec-quick-ing-input");
    if (!inp || !inp.value.trim()) {
      showToast("Wpisz lub podyktuj składnik, np. „3 jajka” albo „500 g kurczaka”");
      inp?.focus();
      return;
    }
    if (addHumanIngredientsFromQuickInput(inp.value) > 0) {
      inp.value = "";
      document.getElementById("rec-quick-ing-suggest")?.classList.add("hidden");
      inp.focus();
    }
  });

  document.getElementById("btn-rec-quick-ing-voice")?.addEventListener("click", (e) => {
    const inp = document.getElementById("rec-quick-ing-input");
    startVoiceDictation(inp, e.currentTarget, false, (transcript) => {
      if (addHumanIngredientsFromQuickInput(transcript) > 0) {
        if (inp) inp.value = "";
        showToast(`🎤 Dodano składnik: „${transcript}”`);
      }
    });
  });

  document.getElementById("btn-rec-notes-voice")?.addEventListener("click", (e) => {
    const ta = document.getElementById("rec-notes");
    if (ta) startVoiceDictation(ta, e.currentTarget, true);
  });

  function collectFormIngredientsList() {
    // If user left text inside quick input without pressing "+ Dodaj", include it automatically on save!
    const quickInp = document.getElementById("rec-quick-ing-input");
    if (quickInp && quickInp.value.trim()) {
      addHumanIngredientsFromQuickInput(quickInp.value);
      quickInp.value = "";
    }
    const rows = Array.from(document.querySelectorAll("#recipe-ingredients-rows .ing-row-edit"));
    return rows
      .map((row) => {
        const rawInput = (row.querySelector(".ing-name-input")?.value || "").trim();
        if (!rawInput) return null;
        let name = rawInput.charAt(0).toUpperCase() + rawInput.slice(1);
        const unitVal = row.querySelector(".ing-unit-select")?.value || "g";
        const isStatus = unitVal === "status";
        let amount = isStatus ? 1 : Math.max(0.01, Number(row.querySelector(".ing-amt-input")?.value) || 1);
        let unit = isStatus ? "status" : unitVal;

        const linkedById = row.dataset.productId ? getProductById(row.dataset.productId) : null;
        const matched =
          linkedById && normSimple(linkedById.name) === normSimple(name) ? linkedById : findMatchingProduct(name);
        const prod = matched && isCategoryIncludedInRecipes(matched.category) ? matched : null;
        if (prod) {
          name = prod.name;
        } else {
          const stapleMatch = findMatchingStaple(name);
          if (stapleMatch) name = stapleMatch;
        }

        const cat = migrateCategoryName(
          prod?.category || row.dataset.category || (isStatus ? "Przyprawy" : guessCategoryByName(name)),
          name
        );

        const ingObj = {
          productId: prod ? prod.id : null,
          name,
          mode: isStatus ? "status" : "quantity",
          amount,
          unit,
          category: cat
        };

        if (!isStatus) {
          if (row.dataset.carbsPerBase !== undefined && row.dataset.carbsPerBase !== "") {
            const cVal = Number(row.dataset.carbsPerBase);
            if (!Number.isNaN(cVal) && cVal >= 0) {
              ingObj.carbsPerBase = Number(cVal.toFixed(1));
              ingObj.carbsBasis = row.dataset.carbsBasis || getDefaultCarbsBasis(unit, 0, "ml");
            }
          } else if (
            prod &&
            prod.carbsPerBase !== undefined &&
            prod.carbsPerBase !== null &&
            prod.carbsPerBase !== ""
          ) {
            ingObj.carbsPerBase = Number(Number(prod.carbsPerBase).toFixed(1));
            ingObj.carbsBasis =
              prod.carbsBasis || getDefaultCarbsBasis(prod.unit, prod.packageAmount, prod.packageUnit);
          }
        }
        return ingObj;
      })
      .filter(Boolean);
  }

  function collectCurrentRecipeFormObj() {
    const ingredients = collectFormIngredientsList();
    return {
      name: document.getElementById("rec-name").value.trim() || "Przepis",
      mealCategory: document.getElementById("rec-category")?.value || "Obiady",
      portions: Number(document.getElementById("rec-portions").value) || 2,
      prepTime: Number(document.getElementById("rec-time").value) || 20,
      tags: Array.from(document.querySelectorAll("#rec-tags input:checked")).map((cb) => cb.value),
      kidsSideNote: document.getElementById("rec-kids-side")?.value.trim() || "",
      notes: document.getElementById("rec-notes").value.trim() || "",
      macrosPerPortion: pendingRecipeMacros || null,
      ingredients
    };
  }

  document.getElementById("btn-rec-expand-idea")?.addEventListener("click", async () => {
    const title = (document.getElementById("rec-name")?.value || "").trim();
    if (!title) {
      showToast("Wpisz nazwę dania");
      return;
    }
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;
    const sessionAtStart = recipeModalSessionId;
    const recIdAtStart = document.getElementById("rec-id")?.value || "";
    const btn = document.getElementById("btn-rec-expand-idea");
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = "⏳ AI rozpisuje składniki i kroki...";
    startBgAiJob("modal-recipe", "Rozpisuję pomysł na przepis...", "✨ Przepis rozpisany — kliknij aby zapisać");
    let ok = false;
    let switchedSession = false;
    try {
      const parsed = await callGeminiGenerateFilteredRecipe(apiKey, {
        audienceInstruction: getAiAudienceInstruction(null, { mode: "single" }),
        mealCategory: document.getElementById("rec-category")?.value || "Obiady",
        customCraving: `Rozpisz dokładny przepis na danie: „${title}”`
      });
      ok = true;
      if (recipeModalSessionId !== sessionAtStart) {
        switchedSession = true;
        pendingBgRecipeResult = {
          parsed,
          toastMsg: "✨ Rozpisano pomysł na kompletny przepis!",
          targetStep: "preview",
          recId: recIdAtStart
        };
      } else {
        applyParsedRecipeToForm(parsed, "✨ Rozpisano pomysł na kompletny przepis!");
        setRecipeModalStep("preview");
      }
    } catch (err) {
      showToast(`Błąd AI: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
      finishBgAiJob("modal-recipe", ok, { forcePill: switchedSession });
    }
  });

  async function runRecipeFormAiModify(instruction) {
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;
    const current = collectCurrentRecipeFormObj();
    if (!current.name && current.ingredients.length === 0) {
      showToast("Najpierw wpisz przepis, aby go zmodyfikować");
      return;
    }
    const sessionAtStart = recipeModalSessionId;
    const recIdAtStart = document.getElementById("rec-id")?.value || "";
    const btn = document.getElementById("btn-rec-ai-modify");
    const origText = btn ? btn.textContent : "✨ Zastosuj";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ Modyfikuję...";
    }
    document.querySelectorAll("[data-rec-mod]").forEach((b) => (b.disabled = true));
    startBgAiJob("modal-recipe", "Modyfikuję przepis z AI...", "✨ Zmodyfikowany przepis gotowy — otwórz");
    let ok = false;
    let switchedSession = false;
    try {
      const parsed = await callGeminiModifyRecipe(apiKey, current, instruction);
      ok = true;
      if (recipeModalSessionId !== sessionAtStart) {
        switchedSession = true;
        pendingBgRecipeResult = {
          parsed,
          toastMsg: "✨ Przepis zmodyfikowany przez AI!",
          targetStep: "form",
          recId: recIdAtStart
        };
      } else {
        applyParsedRecipeToForm(parsed, "✨ Przepis zmodyfikowany przez AI!");
      }
    } catch (err) {
      showToast(`Błąd AI: ${err.message}`);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
      document.querySelectorAll("[data-rec-mod]").forEach((b) => (b.disabled = false));
      finishBgAiJob("modal-recipe", ok, { forcePill: switchedSession });
    }
  }

  document.getElementById("rec-ai-modify-box")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-rec-mod]");
    if (chip) {
      runRecipeFormAiModify(chip.dataset.recMod);
    }
  });

  document.getElementById("btn-rec-ai-modify")?.addEventListener("click", () => {
    const input = document.getElementById("rec-ai-modify-input");
    const val = (input?.value || "").trim();
    if (!val) {
      showToast("Wpisz co chcesz zmienić albo kliknij jedną z podpowiedzi powyżej");
      return;
    }
    input.value = "";
    runRecipeFormAiModify(val);
  });

  document.getElementById("btn-remove-rec-image")?.addEventListener("click", () => {
    pendingRecipeImages = [];
    pendingRecipeImage = "";
    pendingRecipeImagePath = "";
    document.getElementById("rec-image-input").value = "";
    renderRecipeImagesStrip();
  });

  document.getElementById("recipes-list").addEventListener("click", async (e) => {
    const openChapterBtn = e.target.closest("[data-action='open-chapter']");
    if (openChapterBtn) {
      activeCookbookCategory = openChapterBtn.dataset.cat || null;
      selectedRecipeId = null;
      renderRecipes();
      scrollPageToTop();
      return;
    }
    const backChaptersBtn = e.target.closest("[data-action='back-to-chapters']");
    if (backChaptersBtn) {
      activeCookbookCategory = null;
      recipeCategoryFilter = "all";
      recipeFilter = "all";
      memberFilter = "all";
      recipeSort = "default";
      recipeSearch = "";
      selectedRecipeId = null;
      const rs = document.getElementById("recipe-search");
      if (rs) rs.value = "";
      const fSel = document.getElementById("family-filter-select");
      if (fSel) fSel.value = "all";
      const sSel = document.getElementById("recipe-sort-select");
      if (sSel) sSel.value = "default";
      renderRecipes();
      scrollPageToTop();
      return;
    }
    const addInCatBtn = e.target.closest("[data-action='add-rec-in-cat']");
    if (addInCatBtn) {
      openRecipeModal(null, { mealCategory: addInCatBtn.dataset.cat || "Obiady" });
      return;
    }
    const editRecChapBtn = e.target.closest("[data-action='edit-rec-chapter']");
    if (editRecChapBtn) {
      e.stopPropagation();
      openEntityEditModal("rec-cat", editRecChapBtn.dataset.cat);
      return;
    }
    const addCustomCatBtn = e.target.closest("[data-action='add-custom-rec-cat']");
    if (addCustomCatBtn) {
      openEntityEditModal("rec-cat-new", null);
      return;
    }
    const compactBtn = e.target.closest("[data-action='toggle-compact-list']");
    if (compactBtn) {
      recipeCompactView = !recipeCompactView;
      renderRecipes();
      return;
    }
    const quickPlanBtn = e.target.closest("[data-action='quick-plan-card']");
    if (quickPlanBtn) {
      e.stopPropagation();
      const rec = state.recipes.find((r) => r.id === quickPlanBtn.dataset.id);
      if (rec) {
        const mc = rec.mealCategory || guessRecipeMealCategory(rec);
        openPlanModal({
          mode: "recipe",
          recipeId: rec.id,
          dateStr: getDateStrWithOffset(0),
          slot: inferSlotFromMealCategory(mc)
        });
      }
      return;
    }
    const favBtn = e.target.closest("[data-action='toggle-fav-card']");
    if (favBtn) {
      e.stopPropagation();
      const rec = state.recipes.find((r) => r.id === favBtn.dataset.id);
      if (rec) {
        rec.favorite = !rec.favorite;
        saveState();
        renderRecipes();
        showToast(rec.favorite ? `⭐ Dodano „${rec.name}” do ulubionych` : `Usunięto „${rec.name}” z ulubionych`);
      }
      return;
    }
    const card = e.target.closest(".recipe-card");
    if (!card) return;
    recipeReturnSubTab = null;
    selectedRecipeId = card.dataset.recipeId;
    renderRecipes();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  document.getElementById("btn-add-recipe").addEventListener("click", () => {
    openRecipeModal(null, activeCookbookCategory ? { mealCategory: activeCookbookCategory } : null);
  });
  document.getElementById("btn-add-ing-row").addEventListener("click", () => {
    addIngredientRow();
  });

  // ============================================================================
  // Sub-Screen 3: „✨ Co dziś zjeść?” (Śniadanie / Obiad / Kolacja / Przekąska)
  // ============================================================================
  function mapSlotToMealCategoryName(slotId) {
    if (slotId === "sniadanie") return "Śniadania";
    if (slotId === "kolacja") return "Kolacje";
    if (slotId === "przekaska") return "Przekąski";
    return "Obiady";
  }

  function resolveDecideCookedOptions(cookedItems) {
    if (!cookedItems || cookedItems.length === 0 || !decideUseCooked) {
      return { cookedItemsToUse: [], ignoreCookedFridge: true };
    }
    const cookedItemsToUse = cookedItems.map((p) => {
      const cnt = Number(p.stock?.lodowka) || 0;
      const unitLbl = p.isPreparedMeal ? formatPreparedPortionWord(cnt) : p.unit || "szt.";
      return `${p.name} (${formatNum(cnt)} ${unitLbl} w Lodówce)`;
    });
    return { cookedItemsToUse, ignoreCookedFridge: false };
  }

  async function fillDecideDayAiSlots(slotIdsToFill, customLabel = "") {
    if (!Array.isArray(slotIdsToFill) || slotIdsToFill.length === 0) return;
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    if (!apiKey) {
      showToast("💡 Dodaj klucz Gemini API w Ustawieniach, aby AI dopowiadało brakujące pory dnia");
      return;
    }
    if (!decideDayPlan) decideDayPlan = { slots: {} };

    const cookedItems = syncDecideCookedFridgeSelection();
    const { cookedItemsToUse, ignoreCookedFridge } = resolveDecideCookedOptions(cookedItems);

    const chosenMeals = getActiveDecideDaySlotIds()
      .filter((sid) => !slotIdsToFill.includes(sid))
      .map((sid) => {
        const sm = MEAL_SLOTS.find((s) => s.id === sid);
        const entry = decideDayPlan.slots[sid];
        if (!entry) return null;
        if (entry.kind === "recipe" && entry.recipeId) {
          const rec = state.recipes.find((r) => r.id === entry.recipeId);
          return rec ? { slot: sid, label: sm?.label || sid, title: rec.name } : null;
        }
        if (entry.kind === "ai" && entry.idea?.title) {
          return { slot: sid, label: sm?.label || sid, title: entry.idea.title };
        }
        return null;
      })
      .filter(Boolean);

    const missingSlots = slotIdsToFill.map((sid) => {
      const sm = MEAL_SLOTS.find((s) => s.id === sid);
      return {
        slot: sid,
        label: sm?.label || sid,
        mealCategory: mapSlotToMealCategoryName(sid)
      };
    });

    decideDayLoading = true;
    decideDayLoadingLabel =
      customLabel ||
      (missingSlots.length === 1
        ? `AI dopowiada pomysł na: ${missingSlots[0].label}...`
        : `AI dopowiada brakujące posiłki dnia (${missingSlots.length})...`);
    renderDecideMeal();
    startBgAiJob("tab-decide", decideDayLoadingLabel, "📅 Dzień posiłków ułożony — zobacz");

    let ok = false;
    try {
      const audInstr = getAiAudienceInstruction(decideAudience || "all", { mode: "ideas" });
      const res = await callGeminiFillMissingDaySlots(apiKey, {
        audienceInstruction: audInstr,
        missingSlots,
        chosenMeals,
        ingredientSource: decideIngredientSource,
        cookedItemsToUse,
        ignoreCookedFridge,
        rejectedNames: getCombinedRejectedAiNames(decideRejectedNames)
      });
      const meals = Array.isArray(res?.meals) ? res.meals : [];
      missingSlots.forEach((ms, idx) => {
        const found =
          meals.find((m) => m && normSimple(m.slot) === normSimple(ms.slot)) ||
          (meals.length === missingSlots.length ? meals[idx] : null);
        if (found && found.title) {
          decideDayPlan.slots[ms.slot] = {
            kind: "ai",
            idea: {
              ...found,
              mealCategory: found.mealCategory || ms.mealCategory
            }
          };
          decideRejectedNames.push(found.title);
          rememberAiSuggestedNames([found.title]);
        }
      });
      ok = true;
    } catch (err) {
      showToast(`⚠️ ${err.message || "Nie udało się dopowiedzieć brakujących posiłków przez AI"}`);
    } finally {
      decideDayLoading = false;
      decideDayLoadingLabel = "";
      finishBgAiJob("tab-decide", ok);
      if (activeTab === "recipes" && recipesSubTab === "decide") {
        renderDecideMeal();
      }
    }
  }

  async function runComposeFullDayFromRecipes() {
    if (decideDayLoading) return;
    if (!decideDayTargetDate || !/^\d{4}-\d{2}-\d{2}$/.test(decideDayTargetDate)) {
      decideDayTargetDate = getDateStrWithOffset(0);
    }

    const slotIds = getActiveDecideDaySlotIds();
    const usedRecipeIds = new Set();
    const nextSlots = {};
    const missingAiSlotIds = [];

    slotIds.forEach((slotId) => {
      const rejectedForSlot = new Set(decideDayRejectedBySlot[slotId] || []);
      const excludeFirst = new Set([...usedRecipeIds, ...rejectedForSlot]);
      let candidates = getCandidateRecipesForDaySlot(slotId, { enforceStockLimit: true, excludeIds: excludeFirst });

      if (candidates.length === 0) {
        decideDayRejectedBySlot[slotId] = [];
        candidates = getCandidateRecipesForDaySlot(slotId, { enforceStockLimit: true, excludeIds: usedRecipeIds });
      }

      if (candidates.length > 0) {
        const picked = candidates[0].recipe;
        usedRecipeIds.add(picked.id);
        if (!decideDayRejectedBySlot[slotId]) decideDayRejectedBySlot[slotId] = [];
        decideDayRejectedBySlot[slotId].push(picked.id);
        nextSlots[slotId] = { kind: "recipe", recipeId: picked.id };
      } else {
        nextSlots[slotId] = { kind: "empty" };
        missingAiSlotIds.push(slotId);
      }
    });

    decideDayPlan = { slots: nextSlots };
    renderDecideMeal();

    if (missingAiSlotIds.length > 0) {
      await fillDecideDayAiSlots(missingAiSlotIds);
    } else {
      showToast("📅 Ułożono cały dzień z Twoich przepisów!");
    }
  }

  async function runDecideDayExpandAiSlot(slotId) {
    const entry = decideDayPlan?.slots?.[slotId];
    if (!entry || entry.kind !== "ai" || !entry.idea) return;
    await openDecideDaySlotRecipePreview(slotId);
  }

  async function runDecideAiGeneration() {
    if (decideAiLoading) return;
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;
    const inp = document.getElementById("decide-craving-input");
    if (inp) decideCravingText = inp.value.trim();

    const cookedItems = syncDecideCookedFridgeSelection();
    const vibeMeta = getVibeMetaForSlot(decideMealSlot, decideVibeId);
    const targetMealCat = vibeMeta?.overrideCategory || mapSlotToMealCategoryName(decideMealSlot);
    const { cookedItemsToUse, ignoreCookedFridge } = resolveDecideCookedOptions(cookedItems);

    decideAiLoading = true;
    decideAiExpandingIdx = -1;
    decideAiDraft = null;
    renderDecideMeal();
    startBgAiJob("tab-decide", "AI wymyśla 4 nowe pomysły na posiłek...", "💡 4 pomysły na posiłek gotowe — zobacz");

    let ok = false;
    try {
      const audInstr = getAiAudienceInstruction(decideAudience || "all", { mode: "ideas" });
      const res = await callGeminiGenerateMealIdeas(apiKey, {
        audienceInstruction: audInstr,
        mealSlot: decideMealSlot,
        mealCategory: targetMealCat,
        vibePrompt: vibeMeta?.prompt || "",
        styleHint: decideEquipmentStyle,
        ingredientSource: decideIngredientSource,
        cookedItemsToUse,
        ignoreCookedFridge,
        customCraving: decideCravingText,
        rejectedNames: getCombinedRejectedAiNames(decideRejectedNames)
      });
      const ideas = Array.isArray(res?.ideas) ? res.ideas.filter((it) => it && it.title) : [];
      if (ideas.length === 0) {
        throw new Error("AI nie zwróciło listy pomysłów — spróbuj ponownie");
      }
      decideAiIdeas = ideas;
      const newTitles = ideas.map((it) => it?.title).filter(Boolean);
      newTitles.forEach((t) => decideRejectedNames.push(t));
      rememberAiSuggestedNames(newTitles);
      ok = true;
    } catch (err) {
      showToast(`⚠️ ${err.message || "Nie udało się wygenerować propozycji"}`);
    } finally {
      decideAiLoading = false;
      finishBgAiJob("tab-decide", ok);
      if (activeTab === "recipes" && recipesSubTab === "decide") {
        renderDecideMeal();
      }
    }
  }

  async function runDecideExpandIdea(idx) {
    if (decideAiLoading) return;
    const idea = decideAiIdeas[idx];
    if (!idea) return;
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;

    const cookedItems = syncDecideCookedFridgeSelection();
    const { cookedItemsToUse, ignoreCookedFridge } = resolveDecideCookedOptions(cookedItems);
    const vibeMeta = getVibeMetaForSlot(decideMealSlot, decideVibeId);

    decideAiLoading = true;
    decideAiExpandingIdx = idx;
    renderDecideMeal();
    startBgAiJob("tab-decide", `Rozpisuję przepis: ${idea.title}...`, "📖 Przepis rozpisany — zobacz");

    let ok = false;
    try {
      const audInstr = getAiAudienceInstruction(decideAudience || "all", { mode: "expand", selectedIdea: idea });
      const generated = await callGeminiExpandIdeaToRecipe(apiKey, idea, {
        audienceInstruction: audInstr,
        styleHint: decideEquipmentStyle,
        vibePrompt: vibeMeta?.prompt || "",
        ingredientSource: decideIngredientSource,
        cookedItemsToUse,
        ignoreCookedFridge,
        customCraving: decideCravingText
      });
      const expectedCat = idea?.mealCategory || vibeMeta?.overrideCategory || mapSlotToMealCategoryName(decideMealSlot);
      const candidateDraft = {
        ...generated,
        mealCategory: expectedCat
      };
      const verifiedStored = buildStoredRecipeFromAiObject(candidateDraft);
      if (!verifiedStored.ingredients?.length || !verifiedStored.notes) {
        throw new Error("AI nie zwróciło składników i kroków przepisu — spróbuj ponownie");
      }
      decideAiDraft = candidateDraft;
      ok = true;
    } catch (err) {
      showToast(`⚠️ ${err.message || "Nie udało się rozpisać przepisu"}`);
    } finally {
      decideAiLoading = false;
      decideAiExpandingIdx = -1;
      finishBgAiJob("tab-decide", ok);
      if (activeTab === "recipes" && recipesSubTab === "decide") {
        renderDecideMeal();
      }
    }
  }

  document.getElementById("decide-meal-box")?.addEventListener("input", (e) => {
    if (e.target.id === "decide-craving-input") {
      decideCravingText = e.target.value;
    }
  });

  document.getElementById("decide-meal-box")?.addEventListener("keydown", (e) => {
    if (e.target.id === "decide-craving-input" && e.key === "Enter") {
      e.preventDefault();
      runDecideAiGeneration();
    }
  });

  document.getElementById("decide-meal-box")?.addEventListener("change", (e) => {
    const pickSel = e.target.closest("[data-decide-day-pick]");
    if (pickSel) {
      const slotId = pickSel.dataset.decideDayPick;
      const recId = pickSel.value;
      if (slotId && recId && decideDayPlan?.slots) {
        decideDayPlan.slots[slotId] = { kind: "recipe", recipeId: recId };
        renderDecideMeal();
      }
      return;
    }
    if (e.target.id === "decide-day-date-inp" && e.target.value) {
      decideDayTargetDate = e.target.value;
      renderDecideMeal();
    }
  });

  document.getElementById("decide-meal-box")?.addEventListener("click", (e) => {
    const slotBtn = e.target.closest("[data-decide-slot]");
    if (slotBtn) {
      decideMealSlot = slotBtn.dataset.decideSlot || "obiad";
      decideVibeId = "";
      decideAiIdeas = [];
      decideAiDraft = null;
      renderDecideMeal();
      return;
    }
    const audBtn = e.target.closest("[data-decide-aud]");
    if (audBtn) {
      decideAudience = audBtn.dataset.decideAud || "all";
      decideAiIdeas = [];
      decideAiDraft = null;
      decideDayPlan = null;
      renderDecideMeal();
      return;
    }
    const vibeBtn = e.target.closest("[data-decide-vibe]");
    if (vibeBtn) {
      const nextVibe = vibeBtn.dataset.decideVibe || "";
      decideVibeId = decideVibeId === nextVibe && nextVibe !== "" ? "" : nextVibe;
      renderDecideMeal();
      return;
    }
    if (e.target.closest("[data-decide-toggle-use-cooked]")) {
      decideUseCooked = !decideUseCooked;
      renderDecideMeal();
      return;
    }
    if (e.target.closest("[data-decide-day-snack]")) {
      decideDayIncludeSnack = !decideDayIncludeSnack;
      if (decideDayIncludeSnack && decideDayPlan?.slots && !decideDayPlan.slots.przekaska) {
        const usedIds = new Set(
          Object.values(decideDayPlan.slots)
            .filter((en) => en?.kind === "recipe" && en.recipeId)
            .map((en) => en.recipeId)
        );
        const cands = getCandidateRecipesForDaySlot("przekaska", { enforceStockLimit: true, excludeIds: usedIds });
        if (cands.length > 0) {
          decideDayPlan.slots.przekaska = { kind: "recipe", recipeId: cands[0].recipe.id };
          renderDecideMeal();
        } else {
          decideDayPlan.slots.przekaska = { kind: "empty" };
          renderDecideMeal();
          fillDecideDayAiSlots(["przekaska"], "AI dopowiada pomysł na: Przekąska...");
        }
      } else {
        renderDecideMeal();
      }
      return;
    }
    if (e.target.closest("[data-decide-compose-day]")) {
      runComposeFullDayFromRecipes();
      return;
    }
    const rerollOwnBtn = e.target.closest("[data-decide-day-reroll-own]");
    if (rerollOwnBtn && decideDayPlan?.slots) {
      const slotId = rerollOwnBtn.dataset.decideDayRerollOwn;
      const curId = decideDayPlan.slots[slotId]?.recipeId || "";
      const usedOther = new Set(
        Object.entries(decideDayPlan.slots)
          .filter(([k, en]) => k !== slotId && en?.kind === "recipe" && en.recipeId)
          .map(([, en]) => en.recipeId)
      );
      if (curId) usedOther.add(curId);
      const rejected = new Set([...usedOther, ...(decideDayRejectedBySlot[slotId] || [])]);
      let cands = getCandidateRecipesForDaySlot(slotId, { enforceStockLimit: true, excludeIds: rejected });
      if (cands.length === 0) {
        decideDayRejectedBySlot[slotId] = curId ? [curId] : [];
        cands = getCandidateRecipesForDaySlot(slotId, { enforceStockLimit: true, excludeIds: usedOther });
      }
      if (cands.length > 0) {
        const nextRec = cands[0].recipe;
        if (!decideDayRejectedBySlot[slotId]) decideDayRejectedBySlot[slotId] = [];
        decideDayRejectedBySlot[slotId].push(nextRec.id);
        decideDayPlan.slots[slotId] = { kind: "recipe", recipeId: nextRec.id };
        renderDecideMeal();
      } else {
        showToast("Brak kolejnego pasującego przepisu w tym filtrze — możesz wybrać z listy lub użyć AI");
      }
      return;
    }
    const aiSlotBtn = e.target.closest("[data-decide-day-ai-slot]");
    if (aiSlotBtn) {
      const slotId = aiSlotBtn.dataset.decideDayAiSlot;
      if (slotId) {
        const apiKey = requireGeminiKeyOrOpenSettings();
        if (apiKey) fillDecideDayAiSlots([slotId]);
      }
      return;
    }
    const expandDayAiBtn = e.target.closest("[data-decide-day-expand-ai]");
    if (expandDayAiBtn) {
      const slotId = expandDayAiBtn.dataset.decideDayExpandAi;
      if (slotId) runDecideDayExpandAiSlot(slotId);
      return;
    }
    const dayDateBtn = e.target.closest("[data-decide-day-date]");
    if (dayDateBtn) {
      decideDayTargetDate = dayDateBtn.dataset.decideDayDate || getDateStrWithOffset(0);
      renderDecideMeal();
      return;
    }
    const daySaveBtn = e.target.closest("[data-decide-day-save]");
    if (daySaveBtn && decideDayPlan?.slots) {
      const mode = daySaveBtn.dataset.decideDaySave;
      if (mode === "plan") {
        const dateStr =
          decideDayTargetDate && /^\d{4}-\d{2}-\d{2}$/.test(decideDayTargetDate)
            ? decideDayTargetDate
            : getDateStrWithOffset(0);
        const dayName = getPolishDayName(dateStr);
        const memberObj = state.familyMembers.find((m) => m.id === decideAudience);
        const memberName = memberObj ? memberObj.name : "";
        let added = 0;
        getActiveDecideDaySlotIds().forEach((slotId) => {
          const entry = decideDayPlan.slots[slotId];
          if (!entry) return;
          if (entry.kind === "recipe" && entry.recipeId) {
            const rec = state.recipes.find((r) => r.id === entry.recipeId);
            if (!rec) return;
            const sideClean = decideAudience === "diet_shared" ? cleanClassicSideNote(rec.kidsSideNote) : "";
            state.mealPlan.push({
              id: uid("mp"),
              recipeId: rec.id,
              customTitle: "",
              dateStr,
              day: dayName,
              slot: slotId,
              memberName,
              prepNote: sideClean ? `🥖 Dodatek klasyczny: ${sideClean}` : ""
            });
            added++;
          } else if (entry.kind === "ai" && entry.idea?.title) {
            const sideClean = decideAudience === "diet_shared" ? cleanClassicSideNote(entry.idea.kidsSideNote) : "";
            const draftStored = entry.draftRecipe ? buildStoredRecipeFromAiObject(entry.draftRecipe) : null;
            state.mealPlan.push({
              id: uid("mp"),
              recipeId: null,
              customTitle: draftStored?.name || entry.idea.title,
              dateStr,
              day: dayName,
              slot: slotId,
              memberName,
              prepNote: sideClean ? `🥖 Dodatek klasyczny: ${sideClean}` : "",
              ...(draftStored ? { draftRecipe: draftStored } : {})
            });
            added++;
          }
        });
        if (added > 0) {
          saveState();
          calendarExpanded = true;
          renderAll();
          showToast(
            `📅 Zapisano cały dzień (${added} ${pluralizePl(added, "posiłek", "posiłki", "posiłków")}) na ${dayName} (${dateStr})!`,
            () => focusMealPlanBox(),
            "Zobacz plan"
          );
        }
        return;
      }
      if (mode === "shop") {
        const missingItems = collectDecideDayMissingShoppingItems();
        let added = 0;
        missingItems.forEach((ing) => {
          if (!ing?.name) return;
          const exists = state.shoppingList.find((s) => !s.checked && normSimple(s.name) === normSimple(ing.name));
          if (!exists) {
            const matched = ing.prod || findMatchingProduct(ing.name);
            const cat = migrateCategoryName(ing.category || matched?.category || guessCategoryByName(ing.name), ing.name);
            const isSt = matched?.mode === "status" || cat === "Przyprawy" || ing.unit === "status";
            state.shoppingList.unshift({
              id: uid("s"),
              productId: matched?.id || null,
              name: ing.name,
              category: cat,
              listId: getTargetShoppingListId(),
              amount: isSt ? 1 : Number(ing.amount) || 1,
              unit: isSt ? "status" : ing.unit || matched?.unit || "szt.",
              source: "recipe",
              sourceLabel: "Cały dzień (Co zjeść?)",
              checked: false,
              targetLocation: matched ? getPreferredLocation(matched) : getDefaultLocationForCategory(cat, ing.name)
            });
            added++;
          }
        });
        saveState();
        renderAll();
        showToast(
          added > 0
            ? `🛒 Dopisano ${added} ${pluralizePl(added, "brakujący składnik", "brakujące składniki", "brakujących składników")} do Zakupów`
            : "✅ Wszystkie brakujące składniki są już na liście zakupów"
        );
        return;
      }
    }
    const eatMealBtn = e.target.closest("[data-decide-eat-meal]");
    if (eatMealBtn) {
      const prod = getProductById(eatMealBtn.dataset.decideEatMeal);
      if (prod) {
        const loc = eatMealBtn.dataset.loc || ((Number(prod.stock?.lodowka) || 0) > 0 ? "lodowka" : "zamrazarka");
        applyStockAdjustmentWithPreparedCleanup(prod, loc, -1, { explicitEatToast: true });
      }
      return;
    }
    const openBtn = e.target.closest("[data-decide-open]");
    if (openBtn) {
      recipeReturnSubTab = "decide";
      selectedRecipeId = openBtn.dataset.decideOpen;
      setRecipesSubTab("cookbook");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const sourceBtn = e.target.closest("[data-decide-source]");
    if (sourceBtn) {
      decideIngredientSource = sourceBtn.dataset.decideSource || "mixed";
      renderDecideMeal();
      return;
    }
    const equipBtn = e.target.closest("[data-decide-equip]");
    if (equipBtn) {
      const val = equipBtn.dataset.decideEquip || "";
      decideEquipmentStyle = decideEquipmentStyle === val ? "" : val;
      renderDecideMeal();
      return;
    }
    if (e.target.closest("[data-decide-manage-equip]")) {
      renderFamilySettings();
      renderGeminiKeyStatus();
      renderCategoriesSettings();
      renderStaplesSettings();
      renderEquipmentSettings();
      renderRecipeRulesSettings();
      renderZeroStockCleanupSettings(false);
      openModal("modal-settings");
      setTimeout(() => {
        document.getElementById("kitchen-equipment-list")?.scrollIntoView({ behavior: "smooth", block: "center" });
        document.getElementById("new-eq-name")?.focus();
      }, 80);
      return;
    }
    if (e.target.closest("#btn-decide-craving-voice")) {
      const inp = document.getElementById("decide-craving-input");
      if (inp) {
        startVoiceDictation(inp, e.target.closest("#btn-decide-craving-voice"), false, (txt) => {
          decideCravingText = txt;
          inp.value = txt;
          showToast(`🎤 Podyktowano: „${txt}”`);
        });
      }
      return;
    }
    if (e.target.closest("[data-decide-ai-gen]")) {
      runDecideAiGeneration();
      return;
    }
    const expandIdeaBtn = e.target.closest("[data-decide-expand-idea]");
    if (expandIdeaBtn) {
      const idx = Number(expandIdeaBtn.dataset.decideExpandIdea);
      if (!Number.isNaN(idx)) openDecideIdeaRecipePreview(idx);
      return;
    }
    const planIdeaBtn = e.target.closest("[data-decide-plan-idea]");
    if (planIdeaBtn) {
      const idx = Number(planIdeaBtn.dataset.decidePlanIdea);
      const idea = decideAiIdeas[idx];
      if (!idea) return;
      const offset = Number(planIdeaBtn.dataset.offset) || 0;
      const dateStr = getDateStrWithOffset(offset);
      const dayName = getPolishDayName(dateStr);
      const memberObj = state.familyMembers.find((m) => m.id === decideAudience);
      state.mealPlan.push({
        id: uid("mp"),
        recipeId: null,
        customTitle: idea.title,
        dateStr,
        day: dayName,
        slot: decideMealSlot,
        memberName: memberObj ? memberObj.name : "",
        prepNote:
          decideAudience === "diet_shared" && cleanClassicSideNote(idea.kidsSideNote)
            ? `🥖 Dodatek klasyczny: ${cleanClassicSideNote(idea.kidsSideNote)}`
            : ""
      });
      saveState();
      renderAll();
      showToast(
        `📅 Zaplanowano pomysł „${idea.title}” na ${offset === 0 ? "dziś" : "jutro"} (${dayName})`,
        () => focusMealPlanBox(),
        "Zobacz plan"
      );
      return;
    }
    if (e.target.closest("[data-decide-back-ideas]")) {
      decideAiDraft = null;
      renderDecideMeal();
      return;
    }
    const saveAiBtn = e.target.closest("[data-decide-save-ai]");
    if (saveAiBtn && decideAiDraft) {
      const mode = saveAiBtn.dataset.decideSaveAi;
      const stored = buildStoredRecipeFromAiObject(decideAiDraft);
      state.recipes.unshift(stored);
      decideAiDraft = null;

      if (mode === "today" || mode === "tomorrow") {
        const offset = mode === "tomorrow" ? 1 : 0;
        const dateStr = getDateStrWithOffset(offset);
        const dayName = getPolishDayName(dateStr);
        const memberObj = state.familyMembers.find((m) => m.id === decideAudience);
        state.mealPlan.push({
          id: uid("mp"),
          recipeId: stored.id,
          customTitle: "",
          dateStr,
          day: dayName,
          slot: decideMealSlot,
          memberName: memberObj ? memberObj.name : "",
          prepNote: ""
        });
        saveState();
        renderAll();
        showToast(
          `💾 Zapisano „${stored.name}” i wstawiono do Planu (${offset === 0 ? "dziś" : "jutro"})!`,
          () => focusMealPlanBox(),
          "Zobacz plan"
        );
      } else {
        selectedRecipeId = stored.id;
        saveState();
        setRecipesSubTab("cookbook");
        showToast(`💾 Zapisano przepis „${stored.name}”! Możesz od razu gotować`);
      }
    }
  });

  // ============================================================================
  // Step-by-Step Cooking Assistant („👩‍🍳 Krok po kroku z asystentem”)
  // ============================================================================
  let cookAssistState = {
    recipeId: null,
    stepIdx: 0,
    steps: [],
    speaking: false,
    lastAnswer: ""
  };

  function stopCookingSpeech() {
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch {}
    cookAssistState.speaking = false;
    const speakBtn = document.getElementById("btn-cook-speak");
    if (speakBtn) speakBtn.textContent = "🔊 Przeczytaj";
  }

  function speakPolishText(text) {
    if (!("speechSynthesis" in window)) {
      showToast("Ta przeglądarka nie obsługuje lektora głosowego");
      return;
    }
    stopCookingSpeech();
    const utter = new SpeechSynthesisUtterance(String(text || ""));
    utter.lang = "pl-PL";
    utter.rate = 0.98;
    utter.onend = () => {
      cookAssistState.speaking = false;
      const speakBtn = document.getElementById("btn-cook-speak");
      if (speakBtn) speakBtn.textContent = "🔊 Przeczytaj";
    };
    utter.onerror = () => {
      cookAssistState.speaking = false;
      const speakBtn = document.getElementById("btn-cook-speak");
      if (speakBtn) speakBtn.textContent = "🔊 Przeczytaj";
    };
    cookAssistState.speaking = true;
    const speakBtn = document.getElementById("btn-cook-speak");
    if (speakBtn) speakBtn.textContent = "⏹ Zatrzymaj";
    window.speechSynthesis.speak(utter);
  }

  function openCookingAssistant(recipeId, startIdx = 0) {
    const rec = state.recipes.find((r) => r.id === recipeId);
    if (!rec) return;
    const targetPortions = getTargetPortions(rec);
    const basePortions = Math.max(0.5, Number(rec.portions) || 1);
    const stepScale = targetPortions / basePortions;
    const steps = splitRecipeSteps(rec.notes).map((s) => scaleRecipeStepText(s, stepScale));
    if (steps.length === 0) {
      showToast("Ten przepis nie ma jeszcze wpisanych kroków przygotowania.");
      return;
    }
    cookAssistState = {
      recipeId: rec.id,
      stepIdx: Math.min(Math.max(0, startIdx), steps.length - 1),
      steps,
      speaking: false,
      lastAnswer: ""
    };
    document.getElementById("cook-assist-title").textContent = `👩‍🍳 ${rec.name}`;
    const ansEl = document.getElementById("cook-assist-answer");
    if (ansEl) {
      ansEl.classList.add("hidden");
      ansEl.innerHTML = "";
    }
    renderCookingAssistantStep();
    openModal("modal-cook-assistant");
  }

  function renderCookingAssistantStep() {
    const rec = state.recipes.find((r) => r.id === cookAssistState.recipeId);
    if (!rec) return;
    const total = cookAssistState.steps.length;
    const idx = cookAssistState.stepIdx;
    const stepText = cookAssistState.steps[idx] || "";
    const doneSet = doneStepsByRecipe[rec.id] || new Set();
    const isDone = doneSet.has(idx);

    const counterEl = document.getElementById("cook-assist-step-counter");
    if (counterEl) counterEl.textContent = `Krok ${idx + 1} z ${total}`;
    const progEl = document.getElementById("cook-assist-progress");
    if (progEl) progEl.style.width = `${Math.round(((idx + 1) / Math.max(1, total)) * 100)}%`;

    const wakeBtn = document.getElementById("btn-cook-assist-wakelock");
    if (wakeBtn) {
      wakeBtn.classList.toggle("is-active", wakeLockActive);
      wakeBtn.textContent = wakeLockActive ? "🔆 Ekran wł." : "🔆 Ekran";
    }

    const timers = extractStepTimers(stepText);
    const timersHtml =
      timers.length > 0
        ? `<div class="step-timers-row" style="margin-top:12px;">
            ${timers
              .map(
                (tm) =>
                  `<button type="button" class="step-timer-chip" data-cook-timer-sec="${tm.seconds}" data-cook-timer-label="${escapeHtml(
                    `${rec.name} — Krok ${idx + 1}`
                  )}">⏱️ Uruchom minutnik ${escapeHtml(tm.label)}</button>`
              )
              .join("")}
          </div>`
        : "";

    const cardEl = document.getElementById("cook-assist-step-card");
    if (cardEl) {
      cardEl.innerHTML = `
        <div class="cook-assist-step-top">
          <span class="cook-assist-step-pill">Krok ${idx + 1}</span>
          <button type="button" class="btn btn-sm ${isDone ? "btn-primary" : "btn-secondary"}" data-cook-toggle-done="1">
            ${isDone ? "✅ Wykonany" : "☐ Odhacz krok"}
          </button>
        </div>
        <div class="cook-assist-step-text">${escapeHtml(stepText)}</div>
        ${timersHtml}
      `;
    }

    const prevBtn = document.getElementById("btn-cook-prev");
    const nextBtn = document.getElementById("btn-cook-next");
    if (prevBtn) prevBtn.disabled = idx === 0;
    if (nextBtn) nextBtn.textContent = idx >= total - 1 ? "✅ Zakończ" : "Następny →";
  }

  async function askCookingStepAssistant(question) {
    const q = String(question || "").trim();
    if (!q) return;
    const rec = state.recipes.find((r) => r.id === cookAssistState.recipeId);
    if (!rec) return;
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;

    const ansEl = document.getElementById("cook-assist-answer");
    const sendBtn = document.getElementById("btn-cook-assist-send");
    if (ansEl) {
      ansEl.classList.remove("hidden");
      ansEl.innerHTML = `<span class="muted">⏳ Asystent gotowania myśli...</span>`;
    }
    if (sendBtn) sendBtn.disabled = true;

    try {
      const reply = await callGeminiCookingStepHelp(
        apiKey,
        rec,
        cookAssistState.stepIdx,
        cookAssistState.steps[cookAssistState.stepIdx] || "",
        q
      );
      cookAssistState.lastAnswer = reply;
      if (ansEl) {
        ansEl.innerHTML = `
          <div class="cook-assist-ans-text">${escapeHtml(reply)}</div>
          <button type="button" class="link-mini-btn" id="btn-cook-speak-ans" style="margin-top:6px;">🔊 Przeczytaj odpowiedź</button>
        `;
      }
    } catch (err) {
      if (ansEl) {
        ansEl.innerHTML = `<span style="color:var(--danger);">⚠️ ${escapeHtml(err.message || "Błąd połączenia z AI")}</span>`;
      }
    } finally {
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  document.getElementById("cook-assist-step-card")?.addEventListener("click", (e) => {
    const timerBtn = e.target.closest("[data-cook-timer-sec]");
    if (timerBtn) {
      startKitchenTimer(Number(timerBtn.dataset.cookTimerSec) || 60, timerBtn.dataset.cookTimerLabel || "Minutnik");
      return;
    }
    const doneBtn = e.target.closest("[data-cook-toggle-done]");
    if (doneBtn && cookAssistState.recipeId) {
      if (!doneStepsByRecipe[cookAssistState.recipeId]) doneStepsByRecipe[cookAssistState.recipeId] = new Set();
      const s = doneStepsByRecipe[cookAssistState.recipeId];
      if (s.has(cookAssistState.stepIdx)) s.delete(cookAssistState.stepIdx);
      else s.add(cookAssistState.stepIdx);
      renderCookingAssistantStep();
      renderRecipes();
    }
  });

  document.getElementById("btn-cook-prev")?.addEventListener("click", () => {
    if (cookAssistState.stepIdx > 0) {
      stopCookingSpeech();
      cookAssistState.stepIdx -= 1;
      document.getElementById("cook-assist-answer")?.classList.add("hidden");
      renderCookingAssistantStep();
    }
  });

  document.getElementById("btn-cook-next")?.addEventListener("click", () => {
    stopCookingSpeech();
    if (cookAssistState.recipeId) {
      if (!doneStepsByRecipe[cookAssistState.recipeId]) doneStepsByRecipe[cookAssistState.recipeId] = new Set();
      doneStepsByRecipe[cookAssistState.recipeId].add(cookAssistState.stepIdx);
    }
    if (cookAssistState.stepIdx < cookAssistState.steps.length - 1) {
      cookAssistState.stepIdx += 1;
      document.getElementById("cook-assist-answer")?.classList.add("hidden");
      renderCookingAssistantStep();
      renderRecipes();
    } else {
      closeModal("modal-cook-assistant");
      renderRecipes();
      showToast("🎉 Wszystkie kroki ukończone! Możesz kliknąć „🍳 Ugotowane”, aby odjąć składniki.");
    }
  });

  document.getElementById("btn-cook-speak")?.addEventListener("click", () => {
    if (cookAssistState.speaking) {
      stopCookingSpeech();
    } else {
      const txt = cookAssistState.steps[cookAssistState.stepIdx] || "";
      speakPolishText(`Krok ${cookAssistState.stepIdx + 1}. ${txt}`);
    }
  });

  document.getElementById("btn-cook-assist-wakelock")?.addEventListener("click", async () => {
    if (wakeLockActive) await releaseCookingWakeLock();
    else await requestCookingWakeLock();
    renderCookingAssistantStep();
  });

  document.getElementById("cook-assist-quick-chips")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-cook-q]");
    if (!chip) return;
    askCookingStepAssistant(chip.dataset.cookQ);
  });

  document.getElementById("cook-assist-answer")?.addEventListener("click", (e) => {
    if (e.target.closest("#btn-cook-speak-ans") && cookAssistState.lastAnswer) {
      speakPolishText(cookAssistState.lastAnswer);
    }
  });

  document.getElementById("form-cook-assist-q")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = document.getElementById("cook-assist-input");
    if (!inp || !inp.value.trim()) return;
    const q = inp.value.trim();
    inp.value = "";
    askCookingStepAssistant(q);
  });

  document.getElementById("btn-cook-assist-voice")?.addEventListener("click", (e) => {
    const inp = document.getElementById("cook-assist-input");
    startVoiceDictation(inp, e.currentTarget, false, (txt) => {
      if (inp) inp.value = txt;
      askCookingStepAssistant(txt);
    });
  });

  function isImagePathReferencedInState(imagePath) {
    if (!imagePath) return false;
    return (
      (state.products || []).some((p) => p?.imagePath === imagePath) ||
      (state.recipes || []).some((r) => r?.imagePath === imagePath) ||
      (state.shoppingList || []).some((i) => i?.imagePath === imagePath)
    );
  }

  function flushPendingCloudImageDeletes({ ignoreActiveUndo = false } = {}) {
    if (pendingCloudImageDeletes.size === 0) return;
    if (!ignoreActiveUndo && typeof toastUndoHandler === "function") {
      clearTimeout(cloudImageCleanupTimer);
      cloudImageCleanupTimer = setTimeout(() => flushPendingCloudImageDeletes(), 1500);
      return;
    }
    if (!window.SpizarniaCloud?.getUser()) {
      pendingCloudImageDeletes.clear();
      return;
    }
    const paths = Array.from(pendingCloudImageDeletes);
    pendingCloudImageDeletes.clear();
    paths.forEach((p) => {
      if (!isImagePathReferencedInState(p)) {
        window.SpizarniaCloud.deleteRecipeImage(p);
      }
    });
  }

  function deleteCloudImageIfUnreferenced(imagePath) {
    if (!imagePath || !window.SpizarniaCloud?.getUser()) return;
    pendingCloudImageDeletes.add(imagePath);
    clearTimeout(cloudImageCleanupTimer);
    cloudImageCleanupTimer = setTimeout(() => flushPendingCloudImageDeletes(), 6200);
  }

  window.addEventListener("pagehide", () => {
    flushPendingCloudImageDeletes({ ignoreActiveUndo: true });
  });

  async function cloneCloudImageToVariantInBackground(recipeObj, sourceImagePath) {
    if (!recipeObj || !sourceImagePath || !window.SpizarniaCloud?.getUser() || !window.SpizarniaCloud?.copyRecipeImage) {
      return;
    }
    const copied = await window.SpizarniaCloud.copyRecipeImage(sourceImagePath, recipeObj.id);
    if (copied?.path && recipeObj.imagePath === sourceImagePath) {
      recipeObj.imagePath = copied.path;
      recipeObj.imageDataUrl = "";
      saveState();
      renderAll();
    }
  }

  let recipeSaveInFlight = false;
  async function persistRecipeFromModal({ saveAsVariant = false } = {}) {
    if (recipeSaveInFlight) return;
    const existingId = document.getElementById("rec-id").value;
    const isVariantCopy = Boolean(saveAsVariant && existingId);
    const id = isVariantCopy ? "" : existingId;
    const prevRec = existingId ? state.recipes.find((r) => r.id === existingId) : null;

    const ingredients = collectFormIngredientsList();
    const tags = Array.from(document.querySelectorAll("#rec-tags input:checked")).map((cb) => cb.value);
    const memberIds = Array.from(document.querySelectorAll("#rec-members input:checked")).map((cb) => cb.value);
    const prepTimeRaw = document.getElementById("rec-time").value;

    let cleanName = document.getElementById("rec-name").value.trim();
    if (!cleanName) {
      setRecipeModalStep("form");
      showToast("Wpisz najpierw nazwę przepisu");
      document.getElementById("rec-name")?.focus();
      return;
    }
    if (isVariantCopy && prevRec && normSimple(cleanName) === normSimple(prevRec.name)) {
      cleanName = `${cleanName} (wariant)`;
    }

    recipeSaveInFlight = true;
    const saveBtns = [
      ...document.querySelectorAll("#form-recipe button[type='submit']"),
      document.getElementById("btn-save-recipe-variant")
    ].filter(Boolean);
    saveBtns.forEach((b) => (b.disabled = true));
    try {

    const recId = id || uid("r");
    const localDataUrl =
      pendingRecipeImage && pendingRecipeImage.startsWith("data:image/") ? pendingRecipeImage : "";
    let finalImageDataUrl = localDataUrl;
    let finalImagePath = isVariantCopy || localDataUrl ? "" : pendingRecipeImagePath;
    const prevRecImgPath = !isVariantCopy && prevRec?.imagePath ? prevRec.imagePath : "";

    if (localDataUrl && window.SpizarniaCloud?.getUser()) {
      const uploaded = await window.SpizarniaCloud.uploadRecipeImage(recId, localDataUrl);
      if (uploaded?.path) {
        finalImagePath = uploaded.path;
        finalImageDataUrl = "";
      }
    } else if (isVariantCopy && !localDataUrl && pendingRecipeImagePath) {
      if (window.SpizarniaCloud?.getUser() && window.SpizarniaCloud?.copyRecipeImage) {
        const copied = await window.SpizarniaCloud.copyRecipeImage(pendingRecipeImagePath, recId);
        finalImagePath = copied?.path || pendingRecipeImagePath;
      } else {
        finalImagePath = pendingRecipeImagePath;
      }
      finalImageDataUrl = "";
    }

    const rec = {
      id: recId,
      name: cleanName,
      mealCategory: document.getElementById("rec-category")?.value || "Obiady",
      sourceUrl: (document.getElementById("rec-source-url")?.value || "").trim(),
      portions: Math.max(1, Number(document.getElementById("rec-portions").value) || 2),
      prepTime: prepTimeRaw ? Math.max(1, Number(prepTimeRaw)) : null,
      tags,
      memberIds,
      favorite: Boolean(pendingRecipeFavorite),
      lastCookedAt: !isVariantCopy && prevRec?.lastCookedAt ? prevRec.lastCookedAt : null,
      cookedCount: !isVariantCopy && prevRec?.cookedCount ? prevRec.cookedCount : 0,
      macrosPerPortion: normalizeMacrosObj(pendingRecipeMacros),
      imageDataUrl: finalImageDataUrl,
      imagePath: finalImagePath,
      kidsSideNote: (document.getElementById("rec-kids-side")?.value || "").trim(),
      notes: document.getElementById("rec-notes").value.trim(),
      ingredients
    };

    if (id) {
      const idx = state.recipes.findIndex((r) => r.id === id);
      if (idx !== -1) state.recipes[idx] = rec;
      showToast("Zaktualizowano przepis");
    } else {
      state.recipes.unshift(rec);
      if (typeof pendingRecipeSaveCallback === "function") {
        const cb = pendingRecipeSaveCallback;
        pendingRecipeSaveCallback = null;
        showToast(isVariantCopy ? `📑 Zapisano nowy wariant: „${rec.name}”` : `💾 Zapisano „${rec.name}” w Twoich przepisach!`);
        cb(rec);
      } else {
        selectedRecipeId = rec.id;
        recipesSubTab = "cookbook";
        showToast(isVariantCopy ? `📑 Zapisano nowy wariant: „${rec.name}”` : "💾 Zapisano przepis!");
      }
    }
    if (prevRecImgPath && prevRecImgPath !== finalImagePath) {
      deleteCloudImageIfUnreferenced(prevRecImgPath);
    }
    saveState();
    closeModal("modal-recipe");
    renderAll();
    } finally {
      recipeSaveInFlight = false;
      saveBtns.forEach((b) => (b.disabled = false));
    }
  }

  document.getElementById("form-recipe").addEventListener("submit", async (e) => {
    e.preventDefault();
    await persistRecipeFromModal({ saveAsVariant: false });
  });

  document.getElementById("btn-save-recipe-variant")?.addEventListener("click", async () => {
    await persistRecipeFromModal({ saveAsVariant: true });
  });

  document.getElementById("btn-delete-recipe").addEventListener("click", async () => {
    const id = document.getElementById("rec-id").value;
    const rec = state.recipes.find((r) => r.id === id);
    if (!(await askConfirm(`Usunąć przepis „${rec?.name || ""}”?`))) return;
    const removedRecImgPath = rec?.imagePath || "";
    state.recipes = state.recipes.filter((r) => r.id !== id);
    state.mealPlan = state.mealPlan.filter((m) => m.recipeId !== id);
    if (removedRecImgPath) {
      deleteCloudImageIfUnreferenced(removedRecImgPath);
    }
    if (selectedRecipeId === id) selectedRecipeId = null;
    saveState();
    closeModal("modal-recipe");
    renderAll();
    showToast("Usunięto przepis");
  });

  function resolveValidRecipeCategory(rawCat, fallbackRecipeObj = null) {
    const allCats = getAllRecipeCategories();
    const raw = String(rawCat || "").trim();
    if (raw) {
      const exact = allCats.find((c) => c.key === raw);
      if (exact) return exact.key;
      const n = normSimple(raw);
      const normMatch = allCats.find((c) => normSimple(c.key) === n);
      if (normMatch) return normMatch.key;
      const aliasMap = [
        { rx: /^sniad/, key: "Śniadania" },
        { rx: /^obiad/, key: "Obiady" },
        { rx: /^zup/, key: "Zupy" },
        { rx: /^kolac/, key: "Kolacje" },
        { rx: /^przekas/, key: "Przekąski" },
        { rx: /lunch|pracy|szkol/, key: "Lunchbox / Do pracy i szkoły" },
        { rx: /^deser|wypiek|ciast/, key: "Desery i wypieki" },
        { rx: /^sos|dodat/, key: "Sosy i dodatki" }
      ];
      for (const a of aliasMap) {
        if (a.rx.test(n)) {
          const matched = allCats.find((c) => c.key === a.key);
          if (matched) return matched.key;
        }
      }
    }
    return guessRecipeMealCategory(fallbackRecipeObj || {});
  }

  function buildStoredRecipeFromAiObject(rawInput, { existingRecipe = null, asVariant = false } = {}) {
    const r = normalizeAiRecipePayload(rawInput) || rawInput || {};
    const validTags = new Set(["szybkie", "czasochlonne", "keto", "slodkie"]);
    const ingredients = normalizeAiIngredientsForRecipe(r?.ingredients);
    let cleanName = String(r?.name || r?.title || existingRecipe?.name || "Przepis AI").trim();
    if (asVariant && existingRecipe && normSimple(cleanName) === normSimple(existingRecipe.name)) {
      cleanName = `${cleanName} (wariant)`;
    }
    return {
      id: !asVariant && existingRecipe ? existingRecipe.id : uid("r"),
      name: cleanName,
      mealCategory: resolveValidRecipeCategory(r?.mealCategory || existingRecipe?.mealCategory, r || existingRecipe),
      sourceUrl: !asVariant && existingRecipe?.sourceUrl ? existingRecipe.sourceUrl : "",
      portions: Math.max(1, Number(r?.portions) || existingRecipe?.portions || 2),
      prepTime: r?.prepTime ? Math.max(1, Number(r.prepTime)) : existingRecipe?.prepTime || null,
      tags: (Array.isArray(r?.tags) ? r.tags : existingRecipe?.tags || []).filter((t) => validTags.has(t)),
      memberIds: existingRecipe?.memberIds?.length
        ? [...existingRecipe.memberIds]
        : state.familyMembers.map((m) => m.id),
      favorite: !asVariant && existingRecipe ? Boolean(existingRecipe.favorite) : false,
      lastCookedAt: !asVariant && existingRecipe ? existingRecipe.lastCookedAt || null : null,
      cookedCount: !asVariant && existingRecipe ? existingRecipe.cookedCount || 0 : 0,
      macrosPerPortion: normalizeMacrosObj(r?.macrosPerPortion) || existingRecipe?.macrosPerPortion || null,
      imageDataUrl:
        existingRecipe?.imageDataUrl && existingRecipe.imageDataUrl.startsWith("data:image/")
          ? existingRecipe.imageDataUrl
          : "",
      imagePath: existingRecipe?.imagePath || "",
      kidsSideNote: String(r?.kidsSideNote ?? existingRecipe?.kidsSideNote ?? "").trim(),
      notes: String(r?.notes ?? existingRecipe?.notes ?? "").trim(),
      ingredients
    };
  }

  function addEvaluatedMissingToShopping(evalDetails, sourceLabel, targetListId = getTargetShoppingListId()) {
    let added = 0;
    evalDetails.forEach((d) => {
      const isStatus = d.ing.mode === "status" || d.ing.unit === "status" || d.prod?.mode === "status";
      const needsBuy = isStatus ? d.status === "out" : d.missingAmount > 0;
      if (!needsBuy) return;

      const itemName = d.prod ? d.prod.name : d.displayName;
      if (!itemName) return;

      const existing = state.shoppingList.find((s) => {
        if (s.checked) return false;
        if (d.prod && s.productId === d.prod.id) return true;
        return normSimple(s.name) === normSimple(itemName);
      });
      if (existing) return;

      let buyAmount = isStatus ? null : d.missingAmount;
      let buyUnit = isStatus ? "status" : d.missingUnit;
      if (d.prod && d.prod.mode === "quantity" && d.prod.unit === "szt." && d.prod.packageAmount > 0 && buyUnit !== "szt.") {
        const inSzt = convertForProduct(buyAmount, buyUnit, "szt.", d.prod);
        if (inSzt !== null) {
          buyAmount = Math.ceil(inSzt);
          buyUnit = "szt.";
        }
      }

      const cat = migrateCategoryName(
        d.prod?.category || d.ing?.category || guessCategoryByName(itemName),
        itemName
      );
      state.shoppingList.unshift({
        id: uid("s"),
        productId: d.prod ? d.prod.id : null,
        name: itemName,
        category: cat,
        listId: targetListId,
        amount: buyAmount,
        unit: buyUnit,
        source: "recipe",
        sourceLabel,
        checked: false,
        targetLocation: d.prod ? getPreferredLocation(d.prod) : getDefaultLocationForCategory(cat, d.ingName || "")
      });
      added++;
    });
    return added;
  }

  document.getElementById("recipe-detail").addEventListener("keydown", (e) => {
    if (e.target.id === "inline-rec-ai-input" && e.key === "Enter") {
      e.preventDefault();
      document.querySelector("#recipe-detail [data-action='inline-ai-mod-custom']")?.click();
    }
  });

  let inlineAiModInFlight = false;

  document.getElementById("recipe-detail").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === "close-recipe-detail") {
      selectedRecipeId = null;
      if (wakeLockActive) releaseCookingWakeLock();
      if (recipeReturnSubTab && recipeReturnSubTab !== "cookbook") {
        const ret = recipeReturnSubTab;
        recipeReturnSubTab = null;
        setRecipesSubTab(ret);
      } else {
        recipeReturnSubTab = null;
        renderRecipes();
        scrollPageToTop();
      }
      return;
    }

    if (action === "edit-prod-carbs") {
      e.stopPropagation();
      const prodId = btn.dataset.prodId;
      if (prodId) openProductModal(prodId, true);
      return;
    }

    if (action === "start-step-timer") {
      e.stopPropagation();
      startKitchenTimer(Number(btn.dataset.seconds) || 60, btn.dataset.label || "Minutnik");
      return;
    }

    const recipe = state.recipes.find((r) => r.id === btn.dataset.id);
    if (!recipe) return;

    if (action === "toggle-fav-detail") {
      recipe.favorite = !recipe.favorite;
      saveState();
      renderRecipes();
      showToast(recipe.favorite ? `⭐ Dodano „${recipe.name}” do ulubionych` : `Usunięto z ulubionych`);
      return;
    }

    if (action === "toggle-wake-lock") {
      if (wakeLockActive) {
        await releaseCookingWakeLock();
        showToast("Wygaszanie ekranu przywrócone");
      } else {
        const ok = await requestCookingWakeLock();
        if (ok) showToast("🔆 Ekran pozostanie włączony podczas gotowania");
      }
      renderRecipes();
      return;
    }

    if (action === "toggle-prep-ing") {
      const idx = Number(btn.dataset.ingIdx);
      if (Number.isNaN(idx)) return;
      if (!preppedIngsByRecipe[recipe.id]) preppedIngsByRecipe[recipe.id] = new Set();
      if (preppedIngsByRecipe[recipe.id].has(idx)) preppedIngsByRecipe[recipe.id].delete(idx);
      else preppedIngsByRecipe[recipe.id].add(idx);
      renderRecipes();
      return;
    }

    if (action === "open-cook-assistant") {
      openCookingAssistant(recipe.id, 0);
      return;
    }
    if (action === "toggle-cook-step") {
      const idx = Number(btn.dataset.stepIdx);
      if (Number.isNaN(idx)) return;
      if (!doneStepsByRecipe[recipe.id]) doneStepsByRecipe[recipe.id] = new Set();
      if (doneStepsByRecipe[recipe.id].has(idx)) doneStepsByRecipe[recipe.id].delete(idx);
      else doneStepsByRecipe[recipe.id].add(idx);
      renderRecipes();
      return;
    }

    if (action === "reset-cook-progress") {
      delete preppedIngsByRecipe[recipe.id];
      delete doneStepsByRecipe[recipe.id];
      renderRecipes();
      return;
    }

    if (action === "toggle-detail-more") {
      if (recipeDetailMoreOpen.has(recipe.id)) {
        recipeDetailMoreOpen.delete(recipe.id);
        inlineRecipeAiOpen.delete(recipe.id);
      } else {
        recipeDetailMoreOpen.add(recipe.id);
      }
      renderRecipes();
      return;
    }

    if (action === "toggle-inline-ai") {
      if (inlineRecipeAiOpen.has(recipe.id)) inlineRecipeAiOpen.delete(recipe.id);
      else inlineRecipeAiOpen.add(recipe.id);
      renderRecipes();
      return;
    }

    if (action === "discard-inline-ai") {
      delete inlineRecipeAiDraftMap[recipe.id];
      renderRecipes();
      return;
    }

    if (action === "inline-ai-mod" || action === "inline-ai-mod-custom") {
      if (inlineAiModInFlight) return;
      const instruction =
        action === "inline-ai-mod"
          ? btn.dataset.mod
          : (document.getElementById("inline-rec-ai-input")?.value || "").trim();
      if (!instruction) {
        showToast("Wpisz, co zmienić w tym przepisie");
        return;
      }
      const apiKey = requireGeminiKeyOrOpenSettings();
      if (!apiKey) return;
      inlineAiModInFlight = true;
      const origText = btn.textContent;
      const siblingBtns = Array.from(
        document.querySelectorAll("#recipe-detail [data-action='inline-ai-mod'], #recipe-detail [data-action='inline-ai-mod-custom']")
      );
      siblingBtns.forEach((b) => (b.disabled = true));
      btn.textContent = "⏳ Przerabiam...";
      try {
        const currentObj = {
          name: recipe.name,
          mealCategory: recipe.mealCategory || "Obiady",
          portions: recipe.portions || 2,
          prepTime: recipe.prepTime || 20,
          tags: recipe.tags || [],
          kidsSideNote: recipe.kidsSideNote || "",
          notes: recipe.notes || "",
          ingredients: (recipe.ingredients || []).map((ing) => ({
            name: getIngredientName(ing),
            mode: ing.mode || (ing.unit === "status" ? "status" : "quantity"),
            amount: ing.amount,
            unit: ing.unit,
            category: ing.category
          }))
        };
        const updated = await callGeminiModifyRecipe(apiKey, currentObj, instruction);
        inlineRecipeAiDraftMap[recipe.id] = updated;
        renderRecipes();
        showToast("✨ Gotowy podgląd wersji AI — wybierz wariant lub nadpisanie");
      } catch (err) {
        showToast(`Błąd AI: ${err.message}`);
      } finally {
        inlineAiModInFlight = false;
        siblingBtns.forEach((b) => (b.disabled = false));
        btn.textContent = origText;
      }
      return;
    }

    if (action === "apply-inline-ai-variant" || action === "apply-inline-ai-overwrite") {
      const draft = inlineRecipeAiDraftMap[recipe.id];
      if (!draft) return;
      const asVariant = action === "apply-inline-ai-variant";
      const built = buildStoredRecipeFromAiObject(draft, { existingRecipe: recipe, asVariant });
      if (asVariant) {
        state.recipes.unshift(built);
        selectedRecipeId = built.id;
        if (recipe.imagePath) {
          cloneCloudImageToVariantInBackground(built, recipe.imagePath);
        }
        showToast(`📑 Zapisano nowy wariant: „${built.name}”`);
      } else {
        const idx = state.recipes.findIndex((r) => r.id === recipe.id);
        if (idx !== -1) state.recipes[idx] = built;
        showToast(`✏️ Zaktualizowano przepis „${built.name}”`);
      }
      delete inlineRecipeAiDraftMap[recipe.id];
      inlineRecipeAiOpen.delete(recipe.id);
      saveState();
      renderAll();
      return;
    }

    if (action === "ai-estimate-macros" || action === "ai-estimate-carbs") {
      const apiKey = requireGeminiKeyOrOpenSettings();
      if (!apiKey) return;
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "⏳ Liczę makro...";
      try {
        const res = await callGeminiEstimateRecipeMacros(apiKey, recipe);
        const validBases = new Set(["100g", "100ml", "1szt"]);
        if (res?.macrosPerPortion) {
          recipe.macrosPerPortion = normalizeMacrosObj(res.macrosPerPortion);
        }
        if (Array.isArray(res?.ingredientCarbs)) {
          res.ingredientCarbs.forEach((ic) => {
            const val = Number(ic?.carbsPerBase);
            if (Number.isNaN(val) || val < 0) return;
            const cleanVal = Number(val.toFixed(1));
            (recipe.ingredients || []).forEach((ing) => {
              if (normSimple(getIngredientName(ing)) === normSimple(ic.name)) {
                ing.carbsPerBase = cleanVal;
                if (validBases.has(ic.carbsBasis)) ing.carbsBasis = ic.carbsBasis;
                const linkedProd = resolveIngredientProd(ing);
                if (
                  linkedProd &&
                  linkedProd.mode === "quantity" &&
                  (linkedProd.carbsPerBase === undefined || linkedProd.carbsPerBase === null || linkedProd.carbsPerBase === "")
                ) {
                  linkedProd.carbsPerBase = cleanVal;
                  linkedProd.carbsBasis = validBases.has(ic.carbsBasis)
                    ? ic.carbsBasis
                    : getDefaultCarbsBasis(linkedProd.unit, linkedProd.packageAmount, linkedProd.packageUnit);
                }
              }
            });
          });
        }
        saveState();
        renderAll();
        showToast("✨ Przeliczono makroskładniki i węglowodany na porcję!");
      } catch (err) {
        showToast(`Błąd AI: ${err.message}`);
      } finally {
        btn.disabled = false;
        btn.textContent = origText;
      }
      return;
    }

    if (action === "adj-portions") {
      const delta = Number(btn.dataset.delta);
      const curr = getTargetPortions(recipe);
      recipePortionsMap[recipe.id] = Math.max(1, Number((curr + delta).toFixed(1)));
      renderRecipes();
    } else if (action === "select-eaters-all") {
      const allIds = state.familyMembers.map((m) => m.id);
      recipeEatersMap[recipe.id] = allIds;
      recipePortionsMap[recipe.id] = calculatePortionsForMembers(allIds);
      renderRecipes();
      showToast(`Dopasowano do całej rodziny: ${formatNum(recipePortionsMap[recipe.id])} ${formatPortionWord(recipePortionsMap[recipe.id])}`);
    } else if (action === "toggle-eater") {
      const mid = btn.dataset.memberId;
      const curr = Array.isArray(recipeEatersMap[recipe.id]) ? [...recipeEatersMap[recipe.id]] : [];
      const idx = curr.indexOf(mid);
      if (idx === -1) curr.push(mid);
      else curr.splice(idx, 1);
      recipeEatersMap[recipe.id] = curr;
      if (curr.length > 0) {
        recipePortionsMap[recipe.id] = calculatePortionsForMembers(curr);
      }
      renderRecipes();
    } else if (action === "apply-kids-side") {
      const sideText = btn.dataset.side || "";
      if (sideText) {
        recipe.kidsSideNote = sideText;
        saveState();
        renderRecipes();
        showToast("Zapisano dodatek dla dzieci w przepisie");
      }
    } else if (action === "ai-kids-side") {
      const apiKey = requireGeminiKeyOrOpenSettings();
      if (!apiKey) return;
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "⏳ Szukam pomysłów...";
      try {
        const kids = state.familyMembers.filter(isChildMember);
        const ideas = await callGeminiKidsSideSuggestion(apiKey, recipe, kids);
        if (ideas.length > 0) {
          kidsAiSuggestionsMap[recipe.id] = ideas;
          renderRecipes();
          showToast("✨ Gotowe propozycje dodatków dla dzieci");
        } else {
          showToast("AI nie zwróciło propozycji — spróbuj ponownie");
        }
      } catch (err) {
        showToast(`Błąd AI: ${err.message}`);
      } finally {
        btn.disabled = false;
        btn.textContent = origText;
      }
    } else if (action === "zoom-recipe-img") {
      const src = getRecipeImageSrc(recipe);
      if (src) {
        document.getElementById("lightbox-title").textContent = `Przepis: ${recipe.name}`;
        document.getElementById("lightbox-img").src = src;
        openModal("modal-image");
      }
    } else if (action === "plan-recipe") {
      const mc = recipe.mealCategory || guessRecipeMealCategory(recipe);
      openPlanModal({
        mode: "recipe",
        recipeId: recipe.id,
        dateStr: getDateStrWithOffset(0),
        slot: inferSlotFromMealCategory(mc)
      });
    } else if (action === "edit-recipe") {
      openRecipeModal(recipe.id);
    } else if (action === "add-recipe-missing") {
      const targetPortions = getTargetPortions(recipe);
      const evalRes = evaluateRecipe(recipe, targetPortions);
      const added = addEvaluatedMissingToShopping(evalRes.details, `Przepis: ${recipe.name}`);
      saveState();
      renderAll();
      showToast(
        added > 0
          ? `Dodano ${added} ${pluralizePl(added, "brakujący składnik", "brakujące składniki", "brakujących składników")} do zakupów`
          : "Braki są już na liście zakupów"
      );
    } else if (action === "cook-recipe") {
      cookRecipeAndDeductStock(recipe);
    }
  });

  function cookRecipeAndDeductStock(recipe, { planItemId = null } = {}) {
    if (!recipe) return;
    const targetPortions = getTargetPortions(recipe);
    const scale = targetPortions / (recipe.portions || 1);
    const snapshotProducts = JSON.parse(JSON.stringify(state.products));
    const snapshotMealPlan = JSON.parse(JSON.stringify(state.mealPlan));
    const prevLastCooked = recipe.lastCookedAt || null;
    const prevCookedCount = recipe.cookedCount || 0;

    (recipe.ingredients || []).forEach((ing) => {
      const prod = resolveIngredientProd(ing);
      if (!prod || prod.mode === "status" || ing.mode === "status" || ing.unit === "status") return;
      deductProductStockForCooking(prod, (ing.amount || 1) * scale, ing.unit);
    });

    recipe.lastCookedAt = Date.now();
    recipe.cookedCount = prevCookedCount + 1;
    delete preppedIngsByRecipe[recipe.id];
    delete doneStepsByRecipe[recipe.id];

    // Cross out the most relevant uncompleted matching entry in meal plan instead of deleting it
    let planIdx = -1;
    if (planItemId) {
      planIdx = state.mealPlan.findIndex((m) => m.id === planItemId);
    } else {
      const todayStr = getDateStrWithOffset(0);
      const matchingPlanEntries = state.mealPlan
        .map((m, idx) => ({ m, idx, dateStr: getMealPlanItemDateStr(m) || "9999-99-99" }))
        .filter(({ m }) => m.recipeId === recipe.id && !m.done);
      if (matchingPlanEntries.length > 0) {
        const todayEntry = matchingPlanEntries.find((e) => e.dateStr === todayStr);
        if (todayEntry) {
          planIdx = todayEntry.idx;
        } else {
          const upcoming = matchingPlanEntries
            .filter((e) => e.dateStr >= todayStr)
            .sort((a, b) => a.dateStr.localeCompare(b.dateStr));
          if (upcoming.length > 0) {
            planIdx = upcoming[0].idx;
          } else {
            matchingPlanEntries.sort((a, b) => b.dateStr.localeCompare(a.dateStr));
            planIdx = matchingPlanEntries[0].idx;
          }
        }
      }
    }

    let markedInPlan = false;
    if (planIdx !== -1 && state.mealPlan[planIdx]) {
      state.mealPlan[planIdx].done = true;
      state.mealPlan[planIdx].doneAt = Date.now();
      state.mealPlan[planIdx].prepDone = true;
      markedInPlan = true;
    }

    saveState();
    renderAll();
    const portionsText = `${formatNum(targetPortions)} ${formatPreparedPortionWord(targetPortions)}`;
    const msg = markedInPlan
      ? `Ugotowano „${recipe.name}” (${portionsText}) — wykreślono w planie`
      : `Ugotowano „${recipe.name}” (${portionsText}) — rozliczono zapasy`;
    const undoCookFn = () => {
      state.products = snapshotProducts;
      state.mealPlan = snapshotMealPlan;
      recipe.lastCookedAt = prevLastCooked;
      recipe.cookedCount = prevCookedCount;
      closeModal("modal-leftover-portions");
      saveState();
      renderAll();
      showToast("Cofnięto ugotowanie i odjęcie składników");
    };
    openLeftoverPortionsModal(recipe, targetPortions, undoCookFn);
    showToast(msg, undoCookFn);
  }

  // Edit Shopping Item Modal
  function openShopItemModal(shopId) {
    const item = state.shoppingList.find((s) => s.id === shopId);
    if (!item) return;
    document.getElementById("shop-edit-id").value = item.id;
    document.getElementById("shop-edit-name").value = item.name || "";
    document.getElementById("shop-edit-amount").value =
      item.amount !== null && item.amount !== undefined && item.unit !== "status" ? item.amount : "";
    document.getElementById("shop-edit-unit").value =
      item.unit && item.unit !== "status" ? item.unit : "szt.";
    const currCat = migrateCategoryName(
      item.category || getProductById(item.productId)?.category || guessCategoryByName(item.name),
      item.name
    );
    document.getElementById("shop-edit-cat").value = currCat;

    const listSel = document.getElementById("shop-edit-list");
    listSel.innerHTML = state.shoppingLists
      .map((l) => `<option value="${l.id}">${escapeHtml(l.icon || "🏪")} ${escapeHtml(l.name)}</option>`)
      .join("");
    listSel.value = item.listId || DEFAULT_SHOPPING_LIST.id;

    document.getElementById("shop-edit-note").value = item.note || "";

    pendingShopImage = item.imageDataUrl || "";
    pendingShopImagePath = item.imagePath || "";
    const existingImg = getShopImageSrc(item);
    const wrap = document.getElementById("shop-edit-image-preview-wrap");
    if (existingImg) {
      document.getElementById("shop-edit-image-preview").src = existingImg;
      wrap.classList.remove("hidden");
    } else {
      wrap.classList.add("hidden");
    }
    document.getElementById("shop-edit-image-input").value = "";
    openModal("modal-shop-item");
  }

  document.getElementById("shop-edit-image-input")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      pendingShopImage = await compressImage(file, 900);
      pendingShopImagePath = "";
      document.getElementById("shop-edit-image-preview").src = pendingShopImage;
      document.getElementById("shop-edit-image-preview-wrap").classList.remove("hidden");
    } catch {
      showToast("Nie udało się wczytać zdjęcia");
    }
  });

  document.getElementById("btn-remove-shop-image")?.addEventListener("click", () => {
    pendingShopImage = "";
    pendingShopImagePath = "";
    document.getElementById("shop-edit-image-input").value = "";
    document.getElementById("shop-edit-image-preview-wrap").classList.add("hidden");
  });

  // Continuous shopping voice dictation with "dopisz" trigger (module: js/voice.js)
  function addVoiceParsedItemToShopping(rawPhrase) {
    const cleaned = String(rawPhrase || "")
      .replace(/^[,.\s;]+|[,.\s;]+$/g, "")
      .trim();
    if (!cleaned) return null;
    const parsed = parseVoiceShoppingInput(cleaned);
    if (!parsed.name) return null;
    const matchedProd = findMatchingProduct(parsed.name);
    const chosenCat = migrateCategoryName(matchedProd?.category || guessCategoryByName(parsed.name), parsed.name);
    const displayName = parsed.name.charAt(0).toUpperCase() + parsed.name.slice(1);
    state.shoppingList.unshift({
      id: uid("s"),
      productId: matchedProd?.id || null,
      name: matchedProd ? matchedProd.name : displayName,
      category: chosenCat,
      listId: getTargetShoppingListId(),
      amount: parsed.amount,
      unit: parsed.amount !== null ? parsed.unit || "szt." : null,
      source: "manual",
      sourceLabel: "🎤 Podyktowane głosowo",
      checked: false,
      targetLocation: matchedProd ? getPreferredLocation(matchedProd) : getDefaultLocationForCategory(chosenCat, displayName)
    });
    saveState();
    renderAll();
    const qtyStr = parsed.amount !== null ? ` (${formatNum(parsed.amount)} ${parsed.unit || "szt."})` : "";
    return `${matchedProd ? matchedProd.name : displayName}${qtyStr}`;
  }

  const {
    startVoiceDictation,
    startContinuousShoppingVoice,
    stopContinuousShoppingVoice
  } = createVoiceController({
    showToast,
    addVoiceParsedItemToShopping
  });

  document.getElementById("btn-voice-manual")?.addEventListener("click", (e) => {
    startContinuousShoppingVoice(e.currentTarget);
  });

  document.getElementById("btn-voice-stop")?.addEventListener("click", () => {
    stopContinuousShoppingVoice();
    showToast("🎤 Zakończono dyktowanie");
  });

  // Collapsible toggle on Shopping List
  document.getElementById("shopping-list")?.addEventListener("click", (e) => {
    if (
      e.target.closest("#btn-restock-all-checked") ||
      e.target.closest("#btn-clear-checked") ||
      e.target.closest("[data-action='clear-checked-shop']") ||
      e.target.closest("[data-action='clear-unchecked-shop']") ||
      e.target.closest(".direct-drag-grip")
    ) {
      return;
    }
    const defCollapseHdr = e.target.closest("[data-action='toggle-default-collapsed']");
    if (defCollapseHdr && defCollapseHdr.dataset.collapseKey) {
      const key = defCollapseHdr.dataset.collapseKey;
      if (expandedKitchenGroups.has(key)) expandedKitchenGroups.delete(key);
      else expandedKitchenGroups.add(key);
      const nowExpanded = expandedKitchenGroups.has(key);
      defCollapseHdr.closest(".collapsible-section")?.classList.toggle("is-collapsed", !nowExpanded);
      defCollapseHdr.setAttribute("aria-expanded", nowExpanded ? "true" : "false");
      return;
    }
    const collapseHdr = e.target.closest("[data-action='toggle-collapse']");
    if (collapseHdr && collapseHdr.dataset.collapseKey) {
      toggleSectionCollapsed(collapseHdr.dataset.collapseKey);
      collapseHdr.closest(".collapsible-section")?.classList.toggle("is-collapsed");
    }
  });

  // Quick Open Package Modal
  document.getElementById("open-pkg-quick-btns")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-open]");
    if (!btn) return;
    const val = btn.dataset.quickOpen;
    const prodId = document.getElementById("open-pkg-prod-id").value;
    const prod = getProductById(prodId);
    if (!prod) return;

    if (val === "close") {
      prod.isOpened = false;
      delete prod.openedFraction;
      delete prod.openedRemaining;
      delete prod.openedUnit;
      delete prod.openedDate;
      saveState();
      closeModal("modal-open-package");
      renderAll();
      showToast(`Oznaczono „${prod.name}” jako zamknięte / zużyte`);
      return;
    }

    const frac = Number(val);
    document.getElementById("form-open-package").dataset.selectedFrac = String(frac);
    const computed = computeOpenedFromFraction(frac, {
      unit: prod.unit,
      pkgAmt: prod.packageAmount,
      pkgUnit: prod.packageUnit,
      totalStock: getTotalStock(prod)
    });
    document.getElementById("open-pkg-rem").value = computed.rem;
    document.getElementById("open-pkg-unit").value = computed.unit;
  });

  document.getElementById("form-open-package")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const prodId = document.getElementById("open-pkg-prod-id").value;
    const prod = getProductById(prodId);
    if (!prod) return;
    prod.isOpened = true;
    const rem = Number(document.getElementById("open-pkg-rem").value);
    if (rem > 0) {
      prod.openedRemaining = Number(rem.toFixed(2));
      prod.openedUnit = document.getElementById("open-pkg-unit").value || prod.unit || "g";
    } else {
      delete prod.openedRemaining;
      prod.openedUnit = document.getElementById("open-pkg-unit").value || prod.unit || "g";
    }
    const fracStr = e.currentTarget.dataset.selectedFrac;
    if (fracStr) prod.openedFraction = Number(fracStr);
    prod.openedDate = document.getElementById("open-pkg-date").value || getDateStrWithOffset(0);
    saveState();
    closeModal("modal-open-package");
    renderAll();
    showToast(`Zapisano stan otwartego opakowania: ${prod.name}`);
  });

  // Barcode Scanner (module: js/scanner.js)
  barcodeScanner = createBarcodeScannerController({
    getState: () => state,
    getProductById,
    saveState,
    renderAll,
    openModal,
    closeModal,
    openProductModal,
    showToast
  });
  barcodeScanner.wireEvents();

  document.getElementById("btn-voice-shop-note")?.addEventListener("click", (e) => {
    startVoiceDictation(document.getElementById("shop-edit-note"), e.currentTarget, true);
  });

  document.getElementById("form-shop-item")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("shop-edit-id").value;
    const item = state.shoppingList.find((s) => s.id === id);
    if (!item) return;

    const newName = document.getElementById("shop-edit-name").value.trim();
    if (!newName) return;
    const newCat = document.getElementById("shop-edit-cat").value || "Inne";
    const newListId = document.getElementById("shop-edit-list").value || DEFAULT_SHOPPING_LIST.id;
    const amtRaw = document.getElementById("shop-edit-amount").value;
    const newAmt = amtRaw !== "" && Number(amtRaw) > 0 ? Number(amtRaw) : null;
    const newUnit = newAmt ? document.getElementById("shop-edit-unit").value : item.unit === "status" ? "status" : null;
    const newNote = document.getElementById("shop-edit-note").value.trim();

    let finalImgData =
      pendingShopImage && pendingShopImage.startsWith("data:image/") ? pendingShopImage : "";
    let finalImgPath = pendingShopImagePath;
    const prevShopImgPath = item.imagePath || "";
    if (finalImgData && window.SpizarniaCloud?.getUser()) {
      const uploaded = await window.SpizarniaCloud.uploadShopImage(item.id, finalImgData);
      if (uploaded?.path) {
        finalImgPath = uploaded.path;
        finalImgData = "";
      }
    }

    item.name = newName;
    item.category = newCat;
    item.listId = newListId;
    item.amount = newAmt;
    item.unit = newUnit;
    item.note = newNote;
    item.imageDataUrl = finalImgData;
    item.imagePath = finalImgPath;
    if (prevShopImgPath && prevShopImgPath !== finalImgPath) {
      deleteCloudImageIfUnreferenced(prevShopImgPath);
    }

    // Remember category correction for future auto-categorization & update linked product
    const normKey = normSimple(newName);
    if (normKey) {
      state.categoryMemory[normKey] = newCat;
    }
    if (item.productId) {
      const prod = getProductById(item.productId);
      if (prod && prod.category !== newCat) {
        prod.category = newCat;
      }
    }

    saveState();
    closeModal("modal-shop-item");
    renderAll();
    showToast("Zapisano zmiany w pozycji zakupowej");
  });

  document.getElementById("btn-delete-shop-item")?.addEventListener("click", () => {
    const id = document.getElementById("shop-edit-id").value;
    const itemToDel = state.shoppingList.find((s) => s.id === id);
    const removedShopImgPath = itemToDel?.imagePath || "";
    if (itemToDel) archiveShoppingItem(itemToDel, itemToDel.checked ? "bought" : "removed");
    state.shoppingList = state.shoppingList.filter((s) => s.id !== id);
    if (removedShopImgPath) {
      deleteCloudImageIfUnreferenced(removedShopImgPath);
    }
    saveState();
    closeModal("modal-shop-item");
    renderAll();
    showToast("Usunięto z listy zakupów (zapisano w Historii)");
  });

  function guessShopListIcon(name = "") {
    const lower = normSimple(name);
    if (lower.includes("rossmann") || lower.includes("hebe") || lower.includes("droger")) return "🧴";
    if (lower.includes("aptek")) return "💊";
    if (lower.includes("piekarni")) return "🥖";
    if (lower.includes("warzywn") || lower.includes("rynek") || lower.includes("bazar")) return "🥬";
    if (lower.includes("biedronk")) return "🐞";
    if (lower.includes("ogoln")) return "🛒";
    return "🏪";
  }

  function openShopListModal(listId = null) {
    const idEl = document.getElementById("edit-list-id");
    const iconEl = document.getElementById("new-list-icon");
    const nameEl = document.getElementById("new-list-name");
    const titleEl = document.getElementById("modal-new-list-title");
    const delBtn = document.getElementById("btn-delete-shop-list-modal");
    const submitBtn = document.getElementById("btn-submit-shop-list");
    const existing = listId ? state.shoppingLists.find((l) => l.id === listId) : null;

    if (existing) {
      if (titleEl) titleEl.textContent = "✏️ Edytuj listę zakupów";
      if (idEl) idEl.value = existing.id;
      if (iconEl) {
        iconEl.value = existing.icon || "🛒";
        iconEl.dataset.manualEdit = "1";
      }
      if (nameEl) nameEl.value = existing.name || "";
      if (submitBtn) submitBtn.textContent = "💾 Zapisz zmiany";
      delBtn?.classList.toggle("hidden", state.shoppingLists.length <= 1);
    } else {
      if (titleEl) titleEl.textContent = "➕ Nowa lista zakupów";
      if (idEl) idEl.value = "";
      if (iconEl) {
        iconEl.value = "🏪";
        delete iconEl.dataset.manualEdit;
      }
      if (nameEl) nameEl.value = "";
      if (submitBtn) submitBtn.textContent = "Dodaj listę";
      delBtn?.classList.add("hidden");
    }
    openModal("modal-new-list");
    setTimeout(() => nameEl?.focus(), 50);
  }

  // Shopping lists bar events
  document.getElementById("shopping-lists-bar")?.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-action='edit-shop-list']");
    if (editBtn) {
      e.stopPropagation();
      openShopListModal(editBtn.dataset.listId);
      return;
    }

    if (e.target.closest("#btn-add-shop-list")) {
      openShopListModal(null);
      return;
    }

    const pill = e.target.closest(".shop-list-pill[data-list-id]");
    if (pill) {
      activeShoppingListId = pill.dataset.listId;
      renderShopping();
      scrollPageToTop();
    }
  });

  document.getElementById("new-list-icon")?.addEventListener("input", (e) => {
    e.currentTarget.dataset.manualEdit = "1";
  });

  document.getElementById("new-list-name")?.addEventListener("input", (e) => {
    const iconEl = document.getElementById("new-list-icon");
    if (!iconEl || iconEl.dataset.manualEdit === "1") return;
    iconEl.value = guessShopListIcon(e.target.value);
  });

  document.getElementById("new-list-presets")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-list-preset]");
    if (!btn) return;
    const input = document.getElementById("new-list-name");
    const iconEl = document.getElementById("new-list-icon");
    if (input) {
      input.value = btn.dataset.listPreset;
      if (iconEl) {
        iconEl.value = guessShopListIcon(btn.dataset.listPreset);
        iconEl.dataset.manualEdit = "1";
      }
      input.focus();
    }
  });

  document.getElementById("form-new-list")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const editId = document.getElementById("edit-list-id")?.value || "";
    const input = document.getElementById("new-list-name");
    const iconInput = document.getElementById("new-list-icon");
    const name = (input?.value || "").trim();
    if (!name) return;
    const icon = (iconInput?.value || "").trim() || guessShopListIcon(name);

    if (editId) {
      const lst = state.shoppingLists.find((l) => l.id === editId);
      if (lst) {
        lst.name = name;
        lst.icon = icon;
      }
      saveState();
      closeModal("modal-new-list");
      renderAll();
      showToast(`Zaktualizowano listę „${name}”`);
      return;
    }

    const newList = { id: uid("list"), name, icon };
    state.shoppingLists.push(newList);
    activeShoppingListId = newList.id;
    saveState();
    closeModal("modal-new-list");
    renderAll();
    showToast(`Dodano listę „${name}”`);
  });

  document.getElementById("btn-delete-shop-list-modal")?.addEventListener("click", async () => {
    const lid = document.getElementById("edit-list-id")?.value || "";
    const lst = state.shoppingLists.find((l) => l.id === lid);
    if (!lst) return;
    if (state.shoppingLists.length <= 1) {
      showToast("Musi pozostać przynajmniej jedna lista zakupów (możesz zmienić jej nazwę)");
      return;
    }
    const targetFallback = state.shoppingLists.find((l) => l.id !== lid) || state.shoppingLists[0];
    const count = state.shoppingList.filter((i) => i.listId === lid).length;
    const msg =
      count > 0
        ? `Usunąć listę „${lst.name}”? (${count} ${pluralizePl(count, "pozycja zostanie przeniesiona", "pozycje zostaną przeniesione", "pozycji zostanie przeniesionych")} na listę „${targetFallback.name}”)`
        : `Usunąć listę „${lst.name}”?`;
    if (!(await askConfirm(msg))) return;
    state.shoppingList.forEach((i) => {
      if (i.listId === lid) i.listId = targetFallback.id;
    });
    state.shoppingLists = state.shoppingLists.filter((l) => l.id !== lid);
    if (activeShoppingListId === lid) activeShoppingListId = "all";
    saveState();
    closeModal("modal-new-list");
    renderAll();
    showToast(`Usunięto listę „${lst.name}”`);
  });

  // Live auto-categorization when typing in quick-add shopping input
  document.getElementById("manual-item-cat")?.addEventListener("change", () => {
    manualCatTouched = true;
  });

  document.getElementById("manual-item-name")?.addEventListener("input", (e) => {
    const val = e.target.value.trim();
    if (!val) {
      manualCatTouched = false;
      return;
    }
    if (!manualCatTouched) {
      const guessed = guessCategoryByName(val);
      document.getElementById("manual-item-cat").value = guessed;
    }
  });

  // Shopping events
  document.getElementById("low-stock-banner").addEventListener("click", (e) => {
    if (e.target.id !== "btn-sync-low") return;
    const coveredProductIds = new Set();
    state.shoppingList.forEach((i) => {
      if (i.productId) {
        coveredProductIds.add(i.productId);
      } else if (i.name) {
        const matched = findMatchingProduct(i.name);
        if (matched) coveredProductIds.add(matched.id);
      }
    });
    const targetListId = getTargetShoppingListId();
    let added = 0;
    state.products.forEach((p) => {
      if (isProductLow(p) && !coveredProductIds.has(p.id)) {
        state.shoppingList.unshift({
          id: uid("s"),
          productId: p.id,
          name: p.name,
          category: migrateCategoryName(p.category, p.name),
          listId: targetListId,
          amount: p.mode === "quantity" ? Math.max(p.minThreshold || 1, getStepForUnit(p.unit)) : null,
          unit: p.mode === "quantity" ? p.unit : "status",
          source: "auto_low",
          sourceLabel: "Kończy się w domu",
          checked: false,
          targetLocation: getPreferredLocation(p)
        });
        added++;
      }
    });
    saveState();
    renderAll();
    showToast(`Dodano ${added} ${pluralizePl(added, "produkt", "produkty", "produktów")} do listy zakupów`);
  });

  document.getElementById("manual-shopping-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const rawName = document.getElementById("manual-item-name").value.trim();
    if (!rawName) return;
    const amtRaw = document.getElementById("manual-item-amount").value;
    let name = rawName;
    let amt = amtRaw ? Number(amtRaw) : null;
    let unit = amt ? document.getElementById("manual-item-unit").value : null;

    if (!amt) {
      const parsed = parseVoiceShoppingInput(rawName);
      if (parsed && parsed.name) {
        name = parsed.name;
        if (parsed.amount > 0) {
          amt = parsed.amount;
          unit = parsed.unit || "szt.";
        }
      }
    }

    const matchedProd = findMatchingProduct(name);
    const chosenCat = manualCatTouched
      ? document.getElementById("manual-item-cat").value || "Inne"
      : guessCategoryByName(name);

    state.shoppingList.unshift({
      id: uid("s"),
      productId: matchedProd ? matchedProd.id : null,
      name,
      category: chosenCat,
      listId: getTargetShoppingListId(),
      amount: amt,
      unit,
      source: "manual",
      sourceLabel: "Dopisane ręcznie",
      checked: false,
      targetLocation: matchedProd ? getPreferredLocation(matchedProd) : getDefaultLocationForCategory(chosenCat, name)
    });
    document.getElementById("manual-item-name").value = "";
    document.getElementById("manual-item-amount").value = "";
    manualCatTouched = false;
    saveState();
    renderAll();
  });

  document.getElementById("shopping-list").addEventListener("click", async (e) => {
    if (e.target.id === "btn-clear-shop-history") {
      e.stopPropagation();
      if (!(await askConfirm("Wyczyścić całą historię zakupów?"))) return;
      state.shoppingHistory = [];
      saveState();
      renderShopping();
      showToast("Wyczyszczono historię zakupów");
      return;
    }

    if (e.target.closest("[data-action='toggle-shop-history']")) {
      shoppingHistoryExpanded = !shoppingHistoryExpanded;
      renderShopping();
      return;
    }

    const delHistBtn = e.target.closest("[data-action='delete-history-item']");
    if (delHistBtn) {
      const hid = delHistBtn.dataset.histId;
      state.shoppingHistory = (state.shoppingHistory || []).filter((x) => x.id !== hid);
      saveState();
      renderShopping();
      showToast("Usunięto wpis z historii");
      return;
    }

    const restoreBtn = e.target.closest("[data-action='restore-history-item']");
    if (restoreBtn) {
      const h = (state.shoppingHistory || []).find((x) => x.id === restoreBtn.dataset.histId);
      if (!h) return;
      const matched = h.productId ? getProductById(h.productId) : findMatchingProduct(h.name);
      const cat = migrateCategoryName(h.category || matched?.category || guessCategoryByName(h.name), h.name);
      state.shoppingList.unshift({
        id: uid("s"),
        productId: matched ? matched.id : null,
        name: h.name,
        category: cat,
        listId: getTargetShoppingListId(),
        amount: h.amount ?? 1,
        unit: h.unit || (matched?.mode === "status" ? "status" : matched?.unit || "szt."),
        source: "manual",
        sourceLabel: "Z historii zakupów",
        checked: false,
        targetLocation: matched ? getPreferredLocation(matched) : getDefaultLocationForCategory(cat, h.name)
      });
      saveState();
      renderAll();
      showToast(`Dodano „${h.name}” z powrotem na listę zakupów`);
      return;
    }

    if (e.target.closest("[data-action='clear-checked-shop'], #btn-clear-checked")) {
      e.stopPropagation();
      const defaultListId = state.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;
      const snapshotShopping = JSON.parse(JSON.stringify(state.shoppingList));
      const snapshotHistory = JSON.parse(JSON.stringify(state.shoppingHistory || []));
      const removedPaths = [];
      let removedCount = 0;
      state.shoppingList = state.shoppingList.filter((i) => {
        const inActiveView =
          activeShoppingListId === "all" || (i.listId || defaultListId) === activeShoppingListId;
        if (inActiveView && i.checked) {
          if (i.imagePath) removedPaths.push(i.imagePath);
          archiveShoppingItem(i, "bought");
          removedCount++;
          return false;
        }
        return true;
      });
      if (removedCount === 0) return;
      removedPaths.forEach((p) => deleteCloudImageIfUnreferenced(p));
      saveState();
      renderAll();
      showToast(
        `🗑️ Usunięto ${removedCount} ${pluralizePl(removedCount, "kupioną pozycję", "kupione pozycje", "kupionych pozycji")} (zapisano w Historii)`,
        () => {
          state.shoppingList = snapshotShopping;
          state.shoppingHistory = snapshotHistory;
          saveState();
          renderAll();
          showToast("Cofnięto usunięcie kupionych pozycji");
        }
      );
      return;
    }

    if (e.target.closest("[data-action='clear-unchecked-shop']")) {
      e.stopPropagation();
      const defaultListId = state.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;
      const toClear = state.shoppingList.filter((i) => {
        const inActiveView =
          activeShoppingListId === "all" || (i.listId || defaultListId) === activeShoppingListId;
        return inActiveView && !i.checked;
      });
      if (toClear.length === 0) return;
      if (
        !(await askConfirm(
          `Przenieść wszystkie pozycje z tej listy (${toClear.length}) do kosza / Historii zakupów?`
        ))
      ) {
        return;
      }
      const snapshotShopping = JSON.parse(JSON.stringify(state.shoppingList));
      const snapshotHistory = JSON.parse(JSON.stringify(state.shoppingHistory || []));
      const removedPaths = [];
      state.shoppingList = state.shoppingList.filter((i) => {
        const inActiveView =
          activeShoppingListId === "all" || (i.listId || defaultListId) === activeShoppingListId;
        if (inActiveView && !i.checked) {
          if (i.imagePath) removedPaths.push(i.imagePath);
          archiveShoppingItem(i, "removed");
          return false;
        }
        return true;
      });
      removedPaths.forEach((p) => deleteCloudImageIfUnreferenced(p));
      saveState();
      renderAll();
      showToast(
        `🗑️ Wyczyszczono listę (${toClear.length} ${pluralizePl(toClear.length, "pozycja", "pozycje", "pozycji")} w Historii)`,
        () => {
          state.shoppingList = snapshotShopping;
          state.shoppingHistory = snapshotHistory;
          saveState();
          renderAll();
          showToast("Przywrócono wyczyszczoną listę zakupów");
        }
      );
      return;
    }

    if (e.target.id === "btn-restock-all-checked") {
      const snapshotProducts = JSON.parse(JSON.stringify(state.products));
      const snapshotShopping = JSON.parse(JSON.stringify(state.shoppingList));
      const snapshotHistory = JSON.parse(JSON.stringify(state.shoppingHistory || []));
      let restocked = 0;
      const locCounts = {};
      const remaining = [];
      state.shoppingList.forEach((item) => {
        const inActiveView =
          activeShoppingListId === "all" || (item.listId || DEFAULT_SHOPPING_LIST.id) === activeShoppingListId;
        if (inActiveView && item.checked) {
          const prod = ensureProductForShoppingItem(item);
          if (prod) {
            if (prod.mode === "status") {
              const jarLoc = prod.location || "kuchnia";
              const destLoc =
                item.targetLocation && LOCATIONS.some((l) => l.id === item.targetLocation)
                  ? item.targetLocation
                  : prod.status === "ok"
                  ? "spizarnia"
                  : jarLoc;
              const packs =
                !item.unit || item.unit === "szt." || item.unit === "status"
                  ? Math.max(1, Math.round(Number(item.amount) || 1))
                  : 1;
              if (destLoc === "spizarnia" && jarLoc !== "spizarnia") {
                prod.pantrySpareCount = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0)) + packs;
                locCounts.spizarnia = (locCounts.spizarnia || 0) + 1;
              } else {
                prod.status = "ok";
                prod.explicitOut = false;
                if (packs > 1) {
                  prod.pantrySpareCount = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0)) + (packs - 1);
                }
                locCounts[jarLoc] = (locCounts[jarLoc] || 0) + 1;
              }
            } else {
              const amtInProdUnit = item.amount ? convertForProduct(item.amount, item.unit, prod.unit, prod) : null;
              const amt = amtInProdUnit || getStepForUnit(prod.unit);
              const loc =
                item.targetLocation && LOCATIONS.some((l) => l.id === item.targetLocation)
                  ? item.targetLocation
                  : getPreferredLocation(prod);
              if (!prod.stock || typeof prod.stock !== "object") {
                prod.stock = createEmptyStock();
              }
              prod.stock[loc] = Number(((Number(prod.stock[loc]) || 0) + amt).toFixed(2));
              locCounts[loc] = (locCounts[loc] || 0) + 1;
            }
            if (!prod.imagePath && !prod.imageDataUrl) {
              if (item.imagePath) prod.imagePath = item.imagePath;
              else if (item.imageDataUrl && item.imageDataUrl.startsWith("data:image/")) {
                prod.imageDataUrl = item.imageDataUrl;
              }
            }
            archiveShoppingItem(item, "bought");
            restocked++;
            return; // remove restocked item from shopping list
          }
        }
        remaining.push(item);
      });
      const prevShopPaths = snapshotShopping.map((i) => i.imagePath).filter(Boolean);
      state.shoppingList = remaining;
      prevShopPaths.forEach((p) => deleteCloudImageIfUnreferenced(p));
      saveState();
      renderAll();
      const where = Object.entries(locCounts)
        .map(([id, n]) => `${LOCATIONS.find((l) => l.id === id)?.label || id}: ${n}`)
        .join(", ");
      showToast(`Dodano ${restocked} ${pluralizePl(restocked, "produkt", "produkty", "produktów")} do domu (${where})`, () => {
        state.products = snapshotProducts;
        state.shoppingList = snapshotShopping;
        state.shoppingHistory = snapshotHistory;
        saveState();
        renderAll();
        showToast("Cofnięto dodanie do zapasów");
      });
      return;
    }

    const row = e.target.closest(".shop-item");
    if (!row) return;
    const item = state.shoppingList.find((s) => s.id === row.dataset.shopId);
    if (!item) return;

    if (e.target.classList.contains("shop-checkbox")) {
      item.checked = e.target.checked;
      saveState();
      renderAll();
      return;
    }
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === "pick-shop-target-loc") {
      openShopLocPickerId = openShopLocPickerId === item.id ? null : item.id;
      renderShopping();
      return;
    } else if (action === "set-shop-target-loc") {
      const chosenLoc = btn.dataset.loc;
      if (chosenLoc && LOCATIONS.some((l) => l.id === chosenLoc)) {
        item.targetLocation = chosenLoc;
        openShopLocPickerId = null;
        saveState();
        renderShopping();
      }
      return;
    } else if (action === "adj-shop-qty") {
      const delta = Number(btn.dataset.delta);
      const curr = Number(item.amount) || 0;
      const next = Math.max(0, Number((curr + delta).toFixed(2)));
      if (!item.unit || item.unit === "status") item.unit = "szt.";
      item.amount = next > 0 ? next : null;
      saveState();
      renderAll();
    } else if (action === "edit-shop-item") {
      openShopItemModal(item.id);
    } else if (action === "zoom-shop-img") {
      const src = getShopImageSrc(item);
      if (src) {
        document.getElementById("lightbox-title").textContent = `Zdjęcie: ${item.name}`;
        document.getElementById("lightbox-img").src = src;
        openModal("modal-image");
      }
    } else if (action === "remove-shop-item") {
      const removedItemImgPath = item.imagePath || "";
      archiveShoppingItem(item, item.checked ? "bought" : "removed");
      state.shoppingList = state.shoppingList.filter((s) => s.id !== item.id);
      if (removedItemImgPath) {
        deleteCloudImageIfUnreferenced(removedItemImgPath);
      }
      saveState();
      renderAll();
      showToast(`Usunięto „${item.name}” (zapisano w Historii)`);
    } else if (action === "restock-item") {
      const prod = ensureProductForShoppingItem(item);
      if (!prod) return;
      saveState();
      document.getElementById("restock-shop-id").value = item.id;
      document.getElementById("restock-name").textContent = prod.name;
      const isStatus = prod.mode === "status";
      document.getElementById("restock-qty-wrap").classList.toggle("hidden", isStatus);
      document.getElementById("restock-status-note").classList.toggle("hidden", !isStatus);
      const restockAmtInput = document.getElementById("restock-amount");
      if (restockAmtInput) {
        restockAmtInput.required = !isStatus;
        restockAmtInput.disabled = isStatus;
      }
      if (!isStatus) {
        document.getElementById("restock-unit-label").textContent = prod.unit;
        const amtInProdUnit = item.amount ? convertForProduct(item.amount, item.unit, prod.unit, prod) : null;
        document.getElementById("restock-amount").value = amtInProdUnit ? Number(amtInProdUnit.toFixed(2)) : getStepForUnit(prod.unit);
        const validTargetLoc =
          item.targetLocation && LOCATIONS.some((l) => l.id === item.targetLocation)
            ? item.targetLocation
            : getPreferredLocation(prod);
        document.getElementById("restock-location").value = validTargetLoc;
      }
      openModal("modal-restock");
    }
  });

  document.getElementById("form-restock").addEventListener("submit", (e) => {
    e.preventDefault();
    const shopId = document.getElementById("restock-shop-id").value;
    const item = state.shoppingList.find((s) => s.id === shopId);
    const prod = item ? getProductById(item.productId) : null;
    if (!item || !prod) return;

    const snapshotProducts = JSON.parse(JSON.stringify(state.products));
    const snapshotShopping = JSON.parse(JSON.stringify(state.shoppingList));
    const snapshotHistory = JSON.parse(JSON.stringify(state.shoppingHistory || []));

    if (prod.mode === "status") {
      const jarLoc = prod.location || "kuchnia";
      const destLoc =
        item.targetLocation && LOCATIONS.some((l) => l.id === item.targetLocation)
          ? item.targetLocation
          : prod.status === "ok"
          ? "spizarnia"
          : jarLoc;
      const packs =
        !item.unit || item.unit === "szt." || item.unit === "status"
          ? Math.max(1, Math.round(Number(item.amount) || 1))
          : 1;
      if (destLoc === "spizarnia" && jarLoc !== "spizarnia") {
        prod.pantrySpareCount = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0)) + packs;
      } else {
        prod.status = "ok";
        prod.explicitOut = false;
        if (packs > 1) {
          prod.pantrySpareCount = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0)) + (packs - 1);
        }
      }
    } else {
      const amt = Math.max(0.01, Number(document.getElementById("restock-amount").value) || 0);
      const loc = document.getElementById("restock-location").value;
      if (!prod.stock || typeof prod.stock !== "object") {
        prod.stock = createEmptyStock();
      }
      prod.stock[loc] = Number(((Number(prod.stock[loc]) || 0) + amt).toFixed(2));
    }
    if (!prod.imagePath && !prod.imageDataUrl) {
      if (item.imagePath) prod.imagePath = item.imagePath;
      else if (item.imageDataUrl && item.imageDataUrl.startsWith("data:image/")) {
        prod.imageDataUrl = item.imageDataUrl;
      }
    }
    const restockedShopImgPath = item.imagePath || "";
    archiveShoppingItem(item, "bought");
    state.shoppingList = state.shoppingList.filter((s) => s.id !== shopId);
    if (restockedShopImgPath) {
      deleteCloudImageIfUnreferenced(restockedShopImgPath);
    }
    saveState();
    closeModal("modal-restock");
    renderAll();
    showToast(`Dodano „${prod.name}” do zapasów`, () => {
      state.products = snapshotProducts;
      state.shoppingList = snapshotShopping;
      state.shoppingHistory = snapshotHistory;
      saveState();
      renderAll();
      showToast("Cofnięto dodanie do zapasów");
    });
  });

  // Family filters & Meal plan events
  document.getElementById("family-filter-select").addEventListener("change", (e) => {
    memberFilter = e.target.value;
    renderRecipes();
  });

  document.getElementById("plan-note-presets").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-preset]");
    if (!chip) return;
    document.getElementById("plan-note").value = chip.dataset.preset;
  });

  document.getElementById("pantry-prep-reminders")?.addEventListener("click", (e) => {
    if (handleDefrostActionClick(e)) return;
    if (e.target.closest("#btn-pantry-jump-plan")) {
      focusMealPlanBox();
    }
    const doneBtn = e.target.closest("[data-prep-done]");
    if (doneBtn) {
      const item = state.mealPlan.find((m) => m.id === doneBtn.dataset.prepDone);
      if (item) {
        item.prepDone = true;
        saveState();
        renderPantry();
        showToast("✓ Zrobione");
      }
    }
  });

  function renderPlanRecipePicker() {
    const picker = document.getElementById("plan-recipe-picker");
    const hiddenSel = document.getElementById("plan-recipe-select");
    if (!picker || !hiddenSel) return;

    const currentSlot = document.getElementById("plan-slot")?.value || "obiad";
    const q = normSimple(document.getElementById("plan-recipe-search")?.value || "");
    const selectedId = hiddenSel.value;

    const matching = state.recipes
      .filter((r) => !q || normSimple(r.name).includes(q) || normSimple(r.mealCategory || "").includes(q))
      .map((r) => {
        const fitsSlot = doesRecipeFitDecideSlot(r, currentSlot);
        const ev = evaluateRecipe(r);
        return { recipe: r, fitsSlot, missingCount: ev.missingCount };
      })
      .sort((a, b) => {
        if (Number(b.fitsSlot) !== Number(a.fitsSlot)) return Number(b.fitsSlot) - Number(a.fitsSlot);
        if (a.missingCount !== b.missingCount) return a.missingCount - b.missingCount;
        return (a.recipe.name || "").localeCompare(b.recipe.name || "", "pl");
      });

    if (matching.length === 0) {
      picker.innerHTML = `<div class="muted" style="font-size:0.84rem; padding:10px; text-align:center;">Brak pasujących przepisów — przełącz na „💡 Własny wpis / pomysł”.</div>`;
      return;
    }

    if (!selectedId || !state.recipes.some((r) => r.id === selectedId)) {
      hiddenSel.value = matching[0].recipe.id;
    }

    const activeId = hiddenSel.value;
    picker.innerHTML = matching
      .map(({ recipe: r, fitsSlot, missingCount }) => {
        const isSel = r.id === activeId;
        const mc = r.mealCategory || guessRecipeMealCategory(r);
        const stockTxt = missingCount === 0 ? "✅ Masz wszystko" : `🛒 Brakuje: ${missingCount}`;
        const stockCls = missingCount === 0 ? "is-ready" : "is-missing";
        return `
          <button type="button" class="plan-picker-item ${isSel ? "is-selected" : ""}" data-pick-plan-rec="${escapeHtml(r.id)}">
            <div class="plan-picker-main">
              <strong>${isSel ? "✓ " : ""}${escapeHtml(r.name)}</strong>
              <span class="muted">${escapeHtml(mc)}${r.prepTime ? ` · ⏱️ ${r.prepTime} min` : ""}${fitsSlot ? " · pasuje na tę porę" : ""}</span>
            </div>
            <span class="plan-picker-stock ${stockCls}">${stockTxt}</span>
          </button>
        `;
      })
      .join("");
  }

  function setPlanSlotUI(slotId) {
    const s = ["sniadanie", "obiad", "kolacja", "przekaska"].includes(slotId) ? slotId : "obiad";
    const slotInp = document.getElementById("plan-slot");
    if (slotInp) slotInp.value = s;
    document.querySelectorAll("#plan-slot-chips [data-plan-slot]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.planSlot === s);
    });
    const slotMeta = MEAL_SLOTS.find((ms) => ms.id === s) || MEAL_SLOTS[1];
    const lbl = document.getElementById("plan-idea-label");
    if (lbl) lbl.textContent = `${slotMeta.icon} Co podać na ${slotMeta.label.toLowerCase()}?`;
    renderPlanRecipePicker();
  }

  function setPlanModalMode(mode) {
    const m = mode === "recipe" && state.recipes.length > 0 ? "recipe" : "idea";
    const modeInput = document.getElementById("plan-mode");
    if (modeInput) modeInput.value = m;
    document.querySelectorAll("#plan-mode-switch [data-plan-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.planMode === m);
    });
    document.getElementById("plan-idea-fields")?.classList.toggle("hidden", m !== "idea");
    document.getElementById("plan-recipe-fields")?.classList.toggle("hidden", m !== "recipe");
    if (m === "recipe") {
      renderPlanRecipePicker();
    }
  }

  function openPlanModal({ editPlanId = "", mode = "", recipeId = "", dateStr = "", slot = "obiad", customTitle = "", prepNote = "" } = {}) {
    const existing = editPlanId ? (state.mealPlan || []).find((m) => m.id === editPlanId) : null;
    const editIdEl = document.getElementById("plan-edit-id");
    if (editIdEl) editIdEl.value = existing ? existing.id : "";
    const titleHeader = document.getElementById("modal-plan-title");
    if (titleHeader) titleHeader.textContent = existing ? "✏️ Edytuj posiłek w planie" : "📅 Zaplanuj posiłek";

    const defaultMode = mode || (state.recipes.length > 0 ? "recipe" : "idea");
    const effectiveMode = existing ? (existing.recipeId ? "recipe" : "idea") : defaultMode;
    const effectiveRecipeId = existing ? existing.recipeId || "" : recipeId;
    const effectiveDate = existing ? getMealPlanItemDateStr(existing) : dateStr || getDateStrWithOffset(0);
    const effectiveSlot = existing ? existing.slot || "obiad" : slot || "obiad";

    const recSearch = document.getElementById("plan-recipe-search");
    if (recSearch) recSearch.value = "";

    const recSel = document.getElementById("plan-recipe-select");
    if (recSel) {
      recSel.value = effectiveRecipeId || "";
    }
    const memSel = document.getElementById("plan-member");
    if (memSel) {
      const hasExistingMember =
        existing?.memberName && !state.familyMembers.some((m) => m.name === existing.memberName);
      memSel.innerHTML = [
        `<option value="">👥 Cała rodzina</option>`,
        ...state.familyMembers.map((m) => `<option value="${escapeHtml(m.name)}">👤 ${escapeHtml(m.name)}</option>`),
        ...(hasExistingMember
          ? [`<option value="${escapeHtml(existing.memberName)}">👤 ${escapeHtml(existing.memberName)}</option>`]
          : [])
      ].join("");
      if (existing?.memberName) memSel.value = existing.memberName;
    }
    const dateInput = document.getElementById("plan-date");
    if (dateInput) dateInput.value = effectiveDate;
    const titleInput = document.getElementById("plan-custom-title");
    if (titleInput) titleInput.value = existing?.customTitle || customTitle || "";
    const noteInput = document.getElementById("plan-note");
    if (noteInput) noteInput.value = existing?.prepNote || prepNote || "";

    setPlanSlotUI(effectiveSlot);
    setPlanModalMode(effectiveMode);
    openModal("modal-plan");
    if (effectiveMode === "idea" && titleInput) {
      setTimeout(() => titleInput.focus(), 50);
    }
  }

  document.getElementById("plan-slot-chips")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-plan-slot]");
    if (!btn) return;
    setPlanSlotUI(btn.dataset.planSlot);
  });

  document.getElementById("plan-recipe-search")?.addEventListener("input", () => {
    renderPlanRecipePicker();
  });

  document.getElementById("plan-recipe-picker")?.addEventListener("click", (e) => {
    const item = e.target.closest("[data-pick-plan-rec]");
    if (!item) return;
    const hiddenSel = document.getElementById("plan-recipe-select");
    if (hiddenSel) hiddenSel.value = item.dataset.pickPlanRec;
    renderPlanRecipePicker();
  });

  document.getElementById("btn-plan-idea-voice")?.addEventListener("click", (e) => {
    const inp = document.getElementById("plan-custom-title");
    if (inp) startVoiceDictation(inp, e.currentTarget, false);
  });

  document.getElementById("plan-mode-switch")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-plan-mode]");
    if (!btn) return;
    if (btn.dataset.planMode === "recipe" && state.recipes.length === 0) {
      showToast("Nie masz jeszcze zapisanych przepisów — wpisz własny pomysł");
      return;
    }
    setPlanModalMode(btn.dataset.planMode);
  });

  document.getElementById("plan-date-quick")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-date-offset]");
    if (!btn) return;
    const offset = Number(btn.dataset.dateOffset) || 0;
    const dateInput = document.getElementById("plan-date");
    if (dateInput) dateInput.value = getDateStrWithOffset(offset);
  });

  document.getElementById("btn-plan-ai-suggest")?.addEventListener("click", async (e) => {
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    if (!apiKey) {
      showToast("Wpisz najpierw klucz Gemini API w ⚙️ Ustawieniach");
      return;
    }
    const slot = document.getElementById("plan-slot")?.value || "obiad";
    const slotMeta = MEAL_SLOTS.find((ms) => ms.id === slot) || MEAL_SLOTS[1];
    const btn = e.currentTarget;
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = `⏳ AI szuka pomysłu na ${slotMeta.label.toLowerCase()}...`;
    try {
      const selectedMemberName = (document.getElementById("plan-member")?.value || "").trim();
      const matchedMember = selectedMemberName
        ? (state.familyMembers || []).find((m) => m.name === selectedMemberName)
        : null;
      const audInstr = getAiAudienceInstruction(matchedMember ? matchedMember.id : "all", { mode: "single" });
      const ctx = buildAiContextSummary(audInstr);
      const recentBan = getCombinedRejectedAiNames();
      const banLine = recentBan.length
        ? `\nNIE POWTARZAJ żadnego z ostatnio proponowanych ani już zapisanych w przepiśniku dań: [${recentBan.slice(-24).join(" | ")}].`
        : "";
      const prompt = `Zaproponuj 1 konkretny, świeży i smaczny pomysł na domowy posiłek (${slotMeta.label}) z poniższych zapasów (uwzględniając otwarte opakowania, krótkie terminy, dietę i REGUŁY KUCHNI).${banLine}
Zwróć WYŁĄCZNIE poprawny JSON:
{ "title": "Krótka czytelna nazwa dania", "prepNote": "Opcjonalne krótkie przypomnienie do kuchni lub pusty string" }

DANE DOMU:
${ctx}`;
      const res = await callGeminiTextOrJson(apiKey, prompt, true, 0.65);
      if (res?.title) {
        const cleanTitle = String(res.title).trim();
        rememberAiSuggestedNames([cleanTitle]);
        document.getElementById("plan-custom-title").value = cleanTitle;
        if (res.prepNote && !document.getElementById("plan-note").value.trim()) {
          document.getElementById("plan-note").value = String(res.prepNote).trim();
        }
        showToast(`✨ Podpowiedziano pomysł na ${slotMeta.label.toLowerCase()}!`);
      }
    } catch (err) {
      showToast(`⚠️ ${err.message || "Nie udało się pobrać podpowiedzi AI"}`);
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  });

  document.getElementById("form-plan").addEventListener("submit", (e) => {
    e.preventDefault();
    const editPlanId = (document.getElementById("plan-edit-id")?.value || "").trim();
    const mode = document.getElementById("plan-mode")?.value || "idea";
    const dateStr = document.getElementById("plan-date")?.value || getDateStrWithOffset(0);
    const day = getPolishDayName(dateStr);
    const slot = document.getElementById("plan-slot")?.value || "obiad";
    const memberName = document.getElementById("plan-member").value;
    const prepNote = document.getElementById("plan-note").value.trim();

    let payload = null;
    let labelTitle = "";
    if (mode === "recipe") {
      const recipeId = document.getElementById("plan-recipe-select")?.value;
      const rec = state.recipes.find((r) => r.id === recipeId);
      if (!rec) {
        showToast("Wybierz przepis z listy albo wpisz własny pomysł");
        return;
      }
      payload = { recipeId: rec.id, customTitle: "", dateStr, day, slot, memberName, prepNote, prepDone: false };
      labelTitle = rec.name;
    } else {
      const customTitle = (document.getElementById("plan-custom-title")?.value || "").trim();
      if (!customTitle) {
        showToast("Wpisz pomysł na posiłek");
        return;
      }
      payload = { recipeId: null, customTitle, dateStr, day, slot, memberName, prepNote, prepDone: false };
      labelTitle = customTitle;
    }

    if (editPlanId) {
      const idx = state.mealPlan.findIndex((m) => m.id === editPlanId);
      if (idx >= 0) {
        const prevItem = state.mealPlan[idx];
        const keepPrepDone = Boolean(prevItem.prepDone) && Boolean(prepNote);
        state.mealPlan[idx] = { ...prevItem, ...payload, prepDone: keepPrepDone };
      }
      saveState();
      closeModal("modal-plan");
      renderAll();
      showToast(`✏️ Zaktualizowano „${labelTitle}” (${day})`);
    } else {
      state.mealPlan.push({ id: uid("mp"), ...payload });
      saveState();
      closeModal("modal-plan");
      renderAll();
      showToast(
        `📅 Zaplanowano „${labelTitle}” (${day}) w Kalendarzu`,
        () => focusMealPlanBox(),
        "Zobacz plan"
      );
    }
  });

  document.getElementById("meal-plan-box").addEventListener("click", async (e) => {
    if (handleDefrostActionClick(e)) return;
    const toggleDoneBtn = e.target.closest("[data-action='toggle-plan-done']");
    if (toggleDoneBtn) {
      e.stopPropagation();
      const planId = toggleDoneBtn.dataset.planId;
      const item = (state.mealPlan || []).find((m) => m.id === planId);
      if (!item) return;

      if (item.done) {
        item.done = false;
        delete item.doneAt;
        saveState();
        renderAll();
        showToast("Przywrócono posiłek w planie");
        return;
      }

      const rec = item.recipeId
        ? state.recipes.find((r) => r.id === item.recipeId)
        : item.draftRecipe && Array.isArray(item.draftRecipe.ingredients) && item.draftRecipe.ingredients.length > 0
          ? item.draftRecipe
          : null;
      const title = rec ? rec.name : item.customTitle || "Posiłek";
      const markPlanOnlyDone = () => {
        const prevPrepDone = Boolean(item.prepDone);
        item.done = true;
        item.doneAt = Date.now();
        item.prepDone = true;
        saveState();
        renderAll();
        showToast(`✅ Wykreślono „${title}” w planie`, () => {
          item.done = false;
          delete item.doneAt;
          item.prepDone = prevPrepDone;
          saveState();
          renderAll();
          showToast("Cofnięto wykreślenie posiłku");
        });
      };

      if (!rec) {
        markPlanOnlyDone();
        return;
      }

      const choice = await askDialog({
        message: `Oznaczyć „${rec.name}” jako zrobione?\nCzy odjąć też składniki ze Spiżarni?`,
        okLabel: "🍳 Wykreśl i odejmij składniki",
        altLabel: "✓ Tylko wykreśl w planie",
        cancelLabel: "Anuluj"
      });
      if (choice === "ok") {
        cookRecipeAndDeductStock(rec, { planItemId: item.id });
      } else if (choice === "alt") {
        markPlanOnlyDone();
      }
      return;
    }

    const toggleCal = e.target.closest("[data-action='toggle-calendar']");
    if (toggleCal) {
      calendarExpanded = !calendarExpanded;
      renderMealPlan();
      return;
    }
    if (e.target.id === "btn-cal-prev") {
      calendarWeekOffset--;
      renderMealPlan();
      return;
    }
    if (e.target.id === "btn-cal-today") {
      calendarWeekOffset = 0;
      renderMealPlan();
      return;
    }
    if (e.target.id === "btn-cal-next") {
      calendarWeekOffset++;
      renderMealPlan();
      return;
    }

    if (e.target.id === "btn-open-meal-menu") {
      const aiDietVal = document.getElementById("ai-diet-target")?.value || "all";
      const pref =
        memberFilter !== "all"
          ? memberFilter
          : decideAudience !== "all"
            ? decideAudience
            : aiDietVal !== "all"
              ? aiDietVal
              : null;
      openMealMenuModal({ preferredAudience: pref });
      return;
    }

    const editPlanBtn = e.target.closest("[data-action='edit-plan']");
    if (editPlanBtn) {
      e.stopPropagation();
      openPlanModal({ editPlanId: editPlanBtn.dataset.planId });
      return;
    }

    const addDayBtn = e.target.closest("[data-action='cal-add-day']");
    if (addDayBtn) {
      openPlanModal({ dateStr: addDayBtn.dataset.date });
      return;
    }

    const toRecBtn = e.target.closest("[data-action='cal-to-recipe']");
    if (toRecBtn) {
      e.stopPropagation();
      openCalendarItemRecipePreview(toRecBtn.dataset.planId);
      return;
    }

    if (e.target.id === "btn-plan-to-shop") {
      const todayStr = getDateStrWithOffset(0);
      const weekDatesSet = new Set(getWeekDays(calendarWeekOffset).map((d) => d.dateStr));
      const weekItems = (state.mealPlan || []).filter((item) => {
        const dStr = getMealPlanItemDateStr(item);
        return weekDatesSet.has(dStr) && !item.done && dStr >= todayStr;
      });
      const missing = evaluateMealPlan(weekItems);
      let added = 0;
      missing.forEach((m) => {
        const itemName = m.prod ? m.prod.name : m.name;
        if (!itemName) return;
        const existing = state.shoppingList.find((s) => {
          if (s.checked) return false;
          if (m.prod && s.productId === m.prod.id) return true;
          return normSimple(s.name) === normSimple(itemName);
        });
        if (!existing) {
          const cat = migrateCategoryName(m.prod?.category || m.category || guessCategoryByName(itemName), itemName);
          state.shoppingList.unshift({
            id: uid("s"),
            productId: m.prod ? m.prod.id : null,
            name: itemName,
            category: cat,
            listId: getTargetShoppingListId(),
            amount: m.amount,
            unit: m.unit,
            source: "recipe",
            sourceLabel: "Kalendarz obiadów (tydzień)",
            checked: false,
            targetLocation: m.prod ? getPreferredLocation(m.prod) : getDefaultLocationForCategory(cat, m.name || "")
          });
          added++;
        }
      });
      saveState();
      renderAll();
      showToast(
        missing.length === 0
          ? "Masz wszystkie składniki na cały ten tydzień!"
          : added > 0
          ? `Dodano ${added} ${pluralizePl(added, "brakujący składnik", "brakujące składniki", "brakujących składników")} z tygodnia do zakupów`
          : "Wszystkie braki z tego tygodnia są już na liście"
      );
      return;
    }

    const remBtn = e.target.closest("[data-action='remove-plan']");
    if (remBtn) {
      e.stopPropagation();
      const planId = remBtn.dataset.planId || remBtn.closest("[data-plan-id]")?.dataset.planId;
      state.mealPlan = state.mealPlan.filter((m) => m.id !== planId);
      saveState();
      renderAll();
      return;
    }

    const mealCard = e.target.closest(".calendar-meal-item");
    if (mealCard) {
      if (mealCard.classList.contains("is-recipe") && mealCard.dataset.recId) {
        recipeReturnSubTab = "plan";
        selectedRecipeId = mealCard.dataset.recId;
        setRecipesSubTab("cookbook");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (mealCard.classList.contains("is-idea") && mealCard.dataset.planId) {
        const planItem = (state.mealPlan || []).find((m) => m.id === mealCard.dataset.planId);
        if (planItem && !planItem.done) {
          openCalendarItemRecipePreview(planItem.id);
        }
      }
    }
  });

  function renderGeminiKeyStatus() {
    const key = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    const input = document.getElementById("input-gemini-key");
    const status = document.getElementById("gemini-key-status");
    const modelSel = document.getElementById("select-gemini-model");
    if (input) input.value = key;
    if (modelSel) {
      let savedModel = (localStorage.getItem(GEMINI_MODEL_STORAGE) || "auto").trim();
      if (savedModel === "gemini-2.0-flash" || savedModel === "gemini-2.0-flash-lite") {
        savedModel = "auto";
        localStorage.setItem(GEMINI_MODEL_STORAGE, "auto");
      }
      const chain = Gemini.getGeminiModelChain();
      const existingValues = new Set(Array.from(modelSel.options).map((o) => o.value));
      chain.forEach((m) => {
        if (!existingValues.has(m)) {
          const opt = document.createElement("option");
          opt.value = m;
          opt.textContent = `${m} (wykryty z API)`;
          modelSel.appendChild(opt);
          existingValues.add(m);
        }
      });
      modelSel.value = existingValues.has(savedModel) ? savedModel : "auto";
    }
    if (status) {
      status.textContent = key
        ? "✅ Klucz zapisany — działa odczyt ze zdjęć, z linków, jadłospis i Asystent AI (z automatycznym wykrywaniem modeli)."
        : "Brak klucza (wymagany do AI: zdjęć, linków, jadłospisu i Asystenta AI).";
    }
  }

  function renderCategoriesSettings() {
    const listEl = document.getElementById("settings-categories-list");
    if (!listEl) return;
    const cats = getAllCategories();
    listEl.innerHTML = cats
      .map((c) => {
        const checked = c.includeInRecipes !== false ? "checked" : "";
        const editBtn = `<button type="button" class="icon-btn" data-cat-action="edit" data-cat-key="${escapeHtml(c.key)}" title="Edytuj kategorię">✏️</button>`;
        const delBtn =
          c.key !== "Inne"
            ? `<button type="button" class="icon-btn" data-cat-action="delete" data-cat-key="${escapeHtml(c.key)}" title="Usuń kategorię">🗑️</button>`
            : "";
        return `
          <div class="settings-cat-row">
            <span>${escapeHtml(c.icon)} <strong>${escapeHtml(c.label || c.key)}</strong></span>
            <div class="settings-cat-actions">
              <label class="tag-check" style="padding:3px 7px; font-size:0.78rem;">
                <input type="checkbox" data-cat-action="toggle-recipes" data-cat-key="${escapeHtml(c.key)}" ${checked} /> 🍳 Do przepisów
              </label>
              ${editBtn}
              ${delBtn}
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderStaplesSettings() {
    const listEl = document.getElementById("pantry-staples-list");
    if (!listEl) return;
    const staples = getPantryStaples();
    if (staples.length === 0) {
      listEl.innerHTML = `<span class="muted">Brak składników w Bazie kuchennej.</span>`;
      return;
    }
    listEl.innerHTML = staples
      .map(
        (st) => `
          <span class="family-pill">
            🧂 ${escapeHtml(st)}
            <button type="button" data-staple-edit="${escapeHtml(st)}" title="Edytuj nazwę">✏️</button>
            <button type="button" data-staple-remove="${escapeHtml(st)}" title="Usuń z bazy">✕</button>
          </span>
        `
      )
      .join("");
  }

  function renderEquipmentSettings() {
    const listEl = document.getElementById("kitchen-equipment-list");
    if (!listEl) return;
    const eqList = getKitchenEquipment();
    if (eqList.length === 0) {
      listEl.innerHTML = `<span class="muted">Brak dopisanego sprzętu — dodaj poniżej np. Wok, Patelnia grillowa, Piekarnik.</span>`;
      return;
    }
    listEl.innerHTML = eqList
      .map(
        (eq) => `
          <span class="family-pill">
            ${escapeHtml(eq.icon)} ${escapeHtml(eq.name)}
            <button type="button" data-eq-edit="${escapeHtml(eq.id)}" title="Edytuj sprzęt">✏️</button>
            <button type="button" data-eq-remove="${escapeHtml(eq.id)}" title="Usuń sprzęt">✕</button>
          </span>
        `
      )
      .join("");
  }

  // Settings / Backup & Family Members
  function renderRecipeRulesSettings() {
    const r = state.recipeRules || { presets: [], dislikes: "", customRules: "" };
    const presets = new Set(Array.isArray(r.presets) ? r.presets : []);
    document.querySelectorAll("#recipe-rules-presets [data-rule-preset]").forEach((btn) => {
      btn.classList.toggle("active", presets.has(btn.dataset.rulePreset));
    });
    const dislikesEl = document.getElementById("rules-dislikes");
    const customEl = document.getElementById("rules-custom");
    if (dislikesEl) dislikesEl.value = r.dislikes || "";
    if (customEl) customEl.value = r.customRules || "";
  }

  function updateRecipeFormRulesHint() {
    const hintEl = document.getElementById("rec-active-rules-hint");
    if (!hintEl) return;
    const r = state.recipeRules || {};
    const parts = [];
    if (r.presets?.length) parts.push(`${r.presets.length} aktywnych reguł`);
    if (r.dislikes?.trim()) parts.push(`unikamy: ${r.dislikes.trim()}`);
    if (parts.length > 0) {
      hintEl.textContent = `📜 Reguły kuchni: ${parts.join(" · ")} (do zmiany w ⚙️ Ustawieniach)`;
      hintEl.classList.remove("hidden");
    } else {
      hintEl.classList.add("hidden");
    }
  }

  function findIllogicalUnitProducts() {
    const issues = [];
    (state.products || []).forEach((p) => {
      if (p.mode !== "quantity" || p.isPreparedMeal) return;
      const total = getTotalStock(p);
      if (total <= 0) return;
      const smart = normalizeSmartUnitAndAmount({
        name: p.name,
        category: p.category,
        amount: total,
        unit: p.unit,
        packageAmount: p.packageAmount,
        packageUnit: p.packageUnit
      });
      if (smart.unit !== p.unit) {
        const factor = total > 0 ? smart.amount / total : 1;
        issues.push({
          product: p,
          oldText: `${formatNum(total)} ${p.unit}`,
          newText: `${formatNum(smart.amount)} ${smart.unit}`,
          newUnit: smart.unit,
          factor
        });
      }
    });
    return issues;
  }

  function renderUnitCleanupSettings(expandBox = false) {
    const summaryEl = document.getElementById("unit-cleanup-summary");
    const boxEl = document.getElementById("unit-cleanup-box");
    const btnEl = document.getElementById("btn-open-unit-cleanup");
    const issues = findIllogicalUnitProducts();

    if (summaryEl) {
      summaryEl.textContent =
        issues.length === 0
          ? "✅ Wszystkie jednostki w Spiżarni wyglądają logicznie."
          : `⚖️ Wykryto ${issues.length} ${pluralizePl(issues.length, "produkt z nielogiczną jednostką", "produkty z nielogicznymi jednostkami", "produktów z nielogicznymi jednostkami")} (np. ${issues[0].product.name}: ${issues[0].oldText} → ${issues[0].newText}).`;
    }
    if (btnEl) {
      btnEl.disabled = issues.length === 0;
    }
    if (!boxEl) return;
    if (issues.length === 0 || !expandBox) {
      boxEl.classList.add("hidden");
      boxEl.innerHTML = "";
      return;
    }

    boxEl.classList.remove("hidden");
    boxEl.innerHTML = `
      <div class="muted" style="font-size:0.8rem;">Zaznacz produkty, którym chcesz poprawić jednostkę i przeliczyć stan:</div>
      <div class="zero-cleanup-list">
        ${issues
          .map(
            (it) => `
              <label class="zero-cleanup-item">
                <input type="checkbox" class="unit-cleanup-cb" value="${escapeHtml(it.product.id)}" checked />
                <span><strong>${escapeHtml(it.product.name)}</strong>: <span class="muted">${escapeHtml(it.oldText)}</span> → <strong>${escapeHtml(it.newText)}</strong></span>
              </label>
            `
          )
          .join("")}
      </div>
      <div style="display:flex; gap:6px; justify-content:flex-end;">
        <button type="button" class="btn btn-sm btn-secondary" data-unit-act="cancel">Ukryj</button>
        <button type="button" class="btn btn-sm btn-primary" data-unit-act="confirm">⚖️ Napraw zaznaczone</button>
      </div>
    `;
  }

  document.getElementById("btn-open-unit-cleanup")?.addEventListener("click", () => {
    const box = document.getElementById("unit-cleanup-box");
    const shouldOpen = box ? box.classList.contains("hidden") : true;
    renderUnitCleanupSettings(shouldOpen);
  });

  document.getElementById("unit-cleanup-box")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-unit-act]");
    if (!btn) return;
    if (btn.dataset.unitAct === "cancel") {
      renderUnitCleanupSettings(false);
      return;
    }
    if (btn.dataset.unitAct === "confirm") {
      const idsToFix = new Set(
        Array.from(document.querySelectorAll("#unit-cleanup-box .unit-cleanup-cb:checked")).map((cb) => cb.value)
      );
      if (idsToFix.size === 0) {
        showToast("Zaznacz przynajmniej jeden produkt do naprawy");
        return;
      }
      const snapshotProducts = JSON.parse(JSON.stringify(state.products));
      const issues = findIllogicalUnitProducts().filter((it) => idsToFix.has(it.product.id));
      let fixed = 0;
      issues.forEach((it) => {
        const p = state.products.find((x) => x.id === it.product.id);
        if (!p) return;
        p.unit = it.newUnit;
        if (p.stock && typeof p.stock === "object") {
          Object.keys(p.stock).forEach((loc) => {
            const v = Number(p.stock[loc]) || 0;
            if (v > 0) {
              p.stock[loc] = Number((v * it.factor).toFixed(2));
            }
          });
        }
        if (p.lowThreshold > 0) {
          p.lowThreshold = Number((p.lowThreshold * it.factor).toFixed(2));
        }
        if (p.unit !== "szt.") {
          p.packageAmount = null;
          p.packageUnit = null;
        }
        fixed++;
      });
      saveState();
      renderUnitCleanupSettings(false);
      renderAll();
      showToast(
        `⚖️ Naprawiono jednostki dla ${fixed} ${pluralizePl(fixed, "produktu", "produktów", "produktów")}`,
        () => {
          state.products = snapshotProducts;
          saveState();
          renderUnitCleanupSettings(false);
          renderAll();
          showToast("Cofnięto zmianę jednostek");
        },
        "Cofnij"
      );
    }
  });

  function renderZeroStockCleanupSettings(expandBox = false) {
    renderUnitCleanupSettings(false);
    const summaryEl = document.getElementById("zero-stock-cleanup-summary");
    const boxEl = document.getElementById("zero-stock-cleanup-box");
    const btnEl = document.getElementById("btn-open-zero-cleanup");
    const empties = findZeroProducts();

    if (summaryEl) {
      summaryEl.textContent =
        empties.length === 0
          ? "✅ Brak pustych produktów ze stanem 0 (bez progu alertu) — w Spiżarni jest czysto."
          : `Znaleziono ${empties.length} ${pluralizePl(empties.length, "pustą pozycję", "puste pozycje", "pustych pozycji")} ze stanem 0 i progiem alertu 0.`;
    }
    if (btnEl) {
      btnEl.disabled = empties.length === 0;
    }
    if (!boxEl) return;
    if (empties.length === 0 || !expandBox) {
      boxEl.classList.add("hidden");
      boxEl.innerHTML = "";
      return;
    }

    boxEl.classList.remove("hidden");
    boxEl.innerHTML = `
      <div class="muted" style="font-size:0.8rem;">Odznacz pozycje, które mimo stanu 0 chcesz zostawić w Spiżarni:</div>
      <div class="zero-cleanup-list">
        ${empties
          .map((p) => {
            const recCnt = state.recipes.filter((r) => (r.ingredients || []).some((i) => i.productId === p.id)).length;
            const recInfo = recCnt > 0 ? ` · w ${recCnt} przep. (nazwa zostanie w przepisie)` : "";
            return `
              <label class="zero-cleanup-item">
                <input type="checkbox" class="zero-cleanup-cb" value="${escapeHtml(p.id)}" checked />
                <span><strong>${escapeHtml(p.name)}</strong> <span class="muted">(${escapeHtml(p.category)}${recInfo})</span></span>
              </label>
            `;
          })
          .join("")}
      </div>
      <div style="display:flex; gap:6px; justify-content:flex-end;">
        <button type="button" class="btn btn-sm btn-secondary" data-zero-act="cancel">Ukryj</button>
        <button type="button" class="btn btn-sm btn-danger" data-zero-act="confirm">🧹 Usuń zaznaczone ze Spiżarni</button>
      </div>
    `;
  }

  document.getElementById("btn-open-zero-cleanup")?.addEventListener("click", () => {
    const box = document.getElementById("zero-stock-cleanup-box");
    const shouldOpen = box ? box.classList.contains("hidden") : true;
    renderZeroStockCleanupSettings(shouldOpen);
  });

  document.getElementById("zero-stock-cleanup-box")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-zero-act]");
    if (!btn) return;
    if (btn.dataset.zeroAct === "cancel") {
      renderZeroStockCleanupSettings(false);
      return;
    }
    if (btn.dataset.zeroAct === "confirm") {
      const idsToDelete = new Set(
        Array.from(document.querySelectorAll("#zero-stock-cleanup-box .zero-cleanup-cb:checked")).map((cb) => cb.value)
      );
      if (idsToDelete.size === 0) {
        showToast("Zaznacz przynajmniej jeden produkt do usunięcia");
        return;
      }
      const snapshotProducts = JSON.parse(JSON.stringify(state.products));
      const snapshotRecipes = JSON.parse(JSON.stringify(state.recipes));

      // Preserve ingredient names in all recipes before unlinking removed products
      state.recipes.forEach((r) => {
        (r.ingredients || []).forEach((ing) => {
          if (ing.productId && idsToDelete.has(ing.productId)) {
            const p = getProductById(ing.productId);
            if (p) {
              if (!ing.name) ing.name = p.name;
              if (!ing.category) ing.category = p.category;
            }
            ing.productId = null;
          }
        });
      });

      const removedZeroImgPaths = state.products
        .filter((p) => idsToDelete.has(p.id) && p.imagePath)
        .map((p) => p.imagePath);
      state.products = state.products.filter((p) => !idsToDelete.has(p.id));
      removedZeroImgPaths.forEach((p) => deleteCloudImageIfUnreferenced(p));
      saveState();
      renderZeroStockCleanupSettings(false);
      renderAll();
      showToast(
        `🧹 Usunięto ${idsToDelete.size} ${pluralizePl(idsToDelete.size, "pustą kartę", "puste karty", "pustych kart")} ze Spiżarni`,
        () => {
        state.products = snapshotProducts;
        state.recipes = snapshotRecipes;
        saveState();
        renderZeroStockCleanupSettings(false);
        renderAll();
        showToast("Cofnięto czyszczenie pustych kart");
      });
    }
  });

  document.getElementById("btn-settings").addEventListener("click", () => {
    renderFamilySettings();
    renderGeminiKeyStatus();
    renderCategoriesSettings();
    renderStaplesSettings();
    renderEquipmentSettings();
    renderRecipeRulesSettings();
    renderZeroStockCleanupSettings(false);
    openModal("modal-settings");
  });

  document.getElementById("recipe-rules-presets")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-rule-preset]");
    if (!btn) return;
    btn.classList.toggle("active");
  });

  document.getElementById("btn-save-recipe-rules")?.addEventListener("click", () => {
    const selectedPresets = Array.from(
      document.querySelectorAll("#recipe-rules-presets [data-rule-preset].active")
    ).map((b) => b.dataset.rulePreset);
    state.recipeRules = {
      presets: selectedPresets,
      dislikes: (document.getElementById("rules-dislikes")?.value || "").trim(),
      customRules: (document.getElementById("rules-custom")?.value || "").trim()
    };
    saveState();
    showToast("📜 Zapisano reguły kuchni i tworzenia przepisów");
  });

  document.getElementById("btn-rec-steps-template")?.addEventListener("click", () => {
    const ta = document.getElementById("rec-notes");
    if (!ta) return;
    const tmpl = "1. Przygotuj i pokrój składniki.\n2. Podsmaż / ugotuj / upiecz (czas i temp.).\n3. Dopraw i podawaj.";
    ta.value = ta.value.trim() ? `${ta.value.trim()}\n\n${tmpl}` : tmpl;
    ta.focus();
  });

  document.getElementById("select-gemini-model")?.addEventListener("change", (e) => {
    localStorage.setItem(GEMINI_MODEL_STORAGE, e.target.value || "auto");
    showToast("Zapisano preferowany model AI");
  });

  document.getElementById("btn-test-gemini-models")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const resBox = document.getElementById("gemini-test-result");
    const keyInput = document.getElementById("input-gemini-key");
    const apiKey = ((keyInput?.value || "").trim() || (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim());
    if (!apiKey) {
      showToast("Wpisz najpierw klucz Gemini API powyżej");
      return;
    }
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "⏳ Sprawdzam modele...";
    if (resBox) {
      resBox.classList.remove("hidden", "is-ok", "is-err");
      resBox.textContent = "⏳ Łączę się z Google Gemini API i sprawdzam dostępne modele Flash...";
    }
    try {
      const result = await Gemini.testGeminiConnectionAndModels(apiKey);
      renderGeminiKeyStatus();
      if (resBox) {
        resBox.classList.remove("hidden", "is-ok", "is-err");
        resBox.classList.add(result.ok ? "is-ok" : "is-err");
        const modelsStr = result.availableModels.length ? result.availableModels.join(", ") : "brak wykrytych";
        resBox.innerHTML = result.ok
          ? `<strong>✅ Połączenie działa!</strong><br>Aktywny model: <code>${escapeHtml(result.workingModel)}</code><br><span class="muted">Dostępne modele Flash na Twoim kluczu: ${escapeHtml(modelsStr)}</span>`
          : `<strong>⚠️ Problem z połączeniem AI</strong><br>${escapeHtml(result.error)}<br><span class="muted">Wykryte modele na kluczu: ${escapeHtml(modelsStr)}</span>`;
      }
    } catch (err) {
      if (resBox) {
        resBox.classList.remove("hidden", "is-ok");
        resBox.classList.add("is-err");
        resBox.textContent = `⚠️ Błąd testu: ${err?.message || "nieznany błąd"}`;
      }
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  });

  document.getElementById("settings-categories-list")?.addEventListener("change", (e) => {
    const cb = e.target.closest("[data-cat-action='toggle-recipes']");
    if (!cb) return;
    const key = cb.dataset.catKey;
    state.categoryRecipeFlags[key] = cb.checked;
    const custom = state.customCategories.find((c) => c.key === key);
    if (custom) custom.includeInRecipes = cb.checked;
    saveState();
    populateCategorySelects();
    renderAll();
    showToast(cb.checked ? `„${key}” wlicza się do przepisów i AI` : `„${key}” wykluczone z przepisów i AI`);
  });

  document.getElementById("settings-categories-list")?.addEventListener("click", async (e) => {
    const editBtn = e.target.closest("[data-cat-action='edit']");
    if (editBtn) {
      openEntityEditModal("pantry-cat", editBtn.dataset.catKey);
      return;
    }
    const btn = e.target.closest("[data-cat-action='delete']");
    if (!btn) return;
    const key = btn.dataset.catKey;
    if (key === "Inne") return;
    const catObj = getAllCategories().find((c) => c.key === key);
    const disp = catObj?.label || key;
    if (!(await askConfirm(`Usunąć kategorię „${disp}”? Produkty z tej kategorii trafią do „Inne”.`))) return;
    if (catObj?.builtIn) {
      if (!state.categoryOverrides || typeof state.categoryOverrides !== "object") state.categoryOverrides = {};
      state.categoryOverrides[key] = { ...(state.categoryOverrides[key] || {}), deleted: true };
    } else {
      state.customCategories = state.customCategories.filter((c) => c.key !== key);
    }
    delete state.categoryRecipeFlags[key];
    if (state.categoryMemory && typeof state.categoryMemory === "object") {
      Object.keys(state.categoryMemory).forEach((mk) => {
        if (state.categoryMemory[mk] === key) delete state.categoryMemory[mk];
      });
    }
    state.products.forEach((p) => {
      if (p.category === key) p.category = "Inne";
    });
    state.shoppingList.forEach((i) => {
      if (i.category === key) i.category = "Inne";
    });
    state.recipes.forEach((r) => {
      (r.ingredients || []).forEach((ing) => {
        if (ing.category === key) ing.category = "Inne";
      });
    });
    saveState();
    populateCategorySelects();
    renderCategoriesSettings();
    renderAll();
    showToast(`Usunięto kategorię „${disp}”`);
  });

  document.getElementById("form-add-category")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nameInput = document.getElementById("new-cat-name");
    const iconInput = document.getElementById("new-cat-icon");
    const recCb = document.getElementById("new-cat-recipes");
    const key = (nameInput?.value || "").trim();
    if (!key) return;
    if (getAllCategories().some((c) => normSimple(c.key) === normSimple(key))) {
      showToast("Taka kategoria już istnieje");
      return;
    }
    const includeInRecipes = Boolean(recCb?.checked);
    const icon = (iconInput?.value || "").trim() || (includeInRecipes ? "🍽️" : "🧴");
    const builtInMatch = CATEGORY_ORDER.find((c) => normSimple(c) === normSimple(key));
    if (builtInMatch) {
      if (!state.categoryOverrides || typeof state.categoryOverrides !== "object") {
        state.categoryOverrides = {};
      }
      state.categoryOverrides[builtInMatch] = {
        ...(state.categoryOverrides[builtInMatch] || {}),
        icon,
        deleted: false
      };
      state.categoryRecipeFlags[builtInMatch] = includeInRecipes;
    } else {
      state.customCategories.push({ key, icon, includeInRecipes });
      state.categoryRecipeFlags[key] = includeInRecipes;
    }
    nameInput.value = "";
    if (iconInput) iconInput.value = "";
    saveState();
    populateCategorySelects();
    renderCategoriesSettings();
    renderAll();
    showToast(`Dodano kategorię: ${icon} ${key}`);
  });

  document.getElementById("form-add-staple")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("new-staple-name");
    const val = (input?.value || "").trim();
    if (!val) return;
    if (!Array.isArray(state.pantryStaples)) state.pantryStaples = [...DEFAULT_PANTRY_STAPLES];
    if (!state.pantryStaples.some((s) => normSimple(s) === normSimple(val))) {
      state.pantryStaples.push(val);
      saveState();
      renderStaplesSettings();
      renderAll();
      showToast(`Dodano „${val}” do Bazy kuchennej`);
    }
    input.value = "";
  });

  document.getElementById("pantry-staples-list")?.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-staple-edit]");
    if (editBtn) {
      openEntityEditModal("staple", editBtn.dataset.stapleEdit);
      return;
    }
    const btn = e.target.closest("[data-staple-remove]");
    if (!btn) return;
    const val = btn.dataset.stapleRemove;
    state.pantryStaples = getPantryStaples().filter((s) => s !== val);
    saveState();
    renderStaplesSettings();
    renderAll();
  });

  document.getElementById("form-add-equipment")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const iconInput = document.getElementById("new-eq-icon");
    const nameInput = document.getElementById("new-eq-name");
    const name = (nameInput?.value || "").trim();
    if (!name) return;
    if (!Array.isArray(state.kitchenEquipment)) {
      state.kitchenEquipment = getKitchenEquipment();
    }
    if (state.kitchenEquipment.some((eq) => normSimple(eq.name) === normSimple(name))) {
      showToast(`Sprzęt „${name}” jest już na liście`);
      return;
    }
    const icon = (iconInput?.value || "").trim() || guessEquipmentIcon(name);
    state.kitchenEquipment.push({ id: uid("eq"), name, icon });
    if (nameInput) nameInput.value = "";
    if (iconInput) iconInput.value = "";
    saveState();
    renderEquipmentSettings();
    renderAiEquipmentStyleChips();
    renderDecideMeal();
    showToast(`🍳 Dodano sprzęt: ${icon} ${name}`);
  });

  document.getElementById("kitchen-equipment-list")?.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-eq-edit]");
    if (editBtn) {
      openEntityEditModal("equipment", editBtn.dataset.eqEdit);
      return;
    }
    const rmBtn = e.target.closest("[data-eq-remove]");
    if (!rmBtn) return;
    const id = rmBtn.dataset.eqRemove;
    if (!Array.isArray(state.kitchenEquipment)) state.kitchenEquipment = getKitchenEquipment();
    const removed = state.kitchenEquipment.find((eq) => eq.id === id);
    state.kitchenEquipment = state.kitchenEquipment.filter((eq) => eq.id !== id);
    saveState();
    renderEquipmentSettings();
    renderAiEquipmentStyleChips();
    renderDecideMeal();
    if (removed) showToast(`Usunięto sprzęt „${removed.name}”`);
  });

  document.getElementById("form-gemini-key").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = document.getElementById("input-gemini-key").value.trim();
    if (val) {
      localStorage.setItem(GEMINI_KEY_STORAGE, val);
      showToast("Zapisano klucz Gemini API");
    } else {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
      showToast("Usunięto klucz Gemini API");
    }
    renderGeminiKeyStatus();
  });

  document.getElementById("new-member-age")?.addEventListener("input", (e) => {
    const val = e.target.value.trim();
    const ketoCb = document.getElementById("new-member-keto");
    if (!ketoCb) return;
    if (val !== "" && Number(val) < 18) {
      ketoCb.checked = false;
      ketoCb.disabled = true;
    } else {
      ketoCb.disabled = false;
    }
  });

  document.getElementById("form-add-member").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("new-member-name");
    const ageInput = document.getElementById("new-member-age");
    const ketoCb = document.getElementById("new-member-keto");
    const name = input.value.trim();
    if (!name) return;
    const ageRaw = ageInput ? ageInput.value.trim() : "";
    const age = ageRaw !== "" && !Number.isNaN(Number(ageRaw)) ? Math.max(0, Math.round(Number(ageRaw))) : null;
    const isChild = age !== null && age < 18;
    const diet = !isChild && ketoCb?.checked ? "keto" : "standard";
    state.familyMembers.push({ id: uid("m"), name, age, diet });
    input.value = "";
    if (ageInput) ageInput.value = "";
    if (ketoCb) {
      ketoCb.checked = false;
      ketoCb.disabled = false;
    }
    saveState();
    renderFamilySettings();
    renderRecipes();
    showToast(`Dodano domownika: ${name}`);
  });

  document.getElementById("family-members-list").addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-action='edit-member']");
    if (editBtn) {
      openEntityEditModal("member", editBtn.dataset.id);
      return;
    }
    const toggleBtn = e.target.closest("[data-action='toggle-member-keto']");
    if (toggleBtn) {
      const m = state.familyMembers.find((fm) => fm.id === toggleBtn.dataset.id);
      if (m && !isChildMember(m)) {
        m.diet = m.diet === "keto" ? "standard" : "keto";
        saveState();
        renderFamilySettings();
        renderRecipes();
      }
      return;
    }
    const btn = e.target.closest("[data-action='remove-member']");
    if (!btn) return;
    const id = btn.dataset.id;
    state.familyMembers = state.familyMembers.filter((m) => m.id !== id);
    if (memberFilter === id) memberFilter = "all";
    saveState();
    renderFamilySettings();
    renderRecipes();
  });

  document.getElementById("btn-export-json").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spizarnia-kopia-${getDateStrWithOffset(0)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("input-import-json").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!Array.isArray(parsed.products) || !Array.isArray(parsed.recipes) || !Array.isArray(parsed.shoppingList)) {
          throw new Error("Invalid format");
        }
        if (!Array.isArray(parsed.familyMembers)) {
          parsed.familyMembers = createSeedState().familyMembers;
        }
        if (!Array.isArray(parsed.mealPlan)) {
          parsed.mealPlan = [];
        }
        state = normalizeState(parsed);
        selectedRecipeId = window.innerWidth > 900 ? state.recipes[0]?.id || null : null;
        activeCookbookCategory = null;
        if (activeShoppingListId !== "all" && !state.shoppingLists.some((l) => l.id === activeShoppingListId)) {
          activeShoppingListId = state.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;
        }
        saveState();
        populateCategorySelects();
        closeModal("modal-settings");
        renderAll();
        showToast("Wczytano kopię zapasową");
      } catch {
        showToast("Nieprawidłowy plik kopii");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  });

  document.getElementById("btn-clear-all")?.addEventListener("click", async () => {
    if (!(await askConfirm("Czy na pewno wyczyścić wszystkie produkty, przepisy, domowników i listę zakupów?"))) {
      return;
    }
    state = createEmptyState();
    selectedRecipeId = null;
    activeCookbookCategory = null;
    activeShoppingListId = state.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;
    saveState();
    populateCategorySelects();
    closeModal("modal-settings");
    renderAll();
    showToast("Wyczyszczono wszystkie dane");
  });

  document.getElementById("btn-reset-demo").addEventListener("click", async () => {
    if (!(await askConfirm("Czy na pewno wczytać przykładowe dane? Obecne produkty, przepisy i zakupy zostaną zastąpione."))) {
      return;
    }
    state = createSeedState();
    selectedRecipeId = null;
    activeCookbookCategory = null;
    activeShoppingListId = state.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;
    saveState();
    populateCategorySelects();
    closeModal("modal-settings");
    renderAll();
    showToast("Wczytano przykładowe dane");
  });

  // Cloud Sync UI
  function updateCloudUI({ status, user, lastSyncAt, extra }) {
    const dot = document.getElementById("cloud-dot");
    const label = document.getElementById("cloud-btn-label");
    const authView = document.getElementById("cloud-auth-view");
    const accountView = document.getElementById("cloud-account-view");
    const emailEl = document.getElementById("cloud-user-email");
    const detailEl = document.getElementById("cloud-sync-detail");

    if (!user) {
      if (dot) dot.className = "cloud-dot hidden";
      if (label) label.textContent = "☁️ Chmura";
      if (authView) authView.classList.remove("hidden");
      if (accountView) accountView.classList.add("hidden");
      return;
    }

    if (authView) authView.classList.add("hidden");
    if (accountView) accountView.classList.remove("hidden");
    if (emailEl) emailEl.textContent = user.email || "Zalogowano";

    if (dot) {
      dot.className = `cloud-dot ${status === "synced" ? "" : status}`;
    }

    const timeStr = lastSyncAt
      ? lastSyncAt.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })
      : "";

    if (status === "syncing") {
      if (label) label.textContent = "☁️ ...";
      if (detailEl) detailEl.textContent = "Synchronizacja z chmurą...";
    } else if (status === "offline") {
      if (label) label.textContent = "☁️ Offline";
      if (detailEl) detailEl.textContent = "Brak sieci — zmiany wyślą się po powrocie internetu";
    } else if (status === "error") {
      if (label) label.textContent = "☁️ Błąd";
      if (detailEl) detailEl.textContent = extra || "Błąd synchronizacji — spróbuj ponownie";
    } else {
      if (label) label.textContent = "☁️ Sync";
      if (detailEl) detailEl.textContent = timeStr ? `Zsynchronizowano (${timeStr})` : "Zsynchronizowano";
    }
  }

  function setCloudAuthMessage(text, cls = "") {
    const el = document.getElementById("cloud-auth-msg");
    if (!el) return;
    if (!text) {
      el.classList.add("hidden");
      el.textContent = "";
      return;
    }
    el.className = `cloud-msg ${cls}`;
    el.textContent = text;
  }

  document.getElementById("btn-cloud")?.addEventListener("click", () => {
    setCloudAuthMessage("");
    if (window.SpizarniaCloud) {
      updateCloudUI(window.SpizarniaCloud.getStatus());
    }
    openModal("modal-cloud");
  });

  document.getElementById("form-cloud-login")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("cloud-email").value.trim();
    const password = document.getElementById("cloud-password").value;
    const btn = document.getElementById("btn-cloud-signin");
    btn.disabled = true;
    setCloudAuthMessage("Logowanie...");
    try {
      await window.SpizarniaCloud.signIn(email, password);
      setCloudAuthMessage("");
      closeModal("modal-cloud");
      showToast("☁️ Zalogowano i zsynchronizowano z chmurą");
    } catch (err) {
      setCloudAuthMessage(err.message || "Nie udało się zalogować", "err");
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("btn-cloud-signup")?.addEventListener("click", async () => {
    const email = document.getElementById("cloud-email").value.trim();
    const password = document.getElementById("cloud-password").value;
    if (!email || password.length < 6) {
      setCloudAuthMessage("Podaj poprawny e-mail i hasło (min. 6 znaków)", "err");
      return;
    }
    const btn = document.getElementById("btn-cloud-signup");
    btn.disabled = true;
    setCloudAuthMessage("Tworzenie konta...");
    try {
      const res = await window.SpizarniaCloud.signUp(email, password);
      if (res.needsEmailConfirm) {
        setCloudAuthMessage(
          "Wysłano link potwierdzający na Twój e-mail. Kliknij go w skrzynce, a potem zaloguj się tutaj.",
          "ok"
        );
      } else {
        setCloudAuthMessage("");
        closeModal("modal-cloud");
        showToast("☁️ Konto utworzone i zsynchronizowane!");
      }
    } catch (err) {
      setCloudAuthMessage(err.message || "Nie udało się założyć konta", "err");
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("btn-cloud-sync-now")?.addEventListener("click", async () => {
    const res = await window.SpizarniaCloud.pushStateNow();
    if (res?.status === "synced") {
      showToast("☁️ Zsynchronizowano z chmurą");
    } else if (res?.status === "offline") {
      showToast("📡 Brak sieci — zmiany zapisane lokalnie, wyślą się po powrocie online");
    } else if (res?.status === "error") {
      showToast(`⚠️ Błąd synchronizacji: ${res.message || "spróbuj ponownie"}`);
    }
  });

  document.getElementById("btn-cloud-logout")?.addEventListener("click", async () => {
    await window.SpizarniaCloud.signOut();
    closeModal("modal-cloud");
    showToast("Wylogowano z chmury (dane zostają lokalnie)");
  });

  if (window.SpizarniaCloud) {
    window.SpizarniaCloud.init({
      getState: () => state,
      applyRemoteState: (remote) => {
        state = normalizeState({
          products: Array.isArray(remote.products) ? remote.products : [],
          recipes: Array.isArray(remote.recipes) ? remote.recipes : [],
          shoppingList: Array.isArray(remote.shoppingList) ? remote.shoppingList : [],
          shoppingLists: Array.isArray(remote.shoppingLists) ? remote.shoppingLists : [{ ...DEFAULT_SHOPPING_LIST }],
          familyMembers: Array.isArray(remote.familyMembers)
            ? remote.familyMembers
            : createSeedState().familyMembers,
          mealPlan: Array.isArray(remote.mealPlan) ? remote.mealPlan : [],
          categoryMemory: remote.categoryMemory && typeof remote.categoryMemory === "object" ? remote.categoryMemory : {},
          customCategories: Array.isArray(remote.customCategories) ? remote.customCategories : [],
          categoryRecipeFlags:
            remote.categoryRecipeFlags && typeof remote.categoryRecipeFlags === "object"
              ? remote.categoryRecipeFlags
              : undefined,
          customRecipeCategories: Array.isArray(remote.customRecipeCategories) ? remote.customRecipeCategories : [],
          pantryStaples: Array.isArray(remote.pantryStaples) ? remote.pantryStaples : undefined,
          shelves: Array.isArray(remote.shelves) ? remote.shelves : [],
          kitchenCabinets: Array.isArray(remote.kitchenCabinets) ? remote.kitchenCabinets : [],
          zoneSectionOverrides:
            remote.zoneSectionOverrides && typeof remote.zoneSectionOverrides === "object"
              ? remote.zoneSectionOverrides
              : {},
          zoneSectionOrders:
            remote.zoneSectionOrders && typeof remote.zoneSectionOrders === "object"
              ? remote.zoneSectionOrders
              : {},
          customSpiceGroups: Array.isArray(remote.customSpiceGroups) ? remote.customSpiceGroups : [],
          spiceGroupOverrides:
            remote.spiceGroupOverrides && typeof remote.spiceGroupOverrides === "object"
              ? remote.spiceGroupOverrides
              : {},
          spiceGroupOrder: Array.isArray(remote.spiceGroupOrder) ? remote.spiceGroupOrder : [],
          categoryOverrides:
            remote.categoryOverrides && typeof remote.categoryOverrides === "object"
              ? remote.categoryOverrides
              : {},
          recipeCategoryOverrides:
            remote.recipeCategoryOverrides && typeof remote.recipeCategoryOverrides === "object"
              ? remote.recipeCategoryOverrides
              : {},
          pantryCategoryOrder: Array.isArray(remote.pantryCategoryOrder) ? remote.pantryCategoryOrder : [],
          shoppingCategoryOrders:
            remote.shoppingCategoryOrders && typeof remote.shoppingCategoryOrders === "object"
              ? remote.shoppingCategoryOrders
              : {},
          shoppingHistory: Array.isArray(remote.shoppingHistory) ? remote.shoppingHistory : [],
          kitchenEquipment: Array.isArray(remote.kitchenEquipment) ? remote.kitchenEquipment : undefined,
          recipeRules:
            remote.recipeRules && typeof remote.recipeRules === "object"
              ? remote.recipeRules
              : undefined,
          bathroomMedicineMigratedV1: Boolean(remote.bathroomMedicineMigratedV1)
        });
        if (selectedRecipeId && !state.recipes.some((r) => r.id === selectedRecipeId)) {
          selectedRecipeId = null;
        }
        if (activeShoppingListId !== "all" && !state.shoppingLists.some((l) => l.id === activeShoppingListId)) {
          activeShoppingListId = state.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;
        }
        saveState(true);
        populateCategorySelects();
        renderAll();
      },
      onStatusChange: updateCloudUI,
      onImagesResolved: () => {
        if (activeTab === "pantry") renderPantry();
        else if (activeTab === "recipes") renderRecipes();
        else if (activeTab === "shopping") renderShopping();
      },
      showToast
    });
  }

  // =========================================================================
  // Conversational AI Assistant (✨ Asystent AI) with Memory, Filters, Voice & Actions
  // =========================================================================
  let aiChatHistory = []; // [{ id, role: "user"|"assistant", text, recipe?, targetExistingRecipeId?, plan?, audit?, proposedActions?, filterSnapshot?, loading? }]
  let rejectedAiRecipeNames = [];
  let aiFilterMealCat = "any";
  let aiFilterVibeId = "";
  let aiFilterMaxTime = "";
  let aiFilterSource = "home";
  let aiFilterStyle = "";
  const aiSelectedPriorityIngs = new Set();

  const RECENT_AI_SUGGESTIONS_TTL_MS = 36 * 60 * 60 * 1000;
  const RECENT_AI_SUGGESTIONS_MAX = 28;

  function loadPersistedAiSuggestedEntries() {
    try {
      const raw = localStorage.getItem(AI_RECENT_SUGGESTIONS_STORAGE);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const now = Date.now();
      return parsed.filter(
        (it) =>
          it &&
          typeof it.title === "string" &&
          it.title.trim() &&
          typeof it.ts === "number" &&
          now - it.ts <= RECENT_AI_SUGGESTIONS_TTL_MS
      );
    } catch {
      return [];
    }
  }

  function rememberAiSuggestedNames(names = []) {
    const incoming = (Array.isArray(names) ? names : [names])
      .map((n) => String(n || "").trim())
      .filter(Boolean);
    if (incoming.length === 0) return;
    const now = Date.now();
    const existing = loadPersistedAiSuggestedEntries();
    const byKey = new Map();
    existing.forEach((it) => {
      const k = normSimple(it.title);
      if (k) byKey.set(k, it);
    });
    incoming.forEach((title) => {
      const k = normSimple(title);
      if (k) byKey.set(k, { title, ts: now });
    });
    const trimmed = [...byKey.values()]
      .sort((a, b) => a.ts - b.ts)
      .slice(-RECENT_AI_SUGGESTIONS_MAX);
    try {
      localStorage.setItem(AI_RECENT_SUGGESTIONS_STORAGE, JSON.stringify(trimmed));
    } catch {
      // ignore storage quota errors
    }
  }

  function getCombinedRejectedAiNames(sessionList = []) {
    const seen = new Set();
    const out = [];
    const add = (raw) => {
      const clean = String(raw || "").trim();
      const k = normSimple(clean);
      if (!clean || !k || seen.has(k)) return;
      seen.add(k);
      out.push(clean);
    };
    loadPersistedAiSuggestedEntries().forEach((it) => add(it.title));
    (Array.isArray(sessionList) ? sessionList : []).forEach(add);
    return out;
  }

  function captureCurrentAiBuilderSnapshot() {
    const craving = (document.getElementById("ai-builder-craving")?.value || "").trim();
    const prioList = [...aiSelectedPriorityIngs];
    const slotKey = getAiBuilderSlotForCat(aiFilterMealCat);
    const vibeMeta = slotKey ? getVibeMetaForSlot(slotKey, aiFilterVibeId) : null;
    const effectiveMealCat = vibeMeta?.overrideCategory || aiFilterMealCat;
    return {
      mealSlot: slotKey,
      mealCategory: effectiveMealCat,
      vibeLabel: vibeMeta?.label || "",
      vibePrompt: vibeMeta?.prompt || "",
      maxTime: aiFilterMaxTime,
      styleHint: aiFilterStyle,
      ingredientSource: aiFilterSource,
      mustUseIngredients: prioList,
      customCraving: craving
    };
  }

  function buildActiveAiBuilderFiltersSummary() {
    const snap = captureCurrentAiBuilderSnapshot();
    const lines = [];
    if (snap.mealCategory && snap.mealCategory !== "any") {
      lines.push(`- Wybrana pora / kategoria posiłku: ${snap.mealCategory}`);
    }
    if (snap.vibePrompt) {
      lines.push(`- Wybrany klimat posiłku: ${snap.vibePrompt}`);
    }
    if (snap.maxTime) {
      lines.push(`- Maksymalny czas przygotowania: do ${snap.maxTime} minut`);
    }
    if (snap.styleHint) {
      lines.push(`- Sprzęt / styl przygotowania: ${snap.styleHint}`);
    }
    if (snap.mustUseIngredients.length > 0) {
      lines.push(`- Składniki zaznaczone do priorytetowego zużycia: ${snap.mustUseIngredients.join(", ")}`);
    }
    if (snap.customCraving) {
      lines.push(`- Dodatkowa zachcianka wpisana w filtrach: ${snap.customCraving}`);
    }
    return lines.join("\n");
  }

  function getAiBuilderSlotForCat(catKey) {
    if (catKey === "Śniadania") return "sniadanie";
    if (catKey === "Obiady") return "obiad";
    if (catKey === "Kolacje") return "kolacja";
    if (catKey === "Przekąski") return "przekaska";
    return "";
  }

  function renderAiBuilderVibeRow() {
    const row = document.getElementById("ai-builder-vibe-row");
    const box = document.getElementById("ai-filter-vibe");
    if (!row || !box) return;
    const slotKey = getAiBuilderSlotForCat(aiFilterMealCat);
    const vibes = slotKey ? MEAL_SLOT_VIBES[slotKey] || [] : [];
    if (vibes.length === 0) {
      aiFilterVibeId = "";
      row.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    if (!vibes.some((v) => v.id === aiFilterVibeId)) {
      aiFilterVibeId = "";
    }
    row.classList.remove("hidden");
    box.innerHTML = vibes
      .map(
        (v) =>
          `<button type="button" class="chip ${aiFilterVibeId === v.id ? "active" : ""}" data-ai-vibe="${escapeHtml(v.id)}">${escapeHtml(v.label)}</button>`
      )
      .join("");
  }

  function populateAiDietTargetSelect() {
    const sel = document.getElementById("ai-diet-target");
    if (!sel) return;
    const prev = sel.value || memberFilter || "all";
    sel.innerHTML = [
      `<option value="all">🎲 Mieszane do wyboru (klasyczne + Keto)</option>`,
      `<option value="diet_standard">🍽️ Zwykłe / Klasyczne (bez Keto)</option>`,
      `<option value="diet_keto">🥑 Tylko Keto (wyłącznie dania Keto)</option>`,
      `<option value="diet_shared">🤝 Wspólny posiłek (baza Keto + dodatek dla reszty)</option>`,
      ...(state.familyMembers || []).map((m) => {
        const icon = isChildMember(m) ? "👶" : "👤";
        const ketoLbl = !isChildMember(m) && m.diet === "keto" ? "🥑 tylko Keto" : "🍽️ zwykłe / wszystko";
        return `<option value="${m.id}">${icon} ${escapeHtml(m.name)} (${ketoLbl})</option>`;
      })
    ].join("");
    if (Array.from(sel.options).some((o) => o.value === prev)) {
      sel.value = prev;
    }
  }

  function getAiAudienceInstruction(explicitTarget = null, { mode = "ideas", selectedIdea = null } = {}) {
    const target = explicitTarget || document.getElementById("ai-diet-target")?.value || memberFilter || "all";
    if (target === "diet_keto") {
      return "TRYB DIETY — WYŁĄCZNIE KETO: Proponuj wyłącznie dania w 100% KETO (niskowęglowodanowe, poniżej 10–12 g węglowodanów netto na porcję, BEZ cukru, tradycyjnej mąki pszennej, zwykłego chleba, ryżu, ziemniaków i tradycyjnego makaronu; isKeto: true).";
    }
    if (target === "diet_standard") {
      return "TRYB DIETY — WYŁĄCZNIE ZWYKŁE / KLASYCZNE JEDZENIE (BEZ KETO!): Proponuj normalne, pełnowartościowe, apetyczne domowe posiłki (śmiało używaj pieczywa, makaronu, ryżu, kaszy, ziemniaków, płatków owsianych, mąki, owoców itp. stosownie do pory dnia). NIE stosuj diety Keto, NIE używaj keto-zamienników i NIE obcinaj na siłę węglowodanów (ustaw isKeto: false dla dań tradycyjnych), nawet jeśli w sekcji RODZINA widnieje osoba z dietą Keto!";
    }
    if (target === "diet_shared") {
      return "TRYB DIETY — WSPÓLNY POSIŁEK (BAZA KETO + DODATEK): Zaproponuj danie bazowe w 100% KETO (tag 'keto', isKeto: true, <= 12 g węgli netto/porcję) ORAZ konkretny, prosty dodatek węglowodanowy (np. ryż, ziemniaki, makaron, pieczywo) w polu kidsSide/kidsSideNote dla osób nie-keto i dzieci.";
    }
    const member = (state.familyMembers || []).find((m) => m.id === target);
    if (member) {
      if (!isChildMember(member) && member.diet === "keto") {
        return `TRYB DIETY: Gotujemy wyłącznie dla ${member.name} (dieta KETO). Proponuj WYŁĄCZNIE dania KETO (niskowęglowodanowe, <= 10–12 g węgli netto/porcję).`;
      }
      return `TRYB DIETY: Gotujemy dla ${member.name} (je normalnie, BEZ diety Keto${isChildMember(member) ? " — dziecko" : ""}). Proponuj smaczne, klasyczne domowe posiłki dopasowane do pory dnia bez narzucania ograniczeń Keto i bez keto-zamienników!`;
    }
    if (mode === "expand" && selectedIdea && typeof selectedIdea.isKeto === "boolean") {
      return selectedIdea.isKeto
        ? "TRYB DIETY DLA WYBRANEGO POMYSŁU — KETO: Użytkowniczka wybrała z listy wariant KETO (isKeto: true) — rozpisz go w 100% jako danie Keto (tag 'keto', <= 10–12 g węgli netto/porcję)."
        : "TRYB DIETY DLA WYBRANEGO POMYSŁU — KLASYCZNY / ZWYKŁY (BEZ KETO): Użytkowniczka wybrała z listy klasyczne, normalne danie (isKeto: false) — rozpisz je normalnie z tradycyjnymi składnikami, BEZ przerabiania na Keto!";
    }
    if (mode === "modify") {
      return "TRYB DIETY PRZY MODYFIKACJI PRZEPISU: Zachowaj obecny charakter dietetyczny modyfikowanego przepisu (Klasyczny lub Keto), chyba że w PROŚBIE użytkowniczka wyraźnie prosi o zmianę stylu diety (np. przerobienie na Keto).";
    }
    if (mode === "single") {
      return "TRYB DIETY — SWOBODNY DOMOWY (BEZ NARZUCANIA KETO): Dopasuj przepis naturalnie do nazwy i charakteru dania (nie narzucaj restrykcji Keto z sekcji RODZINA ani keto-zamienników, chyba że nazwa dania wprost mówi o wersji Keto).";
    }
    if (mode === "menu") {
      return "TRYB DIETY — ZRÓŻNICOWANY DOMOWY JADŁOSPIS (BEZ NARZUCANIA KETO!): Ułóż naturalny, urozmaicony domowy jadłospis dopasowany do każdej pory dnia (normalne śniadania, obiady i kolacje — z pieczywem, kaszami, makaronem, owsianką, nabiałem, warzywami i mięsem/rybami; nie narzucaj restrykcji Keto z sekcji RODZINA, ustaw isKeto: true wyłącznie gdy danie naturalnie ma <= 12 g węgli netto).";
    }
    return "TRYB DIETY — MIESZANE DO WYBORU (NIE NARZUCAJ SAMEGO KETO!): Użytkowniczka chce mieć wybór między zwykłym jedzeniem a Keto. Gdy proponujesz 4 pomysły, podaj DOKŁADNIE 2 dania KLASYCZNE / ZWYKŁE (isKeto: false — normalne domowe jedzenie z pieczywem, makaronem, ryżem, kaszą, owsianką, ziemniakami czy owocami, BEZ keto-zamienników!) oraz 2 dania KETO / niskowęglowodanowe (isKeto: true, <= 12 g węgli netto/porcję). Nie rób wszystkich 4 propozycji w wersji Keto, nawet jeśli w sekcji RODZINA jest osoba na diecie Keto!";
  }

  function updateAiModalKeyBanner() {
    const hasKey = Boolean((localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim());
    document.getElementById("ai-key-warning")?.classList.toggle("hidden", hasKey);
    return hasKey;
  }

  function renderAiPriorityIngredientsBar() {
    const row = document.getElementById("ai-priority-ing-row");
    const box = document.getElementById("ai-filter-ings");
    if (!row || !box) return;

    const priorityProds = (state.products || [])
      .filter((p) => {
        if (!isCategoryIncludedInRecipes(p.category)) return false;
        if (p.mode === "status") return false;
        if (getTotalStock(p) <= 0) return false;
        return Boolean(p.isOpened || getExpiryStatus(p)?.urgent);
      })
      .slice(0, 10);

    if (priorityProds.length === 0) {
      row.classList.add("hidden");
      box.innerHTML = "";
      return;
    }

    row.classList.remove("hidden");
    box.innerHTML = priorityProds
      .map((p) => {
        const icon = p.isOpened ? "🔓" : "⏰";
        const active = aiSelectedPriorityIngs.has(p.name);
        return `<button type="button" class="chip ${active ? "active" : ""}" data-ai-prio-ing="${escapeHtml(p.name)}">${icon} ${escapeHtml(p.name)}</button>`;
      })
      .join("");
  }

  function syncAiToolsVisibility() {
    const hasMsgs = aiChatHistory.length > 0;
    document.getElementById("btn-ai-clear-chat")?.classList.toggle("hidden", !hasMsgs);
    document.getElementById("btn-ai-toggle-tools")?.classList.toggle("hidden", !hasMsgs);
  }

  let aiChatInFlight = false;

  function setAiControlsDisabled(disabled) {
    document
      .querySelectorAll(
        "#modal-ai-analyst .ai-action-card, #btn-ai-generate-filtered, #btn-ai-chat-send, #ai-chat-stream [data-ai-act='expand-idea'], #ai-chat-stream [data-ai-act='more-ideas'], #ai-chat-stream [data-ai-act='quick-followup'], #ai-chat-stream [data-ai-act='expand-plan-day'], #ai-chat-stream [data-ai-act='reject-rec'], #ai-chat-stream [data-ai-act='retry-turn']"
      )
      .forEach((b) => {
        b.disabled = disabled;
      });
  }

  function scrollAiChatToBottom() {
    requestAnimationFrame(() => {
      const area = document.getElementById("ai-scroll-area");
      if (area) area.scrollTop = area.scrollHeight;
    });
  }

  function evaluateIdeaPantryStatus(idea) {
    const keyIngs = Array.isArray(idea?.keyIngredients) ? idea.keyIngredients.filter(Boolean) : [];
    const aiMissing = Array.isArray(idea?.missingIngredients) ? idea.missingIngredients.filter(Boolean) : [];
    const ingChips = keyIngs.map((rawName) => {
      const name = String(rawName).trim();
      const matched = findMatchingProduct(name);
      const isStaple = Boolean(findMatchingStaple(name));
      let hasStock = false;
      let isOnlyFrozen = false;
      if (matched) {
        if (matched.mode === "status") {
          hasStock = matched.status !== "out" || (Number(matched.pantrySpareCount) || 0) > 0;
        } else {
          const total = getTotalStock(matched);
          hasStock = total > 0;
          const frozenAmt = Number(matched.stock?.zamrazarka) || 0;
          isOnlyFrozen = total > 0 && frozenAmt >= total - 0.0001;
        }
      } else if (isStaple) {
        hasStock = true;
      }
      return { name: matched ? matched.name : name, hasStock, isOnlyFrozen };
    });

    const missingSet = new Set();
    ingChips
      .filter((c) => !c.hasStock)
      .forEach((c) => missingSet.add(c.name));
    aiMissing.forEach((m) => {
      const mName = String(m).trim();
      if (!mName) return;
      const matched = findMatchingProduct(mName);
      const isStaple = Boolean(findMatchingStaple(mName));
      const hasStock = matched
        ? matched.mode === "status"
          ? matched.status !== "out" || (Number(matched.pantrySpareCount) || 0) > 0
          : getTotalStock(matched) > 0
        : isStaple;
      if (!hasStock) missingSet.add(mName);
    });

    return {
      ingChips,
      missingList: [...missingSet],
      missingCount: missingSet.size
    };
  }

  function renderAiIdeaCardHtml(idea, idx, { context = "chat", msgId = "" } = {}) {
    const status = evaluateIdeaPantryStatus(idea);
    const usesPriority = Array.isArray(idea?.usesPriority) ? idea.usesPriority.filter(Boolean) : [];
    const statusBadge =
      status.missingCount === 0
        ? `<span class="alert-pill ok">✅ Masz składniki</span>`
        : `<span class="alert-pill warn">🛒 Brakuje: ${status.missingCount}</span>`;

    const ingChipsHtml = status.ingChips
      .slice(0, 6)
      .map(
        (c) =>
          `<span class="ai-idea-ing-chip ${c.hasStock ? "has-stock" : "is-missing"}"${
            c.isOnlyFrozen ? ' title="Ten składnik jest obecnie w Zamrażarce"' : ""
          }>${c.hasStock ? (c.isOnlyFrozen ? "✓ 🧊" : "✓") : "+"} ${escapeHtml(c.name)}</span>`
      )
      .join("");

    const actionsHtml =
      context === "decide"
        ? `
          <button type="button" class="btn btn-sm btn-primary" data-decide-expand-idea="${idx}">👁️ Podgląd przepisu</button>
          <button type="button" class="btn btn-sm btn-secondary" data-decide-plan-idea="${idx}" data-offset="0">📅 Na dziś</button>
          <button type="button" class="btn btn-sm btn-ghost" data-decide-plan-idea="${idx}" data-offset="1">📅 Jutro</button>
        `
        : `
          <button type="button" class="btn btn-sm btn-primary" data-ai-act="expand-idea" data-msg-id="${escapeHtml(msgId)}" data-idea-idx="${idx}">📖 Rozpisz przepis</button>
          <button type="button" class="btn btn-sm btn-secondary" data-ai-act="plan-idea" data-msg-id="${escapeHtml(msgId)}" data-idea-idx="${idx}">📅 Do planu</button>
        `;

    return `
      <div class="ai-idea-card">
        <div class="ai-idea-head">
          <div class="ai-idea-title-wrap">
            <span class="ai-idea-num">${idx + 1}</span>
            <strong class="ai-idea-title">${escapeHtml(idea?.title || "Pomysł na posiłek")}</strong>
          </div>
          ${statusBadge}
        </div>
        <div class="ai-idea-meta">
          ${idea?.styleTag ? `<span class="ai-idea-style">${escapeHtml(idea.styleTag)}</span>` : ""}
          ${idea?.prepTime ? `<span class="tag-pill">⏱️ ${escapeHtml(String(idea.prepTime))} min</span>` : ""}
          ${
            idea?.isKeto
              ? `<span class="tag-pill tag-keto">🥑 Keto${idea.estimatedCarbs !== undefined && idea.estimatedCarbs !== null ? ` ~${formatNum(idea.estimatedCarbs)}g W` : ""}</span>`
              : `<span class="tag-pill tag-classic">🍽️ Klasyczne</span>`
          }
        </div>
        ${idea?.pitch ? `<p class="ai-idea-pitch">${escapeHtml(idea.pitch)}</p>` : ""}
        ${
          usesPriority.length > 0
            ? `<div class="ai-idea-priority">⏰ Zużywa: <strong>${escapeHtml(usesPriority.join(", "))}</strong></div>`
            : ""
        }
        ${ingChipsHtml ? `<div class="ai-idea-ings">${ingChipsHtml}</div>` : ""}
        ${
          status.missingList.length > 0
            ? `<div class="ai-idea-missing muted">🛒 Do dokupienia: ${escapeHtml(status.missingList.join(", "))}</div>`
            : ""
        }
        ${
          (() => {
            const isSharedMode =
              context === "decide"
                ? decideAudience === "diet_shared"
                : document.getElementById("ai-diet-target")?.value === "diet_shared";
            const cleanedSide = isSharedMode ? cleanClassicSideNote(idea?.kidsSideNote) : "";
            return cleanedSide
              ? `<div class="ai-idea-kids">🥖 Dodatek klasyczny: ${escapeHtml(cleanedSide)}</div>`
              : "";
          })()
        }
        <div class="ai-idea-actions">${actionsHtml}</div>
      </div>
    `;
  }

  function renderAiEmbeddedIdeasCard(msgId, ideas) {
    if (!Array.isArray(ideas) || ideas.length === 0) return "";
    return `
      <div class="ai-ideas-container">
        <div class="ai-ideas-grid">
          ${ideas.map((idea, idx) => renderAiIdeaCardHtml(idea, idx, { context: "chat", msgId })).join("")}
        </div>
        <div class="filter-chips rec-modify-chips" style="margin-top:8px;">
          <button type="button" class="chip" data-ai-act="more-ideas" data-msg-id="${escapeHtml(msgId)}">🔄 Inne 4 pomysły</button>
          <button type="button" class="chip" data-ai-act="quick-followup" data-prompt="Zaproponuj 4 inne pomysły WYŁĄCZNIE z tego co mam teraz w domu (zero dokupowania)">🏠 Tylko z tego co mam</button>
          <button type="button" class="chip" data-ai-act="quick-followup" data-prompt="Zaproponuj 4 inne, bardzo szybkie pomysły (maksymalnie 15-20 minut)">⚡ Szybsze (do 20 min)</button>
          <button type="button" class="chip" data-ai-act="quick-followup" data-prompt="Zaproponuj 4 inne pomysły — bardziej wyraziste, kremowe albo aromatyczne">🌶️ Bardziej wyraziste</button>
        </div>
      </div>
    `;
  }

  function renderAiEmbeddedRecipeCard(msgId, rec, targetExistingRecipeId = null) {
    const tempStored = buildStoredRecipeFromAiObject(rec);
    const evalRes = evaluateRecipe(tempStored);
    const carbsInfo = calculateRecipeCarbs(tempStored);
    const mac = normalizeMacrosObj(rec?.macrosPerPortion);
    const wVal = carbsInfo.hasAny ? carbsInfo.perPortion : mac?.netCarbs ?? null;

    const tagsHtml = (Array.isArray(rec?.tags) ? rec.tags : [])
      .map((t) => (TAG_META[t] ? `<span class="tag-pill ${TAG_META[t].cls}">${TAG_META[t].label}</span>` : ""))
      .join("");

    const macroChips = [];
    if (mac?.kcal !== null && mac?.kcal !== undefined) macroChips.push(`<span class="macro-chip">🔥 ${Math.round(mac.kcal)} kcal</span>`);
    if (mac?.protein !== null && mac?.protein !== undefined) macroChips.push(`<span class="macro-chip">🥩 B: ${formatNum(mac.protein)} g</span>`);
    if (mac?.fat !== null && mac?.fat !== undefined) macroChips.push(`<span class="macro-chip">🧈 T: ${formatNum(mac.fat)} g</span>`);
    if (wVal !== null) macroChips.push(`<span class="macro-chip carbs-highlight">🥑 W netto: ${formatNum(wVal)} g</span>`);

    const ingRowsHtml = evalRes.details
      .map((d) => {
        const isStatus = d.ing.mode === "status" || d.ing.unit === "status" || d.prod?.mode === "status";
        const cls = d.status === "out" ? "is-missing" : d.status === "warn" ? "is-warn" : "";
        const icon = d.status === "ok" ? "✅" : d.status === "warn" ? "⚠️" : "🛒";
        const qtyStr = isStatus ? "(przyprawa)" : `<strong>${formatNum(d.scaledAmount)} ${escapeHtml(d.ing.unit)}</strong>`;
        return `
          <div class="ai-ing-status-row ${cls}">
            <span>${icon} ${escapeHtml(d.displayName)} — ${qtyStr}</span>
            <span class="muted" style="font-size:0.77rem;">${escapeHtml(d.haveText)}</span>
          </div>
        `;
      })
      .join("");

    const stepsHtml = splitRecipeSteps(rec?.notes || "")
      .map((s, idx) => `<div><strong>${idx + 1}.</strong> ${escapeHtml(s)}</div>`)
      .join("");

    const existingTarget = targetExistingRecipeId
      ? state.recipes.find((r) => r.id === targetExistingRecipeId)
      : null;

    const saveButtonsHtml = existingTarget
      ? `
        <button type="button" class="btn btn-sm btn-primary" data-ai-act="save-rec-variant" data-msg-id="${msgId}">📑 Zapisz jako wariant</button>
        <button type="button" class="btn btn-sm btn-secondary" data-ai-act="save-rec-overwrite" data-msg-id="${msgId}">✏️ Nadpisz „${escapeHtml(
          existingTarget.name
        )}”</button>
      `
      : `
        <button type="button" class="btn btn-sm btn-primary" data-ai-act="save-rec-new" data-msg-id="${msgId}">💾 Zapisz przepis</button>
        <button type="button" class="btn btn-sm btn-secondary" data-ai-act="save-and-plan-rec" data-msg-id="${msgId}">📅 Zapisz i zaplanuj</button>
      `;

    return `
      <div class="ai-recipe-preview">
        <div>
          <div class="ai-report-row-top">
            <strong style="font-size:1rem;">${escapeHtml(rec?.name || "Propozycja przepisu")}</strong>
            <span class="alert-pill ${evalRes.missingCount === 0 ? "ok" : "warn"}">
              ${evalRes.missingCount === 0 ? "✅ Masz wszystko" : `🛒 Brakuje: ${evalRes.missingCount}`}
            </span>
          </div>
          <div class="muted" style="font-size:0.8rem; margin-top:2px;">
            🍽️ ${tempStored.portions} ${formatPortionWord(tempStored.portions)}${
              tempStored.prepTime ? ` · ⏱️ ${tempStored.prepTime} min` : ""
            } · 📂 ${escapeHtml(tempStored.mealCategory)}
          </div>
          ${rec?.whyItFits ? `<div style="font-size:0.81rem; color:var(--primary); margin-top:3px;">💡 ${escapeHtml(rec.whyItFits)}</div>` : ""}
          ${rec?.chefTip ? `<div class="ai-chef-tip" style="margin-top:6px;">👨‍🍳 <strong>Wskazówka:</strong> ${escapeHtml(rec.chefTip)}</div>` : ""}
          ${tagsHtml ? `<div class="tag-row" style="margin-top:6px;">${tagsHtml}</div>` : ""}
        </div>

        ${
          macroChips.length > 0
            ? `<div class="macro-pills-row"><span class="muted" style="font-size:0.76rem;">1 porcja:</span>${macroChips.join("")}</div>`
            : ""
        }

        ${
          cleanClassicSideNote(rec?.kidsSideNote) && document.getElementById("ai-diet-target")?.value === "diet_shared"
            ? `<div class="kids-side-saved">🥖 <strong>Dodatek klasyczny:</strong> ${escapeHtml(cleanClassicSideNote(rec.kidsSideNote))}</div>`
            : ""
        }

        <div class="ai-ing-list-live">${ingRowsHtml}</div>

        ${
          stepsHtml
            ? `<div class="recipe-notes" style="margin:0; display:flex; flex-direction:column; gap:4px; font-size:0.86rem;">${stepsHtml}</div>`
            : ""
        }

        <div class="filter-chips rec-modify-chips">
          <button type="button" class="chip" data-ai-act="quick-followup" data-prompt="Przerób ten przepis na ścisłą wersję Keto (poniżej 10g węglowodanów netto na porcję)">🥑 Na Keto</button>
          <button type="button" class="chip" data-ai-act="quick-followup" data-prompt="Zamień brakujące składniki na to, co aktualnie mam w spiżarni">🔄 Tylko z moich zapasów</button>
          <button type="button" class="chip" data-ai-act="quick-followup" data-prompt="Uprość i skróć czas przygotowania tego przepisu do 15-20 minut">⚡ Szybciej</button>
          <button type="button" class="chip" data-ai-act="quick-followup" data-prompt="Zwiększ ilość białka i obniż kalorie w tym przepisie">⚖️ Więcej białka</button>
        </div>

        <div class="ai-recipe-footer-actions">
          ${saveButtonsHtml}
          ${
            evalRes.missingCount > 0
              ? `<button type="button" class="btn btn-sm btn-secondary" data-ai-act="add-rec-missing" data-msg-id="${msgId}">🛒 Braki na zakupy (${evalRes.missingCount})</button>`
              : ""
          }
          <button type="button" class="btn btn-sm btn-ghost" data-ai-act="reject-rec" data-msg-id="${msgId}">🔄 Inny pomysł</button>
        </div>
      </div>
    `;
  }

  function renderAiEmbeddedPlanCard(msgId, plan) {
    const days = Array.isArray(plan?.days) ? plan.days : [];
    const seenMissing = new Set();
    const allMissing = [];
    days.forEach((d) => {
      (Array.isArray(d.missingIngredients) ? d.missingIngredients : []).forEach((m) => {
        const key = normSimple(m.name);
        if (key && !seenMissing.has(key)) {
          seenMissing.add(key);
          allMissing.push(m);
        }
      });
    });

    const daysHtml = days
      .map((d, dIdx) => {
        const expTag =
          Array.isArray(d.usesExpiring) && d.usesExpiring.length > 0
            ? `<div class="muted" style="font-size:0.77rem;">⏰ Zużywa: ${escapeHtml(d.usesExpiring.join(", "))}</div>`
            : "";
        const macrosTag = d.macrosSummary
          ? `<div class="muted" style="font-size:0.76rem;">🔥 ${escapeHtml(d.macrosSummary)}</div>`
          : "";
        const cleanedPlanSide = cleanClassicSideNote(d.kidsSide);
        const kidsHtml = cleanedPlanSide
          ? `<div style="font-size:0.81rem; color: var(--warn);">🥖 Dodatek klasyczny: ${escapeHtml(cleanedPlanSide)}</div>`
          : "";
        const prepHtml = d.prepNote
          ? `<div style="font-size:0.78rem; color: var(--primary);">🔔 ${escapeHtml(d.prepNote)}</div>`
          : "";
        const missStr =
          Array.isArray(d.missingIngredients) && d.missingIngredients.length > 0
            ? `<div class="muted" style="font-size:0.77rem;">🛒 Dokupić: ${d.missingIngredients
                .map((m) => `${escapeHtml(m.name)}${m.amount ? ` (${formatNum(m.amount)} ${escapeHtml(m.unit || "szt.")})` : ""}`)
                .join(", ")}</div>`
            : `<div style="font-size:0.77rem; color: var(--ok);">✅ Wszystko masz w domu</div>`;

        const slotId = normalizeMealSlot(d.slot, `${d.mealName || ""} ${plan?.summary || ""}`);
        const slotMeta = MEAL_SLOTS.find((ms) => ms.id === slotId) || MEAL_SLOTS[1];
        return `
          <div class="ai-day-card">
            <div class="ai-report-row-top">
              <strong>${escapeHtml(d.day || getPolishDayName(d.dateStr))} (${slotMeta.icon} ${escapeHtml(slotMeta.label)}): ${escapeHtml(d.mealName || "")}</strong>
              ${d.isKeto ? `<span class="tag-pill tag-keto">🥑 Keto</span>` : ""}
            </div>
            ${macrosTag}
            ${expTag}
            ${kidsHtml}
            ${prepHtml}
            ${missStr}
            <div class="ai-plan-card-actions">
              <button type="button" class="btn btn-sm btn-secondary" data-ai-act="expand-plan-day" data-meal="${escapeHtml(
                d.mealName || ""
              )}">📖 Rozwiń w pełny przepis</button>
              <button type="button" class="btn btn-sm btn-ghost" data-ai-act="save-plan-day" data-msg-id="${msgId}" data-day-idx="${dIdx}" ${d._savedToCalendar ? "disabled" : ""}>${d._savedToCalendar ? "✓ W kalendarzu" : "📅 Dodaj ten dzień"}</button>
            </div>
          </div>
        `;
      })
      .join("");

    return `
      <div class="ai-output-box" style="padding:10px;">
        <div class="ai-section-title">📅 Plan posiłków (zero marnowania)</div>
        ${daysHtml || `<div class="muted">Brak dni w planie.</div>`}
        <div class="ai-recipe-footer-actions" style="margin-top:6px;">
          ${
            days.length > 0
              ? `<button type="button" class="btn btn-sm btn-primary" data-ai-act="save-full-plan" data-msg-id="${msgId}" ${plan._savedFull ? "disabled" : ""}>${plan._savedFull ? "✓ Wstawiono do Kalendarza" : `📅 Wstaw cały plan do Kalendarza (${days.length} ${pluralizePl(days.length, "dzień", "dni", "dni")})`}</button>`
              : ""
          }
          ${
            allMissing.length > 0
              ? `<button type="button" class="btn btn-sm btn-secondary" data-ai-act="add-plan-missing" data-msg-id="${msgId}">🛒 Dodaj braki na zakupy (${allMissing.length})</button>`
              : ""
          }
        </div>
      </div>
    `;
  }

  function normalizeMealSlot(rawSlot, fallbackText = "", matchedRecipe = null) {
    const s = normSimple(rawSlot || "");
    if (s) {
      if (s === "sniadanie" || s.includes("sniad") || s.includes("breakfast")) return "sniadanie";
      if (s === "kolacja" || s.includes("kolac") || s.includes("supper")) return "kolacja";
      if (
        s === "przekaska" ||
        s.includes("przekas") ||
        s.includes("deser") ||
        s.includes("lunch") ||
        s.includes("snack")
      ) {
        return "przekaska";
      }
      if (s === "obiad" || s.includes("obiad") || s.includes("zup")) return "obiad";
    }
    if (matchedRecipe) {
      const mc = matchedRecipe.mealCategory || guessRecipeMealCategory(matchedRecipe);
      return inferSlotFromMealCategory(mc);
    }
    const hint = normSimple(fallbackText || "");
    if (hint) {
      if (hint.includes("sniad")) return "sniadanie";
      if (hint.includes("kolac")) return "kolacja";
      if (hint.includes("przekas") || hint.includes("lunchbox") || hint.includes("do pracy") || hint.includes("deser")) {
        return "przekaska";
      }
    }
    return "obiad";
  }

  function renderAiEmbeddedAuditCard(msgId, audit) {
    const urgent = Array.isArray(audit?.urgentExpiring) ? audit.urgentExpiring : [];
    const dupes = Array.isArray(audit?.shoppingDuplicates) ? audit.shoppingDuplicates : [];
    const restock = Array.isArray(audit?.restockSuggestions) ? audit.restockSuggestions : [];
    const zeroItems = findZeroProducts();

    const urgentHtml = urgent.length
      ? `<div class="ai-section-title">⏰ Zużyj w pierwszej kolejności</div>
         ${urgent
           .map(
             (u) => `
             <div class="ai-report-row warn">
               <div class="ai-report-row-top">
                 <strong>${escapeHtml(u.item)}</strong>
                 <button type="button" class="btn btn-sm btn-secondary" data-ai-act="quick-followup" data-prompt="${escapeHtml(
                   `Wymyśl szybki przepis wykorzystujący: ${u.item}`
                 )}">🍳 Przepis z tym</button>
               </div>
               <span class="muted">${escapeHtml(u.advice)}</span>
             </div>`
           )
           .join("")}`
      : "";

    const dupesHtml = dupes.length
      ? `<div class="ai-section-title">⚠️ Możliwe duble na liście zakupów</div>
         ${dupes
           .map(
             (d) =>
               `<div class="ai-report-row warn"><strong>${escapeHtml(d.item)}</strong><span class="muted">${escapeHtml(
                 d.reason
               )}</span></div>`
           )
           .join("")}`
      : "";

    const restockHtml = restock.length
      ? `<div class="ai-section-title">🛒 Warto uzupełnić</div>
         ${restock
           .map(
             (r, rIdx) => `
             <div class="ai-report-row">
               <div class="ai-report-row-top">
                 <strong>${escapeHtml(r.name)}</strong>
                 <button type="button" class="btn btn-sm btn-secondary" data-ai-act="add-single-shop" data-msg-id="${msgId}" data-restock-idx="${rIdx}" data-name="${escapeHtml(
                   r.name
                 )}" data-cat="${escapeHtml(r.category || "")}" ${r._addedToShop ? "disabled" : ""}>${r._addedToShop ? "✓ Dodano" : "+ Zakupy"}</button>
               </div>
               <span class="muted">${escapeHtml(r.reason)}</span>
             </div>`
           )
           .join("")}`
      : "";

    const zeroCleanupBanner =
      zeroItems.length > 0
        ? `
          <div class="ai-action-confirm-card">
            <span>🧹 W Spiżarni masz <strong>${zeroItems.length}</strong> ${pluralizePl(zeroItems.length, "pustą kartę", "puste karty", "pustych kart")} ze stanem 0 (np. po starych przepisach).</span>
            <button type="button" class="btn btn-sm btn-secondary" data-ai-act="open-zero-cleanup">Przejrzyj i wyczyść</button>
          </div>
        `
        : "";

    return `
      <div class="ai-output-box" style="padding:10px;">
        <div class="ai-section-title">📊 Raport spiżarni i zakupów</div>
        ${urgentHtml}
        ${dupesHtml}
        ${restockHtml}
        ${zeroCleanupBanner}
        ${!urgent.length && !dupes.length && !restock.length && !zeroItems.length ? `<div class="muted">Wszystko wygląda świetnie — brak pilnych uwag! ✅</div>` : ""}
      </div>
    `;
  }

  function renderAiProposedActions(msgId, actions) {
    if (!Array.isArray(actions) || actions.length === 0) return "";
    return actions
      .map((act, idx) => {
        const done = Boolean(act._executed);
        return `
          <div class="ai-action-confirm-card">
            <span>⚡ ${escapeHtml(act.label || "Proponowana akcja w aplikacji")}</span>
            <button
              type="button"
              class="btn btn-sm ${done ? "btn-secondary" : "btn-primary"}"
              data-ai-act="confirm-proposed"
              data-msg-id="${msgId}"
              data-act-idx="${idx}"
              ${done ? "disabled" : ""}
            >${done ? "✓ Wykonano" : "✅ Zatwierdź"}</button>
          </div>
        `;
      })
      .join("");
  }

  function renderAiChatStream() {
    const stream = document.getElementById("ai-chat-stream");
    if (!stream) return;
    syncAiToolsVisibility();

    if (aiChatHistory.length === 0) {
      stream.innerHTML = "";
      return;
    }

    stream.innerHTML = aiChatHistory
      .map((msg) => {
        if (msg.role === "user") {
          return `<div class="ai-msg-user">${escapeHtml(msg.text)}</div>`;
        }
        if (msg.loading) {
          return `
            <div class="ai-msg-bot">
              ${renderInlineAiLoaderHtml(msg.text || "Asystent AI analizuje Twoją spiżarnię...")}
            </div>
          `;
        }
        const textHtml = msg.text ? `<div class="ai-answer-text">${escapeHtml(msg.text)}</div>` : "";
        const retryHtml =
          msg.error && typeof msg.retryFn === "function"
            ? `<div class="ai-error-retry-actions"><button type="button" class="btn btn-sm btn-primary" data-ai-act="retry-turn" data-msg-id="${msg.id}">🔄 Spróbuj ponownie</button></div>`
            : "";
        const ideasHtml = Array.isArray(msg.ideas) && msg.ideas.length > 0 ? renderAiEmbeddedIdeasCard(msg.id, msg.ideas) : "";
        const recHtml = msg.recipe ? renderAiEmbeddedRecipeCard(msg.id, msg.recipe, msg.targetExistingRecipeId) : "";
        const planHtml = msg.plan ? renderAiEmbeddedPlanCard(msg.id, msg.plan) : "";
        const auditHtml = msg.audit ? renderAiEmbeddedAuditCard(msg.id, msg.audit) : "";
        const actionsHtml = renderAiProposedActions(msg.id, msg.proposedActions);
        return `
          <div class="ai-msg-bot" data-msg-id="${msg.id}">
            ${textHtml}
            ${retryHtml}
            ${ideasHtml}
            ${recHtml}
            ${planHtml}
            ${auditHtml}
            ${actionsHtml}
          </div>
        `;
      })
      .join("");
  }

  async function sendAiUserTurn(displayUserText, runnerFn) {
    if (aiChatInFlight) return;
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    if (!apiKey) {
      updateAiModalKeyBanner();
      showToast("Wpisz najpierw klucz Gemini API w ⚙️ Ustawieniach");
      return;
    }

    aiChatInFlight = true;
    const historySnapshot = aiChatHistory.filter((m) => !m.loading);
    const userMsg = { id: uid("aim"), role: "user", text: displayUserText };
    const botMsg = { id: uid("aim"), role: "assistant", text: "Asystent AI analizuje dane domu...", loading: true };
    aiChatHistory.push(userMsg, botMsg);

    // Auto-collapse tools panel so chat conversation is front and center
    document.getElementById("ai-tools-panel")?.classList.add("hidden");
    renderAiChatStream();
    scrollAiChatToBottom();
    setAiControlsDisabled(true);
    startBgAiJob("modal-ai-analyst", "Asystent AI analizuje...", "✨ Odpowiedź Asystenta AI gotowa — wróć");

    let aiOk = false;
    try {
      const payload = await runnerFn(apiKey, historySnapshot);
      botMsg.loading = false;
      botMsg.text = payload.reply || "";
      const rawIdeas = Array.isArray(payload?.ideas)
        ? payload.ideas
        : Array.isArray(payload?.ideas?.ideas)
          ? payload.ideas.ideas
          : [];
      const cleanIdeas = rawIdeas.filter((it) => it && typeof it === "object" && it.title);
      botMsg.ideas = cleanIdeas.length > 0 ? cleanIdeas : null;
      botMsg.fromBuilder = Boolean(payload?.fromBuilder);
      botMsg.filterSnapshot = payload?.filterSnapshot || null;
      const suggestedNow = [];
      if (botMsg.ideas) {
        botMsg.ideas.forEach((it) => {
          if (it?.title) {
            rejectedAiRecipeNames.push(it.title);
            suggestedNow.push(it.title);
          }
        });
      }
      if (payload?.recipe?.name) {
        rejectedAiRecipeNames.push(payload.recipe.name);
        suggestedNow.push(payload.recipe.name);
      }
      if (Array.isArray(payload?.plan?.days)) {
        payload.plan.days.forEach((d) => {
          if (d?.mealName) suggestedNow.push(d.mealName);
        });
      }
      if (suggestedNow.length > 0) {
        rememberAiSuggestedNames(suggestedNow);
      }
      botMsg.recipe = payload.recipe || null;
      botMsg.targetExistingRecipeId = payload.targetExistingRecipeId || null;
      botMsg.plan = payload.plan || null;
      botMsg.audit = payload.audit || null;
      botMsg.proposedActions = Array.isArray(payload.proposedActions) ? payload.proposedActions : [];
      aiOk = true;
    } catch (err) {
      botMsg.loading = false;
      botMsg.error = true;
      botMsg.retryFn = () => {
        aiChatHistory = aiChatHistory.filter((m) => m.id !== userMsg.id && m.id !== botMsg.id);
        sendAiUserTurn(displayUserText, runnerFn);
      };
      botMsg.text = `⚠️ ${err.message || "Nie udało się uzyskać odpowiedzi od Gemini AI."}`;
    } finally {
      aiChatInFlight = false;
      setAiControlsDisabled(false);
      renderAiChatStream();
      scrollAiChatToBottom();
      finishBgAiJob("modal-ai-analyst", aiOk);
    }
  }

  async function triggerAiFilteredRecipeGeneration() {
    const snap = captureCurrentAiBuilderSnapshot();

    const summaryParts = ["💡 4 pomysły"];
    if (snap.ingredientSource === "home") summaryParts.push("z tego co mam");
    else if (snap.ingredientSource === "free") summaryParts.push("pełna swoboda");
    else summaryParts.push("zapasy + małe zakupy");
    if (snap.mealCategory !== "any") summaryParts.push(snap.mealCategory);
    if (snap.vibeLabel) summaryParts.push(snap.vibeLabel);
    if (snap.maxTime) summaryParts.push(`do ${snap.maxTime} min`);
    if (snap.styleHint) summaryParts.push(snap.styleHint);
    if (snap.mustUseIngredients.length) summaryParts.push(`zużyj: ${snap.mustUseIngredients.join(", ")}`);
    if (snap.customCraving) summaryParts.push(`„${snap.customCraving}”`);

    await sendAiUserTurn(summaryParts.join(" · "), async (apiKey, prevHistory) => {
      const res = await callGeminiGenerateMealIdeas(apiKey, {
        audienceInstruction: getAiAudienceInstruction(null, { mode: "ideas" }),
        mealSlot: snap.mealSlot,
        mealCategory: snap.mealCategory,
        vibePrompt: snap.vibePrompt,
        maxTime: snap.maxTime,
        styleHint: snap.styleHint,
        ingredientSource: snap.ingredientSource,
        mustUseIngredients: snap.mustUseIngredients,
        customCraving: snap.customCraving,
        rejectedNames: getCombinedRejectedAiNames(rejectedAiRecipeNames),
        chatHistory: prevHistory
      });
      const ideas = Array.isArray(res?.ideas) ? res.ideas.filter((it) => it && it.title) : [];
      return {
        reply: res?.intro || "Oto 4 różnorodne pomysły — kliknij „📖 Rozpisz przepis” na tym, który najbardziej Ci pasuje, albo napisz, w którą stronę pójść:",
        ideas,
        fromBuilder: true,
        filterSnapshot: snap
      };
    });
  }

  function executeProposedAiAction(act) {
    if (!act || act._executed) return;

    if (act.type === "add_shopping") {
      const requestedListName = normSimple(act.listName || "");
      const foundList = requestedListName
        ? state.shoppingLists.find((l) => normSimple(l.name).includes(requestedListName))
        : null;
      const targetListId = foundList ? foundList.id : getTargetShoppingListId();
      let added = 0;
      (Array.isArray(act.items) ? act.items : []).forEach((it) => {
        const name = String(it?.name || "").trim();
        if (!name) return;
        const already = state.shoppingList.some(
          (s) => !s.checked && s.listId === targetListId && normSimple(s.name) === normSimple(name)
        );
        if (already) return;
        const matched = findMatchingProduct(name);
        const cat = migrateCategoryName(it.category || matched?.category || guessCategoryByName(name), name);
        state.shoppingList.unshift({
          id: uid("s"),
          productId: matched ? matched.id : null,
          name: matched ? matched.name : name,
          category: cat,
          listId: targetListId,
          amount: it.amount ? Number(it.amount) : null,
          unit: it.amount ? it.unit || matched?.unit || "szt." : null,
          source: "manual",
          sourceLabel: "✨ Asystent AI",
          checked: false,
          targetLocation: matched ? getPreferredLocation(matched) : getDefaultLocationForCategory(cat, name)
        });
        added++;
      });
      act._executed = true;
      saveState();
      renderAll();
      showToast(
        added > 0
          ? `🛒 Dopisano ${added} ${pluralizePl(added, "pozycję", "pozycje", "pozycji")} na zakupy`
          : "Te pozycje są już na liście zakupów"
      );
    } else if (act.type === "update_pantry") {
      const prod = findMatchingProduct(act.productName || "");
      if (!prod) {
        showToast(`Nie znaleziono w Spiżarni produktu „${act.productName || ""}”`);
        return;
      }
      const snapshot = JSON.parse(JSON.stringify(state.products));
      if (prod.mode === "status" && act.setStatus && ["ok", "low", "out"].includes(act.setStatus)) {
        prod.status = act.setStatus;
        prod.explicitOut = act.setStatus === "out";
      } else if (prod.mode === "quantity") {
        if (!prod.stock || typeof prod.stock !== "object") {
          prod.stock = createEmptyStock();
        }
        const loc =
          act.location && LOCATIONS.some((l) => l.id === act.location) ? act.location : getPreferredLocation(prod);
        if (act.setStock !== null && act.setStock !== undefined && act.setStock !== "" && !Number.isNaN(Number(act.setStock))) {
          prod.stock[loc] = Math.max(0, Number(Number(act.setStock).toFixed(2)));
        } else if (act.stockDelta !== null && act.stockDelta !== undefined && act.stockDelta !== "" && !Number.isNaN(Number(act.stockDelta))) {
          const delta = Number(act.stockDelta);
          if (delta < 0) {
            deductProductStockForCooking(prod, Math.abs(delta), act.unit || prod.unit);
          } else {
            const addInProd = convertForProduct(delta, act.unit || prod.unit, prod.unit, prod) ?? delta;
            prod.stock[loc] = Number(((Number(prod.stock?.[loc]) || 0) + addInProd).toFixed(2));
          }
        }
        if (act.setOpened === true) {
          prod.isOpened = true;
          prod.openedDate = getDateStrWithOffset(0);
          if (act.openedRemaining > 0) {
            prod.openedRemaining = Number(act.openedRemaining);
            prod.openedUnit = act.openedUnit || prod.packageUnit || prod.unit;
          } else if (act.openedFraction > 0) {
            prod.openedFraction = Number(act.openedFraction);
            const computed = computeOpenedFromFraction(prod.openedFraction, {
              unit: prod.unit,
              pkgAmt: prod.packageAmount,
              pkgUnit: prod.packageUnit,
              totalStock: getTotalStock(prod)
            });
            if (computed.rem !== "") {
              prod.openedRemaining = computed.rem;
              prod.openedUnit = computed.unit;
            }
          }
        } else if (act.setOpened === false) {
          prod.isOpened = false;
          delete prod.openedRemaining;
          delete prod.openedFraction;
          delete prod.openedUnit;
          delete prod.openedDate;
        }
      }
      act._executed = true;
      saveState();
      renderAll();
      showToast(`✅ Zaktualizowano w Spiżarni: ${prod.name}`, () => {
        state.products = snapshot;
        saveState();
        renderAll();
        showToast("Cofnięto zmianę w Spiżarni");
      });
    } else if (act.type === "add_calendar") {
      const dateStr =
        act.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(act.dateStr) ? act.dateStr : getDateStrWithOffset(0);
      const day = getPolishDayName(dateStr);
      const matchedRec = act.recipeId ? state.recipes.find((r) => r.id === act.recipeId) : null;
      const slot = normalizeMealSlot(act.slot, `${act.label || ""} ${act.title || ""}`, matchedRec);
      const slotMeta = MEAL_SLOTS.find((ms) => ms.id === slot) || MEAL_SLOTS[1];
      state.mealPlan.push({
        id: uid("mp"),
        recipeId: matchedRec ? matchedRec.id : null,
        customTitle: matchedRec ? "" : act.title || `${slotMeta.label} z AI`,
        dateStr,
        day,
        slot,
        memberName: "",
        prepNote: act.prepNote || ""
      });
      act._executed = true;
      saveState();
      renderAll();
      showToast(`📅 Dodano do Kalendarza (${day} — ${slotMeta.label})`, () => focusMealPlanBox(), "Zobacz plan");
    }
  }

  function renderAiEquipmentStyleChips() {
    const box = document.getElementById("ai-filter-style");
    if (!box) return;
    const eqList = getKitchenEquipment();
    const validStyles = new Set(["", ...eqList.map((eq) => `Danie z wykorzystaniem sprzętu: ${eq.name}`)]);
    if (!validStyles.has(aiFilterStyle)) aiFilterStyle = "";
    box.innerHTML = [
      `<button type="button" class="chip ${aiFilterStyle === "" ? "active" : ""}" data-ai-style="">Dowolny</button>`,
      ...eqList.map((eq) => {
        const val = `Danie z wykorzystaniem sprzętu: ${eq.name}`;
        return `<button type="button" class="chip ${aiFilterStyle === val ? "active" : ""}" data-ai-style="${escapeHtml(val)}">${escapeHtml(eq.icon)} ${escapeHtml(eq.name)}</button>`;
      })
    ].join("");
  }

  function openAiModal() {
    populateAiDietTargetSelect();
    updateAiModalKeyBanner();
    renderAiBuilderVibeRow();
    renderAiEquipmentStyleChips();
    renderAiPriorityIngredientsBar();
    if (aiChatHistory.length === 0) {
      document.getElementById("ai-tools-panel")?.classList.remove("hidden");
    }
    renderAiChatStream();
    openModal("modal-ai-analyst");
  }

  document.getElementById("btn-ai-analyst")?.addEventListener("click", () => {
    openAiModal();
  });

  // ============================================================================
  // Gotowy jadłospis (1 dzień / cały tydzień — Śniadanie, Obiad, Kolacja)
  // + Uniwersalny podgląd przepisu przed zapisem (#modal-ai-recipe-preview)
  // ============================================================================
  const MENU_AUDIENCE_STORAGE = "spizarnia_menu_audience_v1";
  let menuGenScope = "week";
  let menuGenSource = "mixed";
  let menuGenStyle = "surprise";
  let menuGenAudience = localStorage.getItem(MENU_AUDIENCE_STORAGE) || "all";
  let lastGeneratedMenu = null;
  let selectedMenuMealKeys = new Set();
  let addedSingleMenuMealKeys = new Set();

  function isValidAudienceValue(val) {
    if (!val) return false;
    if (["all", "diet_standard", "diet_keto", "diet_shared"].includes(val)) return true;
    return (state.familyMembers || []).some((m) => m.id === val);
  }

  function getMenuAudienceBadgeLabel(audVal = menuGenAudience) {
    if (audVal === "diet_keto") return "🥑 Tylko Keto";
    if (audVal === "diet_standard") return "🍽️ Zwykłe (bez Keto)";
    if (audVal === "diet_shared") return "🤝 Wspólny (Keto + dodatek)";
    const member = (state.familyMembers || []).find((m) => m.id === audVal);
    if (member) {
      return `${isChildMember(member) ? "👶" : member.diet === "keto" ? "🥑" : "👤"} ${member.name}`;
    }
    return "🍽️ Zróżnicowany";
  }

  function setMenuGenAudience(nextVal, { persist = true } = {}) {
    const clean = isValidAudienceValue(nextVal) ? nextVal : "all";
    menuGenAudience = clean;
    if (persist) {
      try {
        localStorage.setItem(MENU_AUDIENCE_STORAGE, clean);
      } catch {}
    }
    const audSel = document.getElementById("menu-audience-select");
    if (audSel) audSel.value = clean;
    document.querySelectorAll("#menu-audience-chips .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.menuAud === clean);
    });
    const collapsedSum = document.getElementById("menu-gen-collapsed-summary");
    if (collapsedSum) collapsedSum.textContent = buildMealMenuCollapsedSummary();
  }

  function renderMealMenuAudienceControls(preferredAudience = null) {
    if (preferredAudience && preferredAudience !== "all" && isValidAudienceValue(preferredAudience)) {
      menuGenAudience = preferredAudience;
      try {
        localStorage.setItem(MENU_AUDIENCE_STORAGE, menuGenAudience);
      } catch {}
    } else if (!isValidAudienceValue(menuGenAudience)) {
      menuGenAudience = "all";
    }

    const items = [
      { value: "all", pillLabel: "🍽️ Zróżnicowany", optLabel: "🍽️ Zróżnicowany domowy (bez narzucania Keto)" },
      { value: "diet_standard", pillLabel: "🍽️ Zwykłe (bez Keto)", optLabel: "🍽️ Wyłącznie klasyczne (bez Keto)" },
      { value: "diet_keto", pillLabel: "🥑 Tylko Keto", optLabel: "🥑 Tylko Keto (cały jadłospis Keto)" },
      { value: "diet_shared", pillLabel: "🤝 Wspólny", optLabel: "🤝 Wspólny (baza Keto + dodatek)" },
      ...(state.familyMembers || []).map((m) => {
        const icon = isChildMember(m) ? "👶" : m.diet === "keto" ? "🥑" : "👤";
        return {
          value: m.id,
          pillLabel: `${icon} ${m.name}`,
          optLabel: `${icon} ${m.name}`
        };
      })
    ];

    const audSel = document.getElementById("menu-audience-select");
    if (audSel) {
      audSel.innerHTML = items
        .map((it) => `<option value="${escapeHtml(it.value)}">${escapeHtml(it.optLabel)}</option>`)
        .join("");
      audSel.value = menuGenAudience;
    }

    const chipsBox = document.getElementById("menu-audience-chips");
    if (chipsBox) {
      chipsBox.innerHTML = items
        .map(
          (it) =>
            `<button type="button" class="chip ${it.value === menuGenAudience ? "active" : ""}" data-menu-aud="${escapeHtml(it.value)}">${escapeHtml(it.pillLabel)}</button>`
        )
        .join("");
    }
  }

  function buildMealMenuCollapsedSummary() {
    const scopeLabel =
      menuGenScope === "missing_dinners"
        ? "🍲 Tylko brakujące obiady"
        : menuGenScope === "week"
          ? "🗓️ Pełny tydzień (7 dni)"
          : "📅 Cały 1 dzień";
    const dietLabel = getMenuAudienceBadgeLabel(menuGenAudience);
    const startVal = document.getElementById("menu-start-date")?.value || "";
    const datePart = menuGenScope === "missing_dinners" || !startVal ? "" : ` · od ${startVal}`;
    const srcLabel =
      menuGenSource === "home"
        ? "🏠 z domu"
        : menuGenSource === "free"
          ? "✨ pełna swoboda"
          : "🛒 zapasy + zakupy";
    return `${scopeLabel} · ${dietLabel}${datePart} · ${srcLabel}`;
  }

  function setMealMenuViewMode(mode) {
    const controls = document.getElementById("menu-gen-controls");
    const collapsedBar = document.getElementById("menu-gen-collapsed-bar");
    const collapsedSum = document.getElementById("menu-gen-collapsed-summary");
    const loadingBox = document.getElementById("menu-gen-loading-box");
    const resultBox = document.getElementById("menu-gen-result");
    if (collapsedSum) collapsedSum.textContent = buildMealMenuCollapsedSummary();

    if (mode === "loading") {
      controls?.classList.add("hidden");
      collapsedBar?.classList.remove("hidden");
      loadingBox?.classList.remove("hidden");
      resultBox?.classList.add("hidden");
    } else if (mode === "result") {
      controls?.classList.add("hidden");
      collapsedBar?.classList.remove("hidden");
      loadingBox?.classList.add("hidden");
      resultBox?.classList.remove("hidden");
    } else {
      controls?.classList.remove("hidden");
      collapsedBar?.classList.add("hidden");
      loadingBox?.classList.add("hidden");
    }
  }

  function syncMealMenuScopeFields() {
    const startWrap = document.getElementById("menu-start-date")?.closest(".field");
    const snacksWrap = document.getElementById("menu-include-snacks")?.closest(".tag-check");
    const isMissing = menuGenScope === "missing_dinners";
    startWrap?.classList.toggle("hidden", isMissing);
    snacksWrap?.classList.toggle("hidden", isMissing);
    document.querySelectorAll("#menu-scope-chips .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.menuScope === menuGenScope);
    });
    document.querySelectorAll("#menu-source-chips .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.menuSource === menuGenSource);
    });
    document.querySelectorAll("#menu-style-chips .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.menuStyle === menuGenStyle);
    });
    document.querySelectorAll("#menu-audience-chips .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.menuAud === menuGenAudience);
    });
  }

  function openMealMenuModal({ preferredAudience = null } = {}) {
    const startInp = document.getElementById("menu-start-date");
    if (startInp && !startInp.value) startInp.value = getDateStrWithOffset(0);
    renderMealMenuAudienceControls(preferredAudience);
    syncMealMenuScopeFields();
    setMealMenuViewMode(lastGeneratedMenu ? "result" : "form");
    openModal("modal-meal-menu");
  }

  document.getElementById("btn-ai-open-full-menu")?.addEventListener("click", () => {
    const aiDietVal = document.getElementById("ai-diet-target")?.value || "all";
    closeModal("modal-ai-analyst");
    openMealMenuModal({ preferredAudience: aiDietVal !== "all" ? aiDietVal : null });
  });

  document.getElementById("menu-audience-chips")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-menu-aud]");
    if (!chip) return;
    setMenuGenAudience(chip.dataset.menuAud || "all");
  });

  document.getElementById("menu-audience-select")?.addEventListener("change", (e) => {
    setMenuGenAudience(e.target.value || "all");
  });

  document.getElementById("menu-custom-hint")?.addEventListener("input", (e) => {
    const txt = e.target.value || "";
    if (Gemini.hasExplicitKetoRequestInText(txt) && (menuGenAudience === "all" || menuGenAudience === "diet_standard")) {
      setMenuGenAudience("diet_keto");
    }
  });

  document.getElementById("btn-menu-show-settings")?.addEventListener("click", () => {
    renderMealMenuAudienceControls();
    syncMealMenuScopeFields();
    setMealMenuViewMode("form");
  });

  document.getElementById("menu-scope-chips")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-menu-scope]");
    if (!chip) return;
    menuGenScope = chip.dataset.menuScope || "missing_dinners";
    syncMealMenuScopeFields();
  });

  document.getElementById("menu-source-chips")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-menu-source]");
    if (!chip) return;
    menuGenSource = chip.dataset.menuSource || "mixed";
    syncMealMenuScopeFields();
  });

  document.getElementById("menu-style-chips")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-menu-style]");
    if (!chip) return;
    menuGenStyle = chip.dataset.menuStyle || "surprise";
    syncMealMenuScopeFields();
  });

  function formatMenuMacrosSummaryFromRecipe(rec) {
    const m = rec?.macrosPerPortion;
    if (!m) return "";
    const parts = [];
    if (Number.isFinite(Number(m.kcal)) && Number(m.kcal) > 0) {
      parts.push(`~${Math.round(Number(m.kcal))} kcal`);
    }
    if (Number.isFinite(Number(m.netCarbs)) && Number(m.netCarbs) >= 0) {
      parts.push(`W: ${formatNum(Math.round(Number(m.netCarbs) * 10) / 10)}g`);
    }
    return parts.join(" · ");
  }

  function initMenuSelectionFromGenerated(menuObj) {
    selectedMenuMealKeys = new Set();
    addedSingleMenuMealKeys = new Set();
    const days = Array.isArray(menuObj?.days) ? menuObj.days : [];
    days.forEach((d, dIdx) => {
      (d.meals || []).forEach((m, mIdx) => {
        if (m?.title) selectedMenuMealKeys.add(`${dIdx}:${mIdx}`);
      });
    });
  }

  function renderGeneratedMenuResult(menuObj) {
    const resEl = document.getElementById("menu-gen-result");
    if (!resEl || !menuObj) return;
    const days = Array.isArray(menuObj.days) ? menuObj.days : [];
    const missing = Array.isArray(menuObj.missingIngredients) ? menuObj.missingIngredients : [];
    const slotMetaMap = {};
    MEAL_SLOTS.forEach((s) => {
      slotMetaMap[s.id] = s;
    });

    let totalMeals = 0;
    days.forEach((d) => {
      (d.meals || []).forEach((m) => {
        if (m?.title) totalMeals++;
      });
    });
    const selectedCount = selectedMenuMealKeys.size;
    const allSelected = totalMeals > 0 && selectedCount >= totalMeals;

    const daysHtml = days
      .map((d, dIdx) => {
        const meals = Array.isArray(d.meals) ? d.meals : [];
        return `
          <div class="menu-day-card">
            <div class="menu-day-header">
              <strong>${escapeHtml(d.day || d.dateStr)}</strong>
              <span class="muted" style="font-size:0.78rem;">${escapeHtml(d.dateStr || "")}</span>
            </div>
            <div class="menu-meals-list">
              ${meals
                .map((m, mIdx) => {
                  const sm = slotMetaMap[m.slot] || MEAL_SLOTS[1];
                  const key = `${dIdx}:${mIdx}`;
                  const isChecked = selectedMenuMealKeys.has(key);
                  const isAddedSingle = addedSingleMenuMealKeys.has(key);
                  const matchedRec = m.recipeId ? state.recipes.find((r) => r.id === m.recipeId) : null;
                  const hasDraft = Boolean(!matchedRec && m._draftRecipe);
                  const previewBtnLabel = matchedRec
                    ? "📖 Zapisany przepis"
                    : hasDraft
                      ? "👁️ Podgląd (gotowy)"
                      : "👁️ Podgląd przepisu";
                  return `
                    <div class="menu-meal-row ${isChecked ? "" : "is-unselected"}">
                      <input type="checkbox" class="menu-meal-cb" data-menu-action="toggle-meal-cb" data-menu-key="${key}" ${isChecked ? "checked" : ""} aria-label="Wybierz posiłek" />
                      <div class="menu-meal-main">
                        <div class="menu-meal-top">
                          <span class="calendar-slot-tag">${sm.icon} ${sm.label}</span>
                          <div class="menu-meal-info">
                            <strong>${escapeHtml(m.title || "")}</strong>${
                              m.isKeto ? `<span class="menu-meal-diet-pill">🥑 Keto</span>` : ""
                            }${hasDraft ? `<span class="menu-meal-draft-pill">👁️ Podgląd</span>` : ""}
                            ${m.macrosSummary ? `<span class="muted" style="font-size:0.76rem;"> · ${escapeHtml(m.macrosSummary)}</span>` : ""}
                            ${m.prepNote ? `<div class="muted" style="font-size:0.76rem;">🔔 ${escapeHtml(m.prepNote)}</div>` : ""}
                          </div>
                        </div>
                        <div class="menu-meal-item-actions">
                          <button type="button" class="btn btn-xs btn-secondary" data-menu-action="expand-recipe" data-day-idx="${dIdx}" data-meal-idx="${mIdx}">${previewBtnLabel}</button>
                          <button type="button" class="btn btn-xs ${isAddedSingle ? "btn-secondary" : "btn-ghost"}" data-menu-action="add-single-cal" data-day-idx="${dIdx}" data-meal-idx="${mIdx}" ${isAddedSingle ? "disabled" : ""}>${isAddedSingle ? "✅ W planie" : "📅 Do planu"}</button>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        `;
      })
      .join("");

    resEl.classList.remove("hidden");
    resEl.innerHTML = `
      ${menuObj.summary ? `<p class="muted" style="margin:0 0 10px; font-size:0.86rem;">${escapeHtml(menuObj.summary)}</p>` : ""}
      <div class="menu-result-actions">
        <button type="button" class="btn btn-sm btn-primary" id="btn-save-full-menu-cal" ${selectedCount === 0 ? "disabled" : ""}>📅 Zapisz wybrane do Kalendarza (${selectedCount})</button>
        <button type="button" class="btn btn-sm btn-ghost" id="btn-toggle-all-menu-meals">${allSelected ? "☐ Odznacz wszystkie" : "☑️ Zaznacz wszystkie"}</button>
        ${
          missing.length > 0
            ? `<button type="button" class="btn btn-sm btn-secondary" id="btn-save-full-menu-shop">🛒 Dodaj braki do Zakupów (${missing.length})</button>`
            : ""
        }
      </div>
      <div class="menu-days-stack">${daysHtml}</div>
    `;
  }

  // ============================================================================
  // Uniwersalna karta podglądu przepisu przed zapisem (#modal-ai-recipe-preview)
  // ============================================================================
  let activeRecipePreviewSession = null;

  function renderAiRecipePreviewModal() {
    const bodyEl = document.getElementById("ai-recipe-preview-body");
    const backBtn = document.getElementById("btn-ai-preview-back");
    const titleEl = document.getElementById("ai-preview-modal-title");
    const sess = activeRecipePreviewSession;
    if (!bodyEl || !sess) return;

    if (backBtn) backBtn.textContent = sess.backLabel || "← Wróć";
    if (titleEl) {
      titleEl.textContent = sess.savedRecipeId ? "📖 Zapisany przepis" : "👁️ Podgląd przepisu";
    }

    if (sess.loading) {
      bodyEl.innerHTML = `
        ${sess.contextBadge ? `<div class="ai-preview-context-pill">${escapeHtml(sess.contextBadge)}</div>` : ""}
        ${renderInlineAiLoaderHtml(sess.loadingLabel || "Rozpisuję przepis krok po kroku...", "Możesz zamknąć podgląd — jadłospis pod spodem cały czas czeka.")}
      `;
      return;
    }

    if (sess.errorMsg && !sess.draft) {
      bodyEl.innerHTML = `
        ${sess.contextBadge ? `<div class="ai-preview-context-pill">${escapeHtml(sess.contextBadge)}</div>` : ""}
        <div class="ai-error-retry-box">
          <strong>⚠️ Nie udało się przygotować podglądu przepisu</strong>
          <p class="muted">${escapeHtml(sess.errorMsg)}</p>
          <div class="ai-error-retry-actions">
            <button type="button" class="btn btn-primary" data-preview-act="retry-load">🔄 Spróbuj ponownie</button>
            <button type="button" class="btn btn-secondary" data-preview-act="close-back">${escapeHtml(sess.backLabel || "← Wróć")}</button>
          </div>
        </div>
      `;
      return;
    }

    const savedRec = sess.savedRecipeId ? state.recipes.find((r) => r.id === sess.savedRecipeId) : null;
    const rawObj = savedRec || sess.draft;
    if (!rawObj) return;

    const tempStored = savedRec || buildStoredRecipeFromAiObject(rawObj);
    const evalRes = evaluateRecipe(tempStored);
    const isKeto = (tempStored.tags || []).includes("keto");
    const stepsList = splitRecipeSteps(tempStored.notes);
    const sideClean =
      sess.audienceVal === "diet_shared" ? cleanClassicSideNote(rawObj.kidsSideNote || tempStored.kidsSideNote) : "";
    const m = tempStored.macrosPerPortion || {};
    const macroChips = [];
    if (Number(m.kcal) > 0) macroChips.push(`<span class="tag-pill">🔥 ~${Math.round(Number(m.kcal))} kcal</span>`);
    if (Number(m.protein) > 0) macroChips.push(`<span class="tag-pill">B: ${formatNum(Math.round(Number(m.protein) * 10) / 10)}g</span>`);
    if (Number(m.fat) > 0) macroChips.push(`<span class="tag-pill">T: ${formatNum(Math.round(Number(m.fat) * 10) / 10)}g</span>`);
    if (m.netCarbs !== undefined && m.netCarbs !== null && Number.isFinite(Number(m.netCarbs))) {
      macroChips.push(`<span class="tag-pill ${isKeto ? "tag-keto" : ""}">W netto: ${formatNum(Math.round(Number(m.netCarbs) * 10) / 10)}g</span>`);
    }

    const ingRowsHtml = (evalRes.details || [])
      .map((d) => {
        const isSt = d.ing.mode === "status" || d.ing.unit === "status" || d.prod?.mode === "status";
        const icon = d.status === "ok" ? "✅" : d.status === "warn" ? "⚠️" : "🛒";
        const qty = isSt ? "przyprawa" : `${formatNum(d.scaledAmount)} ${d.ing.unit}`;
        const rowCls = d.status === "out" ? "is-missing" : d.status === "warn" ? "is-warn" : "";
        return `
          <div class="ai-ing-status-row ${rowCls}">
            <span>${icon} <strong>${escapeHtml(d.displayName)}</strong> — ${escapeHtml(qty)}</span>
            <span class="muted" style="font-size:0.76rem;">${escapeHtml(d.haveText)}</span>
          </div>
        `;
      })
      .join("");

    const saveBtnHtml = savedRec
      ? `<button type="button" class="btn btn-primary" data-preview-act="open-in-cookbook">📖 Otwórz w przepiśniku</button>`
      : `<button type="button" class="btn btn-primary" data-preview-act="save-recipe">💾 Zapisz przepis</button>`;

    bodyEl.innerHTML = `
      ${sess.contextBadge ? `<div class="ai-preview-context-pill">${escapeHtml(sess.contextBadge)}</div>` : ""}
      <div class="ai-preview-title-row">
        <h3>${escapeHtml(tempStored.name || "Podgląd przepisu")}</h3>
        <span class="alert-pill ${evalRes.missingCount === 0 ? "ok" : "warn"}">
          ${evalRes.missingCount === 0 ? "✅ Masz wszystko" : `🛒 Brakuje: ${evalRes.missingCount}`}
        </span>
      </div>

      <div class="decide-pick-badges" style="margin-top:6px;">
        ${isKeto ? `<span class="tag-pill tag-keto">🥑 Keto</span>` : `<span class="tag-pill tag-classic">🍽️ Klasyczne</span>`}
        ${tempStored.prepTime ? `<span class="tag-pill">⏱️ ${tempStored.prepTime} min</span>` : ""}
        <span class="tag-pill">🍽️ ${formatNum(tempStored.portions)} ${formatPortionWord(tempStored.portions)}</span>
        <span class="tag-pill">📂 ${escapeHtml(tempStored.mealCategory || "Obiady")}</span>
      </div>

      ${
        macroChips.length > 0
          ? `<div class="macro-pills-row" style="margin-top:6px;"><span class="muted" style="font-size:0.76rem;">1 porcja:</span>${macroChips.join("")}</div>`
          : ""
      }

      ${rawObj.whyItFits ? `<p class="muted" style="margin:6px 0 0; font-size:0.83rem;">💡 ${escapeHtml(rawObj.whyItFits)}</p>` : ""}
      ${rawObj.chefTip ? `<div class="ai-chef-tip" style="margin-top:6px;">👨‍🍳 <strong>Wskazówka:</strong> ${escapeHtml(rawObj.chefTip)}</div>` : ""}
      ${sideClean ? `<div class="kids-side-saved" style="margin-top:6px;">🥖 <strong>Dodatek klasyczny:</strong> ${escapeHtml(sideClean)}</div>` : ""}

      <div class="ai-preview-section-title">Składniki (porównane ze stanem w domu)</div>
      <div class="ai-ing-list-live">${ingRowsHtml || `<div class="muted">Brak składników</div>`}</div>
      ${
        evalRes.missingCount > 0
          ? `<div style="margin-top:6px;"><button type="button" class="btn btn-xs btn-secondary" data-preview-act="add-missing-shop">🛒 Dopisz braki z tego przepisu do Zakupów (${evalRes.missingCount})</button></div>`
          : ""
      }

      <div class="ai-preview-section-title">Przygotowanie krok po kroku</div>
      ${
        stepsList.length > 0
          ? `<ol class="ai-preview-steps-list">${stepsList.map((st) => `<li>${escapeHtml(st)}</li>`).join("")}</ol>`
          : `<p class="muted" style="margin:0;">${escapeHtml(tempStored.notes || "Brak kroków przygotowania.")}</p>`
      }

      ${
        !savedRec
          ? `
            <div class="ai-preview-tweak-box">
              <div class="ai-preview-tweak-head">✨ Szybka poprawka AI przed zapisem</div>
              <div class="filter-chips">
                <button type="button" class="chip" data-preview-tweak="Zamień brakujące składniki na produkty, które aktualnie mam w domu">🔄 Zamień braki na to co mam</button>
                <button type="button" class="chip" data-preview-tweak="Uprość przepis i skróć czas przygotowania do 15-20 minut">⚡ Uprość / szybciej</button>
                <button type="button" class="chip" data-preview-tweak="Przerób na ścisłą wersję Keto (poniżej 10 g węglowodanów netto na porcję, zero zbóż, cukru, zwykłego mleka i słodkich owoców)">🥑 Dopilnuj ścisłego Keto</button>
                <button type="button" class="chip" data-preview-tweak="Zwiększ ilość białka w porcji przy zachowaniu smaku dania">⚖️ Więcej białka</button>
              </div>
              <form id="form-ai-preview-tweak" class="ai-preview-tweak-row">
                <input type="text" id="ai-preview-tweak-input" placeholder="Wpisz własną zmianę (np. zamień na maliny, bez kolendry...)" />
                <button type="submit" class="btn btn-sm btn-secondary">✨ Przerób</button>
              </form>
            </div>
          `
          : ""
      }

      <div class="ai-preview-footer-actions">
        ${saveBtnHtml}
        <button type="button" class="btn btn-secondary" data-preview-act="edit-manual">✏️ Edytuj ręcznie</button>
        ${
          typeof sess.onReplaceDish === "function"
            ? `<button type="button" class="btn btn-secondary" data-preview-act="replace-dish">🔄 Wymień to danie na inne</button>`
            : ""
        }
        <button type="button" class="btn btn-ghost" data-preview-act="close-back">${escapeHtml(sess.backLabel || "← Wróć")}</button>
      </div>
    `;
  }

  async function runPreviewSessionLoad(sess) {
    if (!sess || typeof sess.loadDraftFn !== "function") return;
    const token = uid("prev");
    sess.reqToken = token;
    sess.loading = true;
    sess.errorMsg = "";
    renderAiRecipePreviewModal();
    startBgAiJob("modal-ai-recipe-preview", sess.loadingLabel || "Rozpisuję podgląd przepisu...", "👁️ Podgląd przepisu gotowy — zobacz");
    let ok = false;
    try {
      const draft = await sess.loadDraftFn();
      if (activeRecipePreviewSession !== sess || sess.reqToken !== token) return;
      sess.draft = draft;
      if (typeof sess.onDraftUpdated === "function") {
        sess.onDraftUpdated(draft);
      }
      ok = true;
    } catch (err) {
      if (activeRecipePreviewSession !== sess || sess.reqToken !== token) return;
      sess.errorMsg = err?.message || "Nie udało się rozpisać przepisu";
      showToast(`⚠️ ${sess.errorMsg}`);
    } finally {
      if (activeRecipePreviewSession === sess && sess.reqToken === token) {
        sess.loading = false;
        renderAiRecipePreviewModal();
      }
      finishBgAiJob("modal-ai-recipe-preview", ok);
    }
  }

  function openMenuMealRecipePreview(dIdx, mIdx) {
    const dayObj = lastGeneratedMenu?.days?.[dIdx];
    const mealObj = dayObj?.meals?.[mIdx];
    if (!mealObj?.title) return;

    const matchedRec = mealObj.recipeId ? state.recipes.find((r) => r.id === mealObj.recipeId) : null;
    const audVal = menuGenAudience || document.getElementById("menu-audience-select")?.value || "all";
    const slotId = normalizeMealSlot(mealObj.slot, mealObj.title, matchedRec);
    const slotMeta = MEAL_SLOTS.find((s) => s.id === slotId) || MEAL_SLOTS[1];
    const mealCat = mapSlotToMealCategoryName(slotId);
    const customHint = (document.getElementById("menu-custom-hint")?.value || "").trim();
    const isKetoContext =
      mealObj.isKeto === true ||
      audVal === "diet_keto" ||
      audVal === "diet_shared" ||
      Gemini.hasExplicitKetoRequestInText(customHint) ||
      Boolean((state.familyMembers || []).find((fm) => fm.id === audVal && !isChildMember(fm) && fm.diet === "keto"));

    const sess = {
      source: "menu",
      backLabel: "← Wróć do jadłospisu",
      contextBadge: `${dayObj.day || dayObj.dateStr} · ${slotMeta.icon} ${slotMeta.label}`,
      audienceVal: audVal,
      mealCategory: mealCat,
      slotId,
      savedRecipeId: matchedRec ? matchedRec.id : null,
      draft: !matchedRec && mealObj._draftRecipe ? mealObj._draftRecipe : null,
      loading: false,
      loadingLabel: `Rozpisuję podgląd: ${mealObj.title}...`,
      errorMsg: "",
      loadDraftFn: async () => {
        const apiKey = requireGeminiKeyOrOpenSettings();
        if (!apiKey) throw new Error("Brak klucza Gemini API");
        const audInstr = getAiAudienceInstruction(audVal, {
          mode: "expand",
          selectedIdea: { isKeto: isKetoContext ? true : audVal === "diet_standard" ? false : undefined }
        });
        const generated = await callGeminiExpandIdeaToRecipe(
          apiKey,
          {
            title: mealObj.title,
            mealCategory: mealCat,
            prepNote: mealObj.prepNote || "",
            macrosSummary: mealObj.macrosSummary || "",
            isKeto: isKetoContext ? true : audVal === "diet_standard" ? false : undefined
          },
          {
            audienceInstruction: audInstr,
            ingredientSource: menuGenSource === "home" ? "home" : menuGenSource === "free" ? "free" : "mixed",
            customCraving: customHint
          }
        );
        return { ...generated, mealCategory: generated.mealCategory || mealCat };
      },
      onDraftUpdated: (nextDraft) => {
        mealObj._draftRecipe = nextDraft;
        mealObj.recipeId = null;
        if (nextDraft?.name) mealObj.title = nextDraft.name;
        const nextSummary = formatMenuMacrosSummaryFromRecipe(nextDraft);
        if (nextSummary) mealObj.macrosSummary = nextSummary;
        if (Array.isArray(nextDraft?.tags) && nextDraft.tags.includes("keto")) {
          mealObj.isKeto = true;
        }
        renderGeneratedMenuResult(lastGeneratedMenu);
      },
      onSavedRecipe: (savedRecObj) => {
        mealObj.recipeId = savedRecObj.id;
        mealObj.title = savedRecObj.name;
        delete mealObj._draftRecipe;
        const nextSummary = formatMenuMacrosSummaryFromRecipe(savedRecObj);
        if (nextSummary) mealObj.macrosSummary = nextSummary;
        mealObj.isKeto = (savedRecObj.tags || []).includes("keto");
        renderGeneratedMenuResult(lastGeneratedMenu);
      },
      onReplaceDish: async () => {
        const apiKey = requireGeminiKeyOrOpenSettings();
        if (!apiKey) throw new Error("Brak klucza Gemini API");
        const otherTitles = [];
        (lastGeneratedMenu?.days || []).forEach((d) => {
          (d.meals || []).forEach((m) => {
            if (m?.title) otherTitles.push(m.title);
          });
        });
        const audInstr = getAiAudienceInstruction(audVal, { mode: "expand", selectedIdea: { isKeto: isKetoContext ? true : undefined } });
        const replaced = await callGeminiReplaceSingleMenuMeal(apiKey, {
          audienceInstruction: audInstr,
          slot: slotId,
          mealCategory: mealCat,
          dayLabel: dayObj.day || dayObj.dateStr || "",
          rejectedTitles: [mealObj.title, ...getCombinedRejectedAiNames(rejectedAiRecipeNames)],
          otherPlanTitles: otherTitles,
          ingredientSource: menuGenSource,
          menuStyle: menuGenStyle,
          customHint
        });
        if (replaced?.name) rememberAiSuggestedNames([replaced.name]);
        return { ...replaced, mealCategory: replaced.mealCategory || mealCat };
      }
    };

    activeRecipePreviewSession = sess;
    openModal("modal-ai-recipe-preview");
    const bodyEl = document.getElementById("ai-recipe-preview-body");
    if (bodyEl) bodyEl.scrollTop = 0;

    if (sess.savedRecipeId || sess.draft) {
      renderAiRecipePreviewModal();
    } else {
      runPreviewSessionLoad(sess);
    }
  }

  async function openDecideDaySlotRecipePreview(slotId) {
    const entry = decideDayPlan?.slots?.[slotId];
    if (!entry || entry.kind !== "ai" || !entry.idea) return;
    const idea = entry.idea;
    const slotMeta = MEAL_SLOTS.find((s) => s.id === slotId) || MEAL_SLOTS[1];
    const mealCat = idea.mealCategory || mapSlotToMealCategoryName(slotId);
    const audVal = decideAudience || "all";

    const sess = {
      source: "decide-day",
      backLabel: "← Wróć do planu dnia",
      contextBadge: `📅 Cały dzień · ${slotMeta.icon} ${slotMeta.label}`,
      audienceVal: audVal,
      mealCategory: mealCat,
      slotId,
      savedRecipeId: null,
      draft: entry.draftRecipe || null,
      loading: false,
      loadingLabel: `Rozpisuję podgląd: ${idea.title}...`,
      errorMsg: "",
      loadDraftFn: async () => {
        const apiKey = requireGeminiKeyOrOpenSettings();
        if (!apiKey) throw new Error("Brak klucza Gemini API");
        const cookedItems = syncDecideCookedFridgeSelection();
        const { cookedItemsToUse, ignoreCookedFridge } = resolveDecideCookedOptions(cookedItems);
        const audInstr = getAiAudienceInstruction(audVal, { mode: "expand", selectedIdea: idea });
        const generated = await callGeminiExpandIdeaToRecipe(apiKey, idea, {
          audienceInstruction: audInstr,
          ingredientSource: decideIngredientSource,
          cookedItemsToUse,
          ignoreCookedFridge
        });
        return { ...generated, mealCategory: generated.mealCategory || mealCat };
      },
      onDraftUpdated: (nextDraft) => {
        if (!decideDayPlan?.slots?.[slotId]) return;
        entry.draftRecipe = nextDraft;
        if (nextDraft?.name) entry.idea.title = nextDraft.name;
        if (Array.isArray(nextDraft?.tags)) {
          entry.idea.isKeto = nextDraft.tags.includes("keto");
        }
        if (nextDraft?.macrosPerPortion?.netCarbs !== undefined) {
          entry.idea.estimatedCarbs = nextDraft.macrosPerPortion.netCarbs;
        }
        renderDecideMeal();
      },
      onSavedRecipe: (savedRecObj) => {
        if (decideDayPlan?.slots) {
          decideDayPlan.slots[slotId] = { kind: "recipe", recipeId: savedRecObj.id };
        }
        renderAll();
      },
      onReplaceDish: async () => {
        const apiKey = requireGeminiKeyOrOpenSettings();
        if (!apiKey) throw new Error("Brak klucza Gemini API");
        const otherTitles = Object.values(decideDayPlan?.slots || {})
          .map((s) => (s?.kind === "recipe" ? state.recipes.find((r) => r.id === s.recipeId)?.name : s?.idea?.title))
          .filter(Boolean);
        const audInstr = getAiAudienceInstruction(audVal, { mode: "expand", selectedIdea: idea });
        const replaced = await callGeminiReplaceSingleMenuMeal(apiKey, {
          audienceInstruction: audInstr,
          slot: slotId,
          mealCategory: mealCat,
          dayLabel: "Cały dzień",
          rejectedTitles: [idea.title, ...getCombinedRejectedAiNames(decideRejectedNames)],
          otherPlanTitles: otherTitles,
          ingredientSource: decideIngredientSource
        });
        if (replaced?.name) {
          decideRejectedNames.push(replaced.name);
          rememberAiSuggestedNames([replaced.name]);
        }
        return { ...replaced, mealCategory: replaced.mealCategory || mealCat };
      }
    };

    activeRecipePreviewSession = sess;
    openModal("modal-ai-recipe-preview");
    const bodyEl = document.getElementById("ai-recipe-preview-body");
    if (bodyEl) bodyEl.scrollTop = 0;

    if (sess.draft) {
      renderAiRecipePreviewModal();
    } else {
      runPreviewSessionLoad(sess);
    }
  }

  function openDecideIdeaRecipePreview(idx) {
    const idea = decideAiIdeas[idx];
    if (!idea) return;
    const slotId = decideMealSlot;
    const slotMeta = MEAL_SLOTS.find((s) => s.id === slotId) || MEAL_SLOTS[1];
    const vibeMeta = getVibeMetaForSlot(decideMealSlot, decideVibeId);
    const mealCat = idea.mealCategory || vibeMeta?.overrideCategory || mapSlotToMealCategoryName(slotId);
    const audVal = decideAudience || "all";

    const sess = {
      source: "decide-idea",
      backLabel: "← Wróć do 4 pomysłów",
      contextBadge: `✨ Co dziś zjeść? · ${slotMeta.icon} ${slotMeta.label}`,
      audienceVal: audVal,
      mealCategory: mealCat,
      slotId,
      savedRecipeId: null,
      draft: idea._draftRecipe || null,
      loading: false,
      loadingLabel: `Rozpisuję podgląd: ${idea.title}...`,
      errorMsg: "",
      loadDraftFn: async () => {
        const apiKey = requireGeminiKeyOrOpenSettings();
        if (!apiKey) throw new Error("Brak klucza Gemini API");
        const cookedItems = syncDecideCookedFridgeSelection();
        const { cookedItemsToUse, ignoreCookedFridge } = resolveDecideCookedOptions(cookedItems);
        const audInstr = getAiAudienceInstruction(audVal, { mode: "expand", selectedIdea: idea });
        const generated = await callGeminiExpandIdeaToRecipe(apiKey, idea, {
          audienceInstruction: audInstr,
          styleHint: decideEquipmentStyle,
          vibePrompt: vibeMeta?.prompt || "",
          ingredientSource: decideIngredientSource,
          cookedItemsToUse,
          ignoreCookedFridge,
          customCraving: decideCravingText
        });
        return { ...generated, mealCategory: mealCat };
      },
      onDraftUpdated: (nextDraft) => {
        idea._draftRecipe = nextDraft;
      },
      onSavedRecipe: () => {
        renderAll();
      },
      onReplaceDish: async () => {
        const apiKey = requireGeminiKeyOrOpenSettings();
        if (!apiKey) throw new Error("Brak klucza Gemini API");
        const audInstr = getAiAudienceInstruction(audVal, { mode: "expand", selectedIdea: idea });
        const replaced = await callGeminiReplaceSingleMenuMeal(apiKey, {
          audienceInstruction: audInstr,
          slot: slotId,
          mealCategory: mealCat,
          dayLabel: "Co dziś zjeść?",
          rejectedTitles: [idea.title, ...getCombinedRejectedAiNames(decideRejectedNames)],
          otherPlanTitles: decideAiIdeas.map((it) => it.title),
          ingredientSource: decideIngredientSource
        });
        if (replaced?.name) {
          decideRejectedNames.push(replaced.name);
          rememberAiSuggestedNames([replaced.name]);
        }
        return { ...replaced, mealCategory: mealCat };
      }
    };

    activeRecipePreviewSession = sess;
    openModal("modal-ai-recipe-preview");
    const bodyEl = document.getElementById("ai-recipe-preview-body");
    if (bodyEl) bodyEl.scrollTop = 0;
    if (sess.draft) {
      renderAiRecipePreviewModal();
    } else {
      runPreviewSessionLoad(sess);
    }
  }

  function openCalendarItemRecipePreview(planId) {
    const item = (state.mealPlan || []).find((m) => m.id === planId);
    if (!item) return;
    if (item.recipeId) {
      const rec = state.recipes.find((r) => r.id === item.recipeId);
      if (rec) {
        recipeReturnSubTab = "plan";
        selectedRecipeId = rec.id;
        setRecipesSubTab("cookbook");
        return;
      }
    }

    const slotId = item.slot || "obiad";
    const slotMeta = MEAL_SLOTS.find((s) => s.id === slotId) || MEAL_SLOTS[1];
    const mealCat = mapSlotToMealCategoryName(slotId);
    const matchedMember = item.memberName
      ? (state.familyMembers || []).find((m) => normSimple(m.name) === normSimple(item.memberName))
      : null;
    const audVal = matchedMember ? matchedMember.id : memberFilter !== "all" ? memberFilter : "all";
    const hasExistingDraft =
      item.draftRecipe && Array.isArray(item.draftRecipe.ingredients) && item.draftRecipe.ingredients.length > 0;

    const sess = {
      source: "calendar",
      backLabel: "← Wróć do Kalendarza",
      contextBadge: `📅 ${item.day || getPolishDayName(getMealPlanItemDateStr(item))} · ${slotMeta.icon} ${slotMeta.label}`,
      audienceVal: audVal,
      mealCategory: mealCat,
      slotId,
      savedRecipeId: null,
      draft: hasExistingDraft ? item.draftRecipe : null,
      loading: false,
      loadingLabel: `Rozpisuję podgląd: ${item.customTitle || "Posiłek"}...`,
      errorMsg: "",
      loadDraftFn: async () => {
        const apiKey = requireGeminiKeyOrOpenSettings();
        if (!apiKey) throw new Error("Brak klucza Gemini API");
        const titleToExpand = item.customTitle || "Posiłek";
        const isKetoHint = Gemini.hasExplicitKetoRequestInText(titleToExpand);
        const audInstr = getAiAudienceInstruction(isKetoHint ? "diet_keto" : audVal, {
          mode: isKetoHint || audVal !== "all" ? "expand" : "single",
          selectedIdea: isKetoHint ? { isKeto: true } : null
        });
        const generated = await callGeminiExpandIdeaToRecipe(
          apiKey,
          {
            title: titleToExpand,
            mealCategory: mealCat,
            prepNote: item.prepNote || "",
            ...(isKetoHint ? { isKeto: true } : {})
          },
          {
            audienceInstruction: audInstr,
            ingredientSource: "mixed"
          }
        );
        return { ...generated, mealCategory: generated.mealCategory || mealCat };
      },
      onDraftUpdated: (nextDraft) => {
        const storedDraft = buildStoredRecipeFromAiObject({ ...nextDraft, mealCategory: nextDraft.mealCategory || mealCat });
        item.draftRecipe = storedDraft;
        if (storedDraft.name) item.customTitle = storedDraft.name;
        saveState();
        renderAll();
      },
      onSavedRecipe: (savedRecObj) => {
        item.recipeId = savedRecObj.id;
        item.customTitle = "";
        delete item.draftRecipe;
        saveState();
        renderAll();
      },
      onReplaceDish: async () => {
        const apiKey = requireGeminiKeyOrOpenSettings();
        if (!apiKey) throw new Error("Brak klucza Gemini API");
        const otherTitles = (state.mealPlan || [])
          .map((mp) => (mp.recipeId ? state.recipes.find((r) => r.id === mp.recipeId)?.name : mp.customTitle))
          .filter(Boolean);
        const audInstr = getAiAudienceInstruction(audVal === "all" ? menuGenAudience || "all" : audVal, { mode: "expand" });
        const replaced = await callGeminiReplaceSingleMenuMeal(apiKey, {
          audienceInstruction: audInstr,
          slot: slotId,
          mealCategory: mealCat,
          dayLabel: item.day || getMealPlanItemDateStr(item),
          rejectedTitles: [item.customTitle, ...getCombinedRejectedAiNames(rejectedAiRecipeNames)],
          otherPlanTitles: otherTitles,
          ingredientSource: "mixed"
        });
        if (replaced?.name) rememberAiSuggestedNames([replaced.name]);
        return { ...replaced, mealCategory: replaced.mealCategory || mealCat };
      }
    };

    activeRecipePreviewSession = sess;
    openModal("modal-ai-recipe-preview");
    const bodyEl = document.getElementById("ai-recipe-preview-body");
    if (bodyEl) bodyEl.scrollTop = 0;

    if (sess.draft) {
      renderAiRecipePreviewModal();
    } else {
      runPreviewSessionLoad(sess);
    }
  }

  document.getElementById("btn-ai-preview-back")?.addEventListener("click", () => {
    closeModal("modal-ai-recipe-preview");
  });

  async function runPreviewAiModification(instructionText) {
    const sess = activeRecipePreviewSession;
    if (!sess || sess.loading || !sess.draft) return;
    const cleanInstr = String(instructionText || "").trim();
    if (!cleanInstr) return;
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;

    const token = uid("prevmod");
    sess.reqToken = token;
    sess.loading = true;
    sess.loadingLabel = "Dopasowuję przepis w podglądzie...";
    renderAiRecipePreviewModal();
    startBgAiJob("modal-ai-recipe-preview", "Dopasowuję przepis z AI...", "✨ Poprawiony podgląd przepisu gotowy");
    let ok = false;
    try {
      const asksKeto = Gemini.hasExplicitKetoRequestInText(cleanInstr);
      const audInstr = asksKeto
        ? getAiAudienceInstruction("diet_keto", { mode: "expand", selectedIdea: { isKeto: true } })
        : getAiAudienceInstruction(sess.audienceVal || "all", { mode: "modify" });
      const modified = await callGeminiModifyRecipe(apiKey, sess.draft, cleanInstr, audInstr);
      if (activeRecipePreviewSession !== sess || sess.reqToken !== token) return;
      const nextDraft = { ...modified, mealCategory: modified.mealCategory || sess.mealCategory || "Obiady" };
      sess.draft = nextDraft;
      if (typeof sess.onDraftUpdated === "function") {
        sess.onDraftUpdated(nextDraft);
      }
      ok = true;
      showToast("✨ Zaktualizowano podgląd przepisu!");
    } catch (err) {
      if (activeRecipePreviewSession === sess && sess.reqToken === token) {
        showToast(`⚠️ ${err?.message || "Nie udało się przerobić przepisu"}`);
      }
    } finally {
      if (activeRecipePreviewSession === sess && sess.reqToken === token) {
        sess.loading = false;
        renderAiRecipePreviewModal();
      }
      finishBgAiJob("modal-ai-recipe-preview", ok);
    }
  }

  document.getElementById("ai-recipe-preview-body")?.addEventListener("submit", (e) => {
    if (e.target.id === "form-ai-preview-tweak") {
      e.preventDefault();
      const inp = document.getElementById("ai-preview-tweak-input");
      const val = (inp?.value || "").trim();
      if (val) runPreviewAiModification(val);
    }
  });

  document.getElementById("ai-recipe-preview-body")?.addEventListener("click", async (e) => {
    const sess = activeRecipePreviewSession;
    if (!sess) return;

    const tweakChip = e.target.closest("[data-preview-tweak]");
    if (tweakChip) {
      runPreviewAiModification(tweakChip.dataset.previewTweak || "");
      return;
    }

    const actBtn = e.target.closest("[data-preview-act]");
    if (!actBtn) return;
    const act = actBtn.dataset.previewAct;

    if (act === "close-back") {
      closeModal("modal-ai-recipe-preview");
      return;
    }

    if (act === "retry-load") {
      runPreviewSessionLoad(sess);
      return;
    }

    if (act === "open-in-cookbook" && sess.savedRecipeId) {
      const targetId = sess.savedRecipeId;
      closeAllModals();
      selectedRecipeId = targetId;
      recipesSubTab = "cookbook";
      switchTab("recipes");
      return;
    }

    if (act === "add-missing-shop" && (sess.draft || sess.savedRecipeId)) {
      const recObj = sess.savedRecipeId
        ? state.recipes.find((r) => r.id === sess.savedRecipeId)
        : buildStoredRecipeFromAiObject(sess.draft);
      if (!recObj) return;
      const ev = evaluateRecipe(recObj);
      let added = 0;
      (ev.details || []).forEach((d) => {
        if (d.status !== "out" && !(d.missingAmount > 0)) return;
        const itemName = d.displayName || getIngredientName(d.ing);
        if (!itemName) return;
        const exists = state.shoppingList.find((s) => !s.checked && normSimple(s.name) === normSimple(itemName));
        if (!exists) {
          const isSt = d.ing.mode === "status" || d.ing.unit === "status" || d.prod?.mode === "status";
          const cat = migrateCategoryName(d.prod?.category || d.ing.category || guessCategoryByName(itemName), itemName);
          state.shoppingList.unshift({
            id: uid("s"),
            productId: d.prod?.id || null,
            name: itemName,
            category: cat,
            listId: getTargetShoppingListId(),
            amount: isSt ? 1 : Number(d.missingAmount || d.scaledAmount) || 1,
            unit: isSt ? "status" : d.ing.unit || d.prod?.unit || "szt.",
            source: "recipe",
            sourceLabel: recObj.name || "Podgląd przepisu",
            checked: false,
            targetLocation: d.prod ? getPreferredLocation(d.prod) : getDefaultLocationForCategory(cat, itemName)
          });
          added++;
        }
      });
      saveState();
      renderAll();
      showToast(
        added > 0
          ? `🛒 Dodano ${added} ${pluralizePl(added, "brakujący składnik", "brakujące składniki", "brakujących składników")} do Zakupów`
          : "Wszystkie brakujące składniki są już na liście zakupów"
      );
      return;
    }

    if (act === "save-recipe" && sess.draft) {
      const stored = buildStoredRecipeFromAiObject({
        ...sess.draft,
        mealCategory: sess.draft.mealCategory || sess.mealCategory || "Obiady"
      });
      if (!stored.ingredients?.length || !stored.notes) {
        showToast("⚠️ Przepis nie ma kompletnych składników lub kroków — kliknij Edytuj ręcznie");
        return;
      }
      state.recipes.unshift(stored);
      sess.savedRecipeId = stored.id;
      if (typeof sess.onSavedRecipe === "function") {
        sess.onSavedRecipe(stored);
      }
      saveState();
      renderAll();
      closeModal("modal-ai-recipe-preview");
      showToast(`💾 Zapisano „${stored.name}” w Twoich przepisach!`);
      return;
    }

    if (act === "edit-manual") {
      if (sess.savedRecipeId) {
        openRecipeModal(sess.savedRecipeId);
        return;
      }
      if (!sess.draft) return;
      const draftCopy = {
        ...sess.draft,
        mealCategory: sess.draft.mealCategory || sess.mealCategory || "Obiady"
      };
      openRecipeModal(null, {
        mealCategory: draftCopy.mealCategory,
        forceForm: true,
        onSavedCallback: (savedRecObj) => {
          sess.savedRecipeId = savedRecObj.id;
          if (typeof sess.onSavedRecipe === "function") {
            sess.onSavedRecipe(savedRecObj);
          }
          closeModal("modal-ai-recipe-preview");
        }
      });
      applyParsedRecipeToForm(draftCopy);
      setRecipeModalStep("form");
      return;
    }

    if (act === "replace-dish" && typeof sess.onReplaceDish === "function") {
      const token = uid("prevswap");
      sess.reqToken = token;
      sess.loading = true;
      sess.loadingLabel = "Wymieniam posiłek na zupełnie inną propozycję...";
      renderAiRecipePreviewModal();
      startBgAiJob("modal-ai-recipe-preview", "Wymieniam posiłek na nowy...", "🔄 Nowy posiłek w podglądzie gotowy");
      let ok = false;
      try {
        const nextDraft = await sess.onReplaceDish();
        if (activeRecipePreviewSession !== sess || sess.reqToken !== token) return;
        sess.savedRecipeId = null;
        sess.draft = nextDraft;
        if (typeof sess.onDraftUpdated === "function") {
          sess.onDraftUpdated(nextDraft);
        }
        ok = true;
        showToast(`🔄 Wymieniono posiłek na „${nextDraft?.name || "nowe danie"}”`);
      } catch (err) {
        if (activeRecipePreviewSession === sess && sess.reqToken === token) {
          showToast(`⚠️ ${err?.message || "Nie udało się wymienić dania"}`);
        }
      } finally {
        if (activeRecipePreviewSession === sess && sess.reqToken === token) {
          sess.loading = false;
          renderAiRecipePreviewModal();
          const bodyEl = document.getElementById("ai-recipe-preview-body");
          if (bodyEl) bodyEl.scrollTop = 0;
        }
        finishBgAiJob("modal-ai-recipe-preview", ok);
      }
    }
  });

  document.getElementById("btn-generate-full-menu")?.addEventListener("click", async () => {
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;
    const btn = document.getElementById("btn-generate-full-menu");
    const orig = btn.textContent;
    const customHint = (document.getElementById("menu-custom-hint")?.value || "").trim();
    if (Gemini.hasExplicitKetoRequestInText(customHint) && (menuGenAudience === "all" || menuGenAudience === "diet_standard")) {
      setMenuGenAudience("diet_keto");
    }
    const activeAud = menuGenAudience || document.getElementById("menu-audience-select")?.value || "all";
    const audInstr = getAiAudienceInstruction(activeAud, {
      mode: "menu"
    });

    const startDateStr = document.getElementById("menu-start-date")?.value || getDateStrWithOffset(0);
    const includeSnacks = Boolean(document.getElementById("menu-include-snacks")?.checked);

    let targetDates = [];
    if (menuGenScope === "missing_dinners") {
      const todayIso = getDateStrWithOffset(0);
      const weekDays = getWeekDays(calendarWeekOffset);
      const dinnerDatesSet = new Set(
        (state.mealPlan || [])
          .filter((item) => (item.slot || "obiad") === "obiad")
          .map((item) => getMealPlanItemDateStr(item))
      );
      targetDates = weekDays
        .filter((d) => (calendarWeekOffset === 0 ? d.dateStr >= todayIso : true) && !dinnerDatesSet.has(d.dateStr))
        .map((d) => d.dateStr);
      if (targetDates.length === 0) {
        showToast("✅ Wszystkie obiady w tym tygodniu są już zaplanowane! Wybierz inny tydzień lub zakres.");
        return;
      }
    }

    btn.disabled = true;
    const loadingLabel =
      menuGenScope === "missing_dinners"
        ? `AI dobiera obiady na ${targetDates.length} puste dni...`
        : menuGenScope === "week"
          ? `AI układa jadłospis na 7 dni (od ${startDateStr})...`
          : `AI układa jadłospis na ${startDateStr}...`;
    btn.textContent = `⏳ ${loadingLabel}`;
    const loadTitleEl = document.getElementById("menu-gen-loading-title");
    if (loadTitleEl) loadTitleEl.textContent = loadingLabel;
    setMealMenuViewMode("loading");
    startBgAiJob("modal-meal-menu", "Układam gotowy jadłospis...", "✨ Gotowy jadłospis czeka — otwórz");

    let ok = false;
    try {
      const res = await callGeminiGenerateFullMenu(apiKey, {
        audienceInstruction: audInstr,
        scope: menuGenScope,
        startDateStr,
        targetDates,
        includeSnacks,
        ingredientSource: menuGenSource,
        menuStyle: menuGenStyle,
        customHint
      });
      lastGeneratedMenu = res;
      initMenuSelectionFromGenerated(res);
      renderGeneratedMenuResult(res);
      const menuBodyEl = document.getElementById("menu-gen-result")?.closest(".modal-body");
      if (menuBodyEl) menuBodyEl.scrollTop = 0;
      setMealMenuViewMode("result");
      ok = true;
    } catch (err) {
      const msg = err?.message || "Nie udało się wygenerować jadłospisu";
      showToast(`⚠️ ${msg}`);
      const resBox = document.getElementById("menu-gen-result");
      if (resBox) {
        resBox.innerHTML = `
          <div class="ai-error-retry-box">
            <strong>⚠️ Nie udało się wygenerować jadłospisu</strong>
            <p class="muted">${escapeHtml(msg)}</p>
            <div class="ai-error-retry-actions">
              <button type="button" class="btn btn-primary" id="btn-retry-full-menu">🔄 Spróbuj ponownie</button>
              <button type="button" class="btn btn-secondary" id="btn-error-menu-settings">⚙️ Zmień ustawienia</button>
            </div>
          </div>
        `;
      }
      setMealMenuViewMode("result");
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
      finishBgAiJob("modal-meal-menu", ok);
    }
  });

  document.getElementById("menu-gen-result")?.addEventListener("change", (e) => {
    const cb = e.target.closest("[data-menu-action='toggle-meal-cb']");
    if (!cb || !lastGeneratedMenu) return;
    const key = cb.dataset.menuKey;
    if (!key) return;
    if (cb.checked) selectedMenuMealKeys.add(key);
    else selectedMenuMealKeys.delete(key);
    renderGeneratedMenuResult(lastGeneratedMenu);
  });

  document.getElementById("menu-gen-result")?.addEventListener("click", async (e) => {
    if (e.target.id === "btn-retry-full-menu") {
      document.getElementById("btn-generate-full-menu")?.click();
      return;
    }
    if (e.target.id === "btn-error-menu-settings") {
      setMealMenuViewMode("form");
      return;
    }
    if (e.target.id === "btn-toggle-all-menu-meals" && lastGeneratedMenu?.days) {
      let totalMeals = 0;
      lastGeneratedMenu.days.forEach((d) => {
        (d.meals || []).forEach((m) => {
          if (m?.title) totalMeals++;
        });
      });
      if (selectedMenuMealKeys.size >= totalMeals) {
        selectedMenuMealKeys.clear();
      } else {
        lastGeneratedMenu.days.forEach((d, dIdx) => {
          (d.meals || []).forEach((m, mIdx) => {
            if (m?.title) selectedMenuMealKeys.add(`${dIdx}:${mIdx}`);
          });
        });
      }
      renderGeneratedMenuResult(lastGeneratedMenu);
      return;
    }

    const singleCalBtn = e.target.closest("[data-menu-action='add-single-cal']");
    if (singleCalBtn && lastGeneratedMenu?.days) {
      const dIdx = Number(singleCalBtn.dataset.dayIdx);
      const mIdx = Number(singleCalBtn.dataset.mealIdx);
      const dayObj = lastGeneratedMenu.days[dIdx];
      const mealObj = dayObj?.meals?.[mIdx];
      if (!mealObj?.title) return;
      const audVal = menuGenAudience || document.getElementById("menu-audience-select")?.value || "all";
      const memberObj = state.familyMembers.find((m) => m.id === audVal);
      const memberName = memberObj ? memberObj.name : "";
      const dateStr = dayObj.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dayObj.dateStr) ? dayObj.dateStr : getDateStrWithOffset(0);
      const day = getPolishDayName(dateStr);
      const matchedRec = mealObj.recipeId ? state.recipes.find((r) => r.id === mealObj.recipeId) : null;
      const draftStored = !matchedRec && mealObj._draftRecipe ? buildStoredRecipeFromAiObject(mealObj._draftRecipe) : null;
      state.mealPlan.push({
        id: uid("mp"),
        recipeId: matchedRec ? matchedRec.id : null,
        customTitle: matchedRec ? "" : draftStored?.name || mealObj.title,
        dateStr,
        day,
        slot: normalizeMealSlot(mealObj.slot, mealObj.title, matchedRec),
        memberName,
        prepNote: mealObj.prepNote || "",
        ...(draftStored ? { draftRecipe: draftStored } : {})
      });
      addedSingleMenuMealKeys.add(`${dIdx}:${mIdx}`);
      saveState();
      calendarExpanded = true;
      renderGeneratedMenuResult(lastGeneratedMenu);
      renderAll();
      showToast(
        `📅 Dodano „${mealObj.title}” do Kalendarza (${day})`,
        () => {
          closeModal("modal-meal-menu");
          focusMealPlanBox();
        },
        "Zobacz plan"
      );
      return;
    }

    const expandBtn = e.target.closest("[data-menu-action='expand-recipe']");
    if (expandBtn && lastGeneratedMenu?.days) {
      const dIdx = Number(expandBtn.dataset.dayIdx);
      const mIdx = Number(expandBtn.dataset.mealIdx);
      openMenuMealRecipePreview(dIdx, mIdx);
      return;
    }

    if (e.target.id === "btn-save-full-menu-cal" && lastGeneratedMenu?.days) {
      let added = 0;
      const audVal = menuGenAudience || document.getElementById("menu-audience-select")?.value || "all";
      const memberObj = state.familyMembers.find((m) => m.id === audVal);
      const memberName = memberObj ? memberObj.name : "";
      lastGeneratedMenu.days.forEach((d, dIdx) => {
        const dateStr = d.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(d.dateStr) ? d.dateStr : getDateStrWithOffset(0);
        const day = getPolishDayName(dateStr);
        (d.meals || []).forEach((m, mIdx) => {
          const key = `${dIdx}:${mIdx}`;
          if (!m.title || !selectedMenuMealKeys.has(key) || addedSingleMenuMealKeys.has(key)) return;
          const matchedRec = m.recipeId ? state.recipes.find((r) => r.id === m.recipeId) : null;
          const draftStored = !matchedRec && m._draftRecipe ? buildStoredRecipeFromAiObject(m._draftRecipe) : null;
          state.mealPlan.push({
            id: uid("mp"),
            recipeId: matchedRec ? matchedRec.id : null,
            customTitle: matchedRec ? "" : draftStored?.name || m.title,
            dateStr,
            day,
            slot: normalizeMealSlot(m.slot, m.title, matchedRec),
            memberName,
            prepNote: m.prepNote || "",
            ...(draftStored ? { draftRecipe: draftStored } : {})
          });
          added++;
        });
      });
      if (added === 0) {
        showToast("Zaznacz przynajmniej jeden posiłek do zapisania.");
        return;
      }
      saveState();
      calendarExpanded = true;
      closeModal("modal-meal-menu");
      renderAll();
      showToast(
        `📅 Zapisano ${added} ${pluralizePl(added, "posiłek", "posiłki", "posiłków")} do Kalendarza!`,
        () => focusMealPlanBox(),
        "Zobacz plan"
      );
      return;
    }

    if (e.target.id === "btn-save-full-menu-shop" && Array.isArray(lastGeneratedMenu?.missingIngredients)) {
      let added = 0;
      lastGeneratedMenu.missingIngredients.forEach((ing) => {
        if (!ing?.name) return;
        const exists = state.shoppingList.find((s) => !s.checked && normSimple(s.name) === normSimple(ing.name));
        if (!exists) {
          const matched = findMatchingProduct(ing.name);
          const cat = migrateCategoryName(ing.category || matched?.category || guessCategoryByName(ing.name), ing.name);
          const isSt = matched?.mode === "status" || cat === "Przyprawy" || ing.unit === "status";
          state.shoppingList.unshift({
            id: uid("s"),
            productId: matched?.id || null,
            name: ing.name,
            category: cat,
            listId: getTargetShoppingListId(),
            amount: isSt ? 1 : Number(ing.amount) || 1,
            unit: isSt ? "status" : ing.unit || matched?.unit || "szt.",
            source: "recipe",
            sourceLabel: "Gotowy jadłospis (AI)",
            checked: false,
            targetLocation: matched ? getPreferredLocation(matched) : getDefaultLocationForCategory(cat, ing.name)
          });
          added++;
        }
      });
      saveState();
      renderAll();
      showToast(
        added > 0
          ? `🛒 Dodano ${added} ${pluralizePl(added, "brakujący produkt", "brakujące produkty", "brakujących produktów")} do Zakupów`
          : "Wszystkie braki są już na liście zakupów"
      );
    }
  });

  document.getElementById("btn-ai-toggle-tools")?.addEventListener("click", () => {
    renderAiPriorityIngredientsBar();
    document.getElementById("ai-tools-panel")?.classList.toggle("hidden");
  });

  document.getElementById("btn-ai-clear-chat")?.addEventListener("click", () => {
    aiChatHistory = [];
    rejectedAiRecipeNames = [];
    document.getElementById("ai-tools-panel")?.classList.remove("hidden");
    renderAiPriorityIngredientsBar();
    renderAiChatStream();
  });

  document.getElementById("btn-ai-open-settings")?.addEventListener("click", () => {
    closeModal("modal-ai-analyst");
    renderFamilySettings();
    renderGeminiKeyStatus();
    renderCategoriesSettings();
    renderStaplesSettings();
    renderEquipmentSettings();
    renderRecipeRulesSettings();
    renderZeroStockCleanupSettings(false);
    openModal("modal-settings");
  });

  document.getElementById("btn-ai-toggle-recipe-builder")?.addEventListener("click", () => {
    const builder = document.getElementById("ai-recipe-builder");
    if (!builder) return;
    builder.classList.toggle("hidden");
  });

  document.getElementById("ai-filter-cat")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-ai-cat]");
    if (!chip) return;
    aiFilterMealCat = chip.dataset.aiCat;
    aiFilterVibeId = "";
    document.querySelectorAll("#ai-filter-cat .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.aiCat === aiFilterMealCat);
    });
    renderAiBuilderVibeRow();
  });

  document.getElementById("ai-filter-vibe")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-ai-vibe]");
    if (!chip) return;
    const nextVibe = chip.dataset.aiVibe || "";
    aiFilterVibeId = aiFilterVibeId === nextVibe && nextVibe !== "" ? "" : nextVibe;
    renderAiBuilderVibeRow();
  });

  document.getElementById("ai-filter-time")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-ai-time]");
    if (!chip) return;
    aiFilterMaxTime = chip.dataset.aiTime;
    document.querySelectorAll("#ai-filter-time .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.aiTime === aiFilterMaxTime);
    });
  });

  document.getElementById("ai-filter-source")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-ai-source]");
    if (!chip) return;
    aiFilterSource = chip.dataset.aiSource || "home";
    document.querySelectorAll("#ai-filter-source .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.aiSource === aiFilterSource);
    });
  });

  document.getElementById("ai-filter-style")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-ai-style]");
    if (!chip) return;
    aiFilterStyle = chip.dataset.aiStyle;
    document.querySelectorAll("#ai-filter-style .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.aiStyle === aiFilterStyle);
    });
  });

  document.getElementById("ai-filter-ings")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-ai-prio-ing]");
    if (!chip) return;
    const name = chip.dataset.aiPrioIng;
    if (aiSelectedPriorityIngs.has(name)) aiSelectedPriorityIngs.delete(name);
    else aiSelectedPriorityIngs.add(name);
    chip.classList.toggle("active", aiSelectedPriorityIngs.has(name));
  });

  document.getElementById("btn-ai-generate-filtered")?.addEventListener("click", () => {
    triggerAiFilteredRecipeGeneration();
  });

  document.querySelectorAll("#modal-ai-analyst [data-ai-quick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.aiQuick;
      if (mode === "plan") {
        sendAiUserTurn("📅 Ułóż plan obiadów na 4 dni (zero marnowania)", async (apiKey) => {
          const plan = await callGeminiGenerateMealPlan(apiKey, {
            audienceInstruction: getAiAudienceInstruction(null, { mode: "menu" }),
            daysCount: 4,
            rejectedNames: getCombinedRejectedAiNames(rejectedAiRecipeNames)
          });
          return { reply: plan?.summary || "Oto plan obiadów na najbliższe 4 dni:", plan };
        });
      } else if (mode === "audit") {
        sendAiUserTurn("📊 Przygotuj raport spiżarni i listy zakupów", async (apiKey) => {
          const audit = await callGeminiAuditPantry(apiKey);
          return { reply: audit?.summary || "Oto aktualny raport Twojej spiżarni i zakupów:", audit };
        });
      }
    });
  });

  document.getElementById("btn-ai-voice")?.addEventListener("click", (e) => {
    const input = document.getElementById("ai-chat-input");
    if (input) startVoiceDictation(input, e.currentTarget, true);
  });

  document.getElementById("form-ai-chat")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("ai-chat-input");
    const msg = (input?.value || "").trim();
    if (!msg) return;
    input.value = "";
    sendAiUserTurn(msg, async (apiKey, prevHistory) => {
      return callGeminiAssistantChat(apiKey, prevHistory, msg);
    });
  });

  document.getElementById("ai-chat-stream")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-ai-act]");
    if (!btn) return;
    const act = btn.dataset.aiAct;
    const msgObj = aiChatHistory.find((m) => m.id === btn.dataset.msgId);

    if (act === "retry-turn" && typeof msgObj?.retryFn === "function") {
      msgObj.retryFn();
      return;
    }

    if (act === "quick-followup") {
      const prompt = (btn.dataset.prompt || "").trim();
      if (!prompt) return;
      sendAiUserTurn(prompt, async (apiKey, prevHistory) => callGeminiAssistantChat(apiKey, prevHistory, prompt));
      return;
    }

    if (act === "expand-idea" && msgObj?.ideas) {
      const idx = Number(btn.dataset.ideaIdx);
      const idea = msgObj.ideas[idx];
      if (!idea) return;
      const snap = msgObj.filterSnapshot || captureCurrentAiBuilderSnapshot();
      sendAiUserTurn(`📖 Rozpisz przepis: ${idea.title}`, async (apiKey, prevHistory) => {
        const rec = await callGeminiExpandIdeaToRecipe(apiKey, idea, {
          audienceInstruction: getAiAudienceInstruction(null, { mode: "expand", selectedIdea: idea }),
          styleHint: snap.styleHint,
          vibePrompt: snap.vibePrompt,
          maxTime: snap.maxTime,
          ingredientSource: snap.ingredientSource,
          mustUseIngredients: snap.mustUseIngredients,
          customCraving: snap.customCraving,
          chatHistory: prevHistory
        });
        return {
          reply: rec?.whyItFits ? "" : `Oto pełny, dopracowany przepis na „${idea.title}”:`,
          recipe: rec
        };
      });
      return;
    }

    if (act === "plan-idea" && msgObj?.ideas) {
      const idx = Number(btn.dataset.ideaIdx);
      const idea = msgObj.ideas[idx];
      if (!idea) return;
      closeModal("modal-ai-analyst");
      recipesSubTab = "plan";
      switchTab("recipes");
      openPlanModal({
        mode: "idea",
        customTitle: idea.title,
        dateStr: getDateStrWithOffset(0),
        slot: inferSlotFromMealCategory(idea.mealCategory || "Obiady"),
        prepNote:
          document.getElementById("ai-diet-target")?.value === "diet_shared" && cleanClassicSideNote(idea.kidsSideNote)
            ? `🥖 Dodatek klasyczny: ${cleanClassicSideNote(idea.kidsSideNote)}`
            : ""
      });
      showToast(`📅 Wybierz dzień w Planie dla „${idea.title}”`);
      return;
    }

    if (act === "more-ideas") {
      if (Array.isArray(msgObj?.ideas)) {
        const prevTitles = msgObj.ideas.map((it) => it?.title).filter(Boolean);
        prevTitles.forEach((t) => rejectedAiRecipeNames.push(t));
        rememberAiSuggestedNames(prevTitles);
      }
      const msgIdx = msgObj ? aiChatHistory.indexOf(msgObj) : -1;
      const hasLaterTurns = msgIdx >= 0 && aiChatHistory.slice(msgIdx + 1).some((m) => m.role === "user");
      if (msgObj?.fromBuilder && !hasLaterTurns) {
        triggerAiFilteredRecipeGeneration();
      } else {
        const prompt =
          "Zaproponuj 4 zupełnie inne, świeże pomysły (nie powtarzaj wcześniejszych propozycji, ale zachowaj wszystkie moje wymagania z rozmowy i filtrów)";
        sendAiUserTurn("🔄 Inne 4 pomysły", async (apiKey, prevHistory) =>
          callGeminiAssistantChat(apiKey, prevHistory, prompt)
        );
      }
      return;
    }

    if (act === "expand-plan-day") {
      const meal = (btn.dataset.meal || "").trim();
      if (!meal) return;
      const prompt = `Rozpisz pełny przepis z dokładną gramaturą i krokami 1. 2. 3. na obiad z planu: „${meal}”`;
      sendAiUserTurn(prompt, async (apiKey, prevHistory) => callGeminiAssistantChat(apiKey, prevHistory, prompt));
      return;
    }

    if (act === "open-zero-cleanup") {
      closeModal("modal-ai-analyst");
      renderFamilySettings();
      renderGeminiKeyStatus();
      renderCategoriesSettings();
      renderStaplesSettings();
      renderEquipmentSettings();
      renderRecipeRulesSettings();
      renderZeroStockCleanupSettings(true);
      openModal("modal-settings");
      return;
    }

    if (act === "add-single-shop") {
      const name = (btn.dataset.name || "").trim();
      if (!name) return;
      const matched = findMatchingProduct(name);
      const cat = migrateCategoryName(btn.dataset.cat || matched?.category || guessCategoryByName(name), name);
      state.shoppingList.unshift({
        id: uid("s"),
        productId: matched ? matched.id : null,
        name: matched ? matched.name : name,
        category: cat,
        listId: getTargetShoppingListId(),
        amount: matched && matched.mode === "quantity" ? Math.max(matched.minThreshold || 1, getStepForUnit(matched.unit)) : 1,
        unit: matched && matched.mode === "status" ? "status" : matched?.unit || "szt.",
        source: "manual",
        sourceLabel: "Raport AI",
        checked: false,
        targetLocation: matched ? getPreferredLocation(matched) : getDefaultLocationForCategory(cat, name)
      });
      saveState();
      renderAll();
      const restockIdx = Number(btn.dataset.restockIdx);
      if (msgObj?.audit?.restockSuggestions?.[restockIdx]) {
        msgObj.audit.restockSuggestions[restockIdx]._addedToShop = true;
      }
      btn.disabled = true;
      btn.textContent = "✓ Dodano";
      showToast(`Dodano „${name}” na listę zakupów`);
      return;
    }

    if (act === "confirm-proposed" && msgObj) {
      const idx = Number(btn.dataset.actIdx);
      const prop = msgObj.proposedActions?.[idx];
      if (prop) {
        executeProposedAiAction(prop);
        renderAiChatStream();
      }
      return;
    }

    if ((act === "save-rec-new" || act === "save-rec-variant" || act === "save-rec-overwrite" || act === "save-and-plan-rec") && msgObj?.recipe) {
      const existingTarget = msgObj.targetExistingRecipeId
        ? state.recipes.find((r) => r.id === msgObj.targetExistingRecipeId)
        : null;
      const isOverwrite = act === "save-rec-overwrite" && Boolean(existingTarget);
      const asVariant = act === "save-rec-variant" && Boolean(existingTarget);
      const stored = buildStoredRecipeFromAiObject(msgObj.recipe, {
        existingRecipe: isOverwrite || asVariant ? existingTarget : null,
        asVariant
      });

      if (isOverwrite) {
        const idx = state.recipes.findIndex((r) => r.id === existingTarget.id);
        if (idx !== -1) state.recipes[idx] = stored;
      } else {
        state.recipes.unshift(stored);
        if (asVariant && existingTarget?.imagePath) {
          cloneCloudImageToVariantInBackground(stored, existingTarget.imagePath);
        }
      }
      selectedRecipeId = stored.id;
      saveState();

      if (act === "save-and-plan-rec") {
        closeModal("modal-ai-analyst");
        recipesSubTab = "plan";
        switchTab("recipes");
        openPlanModal({
          mode: "recipe",
          recipeId: stored.id,
          dateStr: getDateStrWithOffset(0),
          slot: inferSlotFromMealCategory(stored.mealCategory || guessRecipeMealCategory(stored))
        });
        showToast(`💾 Zapisano „${stored.name}” — wybierz dzień w Planie`);
      } else {
        closeModal("modal-ai-analyst");
        recipesSubTab = "cookbook";
        switchTab("recipes");
        showToast(
          isOverwrite
            ? `✏️ Nadpisano przepis „${stored.name}”!`
            : asVariant
            ? `📑 Zapisano nowy wariant „${stored.name}”!`
            : `💾 Zapisano przepis „${stored.name}”!`
        );
      }
      return;
    }

    if (act === "add-rec-missing" && msgObj?.recipe) {
      const tempStored = buildStoredRecipeFromAiObject(msgObj.recipe);
      const evalRes = evaluateRecipe(tempStored);
      const added = addEvaluatedMissingToShopping(evalRes.details, `Propozycja AI: ${tempStored.name}`);
      saveState();
      renderAll();
      showToast(
        added > 0
          ? `🛒 Dodano ${added} ${pluralizePl(added, "brakujący składnik", "brakujące składniki", "brakujących składników")} na zakupy`
          : "Te składniki są już na liście"
      );
      return;
    }

    if (act === "reject-rec" && msgObj?.recipe) {
      const rejectedTitle = String(msgObj.recipe.name || "").trim();
      if (rejectedTitle) {
        rejectedAiRecipeNames.push(rejectedTitle);
        rememberAiSuggestedNames([rejectedTitle]);
      }
      const prompt = rejectedTitle
        ? `Odrzucam propozycję „${rejectedTitle}” — zaproponuj 4 zupełnie inne pomysły z zachowaniem moich wcześniejszych wymagań z rozmowy i filtrów`
        : "Zaproponuj 4 zupełnie inne pomysły z zachowaniem moich wcześniejszych wymagań z rozmowy i filtrów";
      sendAiUserTurn("🔄 Inny pomysł", async (apiKey, prevHistory) =>
        callGeminiAssistantChat(apiKey, prevHistory, prompt)
      );
      return;
    }

    if (act === "save-full-plan" && msgObj?.plan) {
      const days = Array.isArray(msgObj.plan.days) ? msgObj.plan.days : [];
      let added = 0;
      days.forEach((d, idx) => {
        if (!d?.mealName) return;
        const dateStr = d.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(d.dateStr) ? d.dateStr : getDateStrWithOffset(idx);
        const dayName = getPolishDayName(dateStr);
        const slot = normalizeMealSlot(d.slot, `${d.mealName || ""} ${msgObj.plan.summary || ""}`);
        const cleanDaySide = cleanClassicSideNote(d.kidsSide);
        const noteParts = [d.prepNote, cleanDaySide ? `🥖 Dodatek klasyczny: ${cleanDaySide}` : ""].filter(Boolean).join(" · ");
        state.mealPlan.push({
          id: uid("mp"),
          recipeId: null,
          customTitle: d.mealName,
          dateStr,
          day: dayName,
          slot,
          memberName: "",
          prepNote: noteParts
        });
        d._savedToCalendar = true;
        added++;
      });
      msgObj.plan._savedFull = true;
      saveState();
      closeModal("modal-ai-analyst");
      focusMealPlanBox();
      showToast(`📅 Wstawiono plan (${added} ${pluralizePl(added, "dzień", "dni", "dni")}) do Kalendarza!`);
      return;
    }

    if (act === "save-plan-day" && msgObj?.plan) {
      const idx = Number(btn.dataset.dayIdx);
      const d = msgObj.plan.days?.[idx];
      if (!d?.mealName) return;
      const dateStr = d.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(d.dateStr) ? d.dateStr : getDateStrWithOffset(idx);
      const dayName = getPolishDayName(dateStr);
      const slot = normalizeMealSlot(d.slot, `${d.mealName || ""} ${msgObj.plan.summary || ""}`);
      const slotMeta = MEAL_SLOTS.find((ms) => ms.id === slot) || MEAL_SLOTS[1];
      const noteParts = [d.prepNote, d.kidsSide ? `👶 ${d.kidsSide}` : ""].filter(Boolean).join(" · ");
      state.mealPlan.push({
        id: uid("mp"),
        recipeId: null,
        customTitle: d.mealName,
        dateStr,
        day: dayName,
        slot,
        memberName: "",
        prepNote: noteParts
      });
      d._savedToCalendar = true;
      saveState();
      renderAll();
      btn.disabled = true;
      btn.textContent = "✓ W kalendarzu";
      showToast(
        `📅 Dodano „${d.mealName}” (${dayName} — ${slotMeta.label}) do Kalendarza`,
        () => focusMealPlanBox(),
        "Zobacz plan"
      );
      return;
    }

    if (act === "add-plan-missing" && msgObj?.plan) {
      const days = Array.isArray(msgObj.plan.days) ? msgObj.plan.days : [];
      const targetListId = getTargetShoppingListId();
      let added = 0;
      days.forEach((d) => {
        (Array.isArray(d.missingIngredients) ? d.missingIngredients : []).forEach((m) => {
          const name = String(m?.name || "").trim();
          if (!name) return;
          const already = state.shoppingList.some((s) => !s.checked && normSimple(s.name) === normSimple(name));
          if (already) return;
          const matched = findMatchingProduct(name);
          const cat = migrateCategoryName(m.category || matched?.category || guessCategoryByName(name), name);
          state.shoppingList.unshift({
            id: uid("s"),
            productId: matched ? matched.id : null,
            name: matched ? matched.name : name,
            category: cat,
            listId: targetListId,
            amount: m.amount ? Number(m.amount) : null,
            unit: m.amount ? m.unit || "szt." : null,
            source: "recipe",
            sourceLabel: "Plan AI (zero marnowania)",
            checked: false,
            targetLocation: matched ? getPreferredLocation(matched) : getDefaultLocationForCategory(cat, name)
          });
          added++;
        });
      });
      saveState();
      renderAll();
      showToast(
        added > 0
          ? `🛒 Dodano ${added} ${pluralizePl(added, "składnik", "składniki", "składników")} z planu AI na zakupy`
          : "Braki są już na liście zakupów"
      );
    }
  });

  // Shelves, Kitchen Cabinets & Zone Sections (Universal Edit / Create / Delete)
  function findZoneSectionById(sectionId) {
    if (!sectionId) return null;
    const customShelf = (state.shelves || []).find((s) => s.id === sectionId);
    if (customShelf) {
      return {
        kind: "custom-shelf",
        id: customShelf.id,
        name: customShelf.name,
        icon: customShelf.icon || "🗄️",
        location: customShelf.location || "spizarnia",
        builtIn: false
      };
    }
    const customCab = (state.kitchenCabinets || []).find((c) => c.id === sectionId);
    if (customCab) {
      return {
        kind: "custom-cab",
        id: customCab.id,
        name: customCab.name,
        icon: customCab.icon || "🗄️",
        location: "kuchnia",
        builtIn: false
      };
    }
    for (const loc of LOCATIONS) {
      const defs = loc.id === "kuchnia" ? DEFAULT_KITCHEN_CABINETS : DEFAULT_ZONE_SECTIONS[loc.id] || [];
      const foundDef = defs.find((d) => d.id === sectionId);
      if (foundDef) {
        const ov = state.zoneSectionOverrides?.[sectionId] || {};
        return {
          kind: "builtin-zone-sec",
          id: foundDef.id,
          name: ov.name && String(ov.name).trim() ? String(ov.name).trim() : foundDef.name,
          icon: (ov.icon && String(ov.icon).trim()) || foundDef.icon || "🗄️",
          location: loc.id,
          builtIn: true
        };
      }
    }
    return null;
  }

  function openShelfModal(shelfId = null, defaultLoc = "") {
    const form = document.getElementById("form-shelf");
    if (!form) return;
    form.reset();
    const delBtn = document.getElementById("btn-delete-shelf");
    const locSel = document.getElementById("shelf-location");
    const locField = locSel?.closest(".field");
    const iconEl = document.getElementById("shelf-icon");
    if (iconEl) delete iconEl.dataset.manualEdit;

    if (shelfId) {
      const sec = findZoneSectionById(shelfId);
      if (!sec) return;
      const isKitchen = sec.location === "kuchnia";
      document.getElementById("modal-shelf-title").textContent = isKitchen
        ? "✏️ Edytuj szafkę w Kuchni"
        : "✏️ Edytuj dział / półkę";
      document.getElementById("shelf-id").value = sec.id;
      document.getElementById("shelf-icon").value = sec.icon || "🗄️";
      if (iconEl) iconEl.dataset.manualEdit = "1";
      document.getElementById("shelf-name").value = sec.name || "";
      if (locSel) locSel.value = sec.location || defaultLoc || "spizarnia";
      locField?.classList.toggle("hidden", sec.builtIn);
      const canDelete = sec.id !== "cab_przyprawy" && getZoneSections(sec.location || "spizarnia").length > 1;
      delBtn?.classList.toggle("hidden", !canDelete);
    } else {
      const targetLoc = defaultLoc || active3DZone || "spizarnia";
      const isKitchen = targetLoc === "kuchnia";
      document.getElementById("modal-shelf-title").textContent = isKitchen
        ? "🥣 Nowa szafka w Kuchni"
        : "🗄️ Nowy dział / półka";
      document.getElementById("shelf-id").value = "";
      document.getElementById("shelf-icon").value = "🗄️";
      document.getElementById("shelf-name").value = "";
      if (locSel) locSel.value = targetLoc;
      locField?.classList.remove("hidden");
      delBtn?.classList.add("hidden");
    }
    openModal("modal-shelf");
    setTimeout(() => document.getElementById("shelf-name")?.focus(), 50);
  }

  document.getElementById("pantry-group-mode")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-gmode]");
    if (!btn) return;
    pantryGroupMode = btn.dataset.gmode;
    document.querySelectorAll("#pantry-group-mode .seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.gmode === pantryGroupMode);
    });
    renderPantry();
  });

  document.getElementById("btn-add-shelf")?.addEventListener("click", () => openShelfModal());

  document.getElementById("btn-quick-add-cabinet")?.addEventListener("click", async () => {
    const name = await askPrompt("Nazwa nowej szafki w Kuchni (np. Kawa i herbata, Makarony):");
    if (!name || !name.trim()) return;
    const cleanName = name.trim();
    const newCab = { id: uid("cab"), name: cleanName, icon: "🗄️" };
    if (!Array.isArray(state.kitchenCabinets)) state.kitchenCabinets = [];
    state.kitchenCabinets.push(newCab);
    saveState();
    populateKitchenCabinetSelect();
    const sel = document.getElementById("prod-kitchen-cabinet");
    if (sel) sel.value = newCab.id;
    showToast(`Dodano szafkę „${cleanName}”`);
  });

  document.getElementById("btn-quick-add-shelf")?.addEventListener("click", async () => {
    const name = await askPrompt("Nazwa nowej półki / szuflady (np. Szuflada z przyprawami, Regał 1 — Sypkie):");
    if (!name || !name.trim()) return;
    const clean = name.trim();
    const newShelf = { id: uid("sh"), name: clean, icon: "🗄️", location: "" };
    state.shelves.push(newShelf);
    saveState();
    populateShelfSelect();
    document.getElementById("prod-shelf").value = newShelf.id;
    showToast(`Dodano półkę „${clean}”`);
  });

  document.getElementById("shelf-icon")?.addEventListener("input", (e) => {
    e.currentTarget.dataset.manualEdit = "1";
  });

  document.getElementById("shelf-name")?.addEventListener("input", (e) => {
    const iconEl = document.getElementById("shelf-icon");
    if (!iconEl || iconEl.dataset.manualEdit === "1") return;
    const loc = document.getElementById("shelf-location")?.value || active3DZone || "";
    iconEl.value = guessZoneSectionIcon(e.target.value, loc);
  });

  document.getElementById("shelf-presets")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-shelf-preset]");
    if (!chip) return;
    const [icon, name, loc] = chip.dataset.shelfPreset.split("|");
    const iconEl = document.getElementById("shelf-icon");
    if (iconEl) {
      iconEl.value = icon || "🗄️";
      iconEl.dataset.manualEdit = "1";
    }
    document.getElementById("shelf-name").value = name || "";
    if (!document.getElementById("shelf-id").value) {
      document.getElementById("shelf-location").value = loc || active3DZone || "spizarnia";
    }
  });

  document.getElementById("form-shelf")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("shelf-id").value;
    const name = document.getElementById("shelf-name").value.trim();
    const location = document.getElementById("shelf-location").value || active3DZone || "spizarnia";
    const iconRaw = (document.getElementById("shelf-icon").value || "").trim();
    const icon = iconRaw || guessZoneSectionIcon(name, location);
    if (!name) return;

    if (id) {
      const sec = findZoneSectionById(id);
      const prevLoc = sec?.location || "";
      const migrateZoneOrder = (fromLoc, toLoc) => {
        if (!fromLoc || !toLoc || fromLoc === toLoc || !state.zoneSectionOrders) return;
        if (Array.isArray(state.zoneSectionOrders[fromLoc])) {
          state.zoneSectionOrders[fromLoc] = state.zoneSectionOrders[fromLoc].filter((k) => k !== id);
        }
        if (Array.isArray(state.zoneSectionOrders[toLoc]) && !state.zoneSectionOrders[toLoc].includes(id)) {
          state.zoneSectionOrders[toLoc].push(id);
        }
      };
      if (sec?.kind === "custom-shelf") {
        const sh = state.shelves.find((s) => s.id === id);
        if (sh) {
          sh.icon = icon;
          sh.name = name;
          if (location === "kuchnia") {
            state.shelves = state.shelves.filter((s) => s.id !== id);
            if (!Array.isArray(state.kitchenCabinets)) state.kitchenCabinets = [];
            state.kitchenCabinets.push({ id, name, icon });
            migrateZoneOrder(prevLoc, "kuchnia");
            state.products.forEach((p) => {
              const hadRef = p.shelfId === id || (prevLoc && p.zoneShelves?.[prevLoc] === id);
              if (!hadRef) return;
              if (p.shelfId === id) p.shelfId = "";
              if (!p.zoneShelves || typeof p.zoneShelves !== "object") p.zoneShelves = {};
              if (prevLoc && p.zoneShelves[prevLoc] === id) delete p.zoneShelves[prevLoc];
              p.kitchenCabinetId = id;
              p.zoneShelves.kuchnia = id;
            });
          } else {
            sh.location = location;
            if (prevLoc && prevLoc !== location) {
              migrateZoneOrder(prevLoc, location);
              state.products.forEach((p) => {
                if (p.zoneShelves?.[prevLoc] === id) {
                  delete p.zoneShelves[prevLoc];
                  p.zoneShelves[location] = id;
                }
              });
            }
          }
        }
      } else if (sec?.kind === "custom-cab") {
        const cab = (state.kitchenCabinets || []).find((c) => c.id === id);
        if (cab) {
          if (location && location !== "kuchnia") {
            state.kitchenCabinets = state.kitchenCabinets.filter((c) => c.id !== id);
            state.shelves.push({ id, name, icon, location });
            migrateZoneOrder("kuchnia", location);
            state.products.forEach((p) => {
              const hadRef = p.kitchenCabinetId === id || p.zoneShelves?.kuchnia === id;
              if (!hadRef) return;
              if (p.kitchenCabinetId === id) p.kitchenCabinetId = "";
              if (!p.zoneShelves || typeof p.zoneShelves !== "object") p.zoneShelves = {};
              if (p.zoneShelves.kuchnia === id) delete p.zoneShelves.kuchnia;
              p.shelfId = id;
              p.zoneShelves[location] = id;
            });
          } else {
            cab.name = name;
            cab.icon = icon;
          }
        }
      } else if (sec?.kind === "builtin-zone-sec") {
        if (!state.zoneSectionOverrides || typeof state.zoneSectionOverrides !== "object") {
          state.zoneSectionOverrides = {};
        }
        state.zoneSectionOverrides[id] = {
          ...(state.zoneSectionOverrides[id] || {}),
          name,
          icon,
          deleted: false
        };
      }
      showToast(`Zaktualizowano „${name}”`);
    } else {
      const created = createCustomSectionInZone(location, name, icon);
      if (created) {
        expandedKitchenGroups.add(`kcab:${location}:${created.id}`);
      }
      showToast(`Dodano „${name}”`);
    }
    saveState();
    populateShelfSelect();
    populateKitchenCabinetSelect();
    closeModal("modal-shelf");
    renderPantry();
  });

  document.getElementById("btn-delete-shelf")?.addEventListener("click", async () => {
    const id = document.getElementById("shelf-id").value;
    if (!id) return;
    if (id === "cab_przyprawy") {
      showToast("Sekcja 🧂 Przyprawy jest wymagana w Kuchni — możesz zmienić jej nazwę lub ikonę.");
      return;
    }
    const sec = findZoneSectionById(id);
    if (!sec) return;
    const zoneSecs = getZoneSections(sec.location || "spizarnia");
    if (zoneSecs.length <= 1) {
      showToast("W każdym miejscu musi pozostać przynajmniej jeden dział");
      return;
    }
    if (
      !(await askConfirm(
        `Usunąć „${sec.name}”? Produkty z tego działu nie znikną — zostaną bezpiecznie przeniesione do „Inne”.`
      ))
    ) {
      return;
    }
    if (sec.kind === "custom-shelf") {
      state.shelves = (state.shelves || []).filter((s) => s.id !== id);
    } else if (sec.kind === "custom-cab") {
      state.kitchenCabinets = (state.kitchenCabinets || []).filter((c) => c.id !== id);
    } else if (sec.kind === "builtin-zone-sec") {
      if (!state.zoneSectionOverrides || typeof state.zoneSectionOverrides !== "object") {
        state.zoneSectionOverrides = {};
      }
      state.zoneSectionOverrides[id] = { ...(state.zoneSectionOverrides[id] || {}), deleted: true };
    }
    if (state.zoneSectionOrders?.[sec.location]) {
      state.zoneSectionOrders[sec.location] = state.zoneSectionOrders[sec.location].filter((k) => k !== id);
    }
    state.products.forEach((p) => {
      if (p.shelfId === id) p.shelfId = "";
      if (p.kitchenCabinetId === id) p.kitchenCabinetId = "";
      if (p.zoneShelves && typeof p.zoneShelves === "object") {
        Object.keys(p.zoneShelves).forEach((lk) => {
          if (p.zoneShelves[lk] === id) delete p.zoneShelves[lk];
        });
      }
    });
    saveState();
    populateShelfSelect();
    populateKitchenCabinetSelect();
    closeModal("modal-shelf");
    renderPantry();
    showToast(`Usunięto „${sec.name}”`);
  });

  function openSpiceGroupModal(groupKey = null) {
    const titleEl = document.getElementById("modal-spice-group-title");
    const idEl = document.getElementById("spice-group-id");
    const iconEl = document.getElementById("spice-group-icon");
    const nameEl = document.getElementById("spice-group-name");
    const delBtn = document.getElementById("btn-delete-spice-group");
    if (!idEl || !iconEl || !nameEl) return;

    const allGroups = getOrderedSpiceGroups();
    const existing = groupKey ? allGroups.find((g) => g.key === groupKey || g.id === groupKey) : null;
    if (existing) {
      if (titleEl) titleEl.textContent = "✏️ Edytuj dział przypraw";
      idEl.value = existing.key;
      iconEl.value = existing.icon || "🧂";
      iconEl.dataset.manualEdit = "1";
      nameEl.value = existing.name;
      delBtn?.classList.toggle("hidden", allGroups.length <= 1);
    } else {
      if (titleEl) titleEl.textContent = "🧂 Nowy dział przypraw";
      idEl.value = "";
      iconEl.value = "🧂";
      delete iconEl.dataset.manualEdit;
      nameEl.value = "";
      delBtn?.classList.add("hidden");
    }
    openModal("modal-spice-group");
    setTimeout(() => nameEl.focus(), 50);
  }

  document.getElementById("spice-group-icon")?.addEventListener("input", (e) => {
    e.currentTarget.dataset.manualEdit = "1";
  });

  document.getElementById("spice-group-name")?.addEventListener("input", (e) => {
    const iconEl = document.getElementById("spice-group-icon");
    if (!iconEl || iconEl.dataset.manualEdit === "1") return;
    iconEl.value = guessSpiceGroupIcon(e.target.value);
  });

  document.getElementById("spice-group-presets")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-spice-grp-preset]");
    if (!chip) return;
    const [icon, name] = chip.dataset.spiceGrpPreset.split("|");
    const iconEl = document.getElementById("spice-group-icon");
    const nameEl = document.getElementById("spice-group-name");
    if (iconEl) {
      iconEl.value = icon || "🧂";
      iconEl.dataset.manualEdit = "1";
    }
    if (nameEl) nameEl.value = name || "";
  });

  document.getElementById("form-spice-group")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("spice-group-id")?.value || "";
    const icon = (document.getElementById("spice-group-icon")?.value || "").trim() || "🧂";
    const name = (document.getElementById("spice-group-name")?.value || "").trim();
    if (!name) return;

    const allGroups = getOrderedSpiceGroups();
    const duplicate = allGroups.find(
      (g) => normSimple(g.name) === normSimple(name) && g.key !== id && g.id !== id
    );
    if (duplicate) {
      showToast(`Dział „${duplicate.name}” już istnieje`);
      return;
    }

    if (id) {
      const customGrp = (state.customSpiceGroups || []).find((g) => g.id === id);
      if (customGrp) {
        customGrp.name = name;
        customGrp.icon = icon;
      } else {
        if (!state.spiceGroupOverrides || typeof state.spiceGroupOverrides !== "object") {
          state.spiceGroupOverrides = {};
        }
        state.spiceGroupOverrides[id] = {
          ...(state.spiceGroupOverrides[id] || {}),
          name,
          icon,
          deleted: false
        };
      }
      showToast(`Zaktualizowano dział „${name}”`);
    } else {
      const created = createCustomSpiceGroup(name, icon);
      if (created) {
        expandedKitchenGroups.add(`spice:kuchnia:${created.key}`);
      }
      showToast(`Dodano dział przypraw „${name}”`);
    }
    saveState();
    populateSpiceGroupSelects();
    closeModal("modal-spice-group");
    renderAll();
  });

  document.getElementById("btn-delete-spice-group")?.addEventListener("click", async () => {
    const id = document.getElementById("spice-group-id")?.value || "";
    if (!id) return;
    const allGroups = getOrderedSpiceGroups();
    if (allGroups.length <= 1) {
      showToast("Musi pozostać przynajmniej jeden dział przypraw");
      return;
    }
    const grp = allGroups.find((g) => g.key === id || g.id === id);
    if (
      !(await askConfirm(
        `Usunąć dział przypraw „${grp?.name || id}”? Przyprawy z tego działu nie znikną — trafią bezpiecznie do pozostałego działu.`
      ))
    ) {
      return;
    }
    const isCustom = (state.customSpiceGroups || []).some((g) => g.id === id);
    if (isCustom) {
      state.customSpiceGroups = (state.customSpiceGroups || []).filter((g) => g.id !== id);
    } else {
      if (!state.spiceGroupOverrides || typeof state.spiceGroupOverrides !== "object") {
        state.spiceGroupOverrides = {};
      }
      state.spiceGroupOverrides[id] = { ...(state.spiceGroupOverrides[id] || {}), deleted: true };
    }
    if (Array.isArray(state.spiceGroupOrder)) {
      state.spiceGroupOrder = state.spiceGroupOrder.filter((k) => k !== id);
    }
    const remainingGroups = getOrderedSpiceGroups();
    const fallbackKey =
      remainingGroups.find((g) => g.isFallbackCustom)?.key || remainingGroups[remainingGroups.length - 1]?.key || "";
    state.products.forEach((p) => {
      if (p.spiceGroup === id) {
        p.spiceGroup = "";
      } else if (!isCustom && !p.spiceGroup && classifySpiceForRack(p.name).groupName === id && fallbackKey) {
        p.spiceGroup = fallbackKey;
      }
    });
    saveState();
    populateSpiceGroupSelects();
    closeModal("modal-spice-group");
    renderAll();
    showToast("Usunięto dział przypraw");
  });

  // Universal Entity Edit Modal (Recipe Chapters, Main Categories, Family Members, Kitchen Equipment, Pantry Staples)
  function openEntityEditModal(type, keyOrId = null) {
    const titleEl = document.getElementById("entity-edit-title");
    const iconWrap = document.getElementById("entity-edit-icon-wrap");
    const iconEl = document.getElementById("entity-edit-icon");
    const nameLbl = document.getElementById("entity-edit-name-label");
    const nameEl = document.getElementById("entity-edit-name");
    const memberExtra = document.getElementById("entity-edit-member-extra");
    const ageEl = document.getElementById("entity-edit-age");
    const ketoEl = document.getElementById("entity-edit-keto");
    const catExtra = document.getElementById("entity-edit-cat-extra");
    const catRecEl = document.getElementById("entity-edit-cat-recipes");
    const delBtn = document.getElementById("btn-entity-edit-delete");
    if (!nameEl || !iconEl) return;

    entityEditContext = { type, keyOrId };
    iconWrap?.classList.remove("hidden");
    memberExtra?.classList.add("hidden");
    catExtra?.classList.add("hidden");
    delBtn?.classList.add("hidden");

    if (type === "rec-cat-new") {
      if (titleEl) titleEl.textContent = "➕ Nowy dział przepisów";
      if (nameLbl) nameLbl.textContent = "Nazwa działu (np. Koktajle, Grill)";
      iconEl.value = "🍽️";
      nameEl.value = "";
    } else if (type === "rec-cat") {
      const cat = getAllRecipeCategories().find((c) => c.key === keyOrId);
      if (!cat) return;
      if (titleEl) titleEl.textContent = "✏️ Edytuj dział przepisów";
      if (nameLbl) nameLbl.textContent = "Nazwa działu";
      iconEl.value = cat.icon || "🍽️";
      nameEl.value = cat.label || cat.key;
      if (cat.key !== "Inne") delBtn?.classList.remove("hidden");
    } else if (type === "pantry-cat") {
      const cat = getAllCategories().find((c) => c.key === keyOrId);
      if (!cat) return;
      if (titleEl) titleEl.textContent = "✏️ Edytuj kategorię Spiżarni";
      if (nameLbl) nameLbl.textContent = "Nazwa kategorii";
      iconEl.value = cat.icon || "📦";
      nameEl.value = cat.label || cat.key;
      catExtra?.classList.remove("hidden");
      if (catRecEl) catRecEl.checked = cat.includeInRecipes !== false;
      if (cat.key !== "Inne") delBtn?.classList.remove("hidden");
    } else if (type === "member") {
      const m = state.familyMembers.find((fm) => fm.id === keyOrId);
      if (!m) return;
      if (titleEl) titleEl.textContent = "✏️ Edytuj domownika";
      if (nameLbl) nameLbl.textContent = "Imię domownika";
      iconWrap?.classList.add("hidden");
      memberExtra?.classList.remove("hidden");
      nameEl.value = m.name || "";
      if (ageEl) ageEl.value = m.age !== null && m.age !== "" ? m.age : "";
      const isChild = m.age !== null && m.age !== "" && Number(m.age) < 18;
      if (ketoEl) {
        ketoEl.disabled = isChild;
        ketoEl.checked = !isChild && m.diet === "keto";
      }
      delBtn?.classList.remove("hidden");
    } else if (type === "equipment") {
      const eq = getKitchenEquipment().find((e) => e.id === keyOrId);
      if (!eq) return;
      if (titleEl) titleEl.textContent = "✏️ Edytuj sprzęt kuchenny";
      if (nameLbl) nameLbl.textContent = "Nazwa sprzętu";
      iconEl.value = eq.icon || "🍳";
      nameEl.value = eq.name || "";
      delBtn?.classList.remove("hidden");
    } else if (type === "staple") {
      if (titleEl) titleEl.textContent = "✏️ Edytuj produkt bazowy";
      if (nameLbl) nameLbl.textContent = "Nazwa w Bazie kuchennej";
      iconWrap?.classList.add("hidden");
      nameEl.value = keyOrId || "";
      delBtn?.classList.remove("hidden");
    }

    openModal("modal-entity-edit");
    setTimeout(() => nameEl.focus(), 50);
  }

  document.getElementById("entity-edit-age")?.addEventListener("input", (e) => {
    const val = e.target.value.trim();
    const ketoEl = document.getElementById("entity-edit-keto");
    if (!ketoEl) return;
    if (val !== "" && Number(val) < 18) {
      ketoEl.checked = false;
      ketoEl.disabled = true;
    } else {
      ketoEl.disabled = false;
    }
  });

  document.getElementById("form-entity-edit")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!entityEditContext) return;
    const { type, keyOrId } = entityEditContext;
    const name = (document.getElementById("entity-edit-name")?.value || "").trim();
    const icon = (document.getElementById("entity-edit-icon")?.value || "").trim();
    if (!name) return;

    if (type === "rec-cat-new") {
      if (getAllRecipeCategories().some((c) => normSimple(c.label || c.key) === normSimple(name))) {
        showToast(`Dział „${name}” już istnieje`);
        return;
      }
      const defIcon = normSimple(name).includes("salatk") ? "🥗" : "🍽️";
      state.customRecipeCategories.push({ key: name, icon: icon || defIcon });
      saveState();
      populateCategorySelects();
      closeModal("modal-entity-edit");
      renderRecipes();
      showToast(`Dodano dział „${name}”`);
      return;
    }

    if (type === "rec-cat") {
      const cat = getAllRecipeCategories().find((c) => c.key === keyOrId);
      if (!cat) return;
      const chosenIcon = icon || cat.icon || "🍽️";
      if (cat.builtIn) {
        if (!state.recipeCategoryOverrides || typeof state.recipeCategoryOverrides !== "object") {
          state.recipeCategoryOverrides = {};
        }
        state.recipeCategoryOverrides[cat.key] = {
          ...(state.recipeCategoryOverrides[cat.key] || {}),
          name,
          icon: chosenIcon,
          deleted: false
        };
      } else {
        const custom = state.customRecipeCategories.find((c) => c.key === cat.key);
        if (custom) {
          const oldKey = custom.key;
          custom.key = name;
          custom.icon = chosenIcon;
          state.recipes.forEach((r) => {
            if (r.mealCategory === oldKey) r.mealCategory = name;
          });
          if (activeCookbookCategory === oldKey) activeCookbookCategory = name;
          if (recipeCategoryFilter === oldKey) recipeCategoryFilter = name;
        }
      }
      saveState();
      populateCategorySelects();
      closeModal("modal-entity-edit");
      renderRecipes();
      showToast(`Zaktualizowano dział „${name}”`);
      return;
    }

    if (type === "pantry-cat") {
      const cat = getAllCategories().find((c) => c.key === keyOrId);
      if (!cat) return;
      const chosenIcon = icon || cat.icon || "📦";
      const incRecipes = Boolean(document.getElementById("entity-edit-cat-recipes")?.checked);
      if (cat.builtIn) {
        if (!state.categoryOverrides || typeof state.categoryOverrides !== "object") {
          state.categoryOverrides = {};
        }
        state.categoryOverrides[cat.key] = {
          ...(state.categoryOverrides[cat.key] || {}),
          name,
          icon: chosenIcon,
          deleted: false
        };
        state.categoryRecipeFlags[cat.key] = incRecipes;
      } else {
        const custom = state.customCategories.find((c) => c.key === cat.key);
        if (custom) {
          const oldKey = custom.key;
          if (
            normSimple(name) !== normSimple(oldKey) &&
            getAllCategories().some((c) => c.key !== oldKey && normSimple(c.label || c.key) === normSimple(name))
          ) {
            showToast(`Kategoria „${name}” już istnieje`);
            return;
          }
          custom.key = name;
          custom.icon = chosenIcon;
          custom.includeInRecipes = incRecipes;
          delete state.categoryRecipeFlags[oldKey];
          state.categoryRecipeFlags[name] = incRecipes;
          state.products.forEach((p) => {
            if (p.category === oldKey) p.category = name;
          });
          state.shoppingList.forEach((i) => {
            if (i.category === oldKey) i.category = name;
          });
          state.recipes.forEach((r) => {
            (r.ingredients || []).forEach((ing) => {
              if (ing.category === oldKey) ing.category = name;
            });
          });
          if (oldKey !== name) {
            if (Array.isArray(state.pantryCategoryOrder)) {
              state.pantryCategoryOrder = state.pantryCategoryOrder.map((k) => (k === oldKey ? name : k));
            }
            if (state.shoppingCategoryOrders && typeof state.shoppingCategoryOrders === "object") {
              Object.keys(state.shoppingCategoryOrders).forEach((lid) => {
                if (Array.isArray(state.shoppingCategoryOrders[lid])) {
                  state.shoppingCategoryOrders[lid] = state.shoppingCategoryOrders[lid].map((k) =>
                    k === oldKey ? name : k
                  );
                }
              });
            }
            if (state.categoryMemory && typeof state.categoryMemory === "object") {
              Object.keys(state.categoryMemory).forEach((mk) => {
                if (state.categoryMemory[mk] === oldKey) state.categoryMemory[mk] = name;
              });
            }
          }
        }
      }
      saveState();
      populateCategorySelects();
      renderCategoriesSettings();
      closeModal("modal-entity-edit");
      renderAll();
      showToast(`Zaktualizowano kategorię „${name}”`);
      return;
    }

    if (type === "member") {
      const m = state.familyMembers.find((fm) => fm.id === keyOrId);
      if (!m) return;
      const ageRaw = (document.getElementById("entity-edit-age")?.value || "").trim();
      const age = ageRaw !== "" && !Number.isNaN(Number(ageRaw)) ? Math.max(0, Math.round(Number(ageRaw))) : null;
      const isChild = age !== null && age < 18;
      const keto = !isChild && Boolean(document.getElementById("entity-edit-keto")?.checked);
      m.name = name;
      m.age = age;
      m.diet = keto ? "keto" : "standard";
      saveState();
      renderFamilySettings();
      closeModal("modal-entity-edit");
      renderAll();
      showToast(`Zaktualizowano domownika: ${name}`);
      return;
    }

    if (type === "equipment") {
      if (!Array.isArray(state.kitchenEquipment)) state.kitchenEquipment = getKitchenEquipment();
      const eq = state.kitchenEquipment.find((item) => item.id === keyOrId);
      if (eq) {
        eq.name = name;
        eq.icon = icon || guessEquipmentIcon(name);
      }
      saveState();
      renderEquipmentSettings();
      renderAiEquipmentStyleChips();
      closeModal("modal-entity-edit");
      renderDecideMeal();
      showToast(`Zaktualizowano sprzęt: ${name}`);
      return;
    }

    if (type === "staple") {
      const current = getPantryStaples();
      state.pantryStaples = current.map((st) => (st === keyOrId ? name : st));
      saveState();
      renderStaplesSettings();
      closeModal("modal-entity-edit");
      renderAll();
      showToast(`Zaktualizowano wpis w Bazie kuchennej: ${name}`);
    }
  });

  document.getElementById("btn-entity-edit-delete")?.addEventListener("click", async () => {
    if (!entityEditContext) return;
    const { type, keyOrId } = entityEditContext;

    if (type === "rec-cat") {
      if (keyOrId === "Inne") return;
      const cat = getAllRecipeCategories().find((c) => c.key === keyOrId);
      const disp = cat?.label || keyOrId;
      if (!(await askConfirm(`Usunąć dział przepisów „${disp}”? Przepisy z tego działu trafią do „Inne”.`))) return;
      if (cat?.builtIn) {
        if (!state.recipeCategoryOverrides || typeof state.recipeCategoryOverrides !== "object") {
          state.recipeCategoryOverrides = {};
        }
        state.recipeCategoryOverrides[keyOrId] = {
          ...(state.recipeCategoryOverrides[keyOrId] || {}),
          deleted: true
        };
      } else {
        state.customRecipeCategories = state.customRecipeCategories.filter((c) => c.key !== keyOrId);
      }
      state.recipes.forEach((r) => {
        if ((r.mealCategory || guessRecipeMealCategory(r)) === keyOrId) r.mealCategory = "Inne";
      });
      if (activeCookbookCategory === keyOrId) activeCookbookCategory = null;
      if (recipeCategoryFilter === keyOrId) recipeCategoryFilter = "all";
      saveState();
      populateCategorySelects();
      closeModal("modal-entity-edit");
      renderRecipes();
      showToast(`Usunięto dział „${disp}”`);
      return;
    }

    if (type === "pantry-cat") {
      if (keyOrId === "Inne") return;
      const cat = getAllCategories().find((c) => c.key === keyOrId);
      const disp = cat?.label || keyOrId;
      if (!(await askConfirm(`Usunąć kategorię „${disp}”? Produkty z niej trafią do „Inne”.`))) return;
      if (cat?.builtIn) {
        if (!state.categoryOverrides || typeof state.categoryOverrides !== "object") state.categoryOverrides = {};
        state.categoryOverrides[keyOrId] = { ...(state.categoryOverrides[keyOrId] || {}), deleted: true };
      } else {
        state.customCategories = state.customCategories.filter((c) => c.key !== keyOrId);
      }
      delete state.categoryRecipeFlags[keyOrId];
      if (state.categoryMemory && typeof state.categoryMemory === "object") {
        Object.keys(state.categoryMemory).forEach((mk) => {
          if (state.categoryMemory[mk] === keyOrId) delete state.categoryMemory[mk];
        });
      }
      state.products.forEach((p) => {
        if (p.category === keyOrId) p.category = "Inne";
      });
      state.shoppingList.forEach((i) => {
        if (i.category === keyOrId) i.category = "Inne";
      });
      state.recipes.forEach((r) => {
        (r.ingredients || []).forEach((ing) => {
          if (ing.category === keyOrId) ing.category = "Inne";
        });
      });
      saveState();
      populateCategorySelects();
      renderCategoriesSettings();
      closeModal("modal-entity-edit");
      renderAll();
      showToast(`Usunięto kategorię „${disp}”`);
      return;
    }

    if (type === "member") {
      const m = state.familyMembers.find((fm) => fm.id === keyOrId);
      if (!m) return;
      if (!(await askConfirm(`Usunąć domownika „${m.name}”?`))) return;
      state.familyMembers = state.familyMembers.filter((fm) => fm.id !== keyOrId);
      if (memberFilter === keyOrId) memberFilter = "all";
      saveState();
      renderFamilySettings();
      closeModal("modal-entity-edit");
      renderAll();
      showToast(`Usunięto domownika „${m.name}”`);
      return;
    }

    if (type === "equipment") {
      if (!Array.isArray(state.kitchenEquipment)) state.kitchenEquipment = getKitchenEquipment();
      const eq = state.kitchenEquipment.find((item) => item.id === keyOrId);
      state.kitchenEquipment = state.kitchenEquipment.filter((item) => item.id !== keyOrId);
      saveState();
      renderEquipmentSettings();
      renderAiEquipmentStyleChips();
      closeModal("modal-entity-edit");
      renderDecideMeal();
      if (eq) showToast(`Usunięto sprzęt „${eq.name}”`);
      return;
    }

    if (type === "staple") {
      state.pantryStaples = getPantryStaples().filter((s) => s !== keyOrId);
      saveState();
      renderStaplesSettings();
      closeModal("modal-entity-edit");
      renderAll();
      showToast(`Usunięto „${keyOrId}” z Bazy kuchennej`);
    }
  });

  document.getElementById("btn-quick-add-spice-group")?.addEventListener("click", async () => {
    const name = await askPrompt("Nazwa nowego działu przypraw (np. Do wypieków, Azjatyckie, Do grilla):");
    if (!name || !name.trim()) return;
    const created = createCustomSpiceGroup(name.trim());
    if (!created) return;
    saveState();
    const sel = document.getElementById("prod-spice-group");
    if (sel) sel.value = created.key;
    renderPantry();
    showToast(`🧂 Dodano dział przypraw „${created.name}”`);
  });

  document.getElementById("btn-spice-rack-new-group")?.addEventListener("click", async () => {
    const name = await askPrompt("Nazwa nowego działu przypraw (np. Do wypieków, Azjatyckie, Do grilla):");
    if (!name || !name.trim()) return;
    const created = createCustomSpiceGroup(name.trim());
    if (!created) return;
    saveState();
    const sel = document.getElementById("spice-rack-target-group");
    if (sel) sel.value = created.key;
    renderSpiceRackGroups();
    renderPantry();
    showToast(`🧂 Dodano dział przypraw „${created.name}”`);
  });

  function applyDirectReorderByKey(scope, fromKey, toKey) {
    if (!fromKey || !toKey || fromKey === toKey) return;
    if (scope && scope.startsWith("zone-sections:")) {
      const zoneId = scope.slice("zone-sections:".length);
      const ids = getZoneSections(zoneId).map((s) => s.id);
      const fromIdx = ids.indexOf(fromKey);
      const toIdx = ids.indexOf(toKey);
      if (fromIdx === -1 || toIdx === -1) return;
      if (!state.zoneSectionOrders || typeof state.zoneSectionOrders !== "object") {
        state.zoneSectionOrders = {};
      }
      state.zoneSectionOrders[zoneId] = moveItemInArray(ids, fromIdx, toIdx);
      saveState();
      populateShelfSelect();
      populateKitchenCabinetSelect();
      renderPantry();
      showToast("Zmieniono kolejność działów");
      return;
    }
    if (scope === "spice-groups") {
      const keys = getOrderedSpiceGroups().map((g) => g.key);
      const fromIdx = keys.indexOf(fromKey);
      const toIdx = keys.indexOf(toKey);
      if (fromIdx === -1 || toIdx === -1) return;
      state.spiceGroupOrder = moveItemInArray(keys, fromIdx, toIdx);
      saveState();
      populateSpiceGroupSelects();
      renderPantry();
      showToast("Zmieniono kolejność działów przypraw");
      return;
    }
    if (scope === "pantry-shelves") {
      const fromIdx = state.shelves.findIndex((s) => s.id === fromKey);
      const toIdx = state.shelves.findIndex((s) => s.id === toKey);
      if (fromIdx === -1 || toIdx === -1) return;
      state.shelves = moveItemInArray(state.shelves, fromIdx, toIdx);
      saveState();
      populateShelfSelect();
      renderPantry();
      showToast("Zmieniono kolejność półek");
    } else if (scope === "pantry-cats") {
      const keys = getOrderedPantryCategories().map((c) => c.key);
      const fromIdx = keys.indexOf(fromKey);
      const toIdx = keys.indexOf(toKey);
      if (fromIdx === -1 || toIdx === -1) return;
      state.pantryCategoryOrder = moveItemInArray(keys, fromIdx, toIdx);
      saveState();
      renderPantry();
      showToast("Zmieniono kolejność kategorii");
    } else if (scope === "shopping-cats") {
      const keys = getOrderedShoppingCategories(activeShoppingListId).map((c) => c.key);
      const fromIdx = keys.indexOf(fromKey);
      const toIdx = keys.indexOf(toKey);
      if (fromIdx === -1 || toIdx === -1) return;
      if (!state.shoppingCategoryOrders || typeof state.shoppingCategoryOrders !== "object") {
        state.shoppingCategoryOrders = {};
      }
      state.shoppingCategoryOrders[activeShoppingListId] = moveItemInArray(keys, fromIdx, toIdx);
      saveState();
      renderShopping();
      showToast("Zmieniono kolejność działów dla tej listy");
    }
  }

  function attachReorderInteractions(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    // Smooth direct Pointer Events drag-and-drop on ⠿ handle (works in 1D lists and 2D shelf grid, touch + mouse)
    let dragState = null;

    container.addEventListener("pointerdown", (e) => {
      const grip = e.target.closest(".direct-drag-grip");
      if (!grip) return;
      const itemEl = grip.closest("[data-drag-item]");
      if (!itemEl) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        grip.setPointerCapture(e.pointerId);
      } catch {}
      itemEl.classList.add("is-dragging");
      dragState = {
        pointerId: e.pointerId,
        scope: itemEl.dataset.dragScope,
        fromKey: itemEl.dataset.dragKey,
        overKey: itemEl.dataset.dragKey
      };
    });

    container.addEventListener("pointermove", (e) => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      e.preventDefault();
      const items = Array.from(container.querySelectorAll(`[data-drag-item][data-drag-scope="${dragState.scope}"]`));
      items.forEach((el) => el.classList.remove("drop-target"));
      let targetKey = dragState.fromKey;
      for (const el of items) {
        const rect = el.getBoundingClientRect();
        if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          targetKey = el.dataset.dragKey;
          if (targetKey !== dragState.fromKey) {
            el.classList.add("drop-target");
          }
          break;
        }
      }
      dragState.overKey = targetKey;
    });

    const finishDrag = (e) => {
      if (!dragState) return;
      if (e && typeof e.pointerId === "number" && e.pointerId !== dragState.pointerId) return;
      const { scope, fromKey, overKey } = dragState;
      container.querySelectorAll("[data-drag-item]").forEach((el) => {
        el.classList.remove("is-dragging", "drop-target");
      });
      dragState = null;
      if (fromKey !== overKey) {
        applyDirectReorderByKey(scope, fromKey, overKey);
      }
    };

    container.addEventListener("pointerup", finishDrag);
    container.addEventListener("pointercancel", finishDrag);
    container.addEventListener("lostpointercapture", finishDrag);
  }

  attachReorderInteractions("pantry-list");
  attachReorderInteractions("shopping-list");

  // ==========================================================================
  // Etap 21: Skanowanie paragonu (AI OCR + hybrydowy mikrofon + rozkładanie)
  // ==========================================================================
  let pendingReceiptImages = []; // max 5 compressed dataUrls (memory-only, never stored in cloud)
  let receiptParsedRows = [];
  let receiptStoreName = "";
  let receiptModalStep = "upload"; // upload | loading | review
  let receiptOcrInFlight = false;
  let openReceiptLocPickerId = null;

  function setReceiptModalStep(step) {
    receiptModalStep = step;
    ["upload", "loading", "review"].forEach((s) => {
      document.getElementById(`receipt-step-${s}`)?.classList.toggle("hidden", s !== step);
    });
    const backBtn = document.getElementById("btn-receipt-back-photos");
    if (backBtn) {
      backBtn.classList.toggle("hidden", step !== "review");
    }
  }

  function resetReceiptScannerState() {
    pendingReceiptImages = [];
    receiptParsedRows = [];
    receiptStoreName = "";
    openReceiptLocPickerId = null;
    const voiceIn = document.getElementById("receipt-voice-input");
    if (voiceIn) voiceIn.value = "";
    const fb = document.getElementById("receipt-voice-feedback");
    if (fb) {
      fb.textContent = "";
      fb.classList.add("hidden");
    }
    renderReceiptStagedPhotos();
    setReceiptModalStep("upload");
  }

  function openReceiptModal() {
    if (receiptOcrInFlight) {
      setReceiptModalStep("loading");
    } else if (receiptParsedRows.length > 0) {
      setReceiptModalStep("review");
      renderReceiptReviewList();
    } else {
      renderReceiptStagedPhotos();
      setReceiptModalStep("upload");
    }
    openModal("modal-receipt");
  }

  function renderReceiptStagedPhotos() {
    const wrap = document.getElementById("receipt-staged-wrap");
    const countEl = document.getElementById("receipt-staged-count");
    const thumbsEl = document.getElementById("receipt-staged-thumbs");
    const runBtn = document.getElementById("btn-receipt-run-ocr");
    if (!wrap || !thumbsEl) return;

    if (pendingReceiptImages.length === 0) {
      wrap.classList.add("hidden");
      thumbsEl.innerHTML = "";
      return;
    }

    wrap.classList.remove("hidden");
    if (countEl) {
      countEl.textContent = `Zdjęcia do odczytu (${pendingReceiptImages.length}/5)`;
    }
    if (runBtn) {
      runBtn.textContent =
        pendingReceiptImages.length > 1
          ? `✨ Odczytaj produkty z ${pendingReceiptImages.length} zdjęć`
          : "✨ Odczytaj produkty z paragonu";
    }
    thumbsEl.innerHTML = pendingReceiptImages
      .map(
        (src, idx) => `
          <div class="receipt-thumb-card">
            <img src="${src}" alt="Część paragonu ${idx + 1}" />
            <span class="receipt-thumb-index">#${idx + 1}</span>
            <button type="button" class="receipt-thumb-remove" data-remove-receipt-img="${idx}" title="Usuń to zdjęcie">✕</button>
          </div>
        `
      )
      .join("");
  }

  async function addReceiptImageFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f && f.type && f.type.startsWith("image/"));
    if (!files.length) return;
    const slotsLeft = 5 - pendingReceiptImages.length;
    if (slotsLeft <= 0) {
      showToast("Możesz dodać maksymalnie 5 zdjęć jednego paragonu");
      return;
    }
    for (const file of files.slice(0, slotsLeft)) {
      try {
        const compressed = await compressImage(file, 1500, 0.84, 3200);
        if (compressed) pendingReceiptImages.push(compressed);
      } catch {
        showToast("Nie udało się wczytać zdjęcia paragonu");
      }
    }
    renderReceiptStagedPhotos();
  }

  function normalizePhoneticReceiptAliases(str) {
    return normSimple(str)
      .replace(/\bseven\s*days\b/g, "7days")
      .replace(/\bsevendays\b/g, "7days")
      .replace(/\b7\s+days\b/g, "7days");
  }

  function doesReceiptTextMatchName(queryText, targetName) {
    const qNorm = normalizePhoneticReceiptAliases(queryText);
    const tNorm = normalizePhoneticReceiptAliases(targetName);
    if (!qNorm || !tNorm) return false;
    const qCompact = qNorm.replace(/[^a-z0-9]/g, "");
    const tCompact = tNorm.replace(/[^a-z0-9]/g, "");
    if (qNorm === tNorm || (qCompact.length >= 3 && qCompact === tCompact)) {
      return true;
    }
    const qTokens = tokenizeMeaningful(qNorm);
    const tTokens = tokenizeMeaningful(tNorm);
    if (!qTokens.length || !tTokens.length) return false;
    return qTokens.every((qt) =>
      tTokens.some((tt) => polishWordsMatch(qt, tt) || (qt.length >= 5 && tt.startsWith(qt)))
    );
  }

  function findBestShoppingMatchForReceiptItem(itemName, rawLine, claimedShopIds, preferredListId) {
    const defaultListId = state.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;
    const availItems = (state.shoppingList || []).filter((s) => !claimedShopIds.has(s.id));
    if (!availItems.length) return null;

    // Prioritize items already checked off in the store on the preferred list, then unchecked on preferred list, then other lists
    const candidates = [...availItems].sort((a, b) => {
      const aPref = (a.listId || defaultListId) === preferredListId ? 1 : 0;
      const bPref = (b.listId || defaultListId) === preferredListId ? 1 : 0;
      if (aPref !== bPref) return bPref - aPref;
      const aChk = a.checked ? 1 : 0;
      const bChk = b.checked ? 1 : 0;
      return bChk - aChk;
    });

    for (const shopItem of candidates) {
      if (
        doesReceiptTextMatchName(shopItem.name, itemName) ||
        doesReceiptTextMatchName(itemName, shopItem.name) ||
        (rawLine && doesReceiptTextMatchName(shopItem.name, rawLine))
      ) {
        return shopItem;
      }
    }
    return null;
  }

  function buildReceiptReviewRows(parsed) {
    const validCats = new Set(getAllCategories().map((c) => c.key));
    const validUnits = new Set(["szt.", "g", "kg", "ml", "l"]);
    const validLocs = new Set(LOCATIONS.map((l) => l.id));
    const validCarbsBases = new Set(["100g", "100ml", "1szt"]);
    const claimedShopIds = new Set();

    const detectedStore = String(parsed?.storeName || "").trim();
    receiptStoreName = detectedStore;

    let preferredListId = getTargetShoppingListId();
    if (detectedStore) {
      const storeNorm = normSimple(detectedStore);
      const byStore = (state.shoppingLists || []).find((l) => {
        const ln = normSimple(l.name);
        return ln && (ln.includes(storeNorm) || storeNorm.includes(ln));
      });
      if (byStore) preferredListId = byStore.id;
    }

    const rawItems = Array.isArray(parsed?.items) ? parsed.items : [];
    const rows = [];

    rawItems.forEach((raw) => {
      const cleanName = String(raw?.name || "").trim();
      if (!cleanName) return;
      const capName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);

      let matchedProd = raw?.matchedProductId ? getProductById(raw.matchedProductId) : null;
      if (!matchedProd) {
        matchedProd = findMatchingProduct(capName);
      }

      let matchedShop = null;
      if (raw?.matchedShoppingId && !claimedShopIds.has(raw.matchedShoppingId)) {
        const candidate = (state.shoppingList || []).find((s) => s.id === raw.matchedShoppingId);
        if (candidate) matchedShop = candidate;
      }
      if (!matchedShop && matchedProd) {
        const byProd =
          (state.shoppingList || []).find(
            (s) => s.checked && !claimedShopIds.has(s.id) && s.productId === matchedProd.id
          ) ||
          (state.shoppingList || []).find(
            (s) => !claimedShopIds.has(s.id) && s.productId === matchedProd.id
          );
        if (byProd) matchedShop = byProd;
      }
      if (!matchedShop) {
        matchedShop = findBestShoppingMatchForReceiptItem(capName, raw?.rawLine, claimedShopIds, preferredListId);
      }
      if (matchedShop) {
        claimedShopIds.add(matchedShop.id);
      }

      let cat = matchedProd
        ? migrateCategoryName(matchedProd.category, matchedProd.name)
        : validCats.has(raw?.category)
        ? raw.category
        : migrateCategoryName(guessCategoryByName(capName), capName);
      if (!validCats.has(cat)) cat = "Inne";

      const isStatus =
        matchedProd?.mode === "status" ||
        cat === "Przyprawy" ||
        raw?.mode === "status" ||
        raw?.unit === "status";

      let unit = isStatus
        ? "status"
        : validUnits.has(raw?.unit)
        ? raw.unit
        : matchedProd?.unit && validUnits.has(matchedProd.unit)
        ? matchedProd.unit
        : "szt.";

      let amount = Number(raw?.amount);
      if (!amount || Number.isNaN(amount) || amount <= 0) amount = 1;

      let pkgAmt =
        !isStatus && Number(raw?.packageAmount) > 0 ? Number(Number(raw.packageAmount).toFixed(2)) : null;
      let pkgUnit =
        pkgAmt && ["g", "kg", "ml", "l"].includes(raw?.packageUnit) ? raw.packageUnit : null;

      if (!isStatus) {
        const smartNorm = normalizeSmartUnitAndAmount({
          name: matchedProd ? matchedProd.name : capName,
          category: cat,
          amount,
          unit,
          packageAmount: pkgAmt,
          packageUnit: pkgUnit,
          rawLine: raw?.rawLine || ""
        });
        amount = smartNorm.amount;
        unit = smartNorm.unit;
        pkgAmt = smartNorm.packageAmount;
        pkgUnit = smartNorm.packageUnit;
      }

      if (!isStatus && matchedProd && matchedProd.mode === "quantity" && validUnits.has(matchedProd.unit)) {
        if (unit !== matchedProd.unit) {
          // Do NOT blindly convert kg/g loose produce/meat into an old broken "szt." product
          const isWeightToBrokenSzt = (unit === "kg" || unit === "g") && matchedProd.unit === "szt." && !(matchedProd.packageAmount > 0);
          if (!isWeightToBrokenSzt) {
            let converted = convertForProduct(amount, unit, matchedProd.unit, matchedProd);
            if ((converted === null || converted <= 0) && unit === "szt." && pkgAmt && pkgUnit) {
              converted = convertAmount(amount * pkgAmt, pkgUnit, matchedProd.unit);
            }
            if (converted !== null && converted > 0) {
              amount = Number(converted.toFixed(2));
              unit = matchedProd.unit;
            }
          }
        }
      }

      let targetLocation = "spizarnia";
      if (isStatus) {
        if (matchedShop?.targetLocation && validLocs.has(matchedShop.targetLocation)) {
          targetLocation = matchedShop.targetLocation;
        } else if (matchedProd) {
          targetLocation = matchedProd.status === "ok" ? "spizarnia" : matchedProd.location || "kuchnia";
        } else {
          targetLocation = "kuchnia";
        }
      } else if (matchedShop?.targetLocation && validLocs.has(matchedShop.targetLocation)) {
        targetLocation = matchedShop.targetLocation;
      } else if (matchedProd) {
        targetLocation = getPreferredLocation(matchedProd);
      } else {
        const smartLoc = getDefaultLocationForCategory(cat, cleanName);
        if (
          validLocs.has(raw?.targetLocation) &&
          !(raw.targetLocation === "spizarnia" && (smartLoc === "lazienka" || smartLoc === "apteczka"))
        ) {
          targetLocation = raw.targetLocation;
        } else {
          targetLocation = smartLoc;
        }
      }

      const rawCarbs =
        raw?.carbsPerBase !== null && raw?.carbsPerBase !== undefined && raw?.carbsPerBase !== ""
          ? Number(raw.carbsPerBase)
          : null;
      const carbsPerBase =
        !isStatus && rawCarbs !== null && !Number.isNaN(rawCarbs) && rawCarbs >= 0
          ? Number(rawCarbs.toFixed(1))
          : null;
      const carbsBasis = validCarbsBases.has(raw?.carbsBasis)
        ? raw.carbsBasis
        : getDefaultCarbsBasis(unit, pkgAmt, pkgUnit);

      rows.push({
        rowId: uid("rcp"),
        rawLine: String(raw?.rawLine || "").trim(),
        name: matchedProd ? matchedProd.name : capName,
        matchedProductId: matchedProd ? matchedProd.id : null,
        matchedShoppingId: matchedShop ? matchedShop.id : null,
        category: cat,
        mode: isStatus ? "status" : "quantity",
        amount: isStatus ? Math.max(1, Math.round(amount)) : Number(amount.toFixed(2)),
        unit,
        packageAmount: pkgAmt,
        packageUnit: pkgUnit,
        targetLocation,
        carbsPerBase,
        carbsBasis,
        includeHome: true,
        crossOffShopping: Boolean(matchedShop)
      });
    });

    return rows;
  }

  function showReceiptVoiceFeedback(msg) {
    const fb = document.getElementById("receipt-voice-feedback");
    if (!fb) return;
    if (!msg) {
      fb.textContent = "";
      fb.classList.add("hidden");
      return;
    }
    fb.textContent = msg;
    fb.classList.remove("hidden");
  }

  function renderReceiptReviewList() {
    const listEl = document.getElementById("receipt-items-list");
    const metaEl = document.getElementById("receipt-review-meta");
    const toggleAllBtn = document.getElementById("btn-receipt-toggle-all");
    const summaryEl = document.getElementById("receipt-dest-summary");
    const commitBtn = document.getElementById("btn-receipt-commit");
    if (!listEl) return;

    const includedRows = receiptParsedRows.filter((r) => r.includeHome);
    const crossedShopRows = receiptParsedRows.filter((r) => r.matchedShoppingId && r.crossOffShopping);

    if (metaEl) {
      const storeHtml = receiptStoreName
        ? `<span class="receipt-store-pill">🏪 ${escapeHtml(receiptStoreName)}</span>`
        : "";
      metaEl.innerHTML = `${storeHtml}<span>Pozycji: <strong>${receiptParsedRows.length}</strong> (do domu: <strong>${includedRows.length}</strong>)</span>`;
    }

    if (toggleAllBtn) {
      const allSelected = receiptParsedRows.length > 0 && includedRows.length === receiptParsedRows.length;
      toggleAllBtn.textContent = allSelected ? "Odznacz wszystkie" : "Zaznacz wszystkie";
    }

    if (receiptParsedRows.length === 0) {
      listEl.innerHTML = `<div class="empty-state">Nie rozpoznano produktów na tym zdjęciu — spróbuj zrobić wyraźniejsze zbliżenie lub dopisz pozycję ręcznie.</div>`;
    } else {
      listEl.innerHTML = receiptParsedRows
        .map((row) => {
          const locMeta = LOCATIONS.find((l) => l.id === row.targetLocation) || LOCATIONS[2];
          const isPickerOpen = openReceiptLocPickerId === row.rowId;
          const matchedProd = row.matchedProductId ? getProductById(row.matchedProductId) : null;
          const matchedShop = row.matchedShoppingId
            ? (state.shoppingList || []).find((s) => s.id === row.matchedShoppingId)
            : null;
          const shopListObj = matchedShop ? getShoppingListById(matchedShop.listId) : null;
          const shopListSuffix =
            shopListObj && state.shoppingLists.length > 1 ? ` (${escapeHtml(shopListObj.name)})` : "";

          const qtyHtml =
            row.mode === "status"
              ? `<div class="receipt-qty-wrap">
                  <span class="receipt-meta-tag">${row.category === "Przyprawy" ? "🧂 Przyprawa" : "🟢 Status"}${row.amount > 1 ? ` ×${row.amount}` : ""}</span>
                </div>`
              : `<div class="receipt-qty-wrap">
                  <input type="number" class="receipt-amt-input" data-receipt-field="amount" value="${escapeHtml(formatNum(row.amount))}" min="0.01" step="any" aria-label="Ilość" />
                  <select class="receipt-unit-select" data-receipt-field="unit" aria-label="Jednostka">
                    ${["szt.", "g", "kg", "ml", "l"]
                      .map((u) => `<option value="${u}" ${row.unit === u ? "selected" : ""}>${u}</option>`)
                      .join("")}
                  </select>
                </div>`;

          const pkgTagHtml =
            row.mode === "quantity" && row.unit === "szt." && row.packageAmount > 0 && row.packageUnit
              ? `<span class="receipt-meta-tag">1 szt. = ${formatNum(row.packageAmount)} ${escapeHtml(row.packageUnit)}</span>`
              : "";

          const homeMatchHtml = matchedProd
            ? `<span class="receipt-meta-tag">🏠 W domu</span>`
            : `<span class="receipt-meta-tag">${escapeHtml(row.category || "Inne")}</span>`;

          let shopMatchHtml = "";
          if (matchedShop) {
            if (row.crossOffShopping) {
              shopMatchHtml = `
                <span class="receipt-meta-tag is-shop-match">
                  🛒 Zdejmie z listy: „${escapeHtml(matchedShop.name)}”${shopListSuffix}
                  <button type="button" class="receipt-shop-toggle-btn" data-receipt-action="toggle-shop-cross">Zostaw na liście</button>
                </span>
              `;
            } else {
              shopMatchHtml = `
                <span class="receipt-meta-tag is-shop-kept">
                  ↩️ Zostaje na liście: „${escapeHtml(matchedShop.name)}”
                  <button type="button" class="receipt-shop-toggle-btn" data-receipt-action="toggle-shop-cross">Zdejmij jako kupione</button>
                </span>
              `;
            }
          }

          const locPillLabel =
            row.mode === "status" && row.targetLocation === "spizarnia"
              ? `Do domu: → 📦 Zapas w Spiżarni ▾`
              : row.mode === "status" && row.targetLocation === "kuchnia"
              ? `Do domu: → 🥣 Pojemnik w Kuchni ▾`
              : `Do domu: → ${locMeta.icon} ${escapeHtml(locMeta.label)} ▾`;

          const allowedLocs =
            row.mode === "status" && row.category === "Przyprawy"
              ? LOCATIONS.filter((l) => l.id === "kuchnia" || l.id === "spizarnia")
              : LOCATIONS;

          const locControlHtml = row.includeHome
            ? `
              <button type="button" class="shop-target-loc-pill" data-receipt-action="pick-loc" style="margin-top:0;">
                ${locPillLabel}
              </button>
              ${
                isPickerOpen
                  ? `<div class="shop-loc-picker-inline" style="width:100%;">
                      ${allowedLocs
                        .map(
                          (l) =>
                            `<button type="button" class="chip ${l.id === row.targetLocation ? "active" : ""}" data-receipt-action="set-loc" data-loc="${l.id}">${l.icon} ${escapeHtml(
                              row.mode === "status" && row.category === "Przyprawy"
                                ? l.id === "spizarnia"
                                  ? "Zapas w Spiżarni"
                                  : "Pojemnik w Kuchni"
                                : l.label
                            )}</button>`
                        )
                        .join("")}
                    </div>`
                  : ""
              }
            `
            : `<span class="receipt-meta-tag">🚫 Pominięte (nie trafi do domu)</span>`;

          return `
            <div class="receipt-item-card ${row.includeHome ? "" : "is-excluded"}" data-receipt-row-id="${row.rowId}">
              <div class="receipt-item-main">
                <input type="checkbox" class="receipt-home-cb" data-receipt-action="toggle-home" ${row.includeHome ? "checked" : ""} title="Zaznacz, aby dodać do domu" />
                <input type="text" class="receipt-name-input" data-receipt-field="name" value="${escapeHtml(row.name)}" placeholder="Nazwa produktu" />
                ${qtyHtml}
              </div>
              <div class="receipt-item-sub">
                ${locControlHtml}
                ${pkgTagHtml}
                ${homeMatchHtml}
                ${shopMatchHtml}
              </div>
            </div>
          `;
        })
        .join("");
    }

    const destCounts = {};
    includedRows.forEach((r) => {
      destCounts[r.targetLocation] = (destCounts[r.targetLocation] || 0) + 1;
    });
    const destText = LOCATIONS.filter((l) => destCounts[l.id] > 0)
      .map((l) => `${l.icon} ${l.label} (${destCounts[l.id]})`)
      .join(" · ");

    const summaryParts = [];
    if (destText) summaryParts.push(`📍 Trafią do domu: <strong>${destText}</strong>`);
    if (crossedShopRows.length > 0) {
      summaryParts.push(`🛒 Zdejmie z listy zakupów: <strong>${crossedShopRows.length}</strong>`);
    }
    if (summaryEl) {
      summaryEl.innerHTML = summaryParts.join(" &nbsp;·&nbsp; ") || "Brak zaznaczonych pozycji do zapisania.";
    }

    if (commitBtn) {
      if (includedRows.length > 0) {
        commitBtn.disabled = false;
        commitBtn.textContent = `📥 Dodaj do domu (${includedRows.length})`;
      } else if (crossedShopRows.length > 0) {
        commitBtn.disabled = false;
        commitBtn.textContent = `✅ Zdejmij kupione z listy (${crossedShopRows.length})`;
      } else {
        commitBtn.disabled = true;
        commitBtn.textContent = "📥 Dodaj do domu (0)";
      }
    }
  }

  async function runReceiptOcr() {
    if (pendingReceiptImages.length === 0) {
      showToast("Najpierw zrób zdjęcie lub wybierz screen paragonu");
      return;
    }
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    if (!apiKey) {
      closeModal("modal-receipt");
      requireGeminiKeyOrOpenSettings();
      return;
    }

    receiptOcrInFlight = true;
    showReceiptVoiceFeedback("");
    const titleEl = document.getElementById("receipt-loading-title");
    if (titleEl) {
      titleEl.textContent =
        pendingReceiptImages.length > 1
          ? `Odczytuję paragon z ${pendingReceiptImages.length} zdjęć...`
          : "Odczytuję produkty z paragonu...";
    }
    setReceiptModalStep("loading");
    startBgAiJob("modal-receipt", "⏳ Odczytuję paragon w tle...", "✨ Paragon odczytany — sprawdź i dodaj do domu");

    let ok = false;
    try {
      const parsed = await callGeminiReceipt(apiKey, pendingReceiptImages);
      receiptParsedRows = buildReceiptReviewRows(parsed);
      ok = true;
      setReceiptModalStep("review");
      renderReceiptReviewList();
      if (isBgTargetVisible("modal-receipt")) {
        showToast(
          `🧾 Rozpoznano ${receiptParsedRows.length} ${pluralizePl(receiptParsedRows.length, "pozycję", "pozycje", "pozycji")} z paragonu`
        );
      }
    } catch (err) {
      showToast(`Błąd odczytu paragonu: ${err.message}`);
      setReceiptModalStep("upload");
    } finally {
      receiptOcrInFlight = false;
      finishBgAiJob("modal-receipt", ok);
    }
  }

  function tryApplyLocalReceiptCommand(rawText) {
    const cleaned = String(rawText || "").trim();
    if (!cleaned || !receiptParsedRows.length) return null;

    // Fall back to Gemini AI if command mentions splitting, quantities, numbers with units, or shopping list overrides
    const normFull = normSimple(cleaned);
    if (
      /\b(polow|czes|dziel|podziel|sztuk|gram|kilo|litr|ml\b|kg\b|zostaw na liscie|na liscie|zmien nazw|nazwij)\b/.test(
        normFull
      )
    ) {
      return null;
    }

    const detectAllLocs = (s) => {
      const n = normSimple(s);
      const found = [];
      if (/\b(do\s+)?zamrazar/.test(n)) found.push("zamrazarka");
      if (/\b(do\s+)?lodowk/.test(n)) found.push("lodowka");
      if (/\b(do\s+)?spizarn/.test(n)) found.push("spizarnia");
      if (/\b(do\s+)?kuchni/.test(n)) found.push("kuchnia");
      if (/\b(do\s+)?(lazienk|pralk)/.test(n)) found.push("lazienka");
      if (/\b(do\s+)?apteczk/.test(n)) found.push("apteczka");
      return found;
    };
    const detectLoc = (s) => detectAllLocs(s)[0] || null;
    const actionStartRe =
      /^(odrzuc|usun|bez|pomin|odznacz|nie dodawaj|wywal|skasuj|zjadl|wypil|przywroc|zaznacz|dodaj|wlacz|daj|przenies|wrzuc|wstaw|schowaj|przestaw)\b/;

    const rawClauses = cleaned
      .split(/\s*(?:,|;|\boraz\b|\ba takze\b|\bi potem\b|\ba\s+(?=[a-ząćęłńóśźż0-9]))\s*/i)
      .map((c) => c.trim())
      .filter(Boolean);
    const clauses = [];
    for (const rc of rawClauses) {
      const iParts = rc.split(/\s+i\s+/i).map((p) => p.trim()).filter(Boolean);
      if (iParts.length <= 1) {
        clauses.push(rc);
        continue;
      }
      let current = iParts[0];
      for (let idx = 1; idx < iParts.length; idx++) {
        const nextPart = iParts[idx];
        const currNorm = normSimple(current);
        const nextNorm = normSimple(nextPart);
        const shouldSplit =
          Boolean(detectLoc(currNorm)) ||
          actionStartRe.test(nextNorm) ||
          (actionStartRe.test(currNorm) && Boolean(detectLoc(nextNorm)));
        if (shouldSplit) {
          clauses.push(current);
          current = nextPart;
        } else {
          current = `${current} i ${nextPart}`;
        }
      }
      if (current) clauses.push(current);
    }
    if (!clauses.length) return null;

    const actions = [];
    for (const clause of clauses) {
      const nc = normSimple(clause);
      const locs = detectAllLocs(nc);
      if (locs.length > 1) return null;
      const loc = locs[0] || null;

      if (/^(odrzuc|usun|bez|pomin|odznacz|nie dodawaj|wywal|skasuj|zjadlam|zjadlem|zjedlismy|wypilam|wypilem)\b/.test(nc)) {
        const targetPart = clause
          .replace(/^(odrzuć|odrzuc|usuń|usun|bez|pomiń|pomin|odznacz|nie dodawaj|wywal|skasuj|zjadłam|zjadlam|zjadłem|zjadlem|zjedliśmy|zjedlismy|wypiłam|wypilam|wypiłem|wypilem)\s+/i, "")
          .trim();
        const subTargets = targetPart.split(/\s+(?:i|oraz)\s+|\s*,\s*/i).map((x) => x.trim()).filter(Boolean);
        if (!subTargets.length) return null;
        actions.push({ type: "exclude", targets: subTargets });
      } else if (/^(przywroc|zaznacz|dodaj|wlacz)\b/.test(nc) && !loc) {
        const targetPart = clause.replace(/^(przywróć|przywroc|zaznacz|dodaj|włącz|wlacz)\s+/i, "").trim();
        const subTargets = targetPart.split(/\s+(?:i|oraz)\s+|\s*,\s*/i).map((x) => x.trim()).filter(Boolean);
        if (!subTargets.length) return null;
        actions.push({ type: "include", targets: subTargets });
      } else if (loc) {
        const targetPart = clause
          .replace(/\b(daj|przenieś|przenies|wrzuć|wrzuc|wstaw|schowaj|przestaw)?\s*(do|w)\s+(zamrażarki|zamrazarki|zamrażarkę|lodówki|lodowki|lodówkę|spiżarni|spizarni|spiżarnię|kuchni|kuchnię)\b/gi, "")
          .trim();
        const subTargets = targetPart.split(/\s+(?:i|oraz)\s+|\s*,\s*/i).map((x) => x.trim()).filter(Boolean);
        if (!subTargets.length) return null;
        actions.push({ type: "move", loc, targets: subTargets });
      } else {
        return null;
      }
    }

    const plannedChanges = [];
    for (const act of actions) {
      for (const t of act.targets) {
        const matches = receiptParsedRows.filter((r) => doesReceiptTextMatchName(t, r.name) || (r.rawLine && doesReceiptTextMatchName(t, r.rawLine)));
        if (matches.length === 0) {
          return null; // Let Gemini fuzzy semantic matcher resolve it
        }
        plannedChanges.push({ act, matches });
      }
    }

    const excludedNames = [];
    const includedNames = [];
    const movedDescs = [];

    plannedChanges.forEach(({ act, matches }) => {
      matches.forEach((row) => {
        if (act.type === "exclude") {
          row.includeHome = false;
          if (!excludedNames.includes(row.name)) excludedNames.push(row.name);
        } else if (act.type === "include") {
          row.includeHome = true;
          if (!includedNames.includes(row.name)) includedNames.push(row.name);
        } else if (act.type === "move") {
          row.targetLocation = act.loc;
          row.includeHome = true;
          const locLabel = LOCATIONS.find((l) => l.id === act.loc)?.label || act.loc;
          movedDescs.push(`${row.name} → ${locLabel}`);
        }
      });
    });

    const summaryParts = [];
    if (excludedNames.length) summaryParts.push(`Odrzucono z domu: ${excludedNames.join(", ")}`);
    if (includedNames.length) summaryParts.push(`Przywrócono: ${includedNames.join(", ")}`);
    if (movedDescs.length) summaryParts.push(`Przeniesiono: ${movedDescs.join(", ")}`);
    return summaryParts.join(" · ");
  }

  async function applyReceiptVoiceOrTextCommand(rawCommand) {
    const cmd = String(rawCommand || "").trim();
    if (!cmd) return;
    if (!receiptParsedRows.length) {
      showToast("Brak pozycji z paragonu do edycji");
      return;
    }

    // 1. Fast 0-ms local execution for straightforward commands ("odrzuć 7days i wodę", "kurczaka do zamrażarki")
    const localSummary = tryApplyLocalReceiptCommand(cmd);
    if (localSummary) {
      const inputEl = document.getElementById("receipt-voice-input");
      if (inputEl) inputEl.value = "";
      renderReceiptReviewList();
      showReceiptVoiceFeedback(`✅ ${localSummary}`);
      showToast(`🎤 ${localSummary}`);
      return;
    }

    // 2. AI fallback for nuanced commands (splitting quantities, changing amounts, fuzzy names)
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    if (!apiKey) {
      showReceiptVoiceFeedback("⚠️ Nie rozpoznano nazwy lokalnie — skonfiguruj klucz Gemini API lub odznacz pozycję ręcznie.");
      return;
    }

    const applyBtn = document.getElementById("btn-receipt-voice-apply");
    if (applyBtn) {
      applyBtn.disabled = true;
      applyBtn.textContent = "⏳...";
    }
    showReceiptVoiceFeedback("⏳ Dopasowuję polecenie przez AI...");

    try {
      const res = await callGeminiReceiptVoiceEdit(apiKey, receiptParsedRows, cmd);
      const validUnits = new Set(["szt.", "g", "kg", "ml", "l", "status"]);
      const validLocs = new Set(LOCATIONS.map((l) => l.id));

      if (Array.isArray(res?.updates)) {
        res.updates.forEach((u) => {
          const row = receiptParsedRows.find((r) => r.rowId === u.rowId);
          if (!row) return;
          if (typeof u.includeHome === "boolean") row.includeHome = u.includeHome;
          if (typeof u.crossOffShopping === "boolean" && row.matchedShoppingId) {
            row.crossOffShopping = u.crossOffShopping;
          }
          if (u.name && String(u.name).trim()) row.name = String(u.name).trim();
          if (Number(u.amount) > 0) {
            row.amount = row.mode === "status" ? Math.max(1, Math.round(Number(u.amount))) : Number(Number(u.amount).toFixed(2));
          }
          if (u.unit && validUnits.has(u.unit) && row.mode !== "status" && u.unit !== "status") {
            row.unit = u.unit;
          }
          if (u.targetLocation && validLocs.has(u.targetLocation)) {
            row.targetLocation = u.targetLocation;
          }
        });
      }

      if (Array.isArray(res?.addedRows)) {
        res.addedRows.forEach((ar) => {
          const src = ar?.sourceRowId ? receiptParsedRows.find((r) => r.rowId === ar.sourceRowId) : null;
          const cleanName = String(ar?.name || src?.name || "").trim();
          if (!cleanName) return;
          const matchedProd = src
            ? src.matchedProductId
              ? getProductById(src.matchedProductId)
              : null
            : findMatchingProduct(cleanName);
          const cat = src
            ? src.category
            : matchedProd
            ? migrateCategoryName(matchedProd.category, matchedProd.name)
            : migrateCategoryName(guessCategoryByName(cleanName), cleanName);
          const isStatus = src ? src.mode === "status" : matchedProd?.mode === "status" || cat === "Przyprawy";
          const loc = validLocs.has(ar?.targetLocation)
            ? ar.targetLocation
            : src?.targetLocation ||
              (isStatus
                ? cat === "Przyprawy"
                  ? "kuchnia"
                  : getDefaultLocationForCategory(cat, cleanName)
                : matchedProd
                ? getPreferredLocation(matchedProd)
                : getDefaultLocationForCategory(cat, cleanName));
          const unit = isStatus
            ? "status"
            : validUnits.has(ar?.unit) && ar.unit !== "status"
            ? ar.unit
            : src?.unit || matchedProd?.unit || "szt.";
          const amt =
            Number(ar?.amount) > 0
              ? isStatus
                ? Math.max(1, Math.round(Number(ar.amount)))
                : Number(Number(ar.amount).toFixed(2))
              : 1;
          const baseRow = src
            ? JSON.parse(JSON.stringify(src))
            : {
                rawLine: "",
                matchedProductId: matchedProd ? matchedProd.id : null,
                category: cat,
                mode: isStatus ? "status" : "quantity",
                packageAmount: null,
                packageUnit: null,
                carbsPerBase: null,
                carbsBasis: getDefaultCarbsBasis(unit, null, null)
              };
          receiptParsedRows.push({
            ...baseRow,
            rowId: uid("rcp"),
            name: cleanName,
            matchedShoppingId: null,
            crossOffShopping: false,
            amount: amt,
            unit,
            targetLocation: loc,
            includeHome: true
          });
        });
      }

      const inputEl = document.getElementById("receipt-voice-input");
      if (inputEl) inputEl.value = "";
      renderReceiptReviewList();
      const summary = String(res?.summary || "Zastosowano poprawki na liście paragonu").trim();
      showReceiptVoiceFeedback(`✨ ${summary}`);
      showToast(`✨ ${summary}`);
    } catch (err) {
      showReceiptVoiceFeedback(`⚠️ Nie udało się przetworzyć polecenia: ${err.message}`);
    } finally {
      if (applyBtn) {
        applyBtn.disabled = false;
        applyBtn.textContent = "Zastosuj";
      }
    }
  }

  function commitReceiptToHomeAndShopping() {
    const includedRows = receiptParsedRows.filter((r) => r.includeHome && String(r.name || "").trim());
    const shopIdsToCross = new Set(
      receiptParsedRows
        .filter((r) => r.matchedShoppingId && r.crossOffShopping)
        .map((r) => r.matchedShoppingId)
    );

    if (includedRows.length === 0 && shopIdsToCross.size === 0) {
      showToast("Zaznacz przynajmniej jedną pozycję");
      return;
    }

    const snapshotProducts = JSON.parse(JSON.stringify(state.products));
    const snapshotShopping = JSON.parse(JSON.stringify(state.shoppingList));
    const snapshotHistory = JSON.parse(JSON.stringify(state.shoppingHistory || []));

    let addedHomeCount = 0;
    const locCounts = {};

    includedRows.forEach((row) => {
      const cleanName = String(row.name || "").trim();
      if (!cleanName) return;

      let prod = (row.matchedProductId && getProductById(row.matchedProductId)) || findMatchingProduct(cleanName);
      const matchedShopItem = row.matchedShoppingId
        ? (state.shoppingList || []).find((s) => s.id === row.matchedShoppingId)
        : null;
      const cat = migrateCategoryName(row.category || guessCategoryByName(cleanName), cleanName);
      const isStatus = prod ? prod.mode === "status" : row.mode === "status" || cat === "Przyprawy";

      if (!prod) {
        if (isStatus) {
          const isSpiceCat = cat === "Przyprawy";
          const statusLoc = isSpiceCat
            ? "kuchnia"
            : LOCATIONS.some((l) => l.id === row.targetLocation)
            ? row.targetLocation
            : getDefaultLocationForCategory(cat, cleanName);
          prod = {
            id: uid("p"),
            name: cleanName,
            category: cat,
            mode: "status",
            location: statusLoc,
            ...(isSpiceCat
              ? {
                  kitchenCabinetId: "cab_przyprawy",
                  zoneShelves: { kuchnia: "cab_przyprawy" }
                }
              : {}),
            status: "out",
            pantrySpareCount: 0
          };
        } else {
          const unit = ["szt.", "g", "kg", "ml", "l"].includes(row.unit) ? row.unit : "szt.";
          const effectivePkg =
            unit === "szt."
              ? row.packageAmount > 0 && row.packageUnit
                ? { amount: row.packageAmount, unit: row.packageUnit }
                : guessDefaultPackageSize(cleanName, cat)
              : null;
          prod = {
            id: uid("p"),
            name: cleanName,
            category: cat,
            mode: "quantity",
            unit,
            minThreshold: 0,
            packageAmount: effectivePkg ? effectivePkg.amount : null,
            packageUnit: effectivePkg ? effectivePkg.unit : null,
            carbsPerBase: row.carbsPerBase !== null && row.carbsPerBase !== undefined ? row.carbsPerBase : null,
            carbsBasis:
              row.carbsPerBase !== null && row.carbsPerBase !== undefined
                ? row.carbsBasis || getDefaultCarbsBasis(unit, effectivePkg?.amount || null, effectivePkg?.unit || null)
                : getDefaultCarbsBasis(unit, effectivePkg?.amount || null, effectivePkg?.unit || null),
            stock: createEmptyStock()
          };
        }
        state.products.push(prod);
      } else if (!isStatus) {
        if (!prod.packageAmount && prod.unit === "szt." && row.unit === "szt." && row.packageAmount > 0 && row.packageUnit) {
          prod.packageAmount = row.packageAmount;
          prod.packageUnit = row.packageUnit;
        }
        if ((prod.carbsPerBase === null || prod.carbsPerBase === undefined || prod.carbsPerBase === "") && row.carbsPerBase !== null && row.carbsPerBase !== undefined) {
          prod.carbsPerBase = row.carbsPerBase;
          prod.carbsBasis = row.carbsBasis || getDefaultCarbsBasis(prod.unit, prod.packageAmount, prod.packageUnit);
        }
      }

      if (matchedShopItem && !prod.imagePath && !prod.imageDataUrl) {
        if (matchedShopItem.imagePath) {
          prod.imagePath = matchedShopItem.imagePath;
        } else if (matchedShopItem.imageDataUrl && matchedShopItem.imageDataUrl.startsWith("data:image/")) {
          prod.imageDataUrl = matchedShopItem.imageDataUrl;
        }
      }

      const targetLoc = LOCATIONS.some((l) => l.id === row.targetLocation)
        ? row.targetLocation
        : isStatus
        ? "kuchnia"
        : getPreferredLocation(prod);

      if (isStatus) {
        const jarLoc = prod.location || "kuchnia";
        const packs = Math.max(1, Math.round(Number(row.amount) || 1));
        if (targetLoc === "spizarnia" && jarLoc !== "spizarnia") {
          prod.pantrySpareCount = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0)) + packs;
          locCounts.spizarnia = (locCounts.spizarnia || 0) + 1;
        } else {
          if (prod.category !== "Przyprawy" && targetLoc !== jarLoc) {
            prod.location = targetLoc;
          }
          prod.status = "ok";
          prod.explicitOut = false;
          if (packs > 1) {
            prod.pantrySpareCount = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0)) + (packs - 1);
          }
          locCounts[prod.location || jarLoc] = (locCounts[prod.location || jarLoc] || 0) + 1;
        }
      } else {
        let amtToAdd = convertForProduct(Number(row.amount) || 1, row.unit, prod.unit, prod);
        if ((amtToAdd === null || amtToAdd <= 0) && row.unit === "szt." && row.packageAmount > 0 && row.packageUnit) {
          amtToAdd = convertAmount((Number(row.amount) || 1) * row.packageAmount, row.packageUnit, prod.unit);
        }
        if (amtToAdd === null || amtToAdd <= 0) {
          amtToAdd = Number(row.amount) || getStepForUnit(prod.unit);
        }
        if (!prod.stock) prod.stock = createEmptyStock();
        prod.stock[targetLoc] = Number(((Number(prod.stock[targetLoc]) || 0) + amtToAdd).toFixed(2));
        locCounts[targetLoc] = (locCounts[targetLoc] || 0) + 1;
      }

      addedHomeCount++;
    });

    let crossedCount = 0;
    const removedShopImagePaths = [];
    if (shopIdsToCross.size > 0) {
      const remainingShop = [];
      state.shoppingList.forEach((item) => {
        if (shopIdsToCross.has(item.id)) {
          if (item.imagePath) removedShopImagePaths.push(item.imagePath);
          archiveShoppingItem(item, "bought");
          crossedCount++;
        } else {
          remainingShop.push(item);
        }
      });
      state.shoppingList = remainingShop;
      removedShopImagePaths.forEach((p) => deleteCloudImageIfUnreferenced(p));
    }

    resetReceiptScannerState();
    closeModal("modal-receipt");
    saveState();
    renderAll();

    const where = Object.entries(locCounts)
      .map(([id, n]) => `${LOCATIONS.find((l) => l.id === id)?.label || id}: ${n}`)
      .join(", ");

    const msgParts = [];
    if (addedHomeCount > 0) {
      msgParts.push(
        `Dodano ${addedHomeCount} ${pluralizePl(addedHomeCount, "produkt", "produkty", "produktów")} do domu${where ? ` (${where})` : ""}`
      );
    }
    if (crossedCount > 0) {
      msgParts.push(`zdjęto ${crossedCount} z listy zakupów`);
    }

    showToast(`🧾 ${msgParts.join(" i ")}`, () => {
      state.products = snapshotProducts;
      state.shoppingList = snapshotShopping;
      state.shoppingHistory = snapshotHistory;
      saveState();
      renderAll();
      showToast("Cofnięto rozłożenie paragonu");
    });
  }

  // Receipt modal event listeners
  document.getElementById("btn-scan-receipt-pantry")?.addEventListener("click", openReceiptModal);
  document.getElementById("btn-scan-receipt-shopping")?.addEventListener("click", openReceiptModal);

  document.getElementById("receipt-camera-input")?.addEventListener("change", async (e) => {
    await addReceiptImageFiles(e.target.files);
    e.target.value = "";
  });

  document.getElementById("receipt-gallery-input")?.addEventListener("change", async (e) => {
    await addReceiptImageFiles(e.target.files);
    e.target.value = "";
  });

  document.addEventListener("paste", async (e) => {
    const modal = document.getElementById("modal-receipt");
    if (!modal || modal.classList.contains("hidden") || receiptOcrInFlight) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    const imgFiles = [];
    for (const item of items) {
      if (item.type && item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (f) imgFiles.push(f);
      }
    }
    if (imgFiles.length > 0) {
      e.preventDefault();
      await addReceiptImageFiles(imgFiles);
      if (receiptModalStep !== "upload") setReceiptModalStep("upload");
      showToast(`Wklejono zdjęcie paragonu (${pendingReceiptImages.length}/5)`);
    }
  });

  document.getElementById("receipt-staged-thumbs")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove-receipt-img]");
    if (!btn) return;
    const idx = Number(btn.dataset.removeReceiptImg);
    if (!Number.isNaN(idx)) {
      pendingReceiptImages.splice(idx, 1);
      renderReceiptStagedPhotos();
    }
  });

  document.getElementById("btn-receipt-clear-photos")?.addEventListener("click", () => {
    pendingReceiptImages = [];
    renderReceiptStagedPhotos();
  });

  document.getElementById("btn-receipt-run-ocr")?.addEventListener("click", () => {
    runReceiptOcr();
  });

  document.getElementById("btn-receipt-back-photos")?.addEventListener("click", () => {
    renderReceiptStagedPhotos();
    setReceiptModalStep("upload");
  });

  document.getElementById("btn-receipt-rescan")?.addEventListener("click", () => {
    resetReceiptScannerState();
  });

  document.getElementById("form-receipt-voice")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inputEl = document.getElementById("receipt-voice-input");
    if (inputEl && inputEl.value.trim()) {
      applyReceiptVoiceOrTextCommand(inputEl.value);
    }
  });

  document.getElementById("btn-receipt-voice-mic")?.addEventListener("click", (e) => {
    const inputEl = document.getElementById("receipt-voice-input");
    startVoiceDictation(inputEl, e.currentTarget, false, (transcript) => {
      if (inputEl) inputEl.value = transcript;
      applyReceiptVoiceOrTextCommand(transcript);
    });
  });

  document.getElementById("btn-receipt-toggle-all")?.addEventListener("click", () => {
    const allSelected = receiptParsedRows.length > 0 && receiptParsedRows.every((r) => r.includeHome);
    receiptParsedRows.forEach((r) => {
      r.includeHome = !allSelected;
    });
    renderReceiptReviewList();
  });

  document.getElementById("btn-receipt-add-manual-row")?.addEventListener("click", () => {
    receiptParsedRows.unshift({
      rowId: uid("rcp"),
      rawLine: "",
      name: "",
      matchedProductId: null,
      matchedShoppingId: null,
      category: "Inne",
      mode: "quantity",
      amount: 1,
      unit: "szt.",
      packageAmount: null,
      packageUnit: null,
      targetLocation: "lodowka",
      carbsPerBase: null,
      carbsBasis: "1szt",
      includeHome: true,
      crossOffShopping: false
    });
    renderReceiptReviewList();
    const firstInput = document.querySelector("#receipt-items-list .receipt-name-input");
    firstInput?.focus();
  });

  document.getElementById("receipt-items-list")?.addEventListener("click", (e) => {
    const card = e.target.closest("[data-receipt-row-id]");
    if (!card) return;
    const row = receiptParsedRows.find((r) => r.rowId === card.dataset.receiptRowId);
    if (!row) return;

    const actBtn = e.target.closest("[data-receipt-action]");
    if (!actBtn) return;
    const act = actBtn.dataset.receiptAction;

    if (act === "toggle-home") {
      row.includeHome = Boolean(actBtn.checked);
      if (!row.includeHome && openReceiptLocPickerId === row.rowId) {
        openReceiptLocPickerId = null;
      }
      renderReceiptReviewList();
    } else if (act === "pick-loc") {
      openReceiptLocPickerId = openReceiptLocPickerId === row.rowId ? null : row.rowId;
      renderReceiptReviewList();
    } else if (act === "set-loc") {
      const loc = actBtn.dataset.loc;
      if (LOCATIONS.some((l) => l.id === loc)) {
        row.targetLocation = loc;
      }
      openReceiptLocPickerId = null;
      renderReceiptReviewList();
    } else if (act === "toggle-shop-cross") {
      row.crossOffShopping = !row.crossOffShopping;
      renderReceiptReviewList();
    }
  });

  document.getElementById("receipt-items-list")?.addEventListener("input", (e) => {
    const card = e.target.closest("[data-receipt-row-id]");
    if (!card) return;
    const row = receiptParsedRows.find((r) => r.rowId === card.dataset.receiptRowId);
    if (!row) return;
    const field = e.target.dataset.receiptField;
    if (field === "name") {
      row.name = e.target.value;
      const matched = findMatchingProduct(row.name);
      row.matchedProductId = matched ? matched.id : null;
      row.matchedShoppingId = null;
      row.crossOffShopping = false;
    } else if (field === "amount") {
      const val = Number(e.target.value);
      if (val > 0) row.amount = val;
    }
  });

  document.getElementById("receipt-items-list")?.addEventListener("change", (e) => {
    const card = e.target.closest("[data-receipt-row-id]");
    if (!card) return;
    const row = receiptParsedRows.find((r) => r.rowId === card.dataset.receiptRowId);
    if (!row) return;
    const field = e.target.dataset.receiptField;
    if (field === "unit" && ["szt.", "g", "kg", "ml", "l"].includes(e.target.value)) {
      row.unit = e.target.value;
      renderReceiptReviewList();
    } else if (field === "name") {
      const clean = String(row.name || "").trim();
      const matched = clean ? findMatchingProduct(clean) : null;
      row.matchedProductId = matched ? matched.id : null;
      row.matchedShoppingId = null;
      row.crossOffShopping = false;
      if (clean) {
        row.category = matched
          ? migrateCategoryName(matched.category, matched.name)
          : migrateCategoryName(guessCategoryByName(clean), clean);
        const nextIsStatus = matched ? matched.mode === "status" : row.category === "Przyprawy";
        if (nextIsStatus && row.mode !== "status") {
          row.mode = "status";
          row.unit = "status";
          row.amount = Math.max(1, Math.round(Number(row.amount) || 1));
          row.targetLocation = matched
            ? matched.status === "ok"
              ? "spizarnia"
              : matched.location || "kuchnia"
            : row.category === "Przyprawy"
            ? "kuchnia"
            : getDefaultLocationForCategory(row.category, clean);
        } else if (!nextIsStatus && row.mode === "status") {
          row.mode = "quantity";
          row.unit = matched?.unit && ["szt.", "g", "kg", "ml", "l"].includes(matched.unit) ? matched.unit : "szt.";
          row.targetLocation = matched ? getPreferredLocation(matched) : getDefaultLocationForCategory(row.category, clean);
        }
      }
      renderReceiptReviewList();
    }
  });

  document.getElementById("btn-receipt-commit")?.addEventListener("click", commitReceiptToHomeAndShopping);

  // ============================================================================
  // Pakiet 1: #5 Gotowe porcje, #11 Otwórz 1 szt. do Lodówki, #7 Rozmrażanie
  // ============================================================================

  function formatPreparedMacrosLine(prod) {
    if (!prod) return "";
    const m = prod.macrosPerPortion;
    const parts = [];
    if (m && m.kcal !== null && m.kcal !== undefined) parts.push(`🔥 ${formatNum(m.kcal)} kcal`);
    if (m && m.protein !== null && m.protein !== undefined) parts.push(`B ${formatNum(m.protein)} g`);
    if (m && m.fat !== null && m.fat !== undefined) parts.push(`T ${formatNum(m.fat)} g`);
    const netCarbs =
      m && m.netCarbs !== null && m.netCarbs !== undefined
        ? m.netCarbs
        : prod.carbsPerBase !== null && prod.carbsPerBase !== undefined && prod.carbsPerBase !== ""
        ? Number(prod.carbsPerBase)
        : null;
    if (netCarbs !== null && !Number.isNaN(Number(netCarbs))) {
      parts.push(`🥑 ${formatNum(netCarbs)} g W netto`);
    }
    return parts.length > 0 ? `1 porcja: ${parts.join(" · ")}` : "";
  }

  function renderDefrostRemindersHtml(defrostList) {
    if (!Array.isArray(defrostList) || defrostList.length === 0) return "";
    const rowsHtml = defrostList
      .map((r) => {
        const uniqTitles = [...new Set(r.meals.map((m) => `${m.dayLabel}: ${m.title}`))];
        const mealsSummary = uniqTitles.join(", ");
        const isMeal = Boolean(r.prod?.isPreparedMeal);
        const itemLabel = isMeal ? `🍲 ${r.prod.name}` : r.prod.name;
        return `
          <div class="defrost-reminder-row">
            <div class="defrost-reminder-text">
              ❄️ Wyjmij <strong>${escapeHtml(r.whenLabel)}</strong> z Zamrażarki:
              <strong>${escapeHtml(itemLabel)} (${escapeHtml(formatStockValue(r.amountToThaw, r.prod))})</strong>
              ${mealsSummary ? `<span class="defrost-meals-hint">· do: ${escapeHtml(mealsSummary)}</span>` : ""}
            </div>
            <div class="defrost-reminder-actions">
              <button
                type="button"
                class="btn btn-sm btn-primary defrost-move-btn"
                data-defrost-move="${escapeHtml(r.productId)}"
                data-defrost-amt="${r.amountToThaw}"
              >
                🔁 Do Lodówki
              </button>
              <button
                type="button"
                class="btn btn-sm btn-ghost defrost-skip-btn"
                data-defrost-skip="${escapeHtml(r.productId)}"
                data-defrost-plans="${escapeHtml(r.planIds.join(","))}"
                title="Pomiń rozmrażanie dla tego posiłku (np. wrzucam zamrożone prosto na patelnię)"
              >
                ✓ Pomiń
              </button>
            </div>
          </div>
        `;
      })
      .join("");

    return `
      <div class="defrost-assistant-box">
        <div class="defrost-assistant-head">
          <span>🧊 Asystent rozmrażania (${defrostList.length})</span>
        </div>
        ${rowsHtml}
      </div>
    `;
  }

  function handleDefrostActionClick(e) {
    const moveBtn = e.target.closest("[data-defrost-move]");
    if (moveBtn) {
      const prod = getProductById(moveBtn.dataset.defrostMove);
      if (!prod) return true;
      const rawAmt = moveBtn.dataset.defrostAmt;
      const amt = rawAmt !== undefined && rawAmt !== "" ? Number(rawAmt) : undefined;
      const snapshot = JSON.parse(JSON.stringify(prod));
      const moved = transferFrozenToFridge(prod, amt);
      if (moved > 0) {
        const fridgeSecId = resolveProductZoneSectionId(prod, "lodowka");
        if (fridgeSecId) expandedKitchenGroups.add(`kcab:lodowka:${fridgeSecId}`);
        saveState();
        renderAll();
        showToast(
          `❄️ Przeniesiono ${formatStockValue(moved, prod)} „${prod.name}” z Zamrażarki do Lodówki`,
          () => {
            const idx = state.products.findIndex((p) => p.id === snapshot.id);
            if (idx !== -1) state.products[idx] = snapshot;
            saveState();
            renderAll();
            showToast("Cofnięto przeniesienie z Zamrażarki");
          }
        );
      }
      return true;
    }

    const skipBtn = e.target.closest("[data-defrost-skip]");
    if (skipBtn) {
      const prodId = skipBtn.dataset.defrostSkip;
      const planIds = String(skipBtn.dataset.defrostPlans || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const snapshotPlan = JSON.parse(JSON.stringify(state.mealPlan));
      let changed = false;
      state.mealPlan.forEach((m) => {
        if (!planIds.includes(m.id)) return;
        if (!Array.isArray(m.defrostDismissedIds)) m.defrostDismissedIds = [];
        if (!m.defrostDismissedIds.includes(prodId)) {
          m.defrostDismissedIds.push(prodId);
          changed = true;
        }
      });
      if (changed) {
        saveState();
        renderAll();
        const prodName = getProductById(prodId)?.name || "składnik";
        showToast(`Pominięto rozmrażanie: „${prodName}”`, () => {
          state.mealPlan = snapshotPlan;
          saveState();
          renderAll();
        });
      }
      return true;
    }

    return false;
  }

  function applyStockAdjustmentWithPreparedCleanup(prod, loc, delta, opts = {}) {
    if (!prod || !loc) return;
    const { afterRender = null, explicitEatToast = false } = opts;
    const snapshotProd = JSON.parse(JSON.stringify(prod));
    const origIdx = state.products.findIndex((p) => p.id === prod.id);
    const curr = Number(prod.stock?.[loc]) || 0;
    prod.stock[loc] = Math.max(0, Number((curr + delta).toFixed(2)));
    if (prod.category === "Chemia" && (loc === "spizarnia" || loc === "lazienka")) {
      prod.homeLocation = loc;
    }
    if (delta < 0 && prod.stock[loc] <= 0 && Array.isArray(prod.expiryEntries) && prod.expiryEntries.length > 0) {
      prod.expiryEntries = prod.expiryEntries.filter((e) => e && e.location !== loc);
      prod.expiryEntries.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
      prod.expiryDate = prod.expiryEntries[0]?.date || "";
    }

    if (prod.isPreparedMeal && delta < 0 && getTotalStock(prod) <= 0) {
      const removedImgPath = prod.imagePath || "";
      state.products = state.products.filter((p) => p.id !== prod.id);
      if (removedImgPath) deleteCloudImageIfUnreferenced(removedImgPath);
      saveState();
      renderAll();
      if (typeof afterRender === "function") afterRender();
      showToast(
        `🍽️ Zjedzono ostatnią porcję „${snapshotProd.name}” — usunięto pustą kartę`,
        () => {
          const exists = state.products.some((p) => p.id === snapshotProd.id);
          if (!exists) {
            const insertAt = origIdx >= 0 && origIdx <= state.products.length ? origIdx : 0;
            state.products.splice(insertAt, 0, snapshotProd);
          }
          saveState();
          renderAll();
          if (typeof afterRender === "function") afterRender();
          showToast(`Przywrócono „${snapshotProd.name}”`);
        }
      );
      return;
    }

    saveState();
    renderAll();
    if (typeof afterRender === "function") afterRender();
    if (prod.category === "Chemia" && delta < 0 && curr > 0 && getTotalStock(prod) <= 0) {
      const alreadyOnShop = state.shoppingList.some(
        (s) => !s.checked && (s.productId === prod.id || normSimple(s.name) === normSimple(prod.name))
      );
      if (!alreadyOnShop) {
        showToast(
          `🧴 Skończyło się: „${prod.name}”`,
          () => quickAddProductToShoppingList(prod),
          "+ Dopisz na zakupy"
        );
      } else {
        showToast(`🧴 Skończyło się: „${prod.name}” (jest już na liście zakupów)`);
      }
      return;
    }
    if (explicitEatToast && delta < 0) {
      const remTotal = getTotalStock(prod);
      showToast(
        `🍽️ Odjęto 1 porcję „${prod.name}” (zostało: ${formatNum(remTotal)} ${formatPreparedPortionWord(remTotal)})`,
        () => {
          const target = getProductById(snapshotProd.id);
          if (target) {
            target.stock = snapshotProd.stock;
          }
          saveState();
          renderAll();
          if (typeof afterRender === "function") afterRender();
        }
      );
    }
  }

  function handleOpenOneFromPantryToFridge(prod, afterRender = null) {
    if (!prod) return;
    const snapshot = JSON.parse(JSON.stringify(prod));
    const res = openOneFromPantryToFridge(prod);
    if (!res) {
      showToast("Brak pełnego opakowania w Spiżarni");
      return;
    }
    const fridgeSecId = resolveProductZoneSectionId(prod, "lodowka");
    if (fridgeSecId) expandedKitchenGroups.add(`kcab:lodowka:${fridgeSecId}`);
    saveState();
    renderAll();
    if (typeof afterRender === "function") afterRender();
    const labelUnit = prod.unit === "szt." ? "1 szt." : `1 op. (${formatNum(res.movedAmount)} ${res.unit})`;
    showToast(`🫙 Przeniesiono ${labelUnit} „${prod.name}” ze Spiżarni do Lodówki (🔓 Otwarte)`, () => {
      const idx = state.products.findIndex((p) => p.id === snapshot.id);
      if (idx !== -1) state.products[idx] = snapshot;
      saveState();
      renderAll();
      if (typeof afterRender === "function") afterRender();
      showToast("Cofnięto otwarcie do Lodówki");
    });
  }

  function handleThawPreparedPortion(prod, afterRender = null) {
    if (!prod) return;
    const snapshot = JSON.parse(JSON.stringify(prod));
    const moved = transferFrozenToFridge(prod, 1);
    if (moved <= 0) {
      showToast("Brak zamrożonych porcji w Zamrażarce");
      return;
    }
    expandedKitchenGroups.add("kcab:lodowka:sec_lod_gotowe");
    saveState();
    renderAll();
    if (typeof afterRender === "function") afterRender();
    showToast(`❄️ Przeniesiono 1 porcję „${prod.name}” z Zamrażarki do Lodówki`, () => {
      const idx = state.products.findIndex((p) => p.id === snapshot.id);
      if (idx !== -1) state.products[idx] = snapshot;
      saveState();
      renderAll();
      if (typeof afterRender === "function") afterRender();
      showToast("Cofnięto przeniesienie porcji");
    });
  }

  let leftoverDestLoc = "lodowka";
  let leftoverExpiryTouched = false;
  let lastLeftoverUndoCookFn = null;

  function syncLeftoverDestUi(locId) {
    leftoverDestLoc = locId === "zamrazarka" ? "zamrazarka" : "lodowka";
    document.querySelectorAll("#leftover-dest-group [data-leftover-loc]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.leftoverLoc === leftoverDestLoc);
    });
    if (!leftoverExpiryTouched) {
      const expInp = document.getElementById("leftover-expiry-input");
      if (expInp) {
        expInp.value = getDateStrWithOffset(leftoverDestLoc === "zamrazarka" ? 60 : 3);
      }
    }
  }

  function openLeftoverPortionsModal(recipe, cookedPortions, undoCookFn = null) {
    if (!recipe) return;
    lastLeftoverUndoCookFn = typeof undoCookFn === "function" ? undoCookFn : null;
    const undoBtn = document.getElementById("btn-leftover-undo-cook");
    if (undoBtn) undoBtn.classList.toggle("hidden", !lastLeftoverUndoCookFn);
    const recIdInp = document.getElementById("leftover-recipe-id");
    const sumEl = document.getElementById("leftover-recipe-summary");
    const macroEl = document.getElementById("leftover-macro-info");
    const cntInp = document.getElementById("leftover-portions-input");
    if (!recIdInp || !cntInp) return;

    recIdInp.value = recipe.id;
    const totalCooked = Number(cookedPortions) || Number(recipe.portions) || 2;
    const suggestedLeftover = totalCooked >= 3 ? Math.max(1, Math.round(totalCooked - 2)) : Math.max(1, Math.min(2, Math.round(totalCooked)));
    cntInp.value = String(suggestedLeftover);

    if (sumEl) {
      sumEl.textContent = `Rozliczono składniki: „${recipe.name}” (${formatNum(totalCooked)} ${formatPreparedPortionWord(totalCooked)})`;
    }
    if (macroEl) {
      const carbsInfo = calculateRecipeCarbs(recipe);
      const isKeto = Array.isArray(recipe.tags) && recipe.tags.includes("keto");
      const parts = [];
      if (isKeto) parts.push("🥑 Keto");
      if (recipe.macrosPerPortion?.kcal) parts.push(`🔥 ${formatNum(recipe.macrosPerPortion.kcal)} kcal`);
      const netCarbs = carbsInfo.hasAny
        ? carbsInfo.perPortion
        : recipe.macrosPerPortion?.netCarbs ?? null;
      if (netCarbs !== null && netCarbs !== undefined) {
        parts.push(`${isKeto ? "" : "🥑 "}${formatNum(netCarbs)} g W netto / porcję`);
      }
      if (parts.length > 0) {
        macroEl.textContent = parts.join(" · ");
        macroEl.classList.remove("hidden");
      } else {
        macroEl.textContent = "";
        macroEl.classList.add("hidden");
      }
    }

    leftoverExpiryTouched = false;
    syncLeftoverDestUi("lodowka");
    openModal("modal-leftover-portions");
  }

  document.getElementById("btn-leftover-undo-cook")?.addEventListener("click", () => {
    if (typeof lastLeftoverUndoCookFn === "function") {
      const fn = lastLeftoverUndoCookFn;
      lastLeftoverUndoCookFn = null;
      fn();
    }
  });

  document.getElementById("leftover-dest-group")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-leftover-loc]");
    if (!btn) return;
    syncLeftoverDestUi(btn.dataset.leftoverLoc);
  });

  document.getElementById("leftover-expiry-input")?.addEventListener("change", () => {
    leftoverExpiryTouched = true;
  });

  document.getElementById("btn-leftover-minus")?.addEventListener("click", () => {
    const inp = document.getElementById("leftover-portions-input");
    if (!inp) return;
    const cur = Number(inp.value) || 1;
    inp.value = String(Math.max(0.5, cur > 1 ? Math.round((cur - 1) * 2) / 2 : 0.5));
  });

  document.getElementById("btn-leftover-plus")?.addEventListener("click", () => {
    const inp = document.getElementById("leftover-portions-input");
    if (!inp) return;
    const cur = Number(inp.value) || 1;
    inp.value = String(Math.min(30, Math.round((cur + 1) * 2) / 2));
  });

  document.getElementById("form-leftover-portions")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const recId = document.getElementById("leftover-recipe-id")?.value;
    const recipe = state.recipes.find((r) => r.id === recId);
    if (!recipe) {
      closeModal("modal-leftover-portions");
      return;
    }
    const portions = Math.max(0.5, Number(document.getElementById("leftover-portions-input")?.value) || 1);
    const expiryDate = document.getElementById("leftover-expiry-input")?.value || "";
    const snapshotProducts = JSON.parse(JSON.stringify(state.products));

    const res = storePreparedMealPortions(recipe, {
      portions,
      location: leftoverDestLoc,
      expiryDate
    });

    const secId = res.destLoc === "zamrazarka" ? "sec_zam_gotowe" : "sec_lod_gotowe";
    expandedKitchenGroups.add(`kcab:${res.destLoc}:${secId}`);
    saveState();
    closeModal("modal-leftover-portions");
    renderAll();

    const locLabel = res.destLoc === "zamrazarka" ? "🧊 Zamrażarki (Gotowe i mrożonki)" : "❄️ Lodówki (Gotowe dania)";
    showToast(
      `🍲 Odłożono ${formatNum(res.portions)} ${formatPreparedPortionWord(res.portions)} „${recipe.name}” do ${locLabel}`,
      () => {
        state.products = snapshotProducts;
        saveState();
        renderAll();
        showToast("Cofnięto odłożenie gotowych porcji");
      }
    );
  });

  // Register Service Worker for PWA installability & offline shell
  if ("serviceWorker" in navigator) {
    const regSw = () => navigator.serviceWorker.register("./sw.js").catch(() => {});
    if (document.readyState === "complete") regSw();
    else window.addEventListener("load", regSw);
  }

  // Initial render
  populateCategorySelects();
  renderAll();
