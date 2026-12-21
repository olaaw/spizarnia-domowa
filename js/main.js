import {
  CATEGORY_ORDER,
  DEDUCT_ORDER,
  DEFAULT_PANTRY_STAPLES,
  DEFAULT_SHOPPING_LIST,
  GEMINI_KEY_STORAGE,
  GEMINI_MODEL_STORAGE,
  LOCATIONS,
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
  formatDateIsoLocal,
  formatNum,
  formatPortionWord,
  getDateStrWithOffset,
  getDefaultCarbsBasis,
  getDefaultLocationForCategory,
  getPolishDayName,
  getStepForUnit,
  getWeekDays,
  moveItemInArray,
  normalizeText,
  normSimple,
  parseVoiceShoppingInput,
  uid
} from "./utils.js";
import { createVoiceController } from "./voice.js";

window.__SPIZARNIA_BOOTED__ = true;

  const {
    createSeedState,
    createEmptyState,
    pruneShoppingHistory,
    normalizeState,
    isUntouchedSeedState,
    guessRecipeMealCategory,
    isChildMember,
    getPreferredLocation,
    getTotalStock,
    isProductLow,
    isProductOut,
    formatStockValue,
    getProductExpiryEntries,
    getExpiryStatus,
    formatLocationBreakdown,
    calculateIngredientCarbs,
    getMealPlanItemDateStr
  } = Domain;

  const getAllCategories = () => Domain.getAllCategories(state);
  const isCategoryIncludedInRecipes = (catKey) => Domain.isCategoryIncludedInRecipes(state, catKey);
  const getAllRecipeCategories = () => Domain.getAllRecipeCategories(state);
  const getPantryStaples = () => Domain.getPantryStaples(state);
  const isPantryStapleName = (name) => Domain.isPantryStapleName(state, name);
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

  const callGeminiTextOrJson = Gemini.callGeminiTextOrJson;
  const callGeminiEstimateCarbs = Gemini.callGeminiEstimateCarbs;
  const callGeminiVision = (apiKey, dataUrls) => Gemini.callGeminiVision(state, apiKey, dataUrls);
  const callGeminiFromUrl = (apiKey, fetchedPage) => Gemini.callGeminiFromUrl(state, apiKey, fetchedPage);
  const callGeminiModifyRecipe = (apiKey, currentRecipeObj, instruction) =>
    Gemini.callGeminiModifyRecipe(state, apiKey, currentRecipeObj, instruction, getAiAudienceInstruction());
  const callGeminiKidsSideSuggestion = (apiKey, recipe, kids) =>
    Gemini.callGeminiKidsSideSuggestion(state, apiKey, recipe, kids);
  const buildAiContextSummary = () => Gemini.buildAiContextSummary(state, getAiAudienceInstruction());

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
  let pantryGroupMode = "categories"; // categories | shelves | view3d
  let activeOpenShelfId = null; // currently slid-out drawer in Shelves cabinet view
  let active3DZone = null; // currently opened furniture zone in 3D view (lodowka | zamrazarka | kuchnia | spizarnia)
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
  let memberFilter = "all"; // all | diet_keto | diet_standard | diet_shared | memberId
  let activeShoppingListId = "all";
  let shoppingHistoryExpanded = false;
  let manualCatTouched = false;
  let pantryCompactView = false;
  let recipeCompactView = false;
  let recipePortionsMap = {};
  let recipeEatersMap = {};
  let kidsAiSuggestionsMap = {};
  let pendingRecipeImages = []; // array of dataUrls (1-5)
  let pendingRecipeImage = "";
  let pendingRecipeImagePath = "";
  let pendingShopImage = "";
  let pendingShopImagePath = "";
  let pendingProductImage = "";
  let pendingProductImagePath = "";
  let pendingProductEan = "";
  let selectedRecipeId = window.innerWidth > 900 ? state.recipes[0]?.id || null : null;
  const collapsedSections = new Set(); // session-only collapsible section keys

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

  function populateShelfSelect() {
    const sel = document.getElementById("prod-shelf");
    if (!sel) return;
    const prev = sel.value;
    const shelves = Array.isArray(state?.shelves) ? state.shelves : [];
    sel.innerHTML = [
      `<option value="">— Bez przypisanej półki —</option>`,
      ...shelves.map((s) => {
        const locObj = LOCATIONS.find((l) => l.id === s.location);
        const locStr = locObj ? ` (${locObj.label})` : "";
        return `<option value="${escapeHtml(s.id)}">${escapeHtml(s.icon || "🗄️")} ${escapeHtml(s.name)}${locStr}</option>`;
      })
    ].join("");
    if (prev && shelves.some((s) => s.id === prev)) {
      sel.value = prev;
    }
  }

  function populateCategorySelects() {
    populateShelfSelect();
    const cats = getAllCategories();
    const html = cats
      .map((c) => {
        const tag = c.includeInRecipes === false ? " (bez przepisów)" : "";
        return `<option value="${escapeHtml(c.key)}">${escapeHtml(c.icon)} ${escapeHtml(c.key)}${tag}</option>`;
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
        .map((c) => `<option value="${escapeHtml(c.key)}">${escapeHtml(c.icon)} ${escapeHtml(c.key)}</option>`)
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
    return DEFAULT_SHOPPING_LIST.id;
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
  function showToast(msg, onUndo = null, actionLabel = "Cofnij") {
    const el = document.getElementById("toast");
    const msgEl = document.getElementById("toast-msg");
    const undoBtn = document.getElementById("toast-undo");
    msgEl.textContent = msg;
    toastUndoHandler = onUndo;
    undoBtn.textContent = actionLabel || "Cofnij";
    undoBtn.classList.toggle("hidden", !onUndo);
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), onUndo ? 5500 : 2800);
  }

  function focusMealPlanBox() {
    calendarExpanded = true;
    switchTab("recipes");
    if (window.innerWidth <= 900) {
      selectedRecipeId = null;
      renderRecipes();
    } else {
      renderMealPlan();
    }
    requestAnimationFrame(() => {
      const box = document.getElementById("meal-plan-box");
      if (box) {
        box.scrollIntoView({ behavior: "smooth", block: "center" });
        box.classList.remove("meal-plan-pulse");
        void box.offsetWidth;
        box.classList.add("meal-plan-pulse");
      }
    });
  }

  document.getElementById("toast-undo").addEventListener("click", () => {
    if (typeof toastUndoHandler === "function") {
      toastUndoHandler();
      toastUndoHandler = null;
    }
    document.getElementById("toast").classList.add("hidden");
  });

  // Navigation (with browser/Android Back button support: Zakupy/Przepisy -> Spiżarnia -> Wyjście)
  let pushedSubTabHistory = false;

  try {
    history.replaceState({ tab: "pantry" }, "", "#pantry");
  } catch {}

  function applyTabUI(tab) {
    if (tab !== "pantry") {
      destroyPantry3D();
    }
    activeTab = tab;
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    document.getElementById(`tab-${tab}`).classList.add("active");

    document.querySelectorAll(".nav-btn, .mobile-nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    renderAll();
  }

  function switchTab(tab, fromPopState = false) {
    if (!fromPopState) {
      if (tab === "pantry") {
        if (pushedSubTabHistory) {
          pushedSubTabHistory = false;
          try {
            history.back();
            return;
          } catch {}
        }
      } else {
        try {
          if (!pushedSubTabHistory) {
            history.pushState({ tab }, "", `#${tab}`);
            pushedSubTabHistory = true;
          } else {
            history.replaceState({ tab }, "", `#${tab}`);
          }
        } catch {}
      }
    }
    applyTabUI(tab);
  }

  window.addEventListener("popstate", (e) => {
    const targetTab = e.state?.tab || "pantry";
    if (targetTab === "pantry") {
      pushedSubTabHistory = false;
    }
    closeAllModals();
    applyTabUI(targetTab);
  });

  let barcodeScanner = null;

  // Modals
  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
  }

  function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
    if (id === "modal-barcode") barcodeScanner?.stopBarcodeScanner();
  }

  function closeAllModals() {
    document.querySelectorAll(".modal").forEach((m) => m.classList.add("hidden"));
    barcodeScanner?.stopBarcodeScanner();
  }

  // Render: Badges
  function renderBadges() {
    const openCount = state.shoppingList.filter((i) => !i.checked).length;
    document.getElementById("shopping-badge-desktop").textContent = openCount;
    document.getElementById("shopping-badge-mobile").textContent = openCount;
  }

  // Render: Pantry
  function renderPantry() {
    const summaryEl = document.getElementById("pantry-summary-line");
    const totalCount = state.products.length;
    const lowCount = state.products.filter(isProductLow).length;
    const expCount = state.products.filter((p) => Boolean(getExpiryStatus(p)?.urgent)).length;
    if (summaryEl) {
      const parts = [`${totalCount} produktów`];
      if (lowCount > 0) parts.push(`${lowCount} kończy się`);
      if (expCount > 0) parts.push(`${expCount} z krótkim terminem`);
      summaryEl.textContent = parts.join(" · ");
    }

    const prepBar = document.getElementById("pantry-prep-reminders");
    if (prepBar) {
      const planCount = (state.mealPlan || []).length;
      const notes = (state.mealPlan || []).filter((m) => m.prepNote && m.prepNote.trim());
      if (planCount === 0 && notes.length === 0) {
        prepBar.classList.add("hidden");
        prepBar.innerHTML = "";
      } else {
        prepBar.classList.remove("hidden");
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
                   )}</span>`;
                 })
                 .join("")}`
            : "";
        prepBar.innerHTML = `${planSummaryBtn}${notesHtml}`;
      }
    }

    const listEl = document.getElementById("pantry-list");
    const addShelfBtn = document.getElementById("btn-add-shelf");
    if (addShelfBtn) addShelfBtn.classList.toggle("hidden", pantryGroupMode !== "shelves");

    const q = pantrySearch.trim().toLowerCase();

    const filtered = state.products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) {
        return false;
      }
      if (pantryScopeFilter === "food" && !isCategoryIncludedInRecipes(p.category)) return false;
      if (pantryScopeFilter === "nonfood" && isCategoryIncludedInRecipes(p.category)) return false;
      if (locationFilter === "all") return true;
      if (locationFilter === "opened") return Boolean(p.isOpened);
      if (locationFilter === "low") return isProductLow(p);
      if (locationFilter === "expiring") return Boolean(getExpiryStatus(p)?.urgent);
      if (p.mode === "status") return p.location === locationFilter;
      return (Number(p.stock?.[locationFilter]) || 0) > 0;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state">Brak produktów pasujących do filtra.</div>`;
      return;
    }

    const getRecipeCountForProduct = (prodId) =>
      state.recipes.filter((r) => r.ingredients.some((i) => i.productId === prodId)).length;

    const renderProductCard = (p) => {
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

        if (p.mode === "status") {
          const locObj = LOCATIONS.find((l) => l.id === p.location) || LOCATIONS[1];
          return `
            <article class="product-card ${cardClass}" data-id="${p.id}">
              <div class="prod-top">
                <div class="prod-title-wrap">
                  ${prodThumbHtml}
                  <h3 class="prod-title">${escapeHtml(p.name)}</h3>
                </div>
                <button class="btn btn-sm btn-ghost" data-action="edit-product" title="Edytuj">✏️</button>
              </div>
              <div class="muted" style="font-size:0.82rem">${locObj.icon} ${locObj.label}</div>
              <div class="status-pills">
                <button class="status-pill-btn ${p.status === "ok" ? "active-ok" : ""}" data-action="set-status" data-status="ok">🟢 Mam</button>
                <button class="status-pill-btn ${p.status === "low" ? "active-low" : ""}" data-action="set-status" data-status="low">🟡 Kończy się</button>
                <button class="status-pill-btn ${p.status === "out" ? "active-out" : ""}" data-action="set-status" data-status="out">🔴 Brak</button>
              </div>
              <div class="prod-actions">
                ${recBtnHtml}
                <button class="btn btn-sm btn-ghost" data-action="add-to-shop">🛒 Na zakupy</button>
              </div>
            </article>
          `;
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
            openParts.push(`zostało ${formatNum(p.openedRemaining)} ${p.openedUnit}`);
          } else if (p.openedFraction) {
            const fracLabel =
              p.openedFraction === 0.75 ? "¾" : p.openedFraction === 0.5 ? "½" : p.openedFraction === 0.25 ? "¼" : `${Math.round(p.openedFraction * 100)}%`;
            openParts.push(`~${fracLabel}`);
          }
          if (p.openedDate) openParts.push(`od ${p.openedDate}`);
          openedBadge = `<span class="alert-pill opened">🔓 Otwarte${openParts.length ? ` (${escapeHtml(openParts.join(" · "))})` : ""}</span>`;
        }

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
              Łącznie: <strong>${formatStockValue(total, p)}</strong> ${statusBadge} ${expBadge} ${openedBadge}
            </div>
            ${expDetailsHtml}
            <div class="loc-breakdown">${locRowsHtml}</div>
            <div class="prod-actions">
              <button class="btn btn-sm btn-ghost" data-action="open-package" title="Oznacz zaczęte opakowanie (¾, ½, ¼ lub g/ml)">${p.isOpened ? "🔓 Zaczęte" : "🔓 Otwórz"}</button>
              <button class="btn btn-sm btn-ghost" data-action="transfer">🔁 Przenieś</button>
              ${recBtnHtml}
              <button class="btn btn-sm btn-ghost" data-action="add-to-shop">🛒 Zakupy</button>
            </div>
          </article>
        `;
    };

    const renderCompactProductRow = (p) => {
      const low = isProductLow(p);
      const out = isProductOut(p);
      const rowCls = out ? "is-out" : low ? "is-low" : "";
      if (p.mode === "status") {
        return `
          <div class="compact-pantry-row product-card-ref ${rowCls}" data-id="${p.id}">
            <div class="compact-pantry-name">${escapeHtml(p.name)}</div>
            <div class="compact-pantry-controls">
              <button class="status-pill-btn ${p.status === "ok" ? "active-ok" : ""}" data-action="set-status" data-status="ok">🟢 Mam</button>
              <button class="status-pill-btn ${p.status === "low" ? "active-low" : ""}" data-action="set-status" data-status="low">🟡 Kończy się</button>
              <button class="status-pill-btn ${p.status === "out" ? "active-out" : ""}" data-action="set-status" data-status="out">🔴 Brak</button>
            </div>
          </div>
        `;
      }
      const step = getStepForUnit(p.unit);
      const expInfo = getExpiryStatus(p);
      const expBadge = expInfo ? `<span class="alert-pill ${expInfo.cls}">${expInfo.label}</span>` : "";
      const locsToShow = LOCATIONS.some((l) => l.id === locationFilter)
        ? LOCATIONS.filter((l) => l.id === locationFilter)
        : LOCATIONS.filter((l) => (Number(p.stock?.[l.id]) || 0) > 0);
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

      return `
        <div class="compact-pantry-row product-card-ref ${rowCls}" data-id="${p.id}">
          <div class="compact-pantry-name">
            ${escapeHtml(p.name)} <span class="muted">(${formatNum(getTotalStock(p))} ${p.unit})</span> ${expBadge}
          </div>
          <div class="compact-pantry-controls">
            ${ctrlHtml}
            <button class="btn btn-sm btn-ghost" data-action="edit-product" title="Edytuj">✏️</button>
          </div>
        </div>
      `;
    };

    if (pantryGroupMode === "view3d") {
      const zoneStats = {};
      const zoneItemsMap = {};
      LOCATIONS.forEach((loc) => {
        const items = filtered.filter((p) => {
          if (p.mode === "status") return (p.location || "kuchnia") === loc.id;
          return (Number(p.stock?.[loc.id]) || 0) > 0;
        });
        zoneItemsMap[loc.id] = items;
        zoneStats[loc.id] = {
          count: items.length,
          opened: items.filter((p) => p.isOpened).length,
          low: items.filter((p) => isProductLow(p)).length,
          expiring: items.filter((p) => Boolean(getExpiryStatus(p)?.urgent)).length
        };
      });

      const pillsHtml = LOCATIONS.map((loc) => {
        const st = zoneStats[loc.id];
        const activeCls = active3DZone === loc.id ? "is-active" : "";
        return `
          <button type="button" class="scene3d-zone-pill ${activeCls}" data-action="select-3d-zone" data-loc="${loc.id}">
            <span>${loc.icon} ${loc.label}</span>
            <span class="scene3d-pill-count">${st.count}</span>
          </button>
        `;
      }).join("");

      let trayHtml = "";
      if (active3DZone) {
        const locMeta = LOCATIONS.find((l) => l.id === active3DZone);
        const zItems = zoneItemsMap[active3DZone] || [];
        const trayBody =
          zItems.length > 0
            ? `<div class="${pantryCompactView ? "compact-pantry-list" : "cards-grid"}">
                ${zItems.map(pantryCompactView ? renderCompactProductRow : renderProductCard).join("")}
              </div>`
            : `<div class="muted" style="font-size:0.88rem; padding:10px 2px;">Brak produktów w strefie „${escapeHtml(locMeta?.label || active3DZone)}” — kliknij „+ Dodaj tu”, aby włożyć pierwszy produkt.</div>`;
        trayHtml = `
          <div class="shelf-open-tray scene3d-open-tray" id="scene3d-open-tray">
            <div class="shelf-tray-header">
              <div class="shelf-tray-title">
                <span>${locMeta?.icon || "📦"}</span>
                <span>${escapeHtml(locMeta?.label || active3DZone)}</span>
                <span class="muted" style="font-weight:500; font-size:0.86rem;">(${zItems.length})</span>
              </div>
              <div class="drawer-header-actions">
                <button type="button" class="btn btn-sm btn-primary" data-action="add-prod-to-loc" data-loc="${escapeHtml(active3DZone)}">+ Dodaj tu</button>
                <button type="button" class="icon-btn" data-action="close-3d-tray" title="Zamknij mebel">✕</button>
              </div>
            </div>
            ${trayBody}
          </div>
        `;
      } else {
        trayHtml = `<div class="muted" style="text-align:center; font-size:0.85rem; padding:6px 0;">👆 Obracaj kuchnię palcem lub myszką i kliknij <strong>Lodówkę, Zamrażarkę, Szafkę lub Regał</strong>, aby otworzyć i zobaczyć produkty.</div>`;
      }

      const existingStage = document.getElementById("pantry-3d-stage");
      if (existingStage && pantry3DInstance) {
        const pillsEl = document.getElementById("pantry-3d-pills");
        if (pillsEl) pillsEl.innerHTML = pillsHtml;
        const trayEl = document.getElementById("pantry-3d-tray-wrap");
        if (trayEl) trayEl.innerHTML = trayHtml;
        pantry3DInstance.updateStats(zoneStats);
        pantry3DInstance.setActiveZone(active3DZone, false);
      } else {
        destroyPantry3D();
        listEl.innerHTML = `
          <div class="scene3d-shell" id="pantry-3d-shell">
            <div class="scene3d-hud-top">
              <div class="scene3d-zone-pills" id="pantry-3d-pills">${pillsHtml}</div>
              <button type="button" class="btn btn-sm btn-secondary" data-action="reset-3d-camera" title="Przywróć domyślny widok kamery">🔄 Widok</button>
            </div>
            <div class="scene3d-stage" id="pantry-3d-stage"></div>
            <div id="pantry-3d-tray-wrap">${trayHtml}</div>
          </div>
        `;
        const stageEl = document.getElementById("pantry-3d-stage");
        pantry3DInstance = new Pantry3DScene(stageEl, {
          initialZone: active3DZone,
          zoneStats,
          onSelectZone: (zoneKey) => {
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
          const trayBody =
            dr.items.length > 0
              ? `<div class="${pantryCompactView ? "compact-pantry-list" : "cards-grid"}">
                  ${dr.items.map(pantryCompactView ? renderCompactProductRow : renderProductCard).join("")}
                </div>`
              : `<div class="muted" style="font-size:0.88rem; padding:10px 2px;">Ta szuflada jest jeszcze pusta — kliknij „+ Dodaj tu”, aby włożyć pierwszy produkt.</div>`;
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
                      ? `<button type="button" class="btn btn-sm btn-primary" data-action="add-prod-to-shelf" data-shelf-id="${escapeHtml(dr.id)}">+ Dodaj tu</button>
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
      return `
        <div class="pantry-group drawer-section collapsible-section ${collapsed ? "is-collapsed" : ""}" data-collapse-key="${escapeHtml(secKey)}" data-drag-item="1" data-drag-scope="pantry-cats" data-drag-key="${escapeHtml(cat.key)}">
          <div class="drawer-handle-bar"></div>
          <div class="drawer-header" data-action="toggle-collapse" data-collapse-key="${escapeHtml(secKey)}">
            <span class="collapsible-title-left"><span class="collapse-chevron">▾</span> ${escapeHtml(cat.icon)} ${escapeHtml(cat.key)} (${items.length}) ${nonFoodBadge}</span>
            <span class="direct-drag-grip" title="Chwyć i przeciągnij, aby zmienić kolejność">⠿</span>
          </div>
          <div class="collapsible-body ${pantryCompactView ? "compact-pantry-list" : "cards-grid"}">
            ${items.map(pantryCompactView ? renderCompactProductRow : renderProductCard).join("")}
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
      `<option value="all" ${memberFilter === "all" ? "selected" : ""}>👥 Dla wszystkich</option>`,
      `<option value="diet_keto" ${memberFilter === "diet_keto" ? "selected" : ""}>🥑 Tylko Keto</option>`,
      `<option value="diet_standard" ${memberFilter === "diet_standard" ? "selected" : ""}>🍽️ Wszystko (nie-keto)</option>`,
      `<option value="diet_shared" ${memberFilter === "diet_shared" ? "selected" : ""}>🤝 Wspólny obiad (Keto + dodatek)</option>`,
      ...(state.familyMembers || []).map((m) => {
        const icon = isChildMember(m) ? "👶" : "👤";
        const ageStr = m.age !== null && m.age !== "" ? ` (${m.age} l.)` : "";
        const ketoStr = m.diet === "keto" && !isChildMember(m) ? " 🥑 (tylko Keto)" : " 🍽️ (wszystko)";
        return `<option value="${m.id}" ${memberFilter === m.id ? "selected" : ""}>${icon} ${escapeHtml(m.name)}${ageStr}${ketoStr}</option>`;
      })
    ].join("");
  }

  let calendarWeekOffset = 0;
  let calendarExpanded = false; // collapsed by default on session start

  function renderMealPlan() {
    const box = document.getElementById("meal-plan-box");
    if (!box) return;
    box.classList.remove("hidden");

    const weekDays = getWeekDays(calendarWeekOffset);
    const weekDatesSet = new Set(weekDays.map((d) => d.dateStr));
    const weekItems = (state.mealPlan || []).filter((item) => weekDatesSet.has(getMealPlanItemDateStr(item)));
    const weekHasRecipes = weekItems.some((item) => Boolean(item.recipeId));
    const combinedMissing = evaluateMealPlan(weekItems);
    const rangeLabel = `${weekDays[0].shortDate} – ${weekDays[6].shortDate}`;
    const plannedCount = weekItems.length;
    const summaryPill =
      plannedCount > 0
        ? `<span class="calendar-summary-pill">${plannedCount} ${plannedCount === 1 ? "obiad" : plannedCount < 5 ? "obiady" : "obiadów"}</span>`
        : `<span class="calendar-summary-pill is-empty">Brak planu</span>`;

    const shopBtnHtml = weekHasRecipes
      ? `<button type="button" class="btn btn-sm ${combinedMissing.length > 0 ? "btn-primary" : "btn-secondary"}" id="btn-plan-to-shop">
          ${combinedMissing.length > 0 ? `🛒 Braki z tygodnia (${combinedMissing.length})` : "✅ Masz wszystko na ten tydzień"}
        </button>`
      : "";

    const daysHtml = weekDays
      .map((dayObj) => {
        const dayItems = weekItems.filter((item) => getMealPlanItemDateStr(item) === dayObj.dateStr);
        const itemsHtml =
          dayItems.length === 0
            ? `<div class="muted" style="font-size:0.74rem; opacity:0.65;">Brak planu</div>`
            : dayItems
                .map((item) => {
                  const rec = item.recipeId ? state.recipes.find((r) => r.id === item.recipeId) : null;
                  const isIdea = !item.recipeId;
                  const title = isIdea ? item.customTitle || "Pomysł na obiad" : rec ? rec.name : "Usunięty przepis";
                  const icon = isIdea ? "💡" : "📖";
                  const whoHtml = item.memberName ? `<span>👤 ${escapeHtml(item.memberName)}</span>` : "";
                  const noteHtml = item.prepNote ? `<span class="plan-note-badge">🔔 ${escapeHtml(item.prepNote)}</span>` : "";
                  const convertBtn = isIdea
                    ? `<button type="button" class="link-mini-btn" data-action="cal-to-recipe" data-plan-id="${item.id}" title="Zamień ten pomysł na pełny przepis">📖 Zrób przepis</button>`
                    : "";
                  return `
                    <div class="calendar-meal-item ${isIdea ? "is-idea" : "is-recipe"}" data-plan-id="${item.id}" data-rec-id="${item.recipeId || ""}">
                      <div class="calendar-meal-top">
                        <span class="calendar-meal-name">${icon} ${escapeHtml(title)}</span>
                        <button type="button" class="plan-chip-remove" data-action="remove-plan" data-plan-id="${item.id}" title="Usuń z kalendarza">✕</button>
                      </div>
                      ${whoHtml || noteHtml || convertBtn ? `<div class="calendar-meal-meta">${whoHtml}${noteHtml}${convertBtn}</div>` : ""}
                    </div>
                  `;
                })
                .join("");

        return `
          <div class="calendar-day-card ${dayObj.isToday ? "is-today" : ""}">
            <div class="calendar-day-top">
              <div class="calendar-day-title">
                <span>${dayObj.shortName}</span>
                <span class="muted" style="font-weight:500">${dayObj.shortDate}</span>
                ${dayObj.isToday ? `<span class="calendar-today-dot">Dziś</span>` : ""}
              </div>
              <button type="button" class="calendar-add-btn" data-action="cal-add-day" data-date="${dayObj.dateStr}" title="Dodaj pomysł lub przepis na ${dayObj.fullName}">+ Dodaj</button>
            </div>
            ${itemsHtml}
          </div>
        `;
      })
      .join("");

    box.innerHTML = `
      <div class="collapsible-section calendar-collapsible ${calendarExpanded ? "" : "is-collapsed"}">
        <div class="calendar-toggle-header" data-action="toggle-calendar" role="button" tabindex="0" aria-expanded="${calendarExpanded ? "true" : "false"}">
          <span class="collapsible-title-left">
            <span class="collapse-chevron">▾</span>
            <span>📅 Kalendarz obiadów</span>
            <span class="calendar-week-label">(${rangeLabel})</span>
          </span>
          ${summaryPill}
        </div>
        <div class="collapsible-body">
          <div class="calendar-header-row">
            <div class="calendar-nav">
              <button type="button" class="btn btn-sm btn-secondary" id="btn-cal-prev" title="Poprzedni tydzień">◀</button>
              <button type="button" class="btn btn-sm btn-secondary" id="btn-cal-today">Ten tydzień</button>
              <button type="button" class="btn btn-sm btn-secondary" id="btn-cal-next" title="Następny tydzień">▶</button>
              ${shopBtnHtml}
            </div>
          </div>
          <div class="calendar-grid">${daysHtml}</div>
        </div>
      </div>
    `;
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
            <button type="button" data-action="remove-member" data-id="${m.id}" title="Usuń">✕</button>
          </span>
        `;
      })
      .join("");
  }

  // Render: Recipes
  function renderRecipes() {
    renderFamilyFilters();
    renderMealPlan();

    const listEl = document.getElementById("recipes-list");
    const detailEl = document.getElementById("recipe-detail");
    const q = recipeSearch.trim().toLowerCase();

    listEl.classList.toggle("compact-list", recipeCompactView);

    const filtered = state.recipes.filter((r) => {
      if (q) {
        const nameMatch = r.name.toLowerCase().includes(q);
        const ingMatch = r.ingredients.some((ing) => {
          const p = getProductById(ing.productId);
          return p && p.name.toLowerCase().includes(q);
        });
        if (!nameMatch && !ingMatch) return false;
      }
      if (memberFilter !== "all") {
        if (!doesRecipeMatchAudience(r, memberFilter)) return false;
      }
      if (recipeFilter === "all") return true;
      if (recipeFilter === "ready") return evaluateRecipe(r).missingCount === 0;
      return Array.isArray(r.tags) && r.tags.includes(recipeFilter);
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state">Brak przepisów dla wybranego filtra.</div>`;
      detailEl.classList.add("hidden");
      return;
    }

    if (selectedRecipeId && !filtered.some((r) => r.id === selectedRecipeId)) {
      selectedRecipeId = window.innerWidth > 900 ? filtered[0].id : null;
    }

    const renderRecipeCardItem = (r) => {
      const evalRes = evaluateRecipe(r);
      let badge = `<span class="alert-pill ok">Wszystko masz</span>`;
      if (evalRes.missingCount > 0) {
        badge = `<span class="alert-pill danger">Brakuje: ${evalRes.missingCount}</span>`;
      } else if (evalRes.warnCount > 0) {
        badge = `<span class="alert-pill warn">Coś się kończy</span>`;
      }
      const tagsHtml = (r.tags || [])
        .map((t) => {
          const meta = TAG_META[t];
          return meta ? `<span class="tag-pill ${meta.cls}">${meta.label}</span>` : "";
        })
        .join("");
      const membersHtml = (r.memberIds || [])
        .map((mid) => {
          const m = state.familyMembers.find((fm) => fm.id === mid);
          return m ? `<span class="tag-pill tag-member">👤 ${escapeHtml(m.name)}</span>` : "";
        })
        .join("");
      const timeStr = r.prepTime ? `<span>⏱️ ${r.prepTime} min</span>` : "";
      const isKeto = Array.isArray(r.tags) && r.tags.includes("keto");
      let ketoCardHtml = "";
      if (isKeto) {
        const cInfo = calculateRecipeCarbs(r);
        if (cInfo.hasAny) {
          const tilde = cInfo.missingProds.length > 0 ? "~" : "";
          ketoCardHtml = `<span>🥑 ${tilde}${formatNum(cInfo.perPortion)} g węgl./porcję</span>`;
        }
      }

      return `
        <article class="recipe-card ${r.id === selectedRecipeId ? "selected" : ""}" data-recipe-id="${r.id}">
          <div>
            <h3>${escapeHtml(r.name)}</h3>
            ${tagsHtml || membersHtml ? `<div class="tag-row">${tagsHtml}${membersHtml}</div>` : ""}
          </div>
          <div class="recipe-summary">
            ${timeStr}
            <span>🍽️ ${r.portions} ${formatPortionWord(r.portions)}</span>
            ${ketoCardHtml}
            ${badge}
          </div>
        </article>
      `;
    };

    const allRecCats = getAllRecipeCategories();
    const knownRecKeys = new Set(allRecCats.map((c) => c.key));
    const recGroupsHtml = allRecCats
      .map((cat) => {
        const items = filtered.filter((r) => {
          const mc = r.mealCategory || guessRecipeMealCategory(r);
          return cat.key === "Inne" ? !knownRecKeys.has(mc) || mc === "Inne" : mc === cat.key;
        });
        if (items.length === 0) return "";
        const secKey = `recipes:${cat.key}`;
        const collapsed = isSectionCollapsed(secKey);
        return `
          <div class="collapsible-section ${collapsed ? "is-collapsed" : ""}" data-collapse-key="${escapeHtml(secKey)}">
            <div class="collapsible-header" data-action="toggle-collapse" data-collapse-key="${escapeHtml(secKey)}">
              <span class="collapsible-title-left"><span class="collapse-chevron">▾</span> ${escapeHtml(cat.icon)} ${escapeHtml(cat.key)} (${items.length})</span>
            </div>
            <div class="collapsible-body recipe-group-grid">
              ${items.map(renderRecipeCardItem).join("")}
            </div>
          </div>
        `;
      })
      .join("");

    listEl.innerHTML = `<div class="recipe-groups-wrap">${recGroupsHtml}</div>`;

    const activeRecipe = filtered.find((r) => r.id === selectedRecipeId);
    if (!activeRecipe) {
      detailEl.classList.add("hidden");
      return;
    }

    const targetPortions = getTargetPortions(activeRecipe);
    const evalRes = evaluateRecipe(activeRecipe, targetPortions);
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

    // Family portion matcher strip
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

    const isActiveKeto = Array.isArray(activeRecipe.tags) && activeRecipe.tags.includes("keto");

    // Keto without kids — side dish suggestion box
    const childMembers = state.familyMembers.filter(isChildMember);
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
      const savedNoteHtml = activeRecipe.kidsSideNote
        ? `<div class="kids-side-saved">✅ <strong>Dla dzieci:</strong> ${escapeHtml(activeRecipe.kidsSideNote)}</div>`
        : `<div class="muted" style="font-size:0.84rem">Ten przepis jest Keto — dla dzieci (${escapeHtml(
            kidsLabel
          )}) warto ugotować osobny dodatek węglowodanowy.</div>`;

      kidsSideBoxHtml = `
        <div class="kids-side-box">
          <div class="kids-side-top">
            <strong>👶 Keto (bez dzieci) — dodatek dla ${escapeHtml(kidsLabel)}</strong>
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
          <img src="${activeImageSrc}" alt="Zrzut ekranu przepisu" class="recipe-thumb" data-action="zoom-recipe-img" data-id="${activeRecipe.id}" />
          <span class="muted">Kliknij zrzut ekranu, aby powiększyć</span>
        </div>`
      : "";

    const carbsInfo = isActiveKeto ? calculateRecipeCarbs(activeRecipe, targetPortions) : null;
    let ketoBoxHtml = "";
    if (isActiveKeto && carbsInfo) {
      const boxCls = !carbsInfo.hasAny
        ? ""
        : carbsInfo.perPortion > 20
        ? "danger"
        : carbsInfo.perPortion > 10
        ? "warn"
        : "";
      const tilde = carbsInfo.missingProds.length > 0 ? "~" : "";
      const mainLabel = carbsInfo.hasAny
        ? `${tilde}${formatNum(carbsInfo.perPortion)} g węgl. / porcję`
        : "Brak danych o węglowodanach";
      const totalLabel = carbsInfo.hasAny
        ? `Łącznie (${targetPortions} ${formatPortionWord(targetPortions)}): <strong>${tilde}${formatNum(carbsInfo.totalCarbs)} g</strong>`
        : "Uzupełnij węglowodany w produktach poniżej lub użyj AI";
      const missingHtml =
        carbsInfo.missingProds.length > 0
          ? `<div class="keto-missing-row">
              <span>Brak danych dla: ${carbsInfo.missingProds
                .map(
                  (mp) =>
                    `<button type="button" class="keto-missing-link" data-action="edit-prod-carbs" data-prod-id="${mp.id}">${escapeHtml(
                      mp.name
                    )}</button>`
                )
                .join(", ")}</span>
              <button type="button" class="btn btn-sm btn-secondary" data-action="ai-estimate-carbs" data-id="${activeRecipe.id}">✨ Oszacuj brakujące (AI)</button>
            </div>`
          : "";
      ketoBoxHtml = `
        <div class="keto-carbs-box ${boxCls}">
          <div class="keto-carbs-top">
            <div class="keto-carbs-metrics">
              <span class="keto-carbs-main">🥑 ${mainLabel}</span>
              <span class="muted">${totalLabel}</span>
            </div>
          </div>
          ${missingHtml}
        </div>
      `;
    }

    detailEl.classList.remove("hidden");
    detailEl.innerHTML = `
      <div class="recipe-detail-topbar">
        <button type="button" class="btn btn-sm btn-secondary" data-action="close-recipe-detail">← Wróć do listy</button>
        <div class="recipe-detail-topbar-right">
          <button type="button" class="btn btn-sm btn-secondary" data-action="edit-recipe" data-id="${activeRecipe.id}">✏️ Edytuj</button>
          <button type="button" class="icon-btn" data-action="close-recipe-detail" aria-label="Zamknij przepis" title="Zamknij podgląd przepisu">✕</button>
        </div>
      </div>
      <div class="recipe-detail-header">
        <div>
          <h3>${escapeHtml(activeRecipe.name)}</h3>
          <div class="portions-stepper muted" style="margin-top:4px">
            <span>Porcje:</span>
            <button type="button" class="qty-btn" data-action="adj-portions" data-id="${activeRecipe.id}" data-delta="-0.5">−</button>
            <strong>${formatNum(targetPortions)}</strong>
            <button type="button" class="qty-btn" data-action="adj-portions" data-id="${activeRecipe.id}" data-delta="0.5">+</button>
            ${activeRecipe.prepTime ? `<span>· ⏱️ ${activeRecipe.prepTime} min</span>` : ""}
          </div>
          ${activeTagsHtml || activeMembersHtml ? `<div class="tag-row" style="margin-top:6px">${activeTagsHtml}${activeMembersHtml}</div>` : ""}
        </div>
      </div>

      ${familyMatchHtml}
      ${ketoBoxHtml}
      ${kidsSideBoxHtml}
      ${mediaHtml}

      <div class="ing-check-list">
        ${evalRes.details
          .map((d, idx) => {
            const needText =
              d.prod?.mode === "status"
                ? "Przyprawa / status"
                : `Potrzeba: ${formatNum(d.scaledAmount)} ${d.ing.unit}`;
            const statusIcon = d.status === "ok" ? "✅" : d.status === "warn" ? "⚠️" : "❌";
            let carbPill = "";
            if (isActiveKeto && carbsInfo && d.prod && d.prod.mode !== "status") {
              const ingCarbs = carbsInfo.perIngredient[idx];
              carbPill =
                ingCarbs !== null
                  ? `<span class="ing-carb-pill">${formatNum(ingCarbs)} g węgl.</span>`
                  : `<button type="button" class="ing-carb-pill missing" data-action="edit-prod-carbs" data-prod-id="${d.prod.id}" title="Wpisz węglowodany produktu">+ węgl.</button>`;
            }
            return `
              <div class="ing-check-row ${d.status}">
                <div>
                  <div class="ing-name">${statusIcon} ${escapeHtml(d.prod ? d.prod.name : "Usunięty produkt")}${carbPill}</div>
                  <div class="ing-meta">${needText}</div>
                </div>
                <div class="ing-meta">${escapeHtml(d.haveText)}</div>
              </div>
            `;
          })
          .join("")}
      </div>

      ${activeRecipe.notes ? `<div class="recipe-notes">${escapeHtml(activeRecipe.notes)}</div>` : ""}

      <div class="recipe-actions">
        ${
          evalRes.missingCount > 0
            ? `<button class="btn btn-primary" data-action="add-recipe-missing" data-id="${activeRecipe.id}">🛒 Dodaj braki do zakupów (${evalRes.missingCount})</button>`
            : ""
        }
        <button class="btn btn-secondary" data-action="plan-recipe" data-id="${activeRecipe.id}">📅 Zaplanuj</button>
        <button class="btn btn-secondary" data-action="cook-recipe" data-id="${activeRecipe.id}">🍳 Ugotowane (odejmij składniki)</button>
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

    state.shoppingLists.forEach((lst) => {
      const count = state.shoppingList.filter(
        (i) => !i.checked && (i.listId || DEFAULT_SHOPPING_LIST.id) === lst.id
      ).length;
      const isDefault = lst.id === DEFAULT_SHOPPING_LIST.id;
      const isActive = activeShoppingListId === lst.id;
      const delHtml = !isDefault
        ? `<span class="shop-list-del" data-action="delete-shop-list" data-list-id="${lst.id}" title="Usuń listę">×</span>`
        : "";
      pills.push(
        `<button type="button" class="shop-list-pill ${isActive ? "active" : ""}" data-list-id="${lst.id}">
          ${escapeHtml(lst.icon || "🏪")} ${escapeHtml(lst.name)} <span class="pill-count">${count}</span>${delHtml}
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

    const openProductIds = new Set(
      state.shoppingList.filter((i) => !i.checked && i.productId).map((i) => i.productId)
    );
    const missingLowProducts = state.products.filter((p) => isProductLow(p) && !openProductIds.has(p.id));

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

    const visibleItems =
      activeShoppingListId === "all"
        ? state.shoppingList
        : state.shoppingList.filter((i) => (i.listId || DEFAULT_SHOPPING_LIST.id) === activeShoppingListId);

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
              <button type="button" class="btn btn-sm btn-secondary" data-action="restore-history-item" data-hist-id="${h.id}">+ Dodaj</button>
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
              item.amount ? `${formatNum(item.amount)} ${displayUnit}` : "—"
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

      return `
        <div class="shop-item ${item.checked ? "checked" : ""}" data-shop-id="${item.id}">
          <div class="shop-left">
            <input type="checkbox" class="shop-checkbox" ${item.checked ? "checked" : ""} />
            ${thumbHtml}
            <div class="shop-item-info">
              <div class="shop-item-name">${escapeHtml(item.name)} ${listTagHtml}</div>
              <div class="shop-source">${escapeHtml(item.sourceLabel || "Zakupy")}</div>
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
    const checkedHtml =
      checked.length > 0
        ? `
          <div class="shop-group collapsible-section ${checkedCollapsed ? "is-collapsed" : ""}" data-collapse-key="${checkedSecKey}">
            <div class="collapsible-header shop-group-title checked-title" data-action="toggle-collapse" data-collapse-key="${checkedSecKey}">
              <span class="collapsible-title-left"><span class="collapse-chevron">▾</span> ✅ Kupione (${checked.length})</span>
            </div>
            <div class="collapsible-body">
              ${checked.map(renderShopItem).join("")}
              <div class="checked-footer-actions">
                ${
                  checkedRestockable.length > 0
                    ? `<button type="button" class="btn btn-sm btn-primary" id="btn-restock-all-checked">📥 Dodaj wszystkie kupione do domu (${checkedRestockable.length})</button>`
                    : ""
                }
                <button type="button" class="btn btn-sm btn-secondary" id="btn-clear-checked">🗑️ Usuń kupione</button>
              </div>
            </div>
          </div>
        `
        : "";

    listEl.innerHTML = groupsHtml + checkedHtml + buildHistoryHtml();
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
  }

  // Product Modal — Multiple expiry rows helper
  function addExpiryRow(entry = null) {
    const container = document.getElementById("prod-expiry-rows");
    if (!container) return;
    const row = document.createElement("div");
    row.className = "expiry-row";
    row.innerHTML = `
      <input type="date" class="exp-date-input" value="${escapeHtml(entry?.date || "")}" />
      <input type="text" class="exp-note-input" placeholder="np. 1 szt." value="${escapeHtml(entry?.note || "")}" />
      <select class="exp-loc-select" title="Gdzie leży ta partia?">
        <option value="">Dowolne miejsce</option>
        <option value="lodowka" ${entry?.location === "lodowka" ? "selected" : ""}>❄️ Lodówka</option>
        <option value="kuchnia" ${entry?.location === "kuchnia" ? "selected" : ""}>🥣 Kuchnia</option>
        <option value="spizarnia" ${entry?.location === "spizarnia" ? "selected" : ""}>📦 Spiżarnia</option>
        <option value="zamrazarka" ${entry?.location === "zamrazarka" ? "selected" : ""}>🧊 Zamrażarka</option>
      </select>
      <button type="button" class="icon-btn exp-remove-btn" title="Usuń datę">✕</button>
    `;
    row.querySelector(".exp-remove-btn").addEventListener("click", () => row.remove());
    container.appendChild(row);
  }

  // Product Modal
  function openProductModal(productId = null, focusCarbs = false, prefill = null) {
    populateCategorySelects();
    const form = document.getElementById("form-product");
    form.reset();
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
    if (openedDetails) openedDetails.classList.add("hidden");
    if (document.getElementById("prod-opened-rem")) document.getElementById("prod-opened-rem").value = "";
    if (document.getElementById("prod-opened-date")) document.getElementById("prod-opened-date").value = "";

    if (productId) {
      const p = getProductById(productId);
      if (!p) return;
      pendingProductEan = p.ean || "";
      document.getElementById("modal-product-title").textContent = "Edytuj produkt";
      document.getElementById("prod-id").value = p.id;
      document.getElementById("prod-name").value = p.name;
      document.getElementById("prod-category").value = migrateCategoryName(p.category, p.name);
      document.getElementById("prod-mode").value = p.mode;
      if (document.getElementById("prod-shelf")) {
        document.getElementById("prod-shelf").value = p.shelfId || "";
      }
      deleteBtn.classList.remove("hidden");

      const existingImg = getProductImageSrc(p);
      if (existingImg || p.imagePath) {
        pendingProductImage = p.imageDataUrl || "";
        pendingProductImagePath = p.imagePath || "";
        if (existingImg && imgWrap) {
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
        document.getElementById("stock-lodowka").value = p.stock?.lodowka ?? 0;
        document.getElementById("stock-kuchnia").value = p.stock?.kuchnia ?? 0;
        document.getElementById("stock-spizarnia").value = p.stock?.spizarnia ?? 0;
        document.getElementById("stock-zamrazarka").value = p.stock?.zamrazarka ?? 0;

        if (p.isOpened && openedCb) {
          openedCb.checked = true;
          openedDetails?.classList.remove("hidden");
          if (document.getElementById("prod-opened-rem")) {
            document.getElementById("prod-opened-rem").value = p.openedRemaining > 0 ? p.openedRemaining : "";
          }
          if (document.getElementById("prod-opened-unit")) {
            document.getElementById("prod-opened-unit").value = p.openedUnit || (p.packageUnit || (p.unit === "l" ? "ml" : p.unit === "kg" ? "g" : p.unit));
          }
          if (document.getElementById("prod-opened-date")) {
            document.getElementById("prod-opened-date").value = p.openedDate || "";
          }
        }
      } else {
        document.getElementById("prod-status-loc").value = p.location || "kuchnia";
        document.getElementById("prod-status-val").value = p.status || "ok";
      }
    } else {
      document.getElementById("modal-product-title").textContent = "Dodaj produkt";
      document.getElementById("prod-id").value = "";
      document.getElementById("prod-mode").value = "quantity";
      document.getElementById("prod-carbs").value = "";
      if (prefill) {
        if (prefill.ean) pendingProductEan = String(prefill.ean).replace(/\D/g, "");
        if (prefill.name) document.getElementById("prod-name").value = prefill.name;
        if (prefill.category) document.getElementById("prod-category").value = migrateCategoryName(prefill.category, prefill.name);
        if (prefill.shelfId && document.getElementById("prod-shelf")) {
          document.getElementById("prod-shelf").value = prefill.shelfId;
        }
        if (prefill.unit) document.getElementById("prod-unit").value = prefill.unit;
        if (prefill.packageAmount) document.getElementById("prod-pkg-amt").value = prefill.packageAmount;
        if (prefill.packageUnit) document.getElementById("prod-pkg-unit").value = prefill.packageUnit;
        if (prefill.carbsPerBase !== undefined && prefill.carbsPerBase !== null) {
          document.getElementById("prod-carbs").value = prefill.carbsPerBase;
        }
        if (prefill.carbsBasis) document.getElementById("prod-carbs-basis").value = prefill.carbsBasis;
        const defLoc = prefill.location || getDefaultLocationForCategory(document.getElementById("prod-category").value);
        const stockEl = document.getElementById(`stock-${defLoc}`);
        if (stockEl) stockEl.value = 1;
      } else {
        document.getElementById("prod-carbs-basis").value = getDefaultCarbsBasis(
          document.getElementById("prod-unit").value,
          0,
          "ml"
        );
      }
      addExpiryRow();
      deleteBtn.classList.add("hidden");
    }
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

  function toggleProductModeFields() {
    const mode = document.getElementById("prod-mode").value;
    document.getElementById("prod-quantity-fields").classList.toggle("hidden", mode !== "quantity");
    document.getElementById("prod-status-fields").classList.toggle("hidden", mode !== "status");
    const unit = document.getElementById("prod-unit").value;
    document.getElementById("prod-package-fields").classList.toggle("hidden", mode !== "quantity" || unit !== "szt.");
    syncCarbsBasisFromUnit();
  }

  // Recipe Modal
  function addIngredientRow(ing = null) {
    const container = document.getElementById("recipe-ingredients-rows");
    const row = document.createElement("div");
    row.className = "ing-row-edit";

    const options = state.products
      .map(
        (p) =>
          `<option value="${p.id}" ${ing && ing.productId === p.id ? "selected" : ""}>${escapeHtml(p.name)} (${
            p.mode === "status" ? "status" : p.unit
          })</option>`
      )
      .join("");

    const selectedProd = getProductById(ing?.productId || state.products[0]?.id);
    const isStatus = selectedProd?.mode === "status";

    row.innerHTML = `
      <select class="ing-prod-select">${options}</select>
      <input type="number" class="ing-amt-input ${isStatus ? "hidden" : ""}" min="0.01" step="any" value="${
      ing?.amount ?? 100
    }" />
      <select class="ing-unit-select ${isStatus ? "hidden" : ""}">
        ${["g", "kg", "ml", "l", "szt."]
          .map((u) => {
            const defaultUnit = selectedProd?.unit === "szt." && selectedProd?.packageUnit ? selectedProd.packageUnit : selectedProd?.unit || "g";
            const sel = (ing?.unit || defaultUnit) === u ? "selected" : "";
            return `<option value="${u}" ${sel}>${u}</option>`;
          })
          .join("")}
      </select>
      <button type="button" class="icon-btn btn-remove-ing" title="Usuń składnik">✕</button>
    `;

    const prodSel = row.querySelector(".ing-prod-select");
    const amtInput = row.querySelector(".ing-amt-input");
    const unitSel = row.querySelector(".ing-unit-select");

    prodSel.addEventListener("change", () => {
      const p = getProductById(prodSel.value);
      const statusMode = p?.mode === "status";
      amtInput.classList.toggle("hidden", statusMode);
      unitSel.classList.toggle("hidden", statusMode);
      if (!statusMode && p?.unit) {
        unitSel.value = p.unit === "szt." && p.packageUnit ? p.packageUnit : p.unit;
      }
    });

    row.querySelector(".btn-remove-ing").addEventListener("click", () => row.remove());
    container.appendChild(row);
  }

  function parseIngredientsText(text) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-•*\s]+/, "").trim())
      .filter(Boolean);

    let addedIngs = 0;
    let createdProds = 0;

    lines.forEach((line) => {
      // Handle fractions like "1/2 szklanki mąki" or "0,5 łyżeczki soli"
      const normalizedLine = line
        .replace(/^1\/2\b/, "0.5")
        .replace(/^1\/4\b/, "0.25")
        .replace(/^3\/4\b/, "0.75")
        .replace(/^1\/3\b/, "0.33")
        .replace(/^½\s*/, "0.5 ")
        .replace(/^¼\s*/, "0.25 ")
        .replace(/^¾\s*/, "0.75 ");

      const m = normalizedLine.match(
        /^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|szt\.?|opak\.?|łyżeczk[aie]?|łyżecz\.?|łyżk[aie]?|łyżek|szklank[aie]?|szkl\.?|garśc[i]?|garść|szczypt[ay]?|plaster(?:ek|ki|ków)?|ząb(?:ek|ki|ków)?)?\s+(.+)$/i
      );
      let amount = null;
      let unit = null;
      let name = normalizedLine;

      if (m) {
        amount = Number(m[1].replace(",", "."));
        const rawUnit = (m[2] || "").trim();
        const rawUnitNorm = normSimple(rawUnit).replace(/\.$/, "");
        name = m[3].trim();

        const converted = rawUnit ? convertCulinaryUnitToExact(amount, rawUnit, name) : null;
        if (converted) {
          amount = converted.amount;
          unit = converted.unit;
        } else if (rawUnitNorm === "szt" || rawUnitNorm === "opak" || !rawUnitNorm) {
          unit = "szt.";
        } else if (["g", "kg", "ml", "l"].includes(rawUnitNorm)) {
          unit = rawUnitNorm;
        } else {
          unit = "szt.";
        }
      }

      // Capitalize first letter
      const cleanName = name.charAt(0).toUpperCase() + name.slice(1);
      let prod = findMatchingProduct(cleanName);

      if (!prod) {
        const guessedCat = guessCategoryByName(cleanName);
        if (amount !== null && unit) {
          prod = {
            id: uid("p"),
            name: cleanName,
            category: guessedCat,
            mode: "quantity",
            unit,
            minThreshold: 0,
            stock: { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 0 }
          };
        } else {
          prod = {
            id: uid("p"),
            name: cleanName,
            category: guessedCat === "Inne" ? "Przyprawy" : guessedCat,
            mode: "status",
            location: "kuchnia",
            status: "out"
          };
        }
        state.products.push(prod);
        createdProds++;
      }

      addIngredientRow({
        productId: prod.id,
        amount: prod.mode === "status" ? 1 : amount || 1,
        unit: prod.mode === "status" ? "status" : unit || prod.unit
      });
      addedIngs++;
    });

    if (createdProds > 0) saveState();
    return { addedIngs, createdProds };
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
    const isStatus = item.unit === "status";
    const unit = isStatus ? "szt." : item.unit && ["g", "kg", "ml", "l", "szt."].includes(item.unit) ? item.unit : "szt.";
    const prod = isStatus
      ? {
          id: uid("p"),
          name: cleanName,
          category: cat,
          mode: "status",
          location: getDefaultLocationForCategory(cat),
          status: "ok"
        }
      : {
          id: uid("p"),
          name: cleanName,
          category: cat,
          mode: "quantity",
          unit,
          minThreshold: 0,
          stock: { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 0 }
        };
    if (item.imageDataUrl) prod.imageDataUrl = item.imageDataUrl;
    if (item.imagePath) prod.imagePath = item.imagePath;
    state.products.push(prod);
    item.productId = prod.id;
    return prod;
  }

  function openRecipeModal(recipeId = null, prefill = null) {
    populateCategorySelects();
    const form = document.getElementById("form-recipe");
    form.reset();
    document.getElementById("recipe-ingredients-rows").innerHTML = "";
    document.getElementById("rec-import-text").value = "";
    if (document.getElementById("rec-source-url")) document.getElementById("rec-source-url").value = "";
    if (document.getElementById("rec-ai-modify-input")) document.getElementById("rec-ai-modify-input").value = "";
    pendingRecipeImages = [];
    pendingRecipeImage = "";
    pendingRecipeImagePath = "";
    renderRecipeImagesStrip();
    document.querySelectorAll("#rec-tags input[type='checkbox']").forEach((cb) => (cb.checked = false));
    const delBtn = document.getElementById("btn-delete-recipe");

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
      document.getElementById("modal-recipe-title").textContent = "Edytuj przepis";
      document.getElementById("rec-id").value = r.id;
      document.getElementById("rec-name").value = r.name;
      document.getElementById("rec-portions").value = r.portions;
      document.getElementById("rec-time").value = r.prepTime || "";
      document.getElementById("rec-kids-side").value = r.kidsSideNote || "";
      document.getElementById("rec-notes").value = r.notes || "";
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
        pendingRecipeImage = r.imageDataUrl || existingImgSrc || "";
        pendingRecipeImagePath = r.imagePath || "";
        if (existingImgSrc) {
          pendingRecipeImages = [existingImgSrc];
        }
        renderRecipeImagesStrip();
      }
      r.ingredients.forEach((ing) => addIngredientRow(ing));
      delBtn.classList.remove("hidden");
    } else {
      document.getElementById("modal-recipe-title").textContent = "Nowy przepis";
      document.getElementById("rec-id").value = "";
      if (prefill) {
        if (prefill.name) document.getElementById("rec-name").value = prefill.name;
        if (prefill.notes) document.getElementById("rec-notes").value = prefill.notes;
        if (prefill.mealCategory && document.getElementById("rec-meal-category")) {
          document.getElementById("rec-meal-category").value = prefill.mealCategory;
        }
      }
      if (state.products.length > 0) addIngredientRow();
      delBtn.classList.add("hidden");
    }
    updateRecipeFormRulesHint();
    openModal("modal-recipe");
  }

  // Event Wiring
  document.querySelectorAll(".nav-btn, .mobile-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll(".modal-close, .modal-backdrop").forEach((el) => {
    el.addEventListener("click", closeAllModals);
  });

  document.getElementById("pantry-search").addEventListener("input", (e) => {
    pantrySearch = e.target.value;
    renderPantry();
  });

  document.getElementById("btn-toggle-pantry-view").addEventListener("click", (e) => {
    pantryCompactView = !pantryCompactView;
    e.currentTarget.textContent = pantryCompactView ? "🗂️ Karty" : "📋 Lista";
    renderPantry();
  });

  function syncPantryFilterUI() {
    document.querySelectorAll("#pantry-scope-filters .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.scope === pantryScopeFilter);
    });
    const locOnly = ["lodowka", "kuchnia", "spizarnia", "zamrazarka"].includes(locationFilter) ? locationFilter : "all";
    document.querySelectorAll("#location-filters .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.loc === locOnly);
    });
    document.querySelectorAll("#pantry-quick-alerts .quick-alert-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.quickLoc === locationFilter);
    });

    const activePills = [];
    if (pantryScopeFilter === "food") activePills.push({ type: "scope", label: "🍳 Jedzenie" });
    else if (pantryScopeFilter === "nonfood") activePills.push({ type: "scope", label: "🧴 Dom i Apteczka" });

    const locLabels = {
      lodowka: "❄️ Lodówka",
      kuchnia: "🥣 Kuchnia",
      spizarnia: "📦 Spiżarnia",
      zamrazarka: "🧊 Zamrażarka"
    };
    if (locLabels[locationFilter]) activePills.push({ type: "loc", label: locLabels[locationFilter] });

    const toggleBtn = document.getElementById("btn-pantry-filters");
    const badge = document.getElementById("pantry-filter-badge");
    if (badge) {
      badge.textContent = String(activePills.length);
      badge.classList.toggle("hidden", activePills.length === 0);
    }
    toggleBtn?.classList.toggle("has-active", activePills.length > 0);

    const activeBar = document.getElementById("pantry-active-filters");
    if (activeBar) {
      if (activePills.length === 0) {
        activeBar.classList.add("hidden");
        activeBar.innerHTML = "";
      } else {
        activeBar.classList.remove("hidden");
        activeBar.innerHTML = `
          ${activePills
            .map(
              (p) =>
                `<button type="button" class="active-filter-pill" data-clear-filter="${p.type}" title="Usuń filtr">${p.label} ✕</button>`
            )
            .join("")}
          ${activePills.length > 1 ? `<button type="button" class="link-mini-btn" data-clear-filter="all">Wyczyść filtry</button>` : ""}
        `;
      }
    }
  }

  document.getElementById("btn-pantry-filters")?.addEventListener("click", (e) => {
    const drawer = document.getElementById("pantry-filters-drawer");
    if (!drawer) return;
    const isHidden = drawer.classList.toggle("hidden");
    e.currentTarget.setAttribute("aria-expanded", String(!isHidden));
  });

  document.getElementById("pantry-quick-alerts")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-quick-loc]");
    if (!btn) return;
    const target = btn.dataset.quickLoc;
    locationFilter = locationFilter === target ? "all" : target;
    syncPantryFilterUI();
    renderPantry();
  });

  document.getElementById("pantry-active-filters")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-clear-filter]");
    if (!btn) return;
    const type = btn.dataset.clearFilter;
    if (type === "scope" || type === "all") pantryScopeFilter = "all";
    if (type === "loc" || type === "all") locationFilter = "all";
    syncPantryFilterUI();
    renderPantry();
  });

  document.getElementById("pantry-scope-filters")?.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    pantryScopeFilter = chip.dataset.scope;
    syncPantryFilterUI();
    renderPantry();
  });

  document.getElementById("location-filters").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    locationFilter = chip.dataset.loc;
    syncPantryFilterUI();
    renderPantry();
  });

  document.getElementById("prod-is-opened")?.addEventListener("change", (e) => {
    const checked = e.target.checked;
    document.getElementById("prod-opened-details")?.classList.toggle("hidden", !checked);
    if (checked && !document.getElementById("prod-opened-date").value) {
      document.getElementById("prod-opened-date").value = new Date().toISOString().slice(0, 10);
    }
  });

  document.getElementById("prod-opened-details")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-open-frac]");
    if (!chip) return;
    const frac = Number(chip.dataset.openFrac);
    const pkgAmt = Number(document.getElementById("prod-pkg-amt").value) || 0;
    const pkgUnit = document.getElementById("prod-pkg-unit").value || "ml";
    const unit = document.getElementById("prod-unit").value;
    if (unit === "szt." && pkgAmt > 0) {
      document.getElementById("prod-opened-rem").value = Math.round(pkgAmt * frac);
      document.getElementById("prod-opened-unit").value = pkgUnit === "l" ? "ml" : pkgUnit === "kg" ? "g" : pkgUnit;
    } else {
      document.getElementById("prod-opened-rem").value = frac;
      document.getElementById("prod-opened-unit").value = "szt.";
    }
    document.getElementById("prod-opened-details").dataset.selectedFrac = String(frac);
    showToast(`Ustawiono ~${Math.round(frac * 100)}% w otwartym opakowaniu`);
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
    pendingProductEan = "";
    document.getElementById("prod-image-preview-wrap")?.classList.add("hidden");
  });

  document.getElementById("btn-quick-add-cat")?.addEventListener("click", () => {
    const name = prompt("Nazwa nowej kategorii Spiżarni (np. Suplementy, Dla zwierząt, Kosmetyki):");
    if (!name || !name.trim()) return;
    const clean = name.trim();
    const includeInRecipes = confirm(`Czy produkty z kategorii „${clean}” mają się wliczać do przepisów i Analityka AI?\n\nOK = Tak (jedzenie)\nAnuluj = Nie (np. apteczka, chemia, dom)`);
    if (!state.customCategories.some((c) => normSimple(c.key) === normSimple(clean))) {
      state.customCategories.push({ key: clean, icon: includeInRecipes ? "🍽️" : "🧴", includeInRecipes });
      state.categoryRecipeFlags[clean] = includeInRecipes;
      saveState();
    }
    populateCategorySelects();
    document.getElementById("prod-category").value = clean;
    showToast(`Dodano kategorię „${clean}”`);
  });

  document.getElementById("btn-quick-add-rec-cat")?.addEventListener("click", () => {
    const name = prompt("Nazwa nowej kategorii przepisów (np. Koktajle, Grill, Lunchbox):");
    if (!name || !name.trim()) return;
    const clean = name.trim();
    if (!state.customRecipeCategories.some((c) => normSimple(c.key) === normSimple(clean))) {
      state.customRecipeCategories.push({ key: clean, icon: "🍽️" });
      saveState();
    }
    populateCategorySelects();
    document.getElementById("rec-category").value = clean;
    showToast(`Dodano kategorię przepisów „${clean}”`);
  });

  document.getElementById("btn-add-product").addEventListener("click", () => openProductModal());
  document.getElementById("btn-add-expiry-row")?.addEventListener("click", () => addExpiryRow());
  document.getElementById("prod-name").addEventListener("input", (e) => {
    if (document.getElementById("prod-id").value) return;
    const guessed = guessCategoryByName(e.target.value);
    if (guessed && guessed !== "Inne") {
      document.getElementById("prod-category").value = guessed;
    }
  });
  document.getElementById("prod-mode").addEventListener("change", toggleProductModeFields);
  document.getElementById("prod-unit").addEventListener("change", toggleProductModeFields);
  document.getElementById("prod-pkg-amt").addEventListener("input", syncCarbsBasisFromUnit);
  document.getElementById("prod-pkg-unit").addEventListener("change", syncCarbsBasisFromUnit);

  document.getElementById("form-product").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("prod-id").value;
    const prevProd = id ? getProductById(id) : null;
    const prodId = id || uid("p");
    const mode = document.getElementById("prod-mode").value;
    const base = {
      id: prodId,
      name: document.getElementById("prod-name").value.trim(),
      category: document.getElementById("prod-category").value,
      shelfId: document.getElementById("prod-shelf")?.value || "",
      mode
    };
    if (pendingProductEan || prevProd?.ean) {
      base.ean = pendingProductEan || prevProd.ean;
    }
    if (mode === "quantity") {
      base.unit = document.getElementById("prod-unit").value;
      base.minThreshold = Math.max(0, Number(document.getElementById("prod-min").value) || 0);
      const pkgAmt = Number(document.getElementById("prod-pkg-amt").value);
      if (base.unit === "szt." && pkgAmt > 0) {
        base.packageAmount = pkgAmt;
        base.packageUnit = document.getElementById("prod-pkg-unit").value;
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
      base.stock = {
        lodowka: Math.max(0, Number(document.getElementById("stock-lodowka").value) || 0),
        kuchnia: Math.max(0, Number(document.getElementById("stock-kuchnia").value) || 0),
        spizarnia: Math.max(0, Number(document.getElementById("stock-spizarnia").value) || 0),
        zamrazarka: Math.max(0, Number(document.getElementById("stock-zamrazarka").value) || 0)
      };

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
        base.openedDate = document.getElementById("prod-opened-date")?.value || new Date().toISOString().slice(0, 10);
      } else {
        base.isOpened = false;
      }
    } else {
      base.location = document.getElementById("prod-status-loc").value;
      base.status = document.getElementById("prod-status-val").value;
    }

    let finalImgDataUrl = pendingProductImage;
    let finalImgPath = pendingProductImagePath;
    if (pendingProductImage && pendingProductImage.startsWith("data:image/") && window.SpizarniaCloud?.getUser()) {
      const uploaded = await window.SpizarniaCloud.uploadProductImage(prodId, pendingProductImage);
      if (uploaded?.path) {
        finalImgPath = uploaded.path;
        finalImgDataUrl = "";
      }
    } else if (prevProd?.imagePath && !finalImgPath && window.SpizarniaCloud?.getUser()) {
      window.SpizarniaCloud.deleteRecipeImage(prevProd.imagePath);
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
    saveState();
    closeModal("modal-product");
    renderAll();
  });

  document.getElementById("btn-delete-product").addEventListener("click", () => {
    const id = document.getElementById("prod-id").value;
    if (!id) return;
    const prod = getProductById(id);
    const usedInCount = state.recipes.filter((r) => r.ingredients.some((i) => i.productId === id)).length;
    const warnExtra = usedInCount > 0 ? ` (używany w ${usedInCount} przepisach)` : "";
    if (!confirm(`Usunąć produkt „${prod?.name || ""}” ze spiżarni${warnExtra}?`)) return;
    if (prod?.imagePath && window.SpizarniaCloud) {
      window.SpizarniaCloud.deleteRecipeImage(prod.imagePath);
    }
    state.products = state.products.filter((p) => p.id !== id);
    saveState();
    closeModal("modal-product");
    showToast("Usunięto produkt");
    renderAll();
  });

  // Pantry card actions
  document.getElementById("pantry-list").addEventListener("click", (e) => {
    if (e.target.closest(".direct-drag-grip")) return;
    const select3DZoneBtn = e.target.closest("[data-action='select-3d-zone']");
    if (select3DZoneBtn) {
      const loc = select3DZoneBtn.dataset.loc;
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
      active3DZone = null;
      pantry3DInstance?.setActiveZone(null, true);
      pantry3DInstance?.resetView();
      renderPantry();
      return;
    }
    const close3DTrayBtn = e.target.closest("[data-action='close-3d-tray']");
    if (close3DTrayBtn) {
      active3DZone = null;
      pantry3DInstance?.setActiveZone(null, true);
      renderPantry();
      return;
    }
    const addToLocBtn = e.target.closest("[data-action='add-prod-to-loc']");
    if (addToLocBtn) {
      e.stopPropagation();
      openProductModal(null, false, { location: addToLocBtn.dataset.loc });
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
        prod.openedUnit || (prod.packageUnit || (prod.unit === "l" ? "ml" : prod.unit === "kg" ? "g" : prod.unit === "szt." ? "szt." : prod.unit));
      document.getElementById("open-pkg-date").value = prod.openedDate || new Date().toISOString().slice(0, 10);
      document.getElementById("form-open-package").dataset.selectedFrac = prod.openedFraction ? String(prod.openedFraction) : "";
      openModal("modal-open-package");
      return;
    } else if (action === "adj-stock") {
      const loc = btn.dataset.loc;
      const delta = Number(btn.dataset.delta);
      const curr = Number(prod.stock?.[loc]) || 0;
      prod.stock[loc] = Math.max(0, Number((curr + delta).toFixed(2)));
      saveState();
      renderAll();
    } else if (action === "set-status") {
      prod.status = btn.dataset.status;
      prod.explicitOut = prod.status === "out";
      saveState();
      renderAll();
    } else if (action === "edit-product") {
      openProductModal(prod.id);
    } else if (action === "find-recipes") {
      recipeSearch = prod.name;
      document.getElementById("recipe-search").value = prod.name;
      recipeFilter = "all";
      memberFilter = "all";
      document.querySelectorAll("#recipe-filters .chip").forEach((c) => {
        c.classList.toggle("active", c.dataset.rfilter === "all");
      });
      switchTab("recipes");
      showToast(`Przepisy z produktem: ${prod.name}`);
    } else if (action === "transfer") {
      document.getElementById("transfer-prod-id").value = prod.id;
      document.getElementById("transfer-prod-name").textContent = `${prod.name} (${formatLocationBreakdown(prod)})`;
      document.getElementById("transfer-unit-label").textContent = prod.unit;
      const nonEmpty = LOCATIONS.find((l) => (prod.stock?.[l.id] || 0) > 0);
      if (nonEmpty) document.getElementById("transfer-from").value = nonEmpty.id;
      document.getElementById("transfer-to").value = nonEmpty?.id === "kuchnia" ? "spizarnia" : "kuchnia";
      document.getElementById("transfer-amount").value = getStepForUnit(prod.unit);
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

  document.getElementById("form-transfer").addEventListener("submit", (e) => {
    e.preventDefault();
    const prod = getProductById(document.getElementById("transfer-prod-id").value);
    if (!prod) return;
    const from = document.getElementById("transfer-from").value;
    const to = document.getElementById("transfer-to").value;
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
    saveState();
    closeModal("modal-transfer");
    renderAll();
    showToast(`Przeniesiono ${formatNum(moved)} ${prod.unit}`);
  });

  // Recipes events
  document.getElementById("recipe-search").addEventListener("input", (e) => {
    recipeSearch = e.target.value;
    renderRecipes();
  });

  document.getElementById("recipe-filters").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    recipeFilter = chip.dataset.rfilter;
    document.querySelectorAll("#recipe-filters .chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    renderRecipes();
  });

  document.getElementById("btn-toggle-recipe-view").addEventListener("click", (e) => {
    recipeCompactView = !recipeCompactView;
    e.currentTarget.textContent = recipeCompactView ? "🗂️ Karty" : "📋 Spis";
    renderRecipes();
  });

  function renderRecipeImagesStrip() {
    const wrap = document.getElementById("rec-image-preview-wrap");
    const strip = document.getElementById("rec-images-strip");
    if (!wrap || !strip) return;

    const previewSources = [...pendingRecipeImages];
    if (previewSources.length === 0 && pendingRecipeImage) {
      previewSources.push(pendingRecipeImage);
    }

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
            <img src="${src}" alt="Zrzut ${i + 1}" />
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
      pendingRecipeImage = pendingRecipeImages[0];
      pendingRecipeImagePath = "";
      renderRecipeImagesStrip();
    } catch {
      showToast("Nie udało się wczytać zdjęcia");
    }
  }

  document.getElementById("rec-image-input").addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    for (const f of files.slice(0, 5)) {
      await loadRecipeImageFile(f);
    }
    e.target.value = "";
  });

  document.getElementById("rec-images-strip")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-rec-img-idx]");
    if (!btn) return;
    const idx = Number(btn.dataset.recImgIdx);
    if (pendingRecipeImages.length > 0) {
      pendingRecipeImages.splice(idx, 1);
      pendingRecipeImage = pendingRecipeImages[0] || "";
    } else {
      pendingRecipeImage = "";
    }
    if (!pendingRecipeImage) pendingRecipeImagePath = "";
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
          showToast(`Wklejono zrzut (${pendingRecipeImages.length}/5) — kliknij ✨ Odczytaj przepis`);
          break;
        }
      }
    }
  });

  function applyParsedRecipeToForm(parsed, toastPrefix = "✨ Odczytano przepis!") {
    if (parsed.name) document.getElementById("rec-name").value = parsed.name;
    if (parsed.portions) document.getElementById("rec-portions").value = Math.max(1, Number(parsed.portions) || 2);
    if (parsed.prepTime) document.getElementById("rec-time").value = Math.max(1, Number(parsed.prepTime) || 15);
    if (parsed.notes !== undefined) document.getElementById("rec-notes").value = parsed.notes || "";
    if (parsed.kidsSideNote !== undefined && document.getElementById("rec-kids-side")) {
      document.getElementById("rec-kids-side").value = parsed.kidsSideNote || "";
    }
    if (parsed.mealCategory) {
      const catSel = document.getElementById("rec-category");
      if (catSel && Array.from(catSel.options).some((o) => o.value === parsed.mealCategory)) {
        catSel.value = parsed.mealCategory;
      }
    }

    if (Array.isArray(parsed.tags)) {
      document.querySelectorAll("#rec-tags input[type='checkbox']").forEach((cb) => {
        cb.checked = parsed.tags.includes(cb.value);
      });
    }

    if (Array.isArray(parsed.ingredients) && parsed.ingredients.length > 0) {
      document.getElementById("recipe-ingredients-rows").innerHTML = "";
      let createdProds = 0;
      let updatedCarbs = 0;
      const validCats = new Set(getAllCategories().map((c) => c.key));
      const validUnits = new Set(["g", "kg", "ml", "l", "szt."]);
      const validCarbsBases = new Set(["100g", "100ml", "1szt"]);

      parsed.ingredients.forEach((ing) => {
        const cleanName = String(ing.name || "").trim();
        if (!cleanName) return;
        const capName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
        const isStatus = ing.mode === "status" || ing.unit === "status";
        const unit = isStatus ? "status" : validUnits.has(ing.unit) ? ing.unit : "g";
        const amt = isStatus ? 1 : Math.max(0.01, Number(ing.amount) || 1);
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

        let prod = findMatchingProduct(capName);
        if (!prod) {
          prod = isStatus
            ? {
                id: uid("p"),
                name: capName,
                category: cat,
                mode: "status",
                location: "kuchnia",
                status: "out"
              }
            : {
                id: uid("p"),
                name: capName,
                category: cat,
                mode: "quantity",
                unit,
                ...(aiCarbsVal !== null ? { carbsPerBase: aiCarbsVal, carbsBasis: aiCarbsBasis } : {}),
                minThreshold: 0,
                stock: { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 0 }
              };
          state.products.push(prod);
          createdProds++;
        } else if (
          prod.mode === "quantity" &&
          aiCarbsVal !== null &&
          (prod.carbsPerBase === undefined || prod.carbsPerBase === null || prod.carbsPerBase === "")
        ) {
          prod.carbsPerBase = aiCarbsVal;
          prod.carbsBasis = validCarbsBases.has(ing.carbsBasis)
            ? ing.carbsBasis
            : getDefaultCarbsBasis(prod.unit, prod.packageAmount, prod.packageUnit);
          updatedCarbs++;
        }

        addIngredientRow({
          productId: prod.id,
          amount: prod.mode === "status" ? 1 : amt,
          unit: prod.mode === "status" ? "status" : unit
        });
      });

      if (createdProds > 0 || updatedCarbs > 0) saveState();
      showToast(createdProds > 0 ? `${toastPrefix} (nowych produktów w bazie: ${createdProds})` : toastPrefix);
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

  document.getElementById("btn-ai-read-screenshot").addEventListener("click", async () => {
    const imgs = pendingRecipeImages.length > 0 ? pendingRecipeImages : pendingRecipeImage ? [pendingRecipeImage] : [];
    const dataImgs = imgs.filter((u) => typeof u === "string" && u.startsWith("data:image/"));
    if (dataImgs.length === 0) {
      showToast("Najpierw dodaj lub wklej zrzut ekranu (możesz wstawić 1–5 zdjęć)");
      return;
    }
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;

    const btn = document.getElementById("btn-ai-read-screenshot");
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = `⏳ Odczytuję przepis (${dataImgs.length} ${dataImgs.length === 1 ? "zdjęcie" : "zdjęcia"})...`;

    try {
      const parsed = await callGeminiVision(apiKey, dataImgs);
      applyParsedRecipeToForm(
        parsed,
        dataImgs.length > 1 ? `✨ Odczytano przepis z ${dataImgs.length} zdjęć!` : "✨ Odczytano przepis ze zrzutu!"
      );
    } catch (err) {
      showToast(`Błąd AI: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  });

  document.getElementById("btn-ai-read-url")?.addEventListener("click", async () => {
    const urlInput = document.getElementById("rec-source-url");
    const rawUrl = (urlInput?.value || "").trim();
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      showToast("Wklej poprawny adres URL zaczynający się od https://");
      return;
    }
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;
    if (!window.SpizarniaCloud?.fetchRecipeFromUrl) {
      showToast("Brak modułu pobierania linków");
      return;
    }

    const btn = document.getElementById("btn-ai-read-url");
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "⏳ Pobieram stronę...";

    try {
      const page = await window.SpizarniaCloud.fetchRecipeFromUrl(rawUrl);
      btn.textContent = "⏳ Odczytuję przepis (AI)...";
      const parsed = await callGeminiFromUrl(apiKey, page);
      applyParsedRecipeToForm(parsed, "🌐 Odczytano przepis z linku!");
    } catch (err) {
      showToast(`Błąd odczytu linku: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  });

  function collectCurrentRecipeFormObj() {
    const rows = Array.from(document.querySelectorAll("#recipe-ingredients-rows .ing-row-edit"));
    const ingredients = rows
      .map((row) => {
        const prod = getProductById(row.querySelector(".ing-prod-select").value);
        if (!prod) return null;
        if (prod.mode === "status") {
          return { name: prod.name, mode: "status", amount: 1, unit: "status", category: prod.category };
        }
        return {
          name: prod.name,
          mode: "quantity",
          amount: Math.max(0.01, Number(row.querySelector(".ing-amt-input").value) || 1),
          unit: row.querySelector(".ing-unit-select").value,
          category: prod.category
        };
      })
      .filter(Boolean);
    return {
      name: document.getElementById("rec-name").value.trim() || "Przepis",
      mealCategory: document.getElementById("rec-category")?.value || "Obiady",
      portions: Number(document.getElementById("rec-portions").value) || 2,
      prepTime: Number(document.getElementById("rec-time").value) || 20,
      tags: Array.from(document.querySelectorAll("#rec-tags input:checked")).map((cb) => cb.value),
      kidsSideNote: document.getElementById("rec-kids-side")?.value.trim() || "",
      notes: document.getElementById("rec-notes").value.trim() || "",
      ingredients
    };
  }

  async function runRecipeFormAiModify(instruction) {
    const apiKey = requireGeminiKeyOrOpenSettings();
    if (!apiKey) return;
    const current = collectCurrentRecipeFormObj();
    if (!current.name && current.ingredients.length === 0) {
      showToast("Najpierw wklej, odczytaj lub wpisz przepis, aby go zmodyfikować");
      return;
    }
    const btn = document.getElementById("btn-rec-ai-modify");
    const origText = btn ? btn.textContent : "✨ Zastosuj";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ Modyfikuję...";
    }
    document.querySelectorAll("[data-rec-mod]").forEach((b) => (b.disabled = true));
    try {
      const parsed = await callGeminiModifyRecipe(apiKey, current, instruction);
      applyParsedRecipeToForm(parsed, "✨ Przepis zmodyfikowany przez Analityka AI!");
    } catch (err) {
      showToast(`Błąd AI: ${err.message}`);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText;
      }
      document.querySelectorAll("[data-rec-mod]").forEach((b) => (b.disabled = false));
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

  document.getElementById("btn-remove-rec-image").addEventListener("click", () => {
    pendingRecipeImages = [];
    pendingRecipeImage = "";
    pendingRecipeImagePath = "";
    document.getElementById("rec-image-input").value = "";
    renderRecipeImagesStrip();
  });

  document.getElementById("btn-parse-ingredients").addEventListener("click", () => {
    const raw = document.getElementById("rec-import-text").value;
    if (!raw.trim()) {
      showToast("Wklej najpierw listę składników");
      return;
    }
    const { addedIngs, createdProds } = parseIngredientsText(raw);
    document.getElementById("rec-import-text").value = "";
    showToast(
      createdProds > 0
        ? `Dodano ${addedIngs} składników (nowych produktów: ${createdProds})`
        : `Dodano ${addedIngs} składników`
    );
  });

  document.getElementById("recipes-list").addEventListener("click", (e) => {
    const collapseHdr = e.target.closest("[data-action='toggle-collapse']");
    if (collapseHdr && collapseHdr.dataset.collapseKey) {
      toggleSectionCollapsed(collapseHdr.dataset.collapseKey);
      collapseHdr.closest(".collapsible-section")?.classList.toggle("is-collapsed");
      return;
    }
    const card = e.target.closest(".recipe-card");
    if (!card) return;
    selectedRecipeId = card.dataset.recipeId;
    renderRecipes();
    if (window.innerWidth <= 900) {
      document.getElementById("recipe-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  document.getElementById("btn-add-recipe").addEventListener("click", () => openRecipeModal());
  document.getElementById("btn-add-ing-row").addEventListener("click", () => {
    if (state.products.length === 0) {
      showToast("Dodaj najpierw produkt w Spiżarni albo użyj zrzutu (AI) / szybkiego importu");
      return;
    }
    addIngredientRow();
  });

  document.getElementById("btn-suggest-meal").addEventListener("click", () => {
    if (state.recipes.length === 0) {
      showToast("Dodaj najpierw jakiś przepis.");
      return;
    }
    const pool =
      memberFilter !== "all"
        ? state.recipes.filter((r) => doesRecipeMatchAudience(r, memberFilter))
        : state.recipes;
    const candidates = pool.length > 0 ? pool : state.recipes;

    const scored = candidates.map((r) => {
      const ev = evaluateRecipe(r);
      const expiringNames = r.ingredients
        .map((ing) => getProductById(ing.productId))
        .filter((p) => p && getExpiryStatus(p)?.urgent)
        .map((p) => p.name);
      return { recipe: r, missingCount: ev.missingCount, expiringNames };
    });

    const ready = scored.filter((s) => s.missingCount === 0);
    let pickPool = ready;
    if (ready.length > 0) {
      const maxExp = Math.max(...ready.map((s) => s.expiringNames.length));
      pickPool = ready.filter((s) => s.expiringNames.length === maxExp);
    } else {
      const minMiss = Math.min(...scored.map((s) => s.missingCount));
      pickPool = scored.filter((s) => s.missingCount === minMiss);
    }

    const others = pickPool.filter((s) => s.recipe.id !== selectedRecipeId);
    const chosenPool = others.length > 0 ? others : pickPool;
    const chosen = chosenPool[Math.floor(Math.random() * chosenPool.length)];

    recipeSearch = "";
    document.getElementById("recipe-search").value = "";
    recipeFilter = "all";
    document.querySelectorAll("#recipe-filters .chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.rfilter === "all");
    });
    selectedRecipeId = chosen.recipe.id;
    renderRecipes();

    if (chosen.missingCount === 0 && chosen.expiringNames.length > 0) {
      showToast(`🎲 Polecam „${chosen.recipe.name}” — zużyjesz: ${chosen.expiringNames.join(", ")} (krótki termin)!`);
    } else if (chosen.missingCount === 0) {
      showToast(`🎲 Propozycja na dziś: „${chosen.recipe.name}” (masz wszystkie składniki)`);
    } else {
      showToast(`🎲 Najbliżej z zapasów: „${chosen.recipe.name}” (brakuje ${chosen.missingCount} skł.)`);
    }
  });

  document.getElementById("form-recipe").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("rec-id").value;
    const prevRec = id ? state.recipes.find((r) => r.id === id) : null;
    const rows = Array.from(document.querySelectorAll("#recipe-ingredients-rows .ing-row-edit"));
    const ingredients = rows
      .map((row) => {
        const productId = row.querySelector(".ing-prod-select").value;
        const prod = getProductById(productId);
        if (!prod) return null;
        if (prod.mode === "status") {
          return { productId, amount: 1, unit: "status" };
        }
        return {
          productId,
          amount: Math.max(0.01, Number(row.querySelector(".ing-amt-input").value) || 1),
          unit: row.querySelector(".ing-unit-select").value
        };
      })
      .filter(Boolean);

    const tags = Array.from(document.querySelectorAll("#rec-tags input:checked")).map((cb) => cb.value);
    const memberIds = Array.from(document.querySelectorAll("#rec-members input:checked")).map((cb) => cb.value);
    const prepTimeRaw = document.getElementById("rec-time").value;

    const recId = id || uid("r");
    let finalImageDataUrl = pendingRecipeImage;
    let finalImagePath = pendingRecipeImagePath;

    if (
      pendingRecipeImage &&
      pendingRecipeImage.startsWith("data:image/") &&
      window.SpizarniaCloud?.getUser()
    ) {
      const uploaded = await window.SpizarniaCloud.uploadRecipeImage(recId, pendingRecipeImage);
      if (uploaded?.path) {
        finalImagePath = uploaded.path;
        finalImageDataUrl = "";
      }
    } else if (prevRec?.imagePath && !finalImagePath && window.SpizarniaCloud?.getUser()) {
      window.SpizarniaCloud.deleteRecipeImage(prevRec.imagePath);
    }

    const rec = {
      id: recId,
      name: document.getElementById("rec-name").value.trim(),
      mealCategory: document.getElementById("rec-category")?.value || "Obiady",
      sourceUrl: (document.getElementById("rec-source-url")?.value || "").trim(),
      portions: Math.max(1, Number(document.getElementById("rec-portions").value) || 2),
      prepTime: prepTimeRaw ? Math.max(1, Number(prepTimeRaw)) : null,
      tags,
      memberIds,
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
      selectedRecipeId = rec.id;
      showToast("Dodano przepis");
    }
    saveState();
    closeModal("modal-recipe");
    renderAll();
  });

  document.getElementById("btn-delete-recipe").addEventListener("click", () => {
    const id = document.getElementById("rec-id").value;
    const rec = state.recipes.find((r) => r.id === id);
    if (!confirm(`Usunąć przepis „${rec?.name || ""}”?`)) return;
    if (rec?.imagePath && window.SpizarniaCloud?.getUser()) {
      window.SpizarniaCloud.deleteRecipeImage(rec.imagePath);
    }
    state.recipes = state.recipes.filter((r) => r.id !== id);
    state.mealPlan = state.mealPlan.filter((m) => m.recipeId !== id);
    if (selectedRecipeId === id) selectedRecipeId = state.recipes[0]?.id || null;
    saveState();
    closeModal("modal-recipe");
    renderAll();
    showToast("Usunięto przepis");
  });

  document.getElementById("recipe-detail").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === "close-recipe-detail") {
      selectedRecipeId = null;
      renderRecipes();
      return;
    }

    if (action === "edit-prod-carbs") {
      const prodId = btn.dataset.prodId;
      if (prodId) openProductModal(prodId, true);
      return;
    }

    const recipe = state.recipes.find((r) => r.id === btn.dataset.id);
    if (!recipe) return;

    if (action === "ai-estimate-carbs") {
      const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
      if (!apiKey) {
        showToast("Wpisz najpierw klucz Gemini API w ⚙️ Ustawieniach (lub kliknij produkt, aby wpisać ręcznie)");
        renderFamilySettings();
        renderGeminiKeyStatus();
        openModal("modal-settings");
        return;
      }
      const cInfo = calculateRecipeCarbs(recipe, getTargetPortions(recipe));
      if (cInfo.missingProds.length === 0) {
        showToast("Wszystkie składniki mają już węglowodany");
        return;
      }
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "⏳ Szacuję...";
      try {
        const res = await callGeminiEstimateCarbs(apiKey, cInfo.missingProds);
        const items = Array.isArray(res?.items) ? res.items : [];
        const validBases = new Set(["100g", "100ml", "1szt"]);
        let updated = 0;
        items.forEach((it) => {
          const matched = cInfo.missingProds.find(
            (mp) => normalizeText(mp.name) === normalizeText(String(it.name || ""))
          );
          if (!matched) return;
          const val = Number(it.carbsPerBase);
          if (!Number.isNaN(val) && val >= 0) {
            matched.carbsPerBase = Number(val.toFixed(1));
            matched.carbsBasis = validBases.has(it.carbsBasis)
              ? it.carbsBasis
              : getDefaultCarbsBasis(matched.unit, matched.packageAmount, matched.packageUnit);
            updated++;
          }
        });
        if (updated > 0) {
          saveState();
          renderAll();
          showToast(`✨ Oszacowano węglowodany dla ${updated} produktów`);
        } else {
          showToast("AI nie zwróciło pasujących wartości — spróbuj wpisać ręcznie");
        }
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
      recipePortionsMap[recipe.id] = Math.max(0.5, Number((curr + delta).toFixed(1)));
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
      const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
      if (!apiKey) {
        showToast("Wpisz najpierw klucz Gemini API w ⚙️ Ustawieniach");
        renderFamilySettings();
        renderGeminiKeyStatus();
        openModal("modal-settings");
        return;
      }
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
      openPlanModal({ mode: "recipe", recipeId: recipe.id, dateStr: getDateStrWithOffset(0) });
    } else if (action === "edit-recipe") {
      openRecipeModal(recipe.id);
    } else if (action === "add-recipe-missing") {
      const targetPortions = getTargetPortions(recipe);
      const evalRes = evaluateRecipe(recipe, targetPortions);
      let added = 0;
      evalRes.details.forEach((d) => {
        if (!d.prod) return;
        const needsBuy = d.prod.mode === "status" ? d.status === "out" : d.missingAmount > 0;
        if (!needsBuy) return;
        const existing = state.shoppingList.find((s) => s.productId === d.prod.id && !s.checked);
        if (!existing) {
          let buyAmount = d.prod.mode === "status" ? null : d.missingAmount;
          let buyUnit = d.prod.mode === "status" ? "status" : d.missingUnit;
          if (d.prod.mode === "quantity" && d.prod.unit === "szt." && d.prod.packageAmount > 0 && buyUnit !== "szt.") {
            const inSzt = convertForProduct(buyAmount, buyUnit, "szt.", d.prod);
            if (inSzt !== null) {
              buyAmount = Math.ceil(inSzt);
              buyUnit = "szt.";
            }
          }
          state.shoppingList.unshift({
            id: uid("s"),
            productId: d.prod.id,
            name: d.prod.name,
            category: migrateCategoryName(d.prod.category, d.prod.name),
            listId: getTargetShoppingListId(),
            amount: buyAmount,
            unit: buyUnit,
            source: "recipe",
            sourceLabel: `Przepis: ${recipe.name}`,
            checked: false,
            targetLocation: getPreferredLocation(d.prod)
          });
          added++;
        }
      });
      saveState();
      renderAll();
      showToast(added > 0 ? `Dodano ${added} brakujących składników do zakupów` : "Braki są już na liście zakupów");
    } else if (action === "cook-recipe") {
      const targetPortions = getTargetPortions(recipe);
      const scale = targetPortions / (recipe.portions || 1);
      const snapshotProducts = JSON.parse(JSON.stringify(state.products));
      const snapshotMealPlan = JSON.parse(JSON.stringify(state.mealPlan));

      recipe.ingredients.forEach((ing) => {
        const prod = getProductById(ing.productId);
        if (!prod || prod.mode === "status") return;
        let toDeductInProdUnit = convertForProduct(ing.amount * scale, ing.unit, prod.unit, prod);
        if (toDeductInProdUnit === null) return;

        for (const locId of DEDUCT_ORDER) {
          if (toDeductInProdUnit <= 0) break;
          const avail = Number(prod.stock?.[locId]) || 0;
          if (avail <= 0) continue;
          const take = Math.min(avail, toDeductInProdUnit);
          prod.stock[locId] = Number((avail - take).toFixed(2));
          toDeductInProdUnit = Number((toDeductInProdUnit - take).toFixed(2));
        }
      });

      // Remove first matching entry from meal plan if present
      const planIdx = state.mealPlan.findIndex((m) => m.recipeId === recipe.id);
      let removedFromPlan = false;
      if (planIdx !== -1) {
        state.mealPlan.splice(planIdx, 1);
        removedFromPlan = true;
      }

      saveState();
      renderAll();
      const msg = removedFromPlan
        ? `Ugotowano „${recipe.name}” (${targetPortions} porcji) i zdjęto z planu`
        : `Ugotowano „${recipe.name}” (${targetPortions} porcji) — odjęto składniki`;
      showToast(msg, () => {
        state.products = snapshotProducts;
        state.mealPlan = snapshotMealPlan;
        saveState();
        renderAll();
        showToast("Cofnięto odjęcie składników");
      });
    }
  });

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
      targetLocation: matchedProd ? getPreferredLocation(matchedProd) : getDefaultLocationForCategory(chosenCat)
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
      e.target.id === "btn-restock-all-checked" ||
      e.target.id === "btn-clear-checked" ||
      e.target.closest(".direct-drag-grip")
    ) {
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
    if (prod.unit === "szt." && prod.packageAmount > 0) {
      document.getElementById("open-pkg-rem").value = Math.round(prod.packageAmount * frac);
      document.getElementById("open-pkg-unit").value =
        prod.packageUnit === "l" ? "ml" : prod.packageUnit === "kg" ? "g" : prod.packageUnit || "ml";
    } else {
      document.getElementById("open-pkg-rem").value = frac;
      document.getElementById("open-pkg-unit").value = "szt.";
    }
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
      prod.openedUnit = document.getElementById("open-pkg-unit").value || "g";
    } else {
      delete prod.openedRemaining;
    }
    const fracStr = e.currentTarget.dataset.selectedFrac;
    if (fracStr) prod.openedFraction = Number(fracStr);
    prod.openedDate = document.getElementById("open-pkg-date").value || new Date().toISOString().slice(0, 10);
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

    let finalImgData = pendingShopImage;
    let finalImgPath = pendingShopImagePath;
    if (pendingShopImage && pendingShopImage.startsWith("data:image/") && window.SpizarniaCloud?.getUser()) {
      const uploaded = await window.SpizarniaCloud.uploadShopImage(item.id, pendingShopImage);
      if (uploaded?.path) {
        finalImgPath = uploaded.path;
        finalImgData = "";
      }
    } else if (item.imagePath && !finalImgPath && window.SpizarniaCloud?.getUser()) {
      window.SpizarniaCloud.deleteRecipeImage(item.imagePath);
    }

    item.name = newName;
    item.category = newCat;
    item.listId = newListId;
    item.amount = newAmt;
    item.unit = newUnit;
    item.note = newNote;
    item.imageDataUrl = finalImgData;
    item.imagePath = finalImgPath;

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
    const item = state.shoppingList.find((s) => s.id === id);
    if (item?.imagePath && window.SpizarniaCloud?.getUser()) {
      window.SpizarniaCloud.deleteRecipeImage(item.imagePath);
    }
    const itemToDel = state.shoppingList.find((s) => s.id === id);
    if (itemToDel) archiveShoppingItem(itemToDel, itemToDel.checked ? "bought" : "removed");
    state.shoppingList = state.shoppingList.filter((s) => s.id !== id);
    saveState();
    closeModal("modal-shop-item");
    renderAll();
    showToast("Usunięto z listy zakupów (zapisano w Historii)");
  });

  // Shopping lists bar events
  document.getElementById("shopping-lists-bar")?.addEventListener("click", (e) => {
    const delBtn = e.target.closest("[data-action='delete-shop-list']");
    if (delBtn) {
      e.stopPropagation();
      const lid = delBtn.dataset.listId;
      const lst = state.shoppingLists.find((l) => l.id === lid);
      if (!lst || lid === DEFAULT_SHOPPING_LIST.id) return;
      const count = state.shoppingList.filter((i) => i.listId === lid).length;
      const msg =
        count > 0
          ? `Usunąć listę „${lst.name}”? (${count} pozycji zostanie przeniesionych na listę „Ogólna”)`
          : `Usunąć listę „${lst.name}”?`;
      if (!confirm(msg)) return;
      state.shoppingList.forEach((i) => {
        if (i.listId === lid) i.listId = DEFAULT_SHOPPING_LIST.id;
      });
      state.shoppingLists = state.shoppingLists.filter((l) => l.id !== lid);
      if (activeShoppingListId === lid) activeShoppingListId = "all";
      saveState();
      renderAll();
      showToast(`Usunięto listę „${lst.name}”`);
      return;
    }

    if (e.target.closest("#btn-add-shop-list")) {
      const nameInput = document.getElementById("new-list-name");
      if (nameInput) nameInput.value = "";
      openModal("modal-new-list");
      setTimeout(() => nameInput?.focus(), 50);
      return;
    }

    const pill = e.target.closest(".shop-list-pill[data-list-id]");
    if (pill) {
      activeShoppingListId = pill.dataset.listId;
      renderShopping();
    }
  });

  document.getElementById("new-list-presets")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-list-preset]");
    if (!btn) return;
    const input = document.getElementById("new-list-name");
    if (input) {
      input.value = btn.dataset.listPreset;
      input.focus();
    }
  });

  document.getElementById("form-new-list")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("new-list-name");
    const name = (input?.value || "").trim();
    if (!name) return;
    const lower = normSimple(name);
    let icon = "🏪";
    if (lower.includes("rossmann") || lower.includes("hebe") || lower.includes("droger")) icon = "🧴";
    else if (lower.includes("aptek")) icon = "💊";
    else if (lower.includes("piekarni")) icon = "🥖";
    else if (lower.includes("warzywn") || lower.includes("rynek") || lower.includes("bazar")) icon = "🥬";
    else if (lower.includes("biedronk")) icon = "🐞";
    const newList = { id: uid("list"), name, icon };
    state.shoppingLists.push(newList);
    activeShoppingListId = newList.id;
    saveState();
    closeModal("modal-new-list");
    renderAll();
    showToast(`Dodano listę „${name}”`);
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
    const openProductIds = new Set(
      state.shoppingList.filter((i) => !i.checked && i.productId).map((i) => i.productId)
    );
    const targetListId = getTargetShoppingListId();
    let added = 0;
    state.products.forEach((p) => {
      if (isProductLow(p) && !openProductIds.has(p.id)) {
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
    showToast(`Dodano ${added} produktów do listy zakupów`);
  });

  document.getElementById("manual-shopping-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("manual-item-name").value.trim();
    if (!name) return;
    const amtRaw = document.getElementById("manual-item-amount").value;
    const amt = amtRaw ? Number(amtRaw) : null;
    const unit = amt ? document.getElementById("manual-item-unit").value : null;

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
      targetLocation: matchedProd ? getPreferredLocation(matchedProd) : getDefaultLocationForCategory(chosenCat)
    });
    document.getElementById("manual-item-name").value = "";
    document.getElementById("manual-item-amount").value = "";
    manualCatTouched = false;
    saveState();
    renderAll();
  });

  document.getElementById("shopping-list").addEventListener("click", (e) => {
    if (e.target.id === "btn-clear-shop-history") {
      e.stopPropagation();
      if (!confirm("Wyczyścić całą historię zakupów?")) return;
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
        targetLocation: matched ? getPreferredLocation(matched) : getDefaultLocationForCategory(cat)
      });
      saveState();
      renderAll();
      showToast(`Dodano „${h.name}” z powrotem na listę zakupów`);
      return;
    }

    if (e.target.id === "btn-clear-checked") {
      state.shoppingList = state.shoppingList.filter((i) => {
        const inActiveView =
          activeShoppingListId === "all" || (i.listId || DEFAULT_SHOPPING_LIST.id) === activeShoppingListId;
        if (inActiveView && i.checked) {
          archiveShoppingItem(i, "bought");
          return false;
        }
        return true;
      });
      saveState();
      renderAll();
      showToast("Wyczyszczono kupione pozycje (zapisano w Historii)");
      return;
    }

    if (e.target.id === "btn-restock-all-checked") {
      const snapshotProducts = JSON.parse(JSON.stringify(state.products));
      const snapshotShopping = JSON.parse(JSON.stringify(state.shoppingList));
      let restocked = 0;
      const remaining = [];
      state.shoppingList.forEach((item) => {
        const inActiveView =
          activeShoppingListId === "all" || (item.listId || DEFAULT_SHOPPING_LIST.id) === activeShoppingListId;
        if (inActiveView && item.checked) {
          const prod = ensureProductForShoppingItem(item);
          if (prod) {
            if (prod.mode === "status") {
              prod.status = "ok";
            } else {
              const amtInProdUnit = item.amount ? convertForProduct(item.amount, item.unit, prod.unit, prod) : null;
              const amt = amtInProdUnit || getStepForUnit(prod.unit);
              const loc = item.targetLocation || getPreferredLocation(prod);
              prod.stock[loc] = Number(((Number(prod.stock?.[loc]) || 0) + amt).toFixed(2));
            }
            archiveShoppingItem(item, "bought");
            restocked++;
            return; // remove restocked item from shopping list
          }
        }
        remaining.push(item);
      });
      state.shoppingList = remaining;
      saveState();
      renderAll();
      showToast(`Dodano ${restocked} kupionych produktów do zapasów`, () => {
        state.products = snapshotProducts;
        state.shoppingList = snapshotShopping;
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

    if (action === "adj-shop-qty") {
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
      if (item.imagePath && window.SpizarniaCloud?.getUser()) {
        window.SpizarniaCloud.deleteRecipeImage(item.imagePath);
      }
      archiveShoppingItem(item, item.checked ? "bought" : "removed");
      state.shoppingList = state.shoppingList.filter((s) => s.id !== item.id);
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
      if (!isStatus) {
        document.getElementById("restock-unit-label").textContent = prod.unit;
        const amtInProdUnit = item.amount ? convertForProduct(item.amount, item.unit, prod.unit, prod) : null;
        document.getElementById("restock-amount").value = amtInProdUnit ? Number(amtInProdUnit.toFixed(2)) : getStepForUnit(prod.unit);
        document.getElementById("restock-location").value = item.targetLocation || getPreferredLocation(prod);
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

    if (prod.mode === "status") {
      prod.status = "ok";
    } else {
      const amt = Math.max(0.01, Number(document.getElementById("restock-amount").value) || 0);
      const loc = document.getElementById("restock-location").value;
      prod.stock[loc] = Number(((Number(prod.stock?.[loc]) || 0) + amt).toFixed(2));
    }
    archiveShoppingItem(item, "bought");
    state.shoppingList = state.shoppingList.filter((s) => s.id !== shopId);
    saveState();
    closeModal("modal-restock");
    renderAll();
    showToast(`Dodano „${prod.name}” do zapasów`, () => {
      state.products = snapshotProducts;
      state.shoppingList = snapshotShopping;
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
    if (e.target.closest("#btn-pantry-jump-plan")) {
      focusMealPlanBox();
    }
  });

  function setPlanModalMode(mode) {
    const m = mode === "recipe" && state.recipes.length > 0 ? "recipe" : "idea";
    const modeInput = document.getElementById("plan-mode");
    if (modeInput) modeInput.value = m;
    document.querySelectorAll("#plan-mode-switch [data-plan-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.planMode === m);
    });
    document.getElementById("plan-idea-fields")?.classList.toggle("hidden", m !== "idea");
    document.getElementById("plan-recipe-fields")?.classList.toggle("hidden", m !== "recipe");
  }

  function openPlanModal({ mode = "idea", recipeId = "", dateStr = "" } = {}) {
    const recSel = document.getElementById("plan-recipe-select");
    if (recSel) {
      recSel.innerHTML = state.recipes.length
        ? state.recipes.map((r) => `<option value="${r.id}">${escapeHtml(r.name)}</option>`).join("")
        : `<option value="">(Brak zapisanych przepisów)</option>`;
      if (recipeId) recSel.value = recipeId;
    }
    const memSel = document.getElementById("plan-member");
    if (memSel) {
      memSel.innerHTML = [
        `<option value="">👥 Cała rodzina</option>`,
        ...state.familyMembers.map((m) => `<option value="${escapeHtml(m.name)}">👤 ${escapeHtml(m.name)}</option>`)
      ].join("");
    }
    const dateInput = document.getElementById("plan-date");
    if (dateInput) dateInput.value = dateStr || getDateStrWithOffset(0);
    const titleInput = document.getElementById("plan-custom-title");
    if (titleInput) titleInput.value = "";
    const noteInput = document.getElementById("plan-note");
    if (noteInput) noteInput.value = "";
    setPlanModalMode(mode);
    openModal("modal-plan");
    if (mode === "idea" && titleInput) {
      setTimeout(() => titleInput.focus(), 50);
    }
  }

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
    const btn = e.currentTarget;
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = "⏳ AI szuka pomysłu z zapasów...";
    try {
      const ctx = buildAiContextSummary();
      const prompt = `Zaproponuj 1 konkretny, smaczny pomysł na domowy obiad z poniższych zapasów (uwzględniając krótkie terminy, dietę i REGUŁY KUCHNI).
Zwróć WYŁĄCZNIE poprawny JSON:
{ "title": "Krótka nazwa obiadu (np. Kurczak w sosie śmietanowo-szpinakowym + makaron dla dzieci)", "prepNote": "Opcjonalne krótkie przypomnienie do kuchni lub pusty string" }

DANE DOMU:
${ctx}`;
      const res = await callGeminiTextOrJson(apiKey, prompt, true, 0.55);
      if (res?.title) {
        document.getElementById("plan-custom-title").value = String(res.title).trim();
        if (res.prepNote && !document.getElementById("plan-note").value.trim()) {
          document.getElementById("plan-note").value = String(res.prepNote).trim();
        }
        showToast("✨ Podpowiedziano pomysł na obiad!");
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
    const mode = document.getElementById("plan-mode")?.value || "idea";
    const dateStr = document.getElementById("plan-date")?.value || getDateStrWithOffset(0);
    const day = getPolishDayName(dateStr);
    const memberName = document.getElementById("plan-member").value;
    const prepNote = document.getElementById("plan-note").value.trim();

    if (mode === "recipe") {
      const recipeId = document.getElementById("plan-recipe-select")?.value;
      const rec = state.recipes.find((r) => r.id === recipeId);
      if (!rec) {
        showToast("Wybierz przepis z listy albo wpisz własny pomysł");
        return;
      }
      state.mealPlan.push({ id: uid("mp"), recipeId: rec.id, dateStr, day, memberName, prepNote });
      saveState();
      closeModal("modal-plan");
      renderAll();
      showToast(
        `📅 Zaplanowano „${rec.name}” (${day}) w Kalendarzu obiadów`,
        () => focusMealPlanBox(),
        "Zobacz plan"
      );
    } else {
      const customTitle = (document.getElementById("plan-custom-title")?.value || "").trim();
      if (!customTitle) {
        showToast("Wpisz pomysł na obiad");
        return;
      }
      state.mealPlan.push({ id: uid("mp"), recipeId: null, customTitle, dateStr, day, memberName, prepNote });
      saveState();
      closeModal("modal-plan");
      renderAll();
      showToast(
        `💡 Dodano pomysł „${customTitle}” (${day}) do Kalendarza`,
        () => focusMealPlanBox(),
        "Zobacz plan"
      );
    }
  });

  document.getElementById("meal-plan-box").addEventListener("click", (e) => {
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

    const addDayBtn = e.target.closest("[data-action='cal-add-day']");
    if (addDayBtn) {
      openPlanModal({ mode: "idea", dateStr: addDayBtn.dataset.date });
      return;
    }

    const toRecBtn = e.target.closest("[data-action='cal-to-recipe']");
    if (toRecBtn) {
      e.stopPropagation();
      const item = (state.mealPlan || []).find((m) => m.id === toRecBtn.dataset.planId);
      if (item) {
        openRecipeModal(null, {
          name: item.customTitle || "",
          notes: item.prepNote ? `Wskazówka: ${item.prepNote}` : "",
          mealCategory: "Obiady"
        });
      }
      return;
    }

    if (e.target.id === "btn-plan-to-shop") {
      const weekDatesSet = new Set(getWeekDays(calendarWeekOffset).map((d) => d.dateStr));
      const weekItems = (state.mealPlan || []).filter((item) => weekDatesSet.has(getMealPlanItemDateStr(item)));
      const missing = evaluateMealPlan(weekItems);
      let added = 0;
      missing.forEach((m) => {
        const existing = state.shoppingList.find((s) => s.productId === m.prod.id && !s.checked);
        if (!existing) {
          state.shoppingList.unshift({
            id: uid("s"),
            productId: m.prod.id,
            name: m.prod.name,
            category: migrateCategoryName(m.prod.category, m.prod.name),
            listId: getTargetShoppingListId(),
            amount: m.amount,
            unit: m.unit,
            source: "recipe",
            sourceLabel: "Kalendarz obiadów (tydzień)",
            checked: false,
            targetLocation: getPreferredLocation(m.prod)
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
          ? `Dodano ${added} brakujących składników z tygodnia do zakupów`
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

    const mealCard = e.target.closest(".calendar-meal-item.is-recipe");
    if (mealCard && mealCard.dataset.recId) {
      selectedRecipeId = mealCard.dataset.recId;
      renderRecipes();
      if (window.innerWidth <= 900) {
        document.getElementById("recipe-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  });

  function renderGeminiKeyStatus() {
    const key = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    const input = document.getElementById("input-gemini-key");
    const status = document.getElementById("gemini-key-status");
    const modelSel = document.getElementById("select-gemini-model");
    if (input) input.value = key;
    if (modelSel) modelSel.value = localStorage.getItem(GEMINI_MODEL_STORAGE) || "auto";
    if (status) {
      status.textContent = key
        ? "✅ Klucz zapisany — działa odczyt ze zdjęć, z linków i Analityk AI (z auto-fallbackiem przy 503)."
        : "Brak klucza (wymagany do AI: zdjęć, linków i Analityka AI).";
    }
  }

  function renderCategoriesSettings() {
    const listEl = document.getElementById("settings-categories-list");
    if (!listEl) return;
    const cats = getAllCategories();
    listEl.innerHTML = cats
      .map((c) => {
        const checked = c.includeInRecipes !== false ? "checked" : "";
        const delBtn = !c.builtIn
          ? `<button type="button" class="icon-btn" data-cat-action="delete" data-cat-key="${escapeHtml(c.key)}" title="Usuń kategorię">🗑️</button>`
          : "";
        return `
          <div class="settings-cat-row">
            <span>${escapeHtml(c.icon)} <strong>${escapeHtml(c.key)}</strong></span>
            <div class="settings-cat-actions">
              <label class="tag-check" style="padding:3px 7px; font-size:0.78rem;">
                <input type="checkbox" data-cat-action="toggle-recipes" data-cat-key="${escapeHtml(c.key)}" ${checked} /> 🍳 Do przepisów
              </label>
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
            <button type="button" data-staple-remove="${escapeHtml(st)}" title="Usuń z bazy">✕</button>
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

  document.getElementById("btn-settings").addEventListener("click", () => {
    renderFamilySettings();
    renderGeminiKeyStatus();
    renderCategoriesSettings();
    renderStaplesSettings();
    renderRecipeRulesSettings();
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

  document.getElementById("settings-categories-list")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat-action='delete']");
    if (!btn) return;
    const key = btn.dataset.catKey;
    if (!confirm(`Usunąć własną kategorię „${key}”? Produkty z tej kategorii trafią do „Inne”.`)) return;
    state.customCategories = state.customCategories.filter((c) => c.key !== key);
    delete state.categoryRecipeFlags[key];
    state.products.forEach((p) => {
      if (p.category === key) p.category = "Inne";
    });
    saveState();
    populateCategorySelects();
    renderCategoriesSettings();
    renderAll();
    showToast(`Usunięto kategorię „${key}”`);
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
    state.customCategories.push({ key, icon, includeInRecipes });
    state.categoryRecipeFlags[key] = includeInRecipes;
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
    const btn = e.target.closest("[data-staple-remove]");
    if (!btn) return;
    const val = btn.dataset.stapleRemove;
    state.pantryStaples = getPantryStaples().filter((s) => s !== val);
    saveState();
    renderStaplesSettings();
    renderAll();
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
    a.download = `spizarnia-kopia-${new Date().toISOString().slice(0, 10)}.json`;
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

  document.getElementById("btn-clear-all")?.addEventListener("click", () => {
    if (!confirm("Czy na pewno wyczyścić wszystkie produkty, przepisy, domowników i listę zakupów?")) {
      return;
    }
    state = createEmptyState();
    selectedRecipeId = null;
    saveState();
    closeModal("modal-settings");
    renderAll();
    showToast("Wyczyszczono wszystkie dane");
  });

  document.getElementById("btn-reset-demo").addEventListener("click", () => {
    if (!confirm("Czy na pewno wczytać przykładowe dane? Obecne produkty, przepisy i zakupy zostaną zastąpione.")) {
      return;
    }
    state = createSeedState();
    selectedRecipeId = window.innerWidth > 900 ? state.recipes[0]?.id || null : null;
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
    await window.SpizarniaCloud.pushStateNow();
    showToast("☁️ Zsynchronizowano z chmurą");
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
          pantryCategoryOrder: Array.isArray(remote.pantryCategoryOrder) ? remote.pantryCategoryOrder : [],
          shoppingCategoryOrders:
            remote.shoppingCategoryOrders && typeof remote.shoppingCategoryOrders === "object"
              ? remote.shoppingCategoryOrders
              : {},
          shoppingHistory: Array.isArray(remote.shoppingHistory) ? remote.shoppingHistory : [],
          recipeRules:
            remote.recipeRules && typeof remote.recipeRules === "object"
              ? remote.recipeRules
              : undefined
        });
        if (selectedRecipeId && !state.recipes.some((r) => r.id === selectedRecipeId)) {
          selectedRecipeId = window.innerWidth > 900 ? state.recipes[0]?.id || null : null;
        } else if (!selectedRecipeId && window.innerWidth > 900) {
          selectedRecipeId = state.recipes[0]?.id || null;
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

  // AI Analyst
  let lastAiGeneratedRecipe = null;
  let lastAiPlanMissing = [];

  function populateAiDietTargetSelect() {
    const sel = document.getElementById("ai-diet-target");
    if (!sel) return;
    const prev = sel.value || memberFilter || "all";
    sel.innerHTML = [
      `<option value="all">👥 Cała rodzina (wg ustawień domowników)</option>`,
      `<option value="diet_keto">🥑 Tylko Keto (wyłącznie dania Keto)</option>`,
      `<option value="diet_standard">🍽️ Osoba jedząca wszystko (zwykłe + Keto)</option>`,
      `<option value="diet_shared">🤝 Wspólny obiad (baza Keto + dodatek dla nie-keto/dzieci)</option>`,
      ...(state.familyMembers || []).map((m) => {
        const icon = isChildMember(m) ? "👶" : "👤";
        const ketoLbl = !isChildMember(m) && m.diet === "keto" ? "🥑 tylko Keto" : "🍽️ wszystko";
        return `<option value="${m.id}">${icon} ${escapeHtml(m.name)} (${ketoLbl})</option>`;
      })
    ].join("");
    if (Array.from(sel.options).some((o) => o.value === prev)) {
      sel.value = prev;
    }
  }

  function getAiAudienceInstruction() {
    const target = document.getElementById("ai-diet-target")?.value || "all";
    if (target === "diet_keto") {
      return "TRYB DIETY: WYŁĄCZNIE KETO (niskowęglowodanowe, poniżej 10g węglowodanów netto na porcję, BEZ cukru, mąki pszennej, ryżu, ziemniaków, makaronu).";
    }
    if (target === "diet_standard") {
      return "TRYB DIETY: OSOBA JEDZĄCA WSZYSTKO (nie jest na keto — możesz proponować dowolne smaczne dania: zarówno klasyczne, jak i keto, bez ograniczeń węglowodanów).";
    }
    if (target === "diet_shared") {
      return "TRYB DIETY: WSPÓLNY POSIŁEK (Keto + nie-Keto). Zaproponuj danie bazowe w 100% KETO (tag 'keto') oraz konkretny prosty dodatek węglowodanowy (np. ryż, ziemniaki, makaron, pieczywo) w polu kidsSide/kidsSideNote dla osób nie-keto i dzieci.";
    }
    const member = (state.familyMembers || []).find((m) => m.id === target);
    if (member) {
      if (!isChildMember(member) && member.diet === "keto") {
        return `TRYB DIETY: Gotujemy dla ${member.name} (dieta KETO). Proponuj WYŁĄCZNIE dania KETO (niskowęglowodanowe).`;
      }
      return `TRYB DIETY: Gotujemy dla ${member.name} (je wszystko, bez restrykcji keto — możesz proponować zarówno zwykłe dania, jak i keto).`;
    }
    return "TRYB DIETY: Uwzględnij profile domowników z sekcji RODZINA (osoby z dietą KETO jedzą tylko Keto; osoby bez keto jedzą wszystko; przy wspólnym obiedzie zrób bazę Keto + dodatek węglowodanowy dla dzieci/nie-keto).";
  }

  function updateAiModalKeyBanner() {
    const hasKey = Boolean((localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim());
    document.getElementById("ai-key-warning")?.classList.toggle("hidden", hasKey);
    return hasKey;
  }

  function setAiModalScreen(screen, titleText = "✨ Analityk AI") {
    const menuEl = document.getElementById("ai-menu-screen");
    const outEl = document.getElementById("ai-analyst-output");
    const backBtn = document.getElementById("btn-ai-back");
    const titleEl = document.getElementById("modal-ai-title");
    const card = document.querySelector("#modal-ai-analyst .modal-card");
    const isResult = screen === "result";
    menuEl?.classList.toggle("hidden", isResult);
    outEl?.classList.toggle("hidden", !isResult);
    backBtn?.classList.toggle("hidden", !isResult);
    if (titleEl) titleEl.textContent = titleText;
    if (card) card.scrollTop = 0;
  }

  function setAiButtonsDisabled(disabled) {
    document.querySelectorAll("#modal-ai-analyst .ai-action-card, #btn-ai-custom-send").forEach((b) => {
      b.disabled = disabled;
    });
  }

  function renderAiPlanResult(res) {
    const out = document.getElementById("ai-analyst-output");
    const days = Array.isArray(res?.days) ? res.days : [];
    const allMissing = [];
    const seen = new Set();
    days.forEach((d) => {
      (Array.isArray(d.missingIngredients) ? d.missingIngredients : []).forEach((m) => {
        const key = normSimple(m.name);
        if (key && !seen.has(key)) {
          seen.add(key);
          allMissing.push(m);
        }
      });
    });
    lastAiPlanMissing = allMissing;

    const daysHtml = days
      .map((d) => {
        const expTag =
          Array.isArray(d.usesExpiring) && d.usesExpiring.length > 0
            ? `<div class="muted" style="font-size:0.78rem">⏰ Zużywa krótki termin: ${escapeHtml(d.usesExpiring.join(", "))}</div>`
            : "";
        const kidsHtml = d.kidsSide
          ? `<div style="font-size:0.83rem; color: var(--warn)">👶 Dla dzieci: ${escapeHtml(d.kidsSide)}</div>`
          : "";
        const missStr =
          Array.isArray(d.missingIngredients) && d.missingIngredients.length > 0
            ? `<div class="muted" style="font-size:0.78rem">🛒 Dokupić: ${d.missingIngredients
                .map((m) => `${escapeHtml(m.name)}${m.amount ? ` (${formatNum(m.amount)} ${escapeHtml(m.unit || "szt.")})` : ""}`)
                .join(", ")}</div>`
            : `<div style="font-size:0.78rem; color: var(--ok)">✅ Wszystko masz w domu</div>`;
        return `
          <div class="ai-day-card">
            <div class="ai-report-row-top">
              <strong>${escapeHtml(d.day || "Dzień")}: ${escapeHtml(d.mealName || "")}</strong>
              ${d.isKeto ? `<span class="tag-pill tag-keto">🥑 Keto</span>` : ""}
            </div>
            ${expTag}
            ${kidsHtml}
            ${missStr}
          </div>
        `;
      })
      .join("");

    out.innerHTML = `
      <div class="ai-section-title">📅 Plan obiadów (zero marnowania)</div>
      ${res?.summary ? `<div class="muted" style="font-size:0.86rem">${escapeHtml(res.summary)}</div>` : ""}
      ${daysHtml || `<div class="muted">Brak propozycji.</div>`}
      ${
        allMissing.length > 0
          ? `<button type="button" class="btn btn-primary" data-ai-action="add-plan-missing">🛒 Dodaj brakujące składniki na zakupy (${allMissing.length})</button>`
          : ""
      }
      <button type="button" class="btn btn-secondary" data-ai-action="back-to-menu" style="margin-top:4px;">← Wróć do menu Analityka AI</button>
    `;
  }

  function renderAiRecipeResult(rec) {
    const out = document.getElementById("ai-analyst-output");
    lastAiGeneratedRecipe = rec;
    const ings = Array.isArray(rec?.ingredients) ? rec.ingredients : [];
    const tagsHtml = (Array.isArray(rec?.tags) ? rec.tags : [])
      .map((t) => (TAG_META[t] ? `<span class="tag-pill ${TAG_META[t].cls}">${TAG_META[t].label}</span>` : ""))
      .join("");

    out.innerHTML = `
      <div class="ai-section-title">🍳 Propozycja przepisu z Twoich zapasów</div>
      <div class="ai-recipe-preview">
        <div>
          <strong>${escapeHtml(rec?.name || "Nowy przepis")}</strong>
          <div class="muted" style="font-size:0.8rem; margin-top:2px">
            🍽️ ${rec?.portions || 2} ${formatPortionWord(rec?.portions || 2)}${rec?.prepTime ? ` · ⏱️ ${rec.prepTime} min` : ""}
          </div>
          ${tagsHtml ? `<div class="tag-row" style="margin-top:6px">${tagsHtml}</div>` : ""}
        </div>
        ${
          rec?.kidsSideNote
            ? `<div class="kids-side-saved">👶 <strong>Dla dzieci:</strong> ${escapeHtml(rec.kidsSideNote)}</div>`
            : ""
        }
        <ul class="ai-recipe-ings">
          ${ings
            .map((i) =>
              i.mode === "status"
                ? `<li>${escapeHtml(i.name)} (przyprawa)</li>`
                : `<li>${escapeHtml(i.name)} — <strong>${formatNum(i.amount)} ${escapeHtml(i.unit || "g")}</strong></li>`
            )
            .join("")}
        </ul>
        ${rec?.notes ? `<div class="recipe-notes" style="margin:0">${escapeHtml(rec.notes)}</div>` : ""}
        <div class="ai-modify-box">
          <div class="ai-modify-header">
            <strong>✨ Zmodyfikuj tę propozycję</strong>
            <span class="muted" style="font-size:0.78rem">Kliknij szybkie pytanie albo napisz, co zmienić przed zapisaniem</span>
          </div>
          <div class="filter-chips rec-modify-chips">
            <button type="button" class="chip" data-ai-action="modify-ai-recipe" data-mod="Przerób na ścisłą wersję Keto (poniżej 10g węglowodanów netto na porcję)">🥑 Przerób na Keto</button>
            <button type="button" class="chip" data-ai-action="modify-ai-recipe" data-mod="Użyj wyłącznie produktów które mam w domu (zamień brakujące)">🔄 Tylko z moich zapasów</button>
            <button type="button" class="chip" data-ai-action="modify-ai-recipe" data-mod="Uprość i skróć czas przygotowania do 20 minut">⚡ Szybciej / prościej</button>
            <button type="button" class="chip" data-ai-action="modify-ai-recipe" data-mod="Zwiększ ilość białka i zmniejsz węglowodany">⚖️ Więcej białka</button>
          </div>
          <div class="inline-add-form" style="padding:5px; margin-bottom:0; margin-top:6px;">
            <input type="text" id="ai-rec-mod-input" placeholder="Np. bez cebuli, dla 4 osób, zamień kurczaka na indyka..." />
            <button type="button" class="btn btn-sm btn-secondary" data-ai-action="modify-ai-recipe-custom">✨ Zmień</button>
          </div>
        </div>
        <div class="ai-recipe-footer-actions">
          <button type="button" class="btn btn-primary" data-ai-action="save-ai-recipe">💾 Zapisz do Przepisów</button>
          <button type="button" class="btn btn-secondary" data-ai-action="reject-ai-recipe">🔄 Odrzuć / Wymyśl inny</button>
        </div>
      </div>
    `;
  }

  function renderAiAuditResult(res) {
    const out = document.getElementById("ai-analyst-output");
    const urgent = Array.isArray(res?.urgentExpiring) ? res.urgentExpiring : [];
    const dupes = Array.isArray(res?.shoppingDuplicates) ? res.shoppingDuplicates : [];
    const restock = Array.isArray(res?.restockSuggestions) ? res.restockSuggestions : [];

    const urgentHtml = urgent.length
      ? `<div class="ai-section-title">⏰ Zużyj w pierwszej kolejności</div>
         ${urgent
           .map(
             (u) =>
               `<div class="ai-report-row warn"><strong>${escapeHtml(u.item)}</strong><span class="muted">${escapeHtml(
                 u.advice
               )}</span></div>`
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
             (r) => `
             <div class="ai-report-row">
               <div class="ai-report-row-top">
                 <strong>${escapeHtml(r.name)}</strong>
                 <button type="button" class="btn btn-sm btn-secondary" data-ai-action="add-single-shop" data-name="${escapeHtml(
                   r.name
                 )}" data-cat="${escapeHtml(r.category || "")}">+ Zakupy</button>
               </div>
               <span class="muted">${escapeHtml(r.reason)}</span>
             </div>`
           )
           .join("")}`
      : "";

    out.innerHTML = `
      <div class="ai-section-title">📊 Raport spiżarni i zakupów</div>
      ${res?.summary ? `<div style="font-size:0.88rem">${escapeHtml(res.summary)}</div>` : ""}
      ${urgentHtml}
      ${dupesHtml}
      ${restockHtml}
      ${!urgent.length && !dupes.length && !restock.length ? `<div class="muted">Wszystko wygląda świetnie — brak pilnych uwag! ✅</div>` : ""}
      <button type="button" class="btn btn-secondary" data-ai-action="back-to-menu" style="margin-top:6px;">← Wróć do menu Analityka AI</button>
    `;
  }

  let rejectedAiRecipeNames = [];

  async function runAiAnalyst(mode, customQuestion = "") {
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    if (!apiKey) {
      updateAiModalKeyBanner();
      showToast("Wpisz najpierw klucz Gemini API w ⚙️ Ustawieniach");
      return;
    }

    const screenTitles = {
      plan: "📅 Plan obiadów AI",
      recipe: "🍳 Przepis z zapasów",
      audit: "📊 Raport spiżarni",
      custom: "💬 Odpowiedź AI"
    };
    setAiModalScreen("result", screenTitles[mode] || "✨ Analityk AI");

    const out = document.getElementById("ai-analyst-output");
    out.innerHTML = `<div class="ai-loading">⏳ Analityk AI sprawdza Twoją spiżarnię, daty ważności i rodzinę...</div>`;
    setAiButtonsDisabled(true);

    const ctx = buildAiContextSummary();
    try {
      if (mode === "plan") {
        const prompt = `Jesteś domowym analitykiem kuchni „Spiżarnia Domowa”. Na podstawie poniższych danych ułóż praktyczny plan obiadów na 4 dni („Dziś”, „Jutro”, „Pojutrze”, „Za 3 dni”), priorytetowo zużywając produkty z krótkim terminem ważności i to, co już jest w domu. Jeśli wśród dorosłych jest dieta KETO a w rodzinie są dzieci (BEZ keto), zaproponuj danie bazowe keto + konkretny dodatek węglowodanowy dla dzieci w polu "kidsSide".
Zwróć WYŁĄCZNIE poprawny JSON po polsku:
{
  "summary": "Krótkie 1-2 zdaniowe podsumowanie planu",
  "days": [
    {
      "day": "Dziś",
      "mealName": "Nazwa obiadu",
      "isKeto": true,
      "kidsSide": "np. ugotować makaron lub ziemniaki",
      "usesExpiring": ["Masło"],
      "missingIngredients": [{ "name": "Brokuł", "amount": 1, "unit": "szt.", "category": "Warzywa" }]
    }
  ]
}
Dozwolone kategorie: "Warzywa", "Owoce", "Pieczywo", "Wędliny", "Nabiał", "Mięso i ryby", "Mrożonki", "Sypkie", "Przetwory", "Przyprawy", "Napoje", "Słodycze", "Inne".
Dozwolone jednostki: "g", "kg", "ml", "l", "szt.".

DANE DOMU:
${ctx}`;
        const res = await callGeminiTextOrJson(apiKey, prompt, true, 0.4);
        renderAiPlanResult(res);
      } else if (mode === "recipe") {
        const avoidStr = rejectedAiRecipeNames.length
          ? `\n- NIE proponuj ponownie tych odrzuconych dań: ${rejectedAiRecipeNames.slice(-5).join(", ")}. Wymyśl coś zupełnie innego!`
          : "";
        const prompt = `Jesteś domowym szefem kuchni. Wymyśl 1 konkretny, smaczny przepis, który najlepiej wykorzystuje obecne zapasy (zwłaszcza produkty z krótkim terminem ważności). Jeśli dorośli są na KETO a w rodzinie są dzieci bez keto, zrób bazę keto ("tags" z "keto") i wpisz konkretny dodatek dla dzieci w "kidsSideNote".
Zwróć WYŁĄCZNIE poprawny JSON po polsku:
{
  "name": "Nazwa przepisu",
  "portions": 3,
  "prepTime": 25,
  "tags": ["szybkie", "keto"],
  "kidsSideNote": "Dla dzieci ugotować ryż lub makaron",
  "notes": "Krótki opis przygotowania (3-4 zdania)",
  "ingredients": [
    { "name": "Pierś z kurczaka", "mode": "quantity", "amount": 500, "unit": "g", "category": "Mięso i ryby", "carbsPerBase": 0, "carbsBasis": "100g" },
    { "name": "Sól", "mode": "status", "amount": 1, "unit": "status", "category": "Przyprawy" }
  ]
}
Zasady:
- Tagi tylko z: ["szybkie", "czasochlonne", "keto", "slodkie"].
- Jednostki dla mode="quantity" WYŁĄCZNIE: "g", "kg", "ml", "l", "szt." (bez szklanek i łyżek!).
- Kategorie tylko z: "Warzywa", "Owoce", "Pieczywo", "Wędliny", "Nabiał", "Mięso i ryby", "Mrożonki", "Sypkie", "Przetwory", "Przyprawy", "Napoje", "Słodycze", "Inne".
- Używaj dokładnych nazw produktów z listy ZAPASY W DOMU, jeśli pasują.${avoidStr}

DANE DOMU:
${ctx}`;
        const res = await callGeminiTextOrJson(apiKey, prompt, true, 0.55);
        renderAiRecipeResult(res);
      } else if (mode === "audit") {
        const prompt = `Jesteś analitykiem domowej spiżarni i zakupów. Przeanalizuj poniższe dane i przygotuj krótki, konkretny raport:
1. Co ma krótki termin i jak to szybko zużyć ("urgentExpiring").
2. Czy na liście zakupów są produkty, które już są w domu w dużym zapasie ("shoppingDuplicates").
3. Co ważnego kończy się w domu i warto dopisać na zakupy ("restockSuggestions").
Zwróć WYŁĄCZNIE poprawny JSON po polsku:
{
  "summary": "Krótkie podsumowanie stanu spiżarni (1-2 zdania)",
  "urgentExpiring": [{ "item": "Nazwa", "advice": "Jak szybko zużyć" }],
  "shoppingDuplicates": [{ "item": "Nazwa z zakupów", "reason": "Masz już X w Spiżarni" }],
  "restockSuggestions": [{ "name": "Nazwa", "reason": "Kończy się", "category": "Nabiał" }]
}
Dozwolone kategorie: "Warzywa", "Owoce", "Pieczywo", "Wędliny", "Nabiał", "Mięso i ryby", "Mrożonki", "Sypkie", "Przetwory", "Przyprawy", "Napoje", "Słodycze", "Inne".

DANE DOMU:
${ctx}`;
        const res = await callGeminiTextOrJson(apiKey, prompt, true, 0.25);
        renderAiAuditResult(res);
      } else if (mode === "custom") {
        const prompt = `Jesteś pomocnym, konkretnym asystentem kuchennym aplikacji „Spiżarnia Domowa”. Odpowiedz krótko i praktycznie po polsku (bez zbędnego lania wody, z konkretnymi miarami w g/ml/szt. zamiast szklanek, uwzględniając dietę Keto dla dorosłych i brak keto dla dzieci jeśli są w rodzinie).

DANE DOMU:
${ctx}

PYTANIE UŻYTKOWNICZKI:
${customQuestion}`;
        const answer = await callGeminiTextOrJson(apiKey, prompt, false, 0.45);
        out.innerHTML = `
          <div class="ai-section-title">💬 Odpowiedź Analityka AI</div>
          <div class="ai-answer-text">${escapeHtml(answer)}</div>
          <button type="button" class="btn btn-secondary" data-ai-action="back-to-menu" style="margin-top:6px;">← Zadaj inne pytanie</button>
        `;
      }
    } catch (err) {
      out.innerHTML = `
        <div class="ai-report-row warn"><strong>⚠️ Błąd AI</strong><span>${escapeHtml(
          err.message || "Nie udało się uzyskać odpowiedzi"
        )}</span></div>
        <button type="button" class="btn btn-secondary" data-ai-action="back-to-menu" style="margin-top:6px;">← Wróć do menu AI</button>
      `;
    } finally {
      setAiButtonsDisabled(false);
    }
  }

  document.getElementById("btn-ai-analyst")?.addEventListener("click", () => {
    populateAiDietTargetSelect();
    updateAiModalKeyBanner();
    rejectedAiRecipeNames = [];
    setAiModalScreen("menu", "✨ Analityk AI");
    openModal("modal-ai-analyst");
  });

  document.getElementById("btn-ai-back")?.addEventListener("click", () => {
    setAiModalScreen("menu", "✨ Analityk AI");
  });

  document.getElementById("btn-ai-open-settings")?.addEventListener("click", () => {
    closeModal("modal-ai-analyst");
    renderFamilySettings();
    renderGeminiKeyStatus();
    renderCategoriesSettings();
    renderStaplesSettings();
    renderRecipeRulesSettings();
    openModal("modal-settings");
  });

  document.querySelectorAll("#modal-ai-analyst .ai-action-card").forEach((btn) => {
    btn.addEventListener("click", () => runAiAnalyst(btn.dataset.aiMode));
  });

  document.getElementById("form-ai-custom")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("ai-custom-question");
    const q = (input?.value || "").trim();
    if (!q) return;
    runAiAnalyst("custom", q);
  });

  document.getElementById("ai-analyst-output")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-ai-action]");
    if (!btn) return;
    const action = btn.dataset.aiAction;

    if (action === "back-to-menu") {
      setAiModalScreen("menu", "✨ Analityk AI");
      return;
    }

    if (action === "reject-ai-recipe") {
      if (lastAiGeneratedRecipe?.name) {
        rejectedAiRecipeNames.push(lastAiGeneratedRecipe.name);
      }
      runAiAnalyst("recipe");
      return;
    }

    if (action === "add-plan-missing") {
      let added = 0;
      const targetListId = getTargetShoppingListId();
      lastAiPlanMissing.forEach((m) => {
        const name = String(m.name || "").trim();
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
          targetLocation: matched ? getPreferredLocation(matched) : getDefaultLocationForCategory(cat)
        });
        added++;
      });
      saveState();
      renderAll();
      showToast(added > 0 ? `Dodano ${added} składników z planu AI na zakupy` : "Te składniki są już na liście zakupów");
    } else if (action === "add-single-shop") {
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
        targetLocation: matched ? getPreferredLocation(matched) : getDefaultLocationForCategory(cat)
      });
      saveState();
      renderAll();
      btn.disabled = true;
      btn.textContent = "✓ Dodano";
      showToast(`Dodano „${name}” na listę zakupów`);
    } else if (action === "save-ai-recipe" && lastAiGeneratedRecipe) {
      const r = lastAiGeneratedRecipe;
      const validUnits = new Set(["g", "kg", "ml", "l", "szt."]);
      const validTags = new Set(["szybkie", "czasochlonne", "keto", "slodkie"]);
      const validBases = new Set(["100g", "100ml", "1szt"]);
      const ingredients = [];

      (Array.isArray(r.ingredients) ? r.ingredients : []).forEach((ing) => {
        const rawName = String(ing.name || "").trim();
        if (!rawName) return;
        const isStatus = ing.mode === "status" || ing.unit === "status";
        const unit = isStatus ? "status" : validUnits.has(ing.unit) ? ing.unit : "g";
        const cat = migrateCategoryName(ing.category || guessCategoryByName(rawName), rawName);
        let prod = findMatchingProduct(rawName);
        if (!prod) {
          prod = isStatus
            ? { id: uid("p"), name: rawName, category: cat, mode: "status", location: "kuchnia", status: "out" }
            : {
                id: uid("p"),
                name: rawName,
                category: cat,
                mode: "quantity",
                unit,
                minThreshold: 0,
                stock: { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 0 },
                expiryEntries: []
              };
          if (!isStatus && ing.carbsPerBase !== undefined && ing.carbsPerBase !== null && !Number.isNaN(Number(ing.carbsPerBase))) {
            prod.carbsPerBase = Number(Number(ing.carbsPerBase).toFixed(1));
            prod.carbsBasis = validBases.has(ing.carbsBasis) ? ing.carbsBasis : getDefaultCarbsBasis(unit, 0, "ml");
          }
          state.products.push(prod);
        }
        ingredients.push({
          productId: prod.id,
          amount: isStatus ? 1 : Math.max(0.1, Number(ing.amount) || 1),
          unit
        });
      });

      const newRec = {
        id: uid("r"),
        name: String(r.name || "Przepis AI").trim(),
        mealCategory: r.mealCategory || guessRecipeMealCategory(r),
        portions: Math.max(1, Number(r.portions) || 2),
        prepTime: r.prepTime ? Math.max(1, Number(r.prepTime)) : null,
        tags: (Array.isArray(r.tags) ? r.tags : []).filter((t) => validTags.has(t)),
        memberIds: state.familyMembers.map((m) => m.id),
        imageDataUrl: "",
        imagePath: "",
        kidsSideNote: String(r.kidsSideNote || "").trim(),
        notes: String(r.notes || "").trim(),
        ingredients
      };
      state.recipes.unshift(newRec);
      selectedRecipeId = newRec.id;
      saveState();
      closeModal("modal-ai-analyst");
      switchTab("recipes");
      showToast(`💾 Zapisano przepis „${newRec.name}”!`);
    } else if ((action === "modify-ai-recipe" || action === "modify-ai-recipe-custom") && lastAiGeneratedRecipe) {
      const instruction =
        action === "modify-ai-recipe"
          ? btn.dataset.mod
          : (document.getElementById("ai-rec-mod-input")?.value || "").trim();
      if (!instruction) {
        showToast("Wpisz, co chcesz zmienić w przepisie");
        return;
      }
      const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
      if (!apiKey) {
        showToast("Wpisz najpierw klucz Gemini API w ⚙️ Ustawieniach");
        return;
      }
      const out = document.getElementById("ai-analyst-output");
      out.innerHTML = `<div class="ai-loading">⏳ Analityk AI dostosowuje przepis (${escapeHtml(instruction.slice(0, 60))})...</div>`;
      setAiButtonsDisabled(true);
      callGeminiModifyRecipe(apiKey, lastAiGeneratedRecipe, instruction)
        .then((updated) => {
          renderAiRecipeResult(updated);
          showToast("✨ Przepis zaktualizowany!");
        })
        .catch((err) => {
          out.innerHTML = `<div class="ai-report-row warn"><strong>⚠️ Błąd AI</strong><span>${escapeHtml(
            err.message || "Nie udało się zmodyfikować przepisu"
          )}</span></div>`;
        })
        .finally(() => setAiButtonsDisabled(false));
    }
  });

  // Shelves & Drawers + Reorder Mode (Drag & Drop + ▲/▼)
  function openShelfModal(shelfId = null) {
    const form = document.getElementById("form-shelf");
    if (!form) return;
    form.reset();
    const delBtn = document.getElementById("btn-delete-shelf");
    if (shelfId) {
      const sh = (state.shelves || []).find((s) => s.id === shelfId);
      if (!sh) return;
      document.getElementById("modal-shelf-title").textContent = "🗄️ Edytuj półkę / szufladę";
      document.getElementById("shelf-id").value = sh.id;
      document.getElementById("shelf-icon").value = sh.icon || "🗄️";
      document.getElementById("shelf-name").value = sh.name || "";
      document.getElementById("shelf-location").value = sh.location || "";
      delBtn?.classList.remove("hidden");
    } else {
      document.getElementById("modal-shelf-title").textContent = "🗄️ Nowa półka / szuflada";
      document.getElementById("shelf-id").value = "";
      document.getElementById("shelf-icon").value = "🗄️";
      document.getElementById("shelf-location").value = "";
      delBtn?.classList.add("hidden");
    }
    openModal("modal-shelf");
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

  document.getElementById("btn-quick-add-shelf")?.addEventListener("click", () => {
    const name = prompt("Nazwa nowej półki / szuflady (np. Szuflada z przyprawami, Regał 1 — Sypkie):");
    if (!name || !name.trim()) return;
    const clean = name.trim();
    const newShelf = { id: uid("sh"), name: clean, icon: "🗄️", location: "" };
    state.shelves.push(newShelf);
    saveState();
    populateShelfSelect();
    document.getElementById("prod-shelf").value = newShelf.id;
    showToast(`Dodano półkę „${clean}”`);
  });

  document.getElementById("shelf-presets")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-shelf-preset]");
    if (!chip) return;
    const [icon, name, loc] = chip.dataset.shelfPreset.split("|");
    document.getElementById("shelf-icon").value = icon || "🗄️";
    document.getElementById("shelf-name").value = name || "";
    document.getElementById("shelf-location").value = loc || "";
  });

  document.getElementById("form-shelf")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("shelf-id").value;
    const icon = (document.getElementById("shelf-icon").value || "").trim() || "🗄️";
    const name = document.getElementById("shelf-name").value.trim();
    const location = document.getElementById("shelf-location").value || "";
    if (!name) return;

    if (id) {
      const sh = state.shelves.find((s) => s.id === id);
      if (sh) {
        sh.icon = icon;
        sh.name = name;
        sh.location = location;
      }
      showToast(`Zaktualizowano półkę „${name}”`);
    } else {
      state.shelves.push({ id: uid("sh"), icon, name, location });
      showToast(`Dodano półkę „${name}”`);
    }
    saveState();
    populateShelfSelect();
    closeModal("modal-shelf");
    renderPantry();
  });

  document.getElementById("btn-delete-shelf")?.addEventListener("click", () => {
    const id = document.getElementById("shelf-id").value;
    if (!id) return;
    const sh = state.shelves.find((s) => s.id === id);
    if (!confirm(`Usunąć półkę „${sh?.name || ""}”? Produkty z niej pozostaną w Spiżarni (bez przypisanej półki).`)) return;
    state.shelves = state.shelves.filter((s) => s.id !== id);
    state.products.forEach((p) => {
      if (p.shelfId === id) p.shelfId = "";
    });
    saveState();
    populateShelfSelect();
    closeModal("modal-shelf");
    renderPantry();
    showToast("Usunięto półkę");
  });

  function applyDirectReorderByKey(scope, fromKey, toKey) {
    if (!fromKey || !toKey || fromKey === toKey) return;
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
        scope: itemEl.dataset.dragScope,
        fromKey: itemEl.dataset.dragKey,
        overKey: itemEl.dataset.dragKey
      };
    });

    container.addEventListener("pointermove", (e) => {
      if (!dragState) return;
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

    const finishDrag = () => {
      if (!dragState) return;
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
  }

  attachReorderInteractions("pantry-list");
  attachReorderInteractions("shopping-list");

  // Register Service Worker for PWA installability & offline shell
  if ("serviceWorker" in navigator) {
    const regSw = () => navigator.serviceWorker.register("./sw.js").catch(() => {});
    if (document.readyState === "complete") regSw();
    else window.addEventListener("load", regSw);
  }

  // Initial render
  populateCategorySelects();
  renderAll();
