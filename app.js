(() => {
  const STORAGE_KEY = "spizarnia_domowa_v1";
  const GEMINI_KEY_STORAGE = "spizarnia_gemini_key";

  const LOCATIONS = [
    { id: "lodowka", label: "Lodówka", icon: "❄️" },
    { id: "kuchnia", label: "Kuchnia", icon: "🥣" },
    { id: "spizarnia", label: "Spiżarnia", icon: "📦" },
    { id: "zamrazarka", label: "Zamrażarka", icon: "🧊" }
  ];

  const DEDUCT_ORDER = ["kuchnia", "lodowka", "spizarnia", "zamrazarka"];

  const STATUS_META = {
    ok: { label: "🟢 Mam", short: "Mam", cls: "ok" },
    low: { label: "🟡 Kończy się", short: "Kończy się", cls: "warn" },
    out: { label: "🔴 Brak", short: "Brak", cls: "danger" }
  };

  const TAG_META = {
    szybkie: { label: "⚡ Szybkie", cls: "tag-szybkie" },
    czasochlonne: { label: "🍲 Czasochłonne", cls: "tag-czasochlonne" },
    keto: { label: "🥑 Keto", cls: "tag-keto" },
    slodkie: { label: "🍰 Na słodko", cls: "" }
  };

  const CATEGORY_ORDER = [
    { key: "Warzywa i owoce", icon: "🥦" },
    { key: "Nabiał", icon: "🥛" },
    { key: "Mięso i ryby", icon: "🥩" },
    { key: "Sypkie", icon: "🌾" },
    { key: "Przetwory", icon: "🥫" },
    { key: "Przyprawy", icon: "🧂" },
    { key: "Napoje", icon: "🥤" },
    { key: "Inne", icon: "🛍️" }
  ];

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function formatNum(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) return "0";
    const num = Number(n);
    return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
  }

  function convertAmount(amount, fromUnit, toUnit) {
    if (fromUnit === toUnit) return amount;
    if (fromUnit === "kg" && toUnit === "g") return amount * 1000;
    if (fromUnit === "g" && toUnit === "kg") return amount / 1000;
    if (fromUnit === "l" && toUnit === "ml") return amount * 1000;
    if (fromUnit === "ml" && toUnit === "l") return amount / 1000;
    return null; // incompatible units
  }

  function convertForProduct(amount, fromUnit, toUnit, product) {
    const direct = convertAmount(amount, fromUnit, toUnit);
    if (direct !== null) return direct;
    if (product?.unit === "szt." && product?.packageAmount > 0 && product?.packageUnit) {
      if (fromUnit === "szt.") {
        return convertAmount(amount * product.packageAmount, product.packageUnit, toUnit);
      }
      if (toUnit === "szt.") {
        const inPkg = convertAmount(amount, fromUnit, product.packageUnit);
        return inPkg !== null ? inPkg / product.packageAmount : null;
      }
    }
    return null;
  }

  function createSeedState() {
    const products = [
      {
        id: "p_mleko",
        name: "Mleko 3,2%",
        category: "Nabiał",
        mode: "quantity",
        unit: "szt.",
        packageAmount: 1000,
        packageUnit: "ml",
        carbsPerBase: 4.8,
        carbsBasis: "100ml",
        minThreshold: 2,
        stock: { lodowka: 1, kuchnia: 0, spizarnia: 3, zamrazarka: 0 }
      },
      {
        id: "p_maka",
        name: "Mąka pszenna",
        category: "Sypkie",
        mode: "quantity",
        unit: "g",
        carbsPerBase: 71,
        carbsBasis: "100g",
        minThreshold: 500,
        stock: { lodowka: 0, kuchnia: 400, spizarnia: 1000, zamrazarka: 0 }
      },
      {
        id: "p_jajka",
        name: "Jajka",
        category: "Nabiał",
        mode: "quantity",
        unit: "szt.",
        carbsPerBase: 0.6,
        carbsBasis: "1szt",
        minThreshold: 4,
        stock: { lodowka: 6, kuchnia: 0, spizarnia: 0, zamrazarka: 0 }
      },
      {
        id: "p_maslo",
        name: "Masło",
        category: "Nabiał",
        mode: "quantity",
        unit: "g",
        carbsPerBase: 0.7,
        carbsBasis: "100g",
        minThreshold: 200,
        expiryDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
        stock: { lodowka: 100, kuchnia: 0, spizarnia: 0, zamrazarka: 0 }
      },
      {
        id: "p_makaron",
        name: "Makaron spaghetti",
        category: "Sypkie",
        mode: "quantity",
        unit: "g",
        carbsPerBase: 72,
        carbsBasis: "100g",
        minThreshold: 400,
        stock: { lodowka: 0, kuchnia: 300, spizarnia: 500, zamrazarka: 0 }
      },
      {
        id: "p_passata",
        name: "Passata pomidorowa",
        category: "Przetwory",
        mode: "quantity",
        unit: "szt.",
        packageAmount: 700,
        packageUnit: "g",
        carbsPerBase: 4.5,
        carbsBasis: "100g",
        minThreshold: 2,
        stock: { lodowka: 0, kuchnia: 0, spizarnia: 1, zamrazarka: 0 }
      },
      {
        id: "p_cukier",
        name: "Cukier",
        category: "Sypkie",
        mode: "quantity",
        unit: "g",
        carbsPerBase: 100,
        carbsBasis: "100g",
        minThreshold: 300,
        stock: { lodowka: 0, kuchnia: 450, spizarnia: 1000, zamrazarka: 0 }
      },
      {
        id: "p_kurczak",
        name: "Pierś z kurczaka",
        category: "Mięso i ryby",
        mode: "quantity",
        unit: "g",
        carbsPerBase: 0,
        carbsBasis: "100g",
        minThreshold: 0,
        stock: { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 500 }
      },
      {
        id: "p_sol",
        name: "Sól",
        category: "Przyprawy",
        mode: "status",
        location: "kuchnia",
        status: "ok"
      },
      {
        id: "p_papryka",
        name: "Papryka słodka",
        category: "Przyprawy",
        mode: "status",
        location: "kuchnia",
        status: "ok"
      },
      {
        id: "p_oregano",
        name: "Oregano",
        category: "Przyprawy",
        mode: "status",
        location: "kuchnia",
        status: "low"
      }
    ];

    const familyMembers = [
      { id: "m_ja", name: "Ja" },
      { id: "m_partner", name: "Partner" },
      { id: "m_dzieci", name: "Dzieci" }
    ];

    const recipes = [
      {
        id: "r_nalesniki",
        name: "Naleśniki klasyczne",
        portions: 4,
        prepTime: 15,
        tags: ["szybkie", "slodkie"],
        memberIds: ["m_ja", "m_partner", "m_dzieci"],
        imageDataUrl: "",
        notes: "Wymieszać mąkę, mleko, jajka i szczyptę soli. Smażyć na maśle po ok. 2 minuty z każdej strony.",
        ingredients: [
          { productId: "p_maka", amount: 300, unit: "g" },
          { productId: "p_mleko", amount: 500, unit: "ml" },
          { productId: "p_jajka", amount: 3, unit: "szt." },
          { productId: "p_maslo", amount: 50, unit: "g" },
          { productId: "p_sol", amount: 1, unit: "status" }
        ]
      },
      {
        id: "r_spaghetti",
        name: "Makaron z sosem pomidorowym",
        portions: 3,
        prepTime: 20,
        tags: ["szybkie"],
        memberIds: ["m_partner", "m_dzieci"],
        imageDataUrl: "",
        notes: "Ugotować makaron al dente. Passate podgrzać z oregano, papryką i solą.",
        ingredients: [
          { productId: "p_makaron", amount: 350, unit: "g" },
          { productId: "p_passata", amount: 2, unit: "szt." },
          { productId: "p_oregano", amount: 1, unit: "status" },
          { productId: "p_papryka", amount: 1, unit: "status" },
          { productId: "p_sol", amount: 1, unit: "status" }
        ]
      },
      {
        id: "r_keto_jajecznica",
        name: "Jajecznica keto na maśle",
        portions: 1,
        prepTime: 10,
        tags: ["szybkie", "keto"],
        memberIds: ["m_ja"],
        imageDataUrl: "",
        notes: "Rozpuścić masło na patelni, wbić jajka, posypać papryką słodką i solą. Smażyć powoli na małym ogniu.",
        ingredients: [
          { productId: "p_jajka", amount: 3, unit: "szt." },
          { productId: "p_maslo", amount: 30, unit: "g" },
          { productId: "p_papryka", amount: 1, unit: "status" },
          { productId: "p_sol", amount: 1, unit: "status" }
        ]
      }
    ];

    const shoppingList = [
      {
        id: "s_1",
        productId: "p_maslo",
        name: "Masło",
        amount: 200,
        unit: "g",
        source: "auto_low",
        sourceLabel: "Kończy się w domu",
        checked: false,
        targetLocation: "lodowka"
      }
    ];

    return { products, recipes, shoppingList, familyMembers, mealPlan: [] };
  }

  function createEmptyState() {
    return { products: [], recipes: [], shoppingList: [], familyMembers: [], mealPlan: [] };
  }

  function isUntouchedSeedState(s) {
    const seed = createSeedState();
    const seedProdIds = new Set(seed.products.map((p) => p.id));
    const seedRecIds = new Set(seed.recipes.map((r) => r.id));
    const seedShopIds = new Set(seed.shoppingList.map((i) => i.id));
    return (
      s.products.length > 0 &&
      s.products.every((p) => seedProdIds.has(p.id)) &&
      s.recipes.every((r) => seedRecIds.has(r.id)) &&
      s.shoppingList.every((i) => seedShopIds.has(i.id))
    );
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
      return parsed;
    } catch {
      return createEmptyState();
    }
  }

  let state = loadState();
  let activeTab = "pantry";
  let locationFilter = "all";
  let pantrySearch = "";
  let recipeSearch = "";
  let recipeFilter = "all";
  let memberFilter = "all";
  let pantryCompactView = false;
  let recipeCompactView = false;
  let recipePortionsMap = {};
  let pendingRecipeImage = "";
  let pendingRecipeImagePath = "";
  let selectedRecipeId = state.recipes[0]?.id || null;

  function getRecipeImageSrc(recipe) {
    if (!recipe) return "";
    if (window.SpizarniaCloud && typeof window.SpizarniaCloud.getCachedImageUrl === "function") {
      return window.SpizarniaCloud.getCachedImageUrl(recipe);
    }
    return recipe.imageDataUrl || "";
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

  function getDefaultLocationForCategory(category) {
    if (category === "Nabiał" || category === "Warzywa i owoce" || category === "Mięso i ryby") {
      return "lodowka";
    }
    if (category === "Przyprawy") return "kuchnia";
    return "spizarnia";
  }

  function getPreferredLocation(prod) {
    if (!prod) return "spizarnia";
    if (prod.mode === "status") return prod.location || "kuchnia";
    const bestLoc = LOCATIONS.reduce((best, loc) => {
      const val = Number(prod.stock?.[loc.id]) || 0;
      if (!best || val > best.val) return { id: loc.id, val };
      return best;
    }, null);
    if (bestLoc && bestLoc.val > 0) return bestLoc.id;
    return getDefaultLocationForCategory(prod.category);
  }

  function getDefaultCarbsBasis(unit, packageAmount, packageUnit) {
    if (unit === "ml" || unit === "l") return "100ml";
    if (unit === "szt.") {
      if (Number(packageAmount) > 0 && (packageUnit === "ml" || packageUnit === "l")) return "100ml";
      if (Number(packageAmount) > 0 && (packageUnit === "g" || packageUnit === "kg")) return "100g";
      return "1szt";
    }
    return "100g";
  }

  function calculateIngredientCarbs(prod, amount, unit) {
    if (!prod) return null;
    if (prod.mode === "status") return 0;
    if (prod.carbsPerBase === null || prod.carbsPerBase === undefined || prod.carbsPerBase === "") return null;
    const carbsVal = Number(prod.carbsPerBase);
    if (Number.isNaN(carbsVal) || carbsVal < 0) return null;

    const basis = prod.carbsBasis || getDefaultCarbsBasis(prod.unit, prod.packageAmount, prod.packageUnit);
    if (basis === "100g") {
      const grams = convertForProduct(amount, unit, "g", prod);
      return grams !== null ? Number(((grams / 100) * carbsVal).toFixed(1)) : null;
    }
    if (basis === "100ml") {
      const ml = convertForProduct(amount, unit, "ml", prod);
      return ml !== null ? Number(((ml / 100) * carbsVal).toFixed(1)) : null;
    }
    if (basis === "1szt") {
      const pcs = convertForProduct(amount, unit, "szt.", prod);
      return pcs !== null ? Number((pcs * carbsVal).toFixed(1)) : null;
    }
    return null;
  }

  function calculateRecipeCarbs(recipe, targetPortions = null) {
    const basePortions = recipe.portions || 1;
    const portions = targetPortions || basePortions;
    const scale = portions / basePortions;
    let totalCarbs = 0;
    let hasAny = false;
    const missingProds = [];
    const perIngredient = [];

    recipe.ingredients.forEach((ing) => {
      const prod = getProductById(ing.productId);
      if (!prod || prod.mode === "status") {
        perIngredient.push(null);
        return;
      }
      const scaledAmount = Number(((ing.amount || 1) * scale).toFixed(2));
      const c = calculateIngredientCarbs(prod, scaledAmount, ing.unit);
      perIngredient.push(c);
      if (c === null) {
        if (!missingProds.some((p) => p.id === prod.id)) missingProds.push(prod);
      } else {
        hasAny = true;
        totalCarbs += c;
      }
    });

    totalCarbs = Number(totalCarbs.toFixed(1));
    const perPortion = Number((totalCarbs / portions).toFixed(1));
    return { totalCarbs, perPortion, portions, hasAny, missingProds, perIngredient };
  }

  function formatPortionWord(n) {
    if (n === 1) return "porcja";
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return "porcje";
    return "porcji";
  }

  // Helpers
  function getProductById(id) {
    return state.products.find((p) => p.id === id) || null;
  }

  function getTotalStock(product) {
    if (product.mode === "status") return 0;
    return LOCATIONS.reduce((sum, loc) => sum + (Number(product.stock?.[loc.id]) || 0), 0);
  }

  function isProductLow(product) {
    if (product.mode === "status") {
      return product.status === "low" || product.status === "out";
    }
    const total = getTotalStock(product);
    if (total <= 0) return true;
    return product.minThreshold > 0 && total <= product.minThreshold;
  }

  function isProductOut(product) {
    if (product.mode === "status") return product.status === "out";
    return getTotalStock(product) <= 0;
  }

  function formatStockValue(val, prod) {
    const base = `${formatNum(val)} ${prod.unit}`;
    if (prod?.unit === "szt." && prod?.packageAmount > 0 && prod?.packageUnit && !Number.isInteger(val) && val > 0) {
      const approx = Math.round(val * prod.packageAmount);
      return `${base} (~${approx} ${prod.packageUnit})`;
    }
    return base;
  }

  function getExpiryStatus(prod) {
    if (!prod?.expiryDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(`${prod.expiryDate}T00:00:00`);
    const diffDays = Math.round((exp - today) / 86400000);
    if (diffDays < 0) return { cls: "danger", label: "⏰ Przeterminowane", urgent: true };
    if (diffDays === 0) return { cls: "warn", label: "⏰ Ważne do dziś", urgent: true };
    if (diffDays <= 3) return { cls: "warn", label: `⏰ Ważne ${diffDays} dn.`, urgent: true };
    return { cls: "ok", label: `📅 Do ${prod.expiryDate}`, urgent: false };
  }

  function formatLocationBreakdown(product) {
    if (product.mode === "status") {
      const loc = LOCATIONS.find((l) => l.id === product.location);
      return `${STATUS_META[product.status].label} (${loc ? loc.label : "Kuchnia"})`;
    }
    const parts = LOCATIONS
      .map((loc) => {
        const val = Number(product.stock?.[loc.id]) || 0;
        if (val <= 0) return null;
        return `${formatStockValue(val, product)} w: ${loc.label}`;
      })
      .filter(Boolean);
    if (parts.length === 0) return "Brak w domu";
    return parts.join(", ");
  }

  function getStepForUnit(unit) {
    if (unit === "g" || unit === "ml") return 50;
    if (unit === "kg" || unit === "l") return 0.5;
    return 1;
  }

  let toastTimer = null;
  let toastUndoHandler = null;
  function showToast(msg, onUndo = null) {
    const el = document.getElementById("toast");
    const msgEl = document.getElementById("toast-msg");
    const undoBtn = document.getElementById("toast-undo");
    msgEl.textContent = msg;
    toastUndoHandler = onUndo;
    undoBtn.classList.toggle("hidden", !onUndo);
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), onUndo ? 5000 : 2800);
  }

  document.getElementById("toast-undo").addEventListener("click", () => {
    if (typeof toastUndoHandler === "function") {
      toastUndoHandler();
      toastUndoHandler = null;
    }
    document.getElementById("toast").classList.add("hidden");
  });

  // Navigation
  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    document.getElementById(`tab-${tab}`).classList.add("active");

    document.querySelectorAll(".nav-btn, .mobile-nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    renderAll();
  }

  // Modals
  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
  }

  function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
  }

  function closeAllModals() {
    document.querySelectorAll(".modal").forEach((m) => m.classList.add("hidden"));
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
      const notes = (state.mealPlan || []).filter((m) => m.prepNote && m.prepNote.trim());
      if (notes.length === 0) {
        prepBar.classList.add("hidden");
        prepBar.innerHTML = "";
      } else {
        prepBar.classList.remove("hidden");
        prepBar.innerHTML = `
          <strong>🔔 Do zrobienia w kuchni:</strong>
          ${notes
            .map((m) => {
              const rec = state.recipes.find((r) => r.id === m.recipeId);
              const title = rec ? rec.name : "Posiłek";
              return `<span class="prep-reminder-pill">${escapeHtml(m.day)} (${escapeHtml(title)}): ${escapeHtml(
                m.prepNote
              )}</span>`;
            })
            .join("")}
        `;
      }
    }

    const listEl = document.getElementById("pantry-list");
    const q = pantrySearch.trim().toLowerCase();

    const filtered = state.products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) {
        return false;
      }
      if (locationFilter === "all") return true;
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

        if (p.mode === "status") {
          const locObj = LOCATIONS.find((l) => l.id === p.location) || LOCATIONS[1];
          return `
            <article class="product-card ${cardClass}" data-id="${p.id}">
              <div class="prod-top">
                <h3 class="prod-title">${escapeHtml(p.name)}</h3>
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

        return `
          <article class="product-card ${cardClass}" data-id="${p.id}">
            <div class="prod-top">
              <h3 class="prod-title">${escapeHtml(p.name)}</h3>
              <button class="btn btn-sm btn-ghost" data-action="edit-product" title="Edytuj">✏️</button>
            </div>
            <div class="prod-total-line">
              Łącznie: <strong>${formatStockValue(total, p)}</strong> ${statusBadge} ${expBadge}
            </div>
            <div class="loc-breakdown">${locRowsHtml}</div>
            <div class="prod-actions">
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

    const knownKeys = new Set(CATEGORY_ORDER.map((c) => c.key));
    const groupsHtml = CATEGORY_ORDER.map((cat) => {
      const items = filtered.filter((p) =>
        cat.key === "Inne" ? !knownKeys.has(p.category) || p.category === "Inne" : p.category === cat.key
      );
      if (items.length === 0) return "";
      return `
        <div class="pantry-group">
          <div class="shop-group-title">${cat.icon} ${cat.key} (${items.length})</div>
          <div class="${pantryCompactView ? "compact-pantry-list" : "cards-grid"}">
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

  // Recipe evaluation
  function evaluateRecipe(recipe, targetPortions = null) {
    const basePortions = recipe.portions || 1;
    const scale = targetPortions ? targetPortions / basePortions : 1;

    const details = recipe.ingredients.map((ing) => {
      const scaledAmount = ing.unit === "status" ? 1 : Number(((ing.amount || 1) * scale).toFixed(2));
      const prod = getProductById(ing.productId);
      if (!prod) {
        return {
          ing,
          scaledAmount,
          prod: null,
          status: "out",
          missingAmount: scaledAmount,
          missingUnit: ing.unit || "szt.",
          haveText: "Nieznany produkt"
        };
      }
      if (prod.mode === "status") {
        const st = prod.status === "ok" ? "ok" : prod.status === "low" ? "warn" : "out";
        return {
          ing,
          scaledAmount: 1,
          prod,
          status: st,
          missingAmount: prod.status === "out" ? 1 : 0,
          missingUnit: "status",
          haveText: formatLocationBreakdown(prod)
        };
      }
      const totalInProdUnit = getTotalStock(prod);
      const convertedTotal = convertForProduct(totalInProdUnit, prod.unit, ing.unit, prod);
      if (convertedTotal === null) {
        return {
          ing,
          scaledAmount,
          prod,
          status: "warn",
          missingAmount: scaledAmount,
          missingUnit: ing.unit,
          haveText: `Inna jednostka w domu (${formatNum(totalInProdUnit)} ${prod.unit})`
        };
      }
      const diff = scaledAmount - convertedTotal;
      if (diff <= 0.0001) {
        return {
          ing,
          scaledAmount,
          prod,
          status: "ok",
          missingAmount: 0,
          missingUnit: ing.unit,
          haveText: `${formatLocationBreakdown(prod)} (łącznie ${formatNum(totalInProdUnit)} ${prod.unit})`
        };
      }
      return {
        ing,
        scaledAmount,
        prod,
        status: convertedTotal > 0 ? "warn" : "out",
        missingAmount: Number(diff.toFixed(2)),
        missingUnit: ing.unit,
        haveText:
          convertedTotal > 0
            ? `${formatLocationBreakdown(prod)} — brakuje ${formatNum(diff)} ${ing.unit}`
            : `Brak w domu — brakuje ${formatNum(scaledAmount)} ${ing.unit}`
      };
    });

    const missingCount = details.filter((d) => d.status === "out" || d.missingAmount > 0).length;
    const warnCount = details.filter((d) => d.status === "warn").length;
    return { details, missingCount, warnCount };
  }

  function renderFamilyFilters() {
    const sel = document.getElementById("family-filter-select");
    if (!sel) return;
    sel.innerHTML = [
      `<option value="all" ${memberFilter === "all" ? "selected" : ""}>👥 Wszyscy</option>`,
      ...(state.familyMembers || []).map(
        (m) =>
          `<option value="${m.id}" ${memberFilter === m.id ? "selected" : ""}>👤 ${escapeHtml(m.name)}</option>`
      )
    ].join("");
  }

  function evaluateMealPlan() {
    const totalsByProd = new Map();
    const statusOutIds = new Set();

    state.mealPlan.forEach((item) => {
      const rec = state.recipes.find((r) => r.id === item.recipeId);
      if (!rec) return;
      rec.ingredients.forEach((ing) => {
        const prod = getProductById(ing.productId);
        if (!prod) return;
        if (prod.mode === "status") {
          if (prod.status === "out") statusOutIds.add(prod.id);
          return;
        }
        const amtInProdUnit = convertForProduct(ing.amount || 1, ing.unit, prod.unit, prod);
        if (amtInProdUnit === null) return;
        totalsByProd.set(prod.id, (totalsByProd.get(prod.id) || 0) + amtInProdUnit);
      });
    });

    const missing = [];
    totalsByProd.forEach((needed, prodId) => {
      const prod = getProductById(prodId);
      if (!prod) return;
      const have = getTotalStock(prod);
      const diff = needed - have;
      if (diff > 0.0001) {
        const buyAmount = prod.unit === "szt." ? Math.ceil(diff) : Number(diff.toFixed(2));
        missing.push({ prod, amount: buyAmount, unit: prod.unit });
      }
    });
    statusOutIds.forEach((prodId) => {
      const prod = getProductById(prodId);
      if (prod) missing.push({ prod, amount: null, unit: "status" });
    });

    return missing;
  }

  function renderMealPlan() {
    const box = document.getElementById("meal-plan-box");
    if (!box) return;
    if (!state.mealPlan || state.mealPlan.length === 0) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    box.classList.remove("hidden");

    const combinedMissing = evaluateMealPlan();
    const btnText =
      combinedMissing.length > 0
        ? `🛒 Braki z planu na zakupy (${combinedMissing.length})`
        : "✅ Masz wszystko na cały plan";

    box.innerHTML = `
      <div class="meal-plan-header">
        <h3>📅 Plan posiłków (${state.mealPlan.length})</h3>
        <button type="button" class="btn btn-sm ${combinedMissing.length > 0 ? "btn-primary" : "btn-secondary"}" id="btn-plan-to-shop">${btnText}</button>
      </div>
      <div class="meal-plan-items">
        ${state.mealPlan
          .map((item) => {
            const rec = state.recipes.find((r) => r.id === item.recipeId);
            const title = rec ? rec.name : "Usunięty przepis";
            const who = item.memberName ? ` (${item.memberName})` : "";
            const noteHtml = item.prepNote
              ? `<span class="plan-note-badge">🔔 ${escapeHtml(item.prepNote)}</span>`
              : "";
            return `
              <div class="plan-chip" data-plan-id="${item.id}" data-rec-id="${item.recipeId}">
                <span><strong>${escapeHtml(item.day)}:</strong> ${escapeHtml(title)}${escapeHtml(who)}</span>
                ${noteHtml}
                <button type="button" class="plan-chip-remove" data-action="remove-plan" title="Usuń z planu">✕</button>
              </div>
            `;
          })
          .join("")}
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
      .map(
        (m) => `
        <span class="family-pill">
          👤 ${escapeHtml(m.name)}
          <button type="button" data-action="remove-member" data-id="${m.id}" title="Usuń">✕</button>
        </span>
      `
      )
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
        if (!Array.isArray(r.memberIds) || !r.memberIds.includes(memberFilter)) return false;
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

    if (!filtered.some((r) => r.id === selectedRecipeId)) {
      selectedRecipeId = filtered[0].id;
    }

    listEl.innerHTML = filtered
      .map((r) => {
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
      })
      .join("");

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
        return m ? `<span class="tag-pill tag-member">👤 ${escapeHtml(m.name)}</span>` : "";
      })
      .join("");

    const activeImageSrc = getRecipeImageSrc(activeRecipe);
    const mediaHtml = activeImageSrc
      ? `<div class="recipe-detail-media">
          <img src="${activeImageSrc}" alt="Zrzut ekranu przepisu" class="recipe-thumb" data-action="zoom-recipe-img" data-id="${activeRecipe.id}" />
          <span class="muted">Kliknij zrzut ekranu, aby powiększyć</span>
        </div>`
      : "";

    const isActiveKeto = Array.isArray(activeRecipe.tags) && activeRecipe.tags.includes("keto");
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
      <div class="recipe-detail-header">
        <div>
          <h3>${escapeHtml(activeRecipe.name)}</h3>
          <div class="portions-stepper muted" style="margin-top:4px">
            <span>Porcje:</span>
            <button type="button" class="qty-btn" data-action="adj-portions" data-id="${activeRecipe.id}" data-delta="-1">−</button>
            <strong>${targetPortions}</strong>
            <button type="button" class="qty-btn" data-action="adj-portions" data-id="${activeRecipe.id}" data-delta="1">+</button>
            ${activeRecipe.prepTime ? `<span>· ⏱️ ${activeRecipe.prepTime} min</span>` : ""}
          </div>
          ${activeTagsHtml || activeMembersHtml ? `<div class="tag-row" style="margin-top:6px">${activeTagsHtml}${activeMembersHtml}</div>` : ""}
        </div>
        <button class="btn btn-sm btn-secondary" data-action="edit-recipe" data-id="${activeRecipe.id}">✏️ Edytuj</button>
      </div>

      ${ketoBoxHtml}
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

  // Render: Shopping List
  function renderShopping() {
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

    if (state.shoppingList.length === 0) {
      listEl.innerHTML = `<div class="empty-state">Lista zakupów jest pusta 🎉</div>`;
      return;
    }

    const renderShopItem = (item) => {
      const qtyStr =
        item.amount && item.unit && item.unit !== "status"
          ? ` — ${formatNum(item.amount)} ${item.unit}`
          : "";
      return `
        <div class="shop-item ${item.checked ? "checked" : ""}" data-shop-id="${item.id}">
          <div class="shop-left">
            <input type="checkbox" class="shop-checkbox" ${item.checked ? "checked" : ""} />
            <div>
              <div class="shop-item-name">${escapeHtml(item.name)}${qtyStr}</div>
              <div class="shop-source">${escapeHtml(item.sourceLabel || "Zakupy")}</div>
            </div>
          </div>
          <div class="shop-right">
            ${
              item.productId
                ? `<button class="btn btn-sm btn-secondary" data-action="restock-item" title="Dodaj kupione do spiżarni/lodówki">📥 Do zapasów</button>`
                : ""
            }
            <button class="icon-btn" data-action="remove-shop-item" title="Usuń z listy">🗑️</button>
          </div>
        </div>
      `;
    };

    const unchecked = state.shoppingList.filter((i) => !i.checked);
    const checked = state.shoppingList.filter((i) => i.checked);

    const groupsHtml = CATEGORY_ORDER.map((cat) => {
      const items = unchecked.filter((item) => {
        const c = item.category || getProductById(item.productId)?.category || "Inne";
        return c === cat.key;
      });
      if (items.length === 0) return "";
      return `
        <div class="shop-group">
          <div class="shop-group-title">${cat.icon} ${cat.key} (${items.length})</div>
          ${items.map(renderShopItem).join("")}
        </div>
      `;
    }).join("");

    const checkedRestockable = checked.filter((i) => i.productId);
    const checkedHtml =
      checked.length > 0
        ? `
          <div class="shop-group">
            <div class="shop-group-title checked-title">
              <span>✅ Kupione (${checked.length})</span>
              ${
                checkedRestockable.length > 0
                  ? `<button type="button" class="btn btn-sm btn-primary" id="btn-restock-all-checked">📥 Dodaj wszystkie kupione do domu (${checkedRestockable.length})</button>`
                  : ""
              }
            </div>
            ${checked.map(renderShopItem).join("")}
          </div>
        `
        : "";

    listEl.innerHTML = groupsHtml + checkedHtml;
  }

  function renderAll() {
    renderBadges();
    renderPantry();
    renderRecipes();
    renderShopping();
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Product Modal
  function openProductModal(productId = null, focusCarbs = false) {
    const form = document.getElementById("form-product");
    form.reset();
    const deleteBtn = document.getElementById("btn-delete-product");

    if (productId) {
      const p = getProductById(productId);
      if (!p) return;
      document.getElementById("modal-product-title").textContent = "Edytuj produkt";
      document.getElementById("prod-id").value = p.id;
      document.getElementById("prod-name").value = p.name;
      document.getElementById("prod-category").value = p.category;
      document.getElementById("prod-mode").value = p.mode;
      deleteBtn.classList.remove("hidden");

      if (p.mode === "quantity") {
        document.getElementById("prod-unit").value = p.unit;
        document.getElementById("prod-min").value = p.minThreshold ?? 0;
        document.getElementById("prod-pkg-amt").value = p.packageAmount || "";
        document.getElementById("prod-pkg-unit").value = p.packageUnit || "ml";
        document.getElementById("prod-expiry").value = p.expiryDate || "";
        document.getElementById("prod-carbs").value =
          p.carbsPerBase !== null && p.carbsPerBase !== undefined && p.carbsPerBase !== "" ? p.carbsPerBase : "";
        document.getElementById("prod-carbs-basis").value =
          p.carbsBasis || getDefaultCarbsBasis(p.unit, p.packageAmount, p.packageUnit);
        document.getElementById("stock-lodowka").value = p.stock?.lodowka ?? 0;
        document.getElementById("stock-kuchnia").value = p.stock?.kuchnia ?? 0;
        document.getElementById("stock-spizarnia").value = p.stock?.spizarnia ?? 0;
        document.getElementById("stock-zamrazarka").value = p.stock?.zamrazarka ?? 0;
      } else {
        document.getElementById("prod-status-loc").value = p.location || "kuchnia";
        document.getElementById("prod-status-val").value = p.status || "ok";
      }
    } else {
      document.getElementById("modal-product-title").textContent = "Dodaj produkt";
      document.getElementById("prod-id").value = "";
      document.getElementById("prod-mode").value = "quantity";
      document.getElementById("prod-carbs").value = "";
      document.getElementById("prod-carbs-basis").value = getDefaultCarbsBasis(
        document.getElementById("prod-unit").value,
        0,
        "ml"
      );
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

  function compressImage(file, maxWidth = 900) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.68));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function normalizeText(s) {
    return s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/ł/g, "l")
      .trim();
  }

  function stemPolishWord(w) {
    return w.replace(/ie(?=[rkln])/g, "").replace(/e(?=k$)/g, "");
  }

  function polishWordsMatch(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    const minLen = Math.min(a.length, b.length);
    const maxLen = Math.max(a.length, b.length);
    if (minLen < 3 || maxLen - minLen > 2) return false;

    let pref = 0;
    while (pref < minLen && a[pref] === b[pref]) pref++;

    if (minLen === 3) return pref === 3 && maxLen <= 4;
    if (minLen === 4) return pref >= 3 && maxLen <= 5;
    if (pref >= minLen - 1) return true;

    const sa = stemPolishWord(a);
    const sb = stemPolishWord(b);
    const sMin = Math.min(sa.length, sb.length);
    let sPref = 0;
    while (sPref < sMin && sa[sPref] === sb[sPref]) sPref++;
    return sMin >= 4 && Math.abs(sa.length - sb.length) <= 1 && sPref >= sMin - 1;
  }

  function tokenizeMeaningful(str) {
    return normalizeText(str)
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t && !/^\d+$/.test(t));
  }

  function findMatchingProduct(rawName) {
    const target = normalizeText(rawName);
    if (!target) return null;
    const exact = state.products.find((p) => normalizeText(p.name) === target);
    if (exact) return exact;

    const tTokens = tokenizeMeaningful(rawName);
    if (tTokens.length === 0) return null;

    let best = state.products.find((p) => {
      const pTokens = tokenizeMeaningful(p.name);
      if (pTokens.length === 0 || !polishWordsMatch(tTokens[0], pTokens[0])) return false;
      if (tTokens.length >= 2 && pTokens.length >= 2) {
        return polishWordsMatch(tTokens[1], pTokens[1]);
      }
      return tTokens.length === 1 && pTokens.length === 1;
    });
    if (best) return best;

    if (tTokens.length === 1) {
      best = state.products.find((p) => {
        const pTokens = tokenizeMeaningful(p.name);
        return pTokens.length > 0 && polishWordsMatch(tTokens[0], pTokens[0]);
      });
      if (best) return best;
    }

    if (tTokens.length >= 2) {
      best = state.products.find((p) => {
        const pTokens = tokenizeMeaningful(p.name);
        return pTokens.length === 1 && polishWordsMatch(tTokens[0], pTokens[0]);
      });
      if (best) return best;
    }

    return null;
  }

  function parseIngredientsText(text) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-•*\s]+/, "").trim())
      .filter(Boolean);

    let addedIngs = 0;
    let createdProds = 0;

    lines.forEach((line) => {
      // Match e.g. "300 g mąki pszennej" or "2 szt. jajka" or "2 jajka" or "sól"
      const m = line.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|szt\.?|opak\.?)?\s+(.+)$/i);
      let amount = null;
      let unit = null;
      let name = line;

      if (m) {
        amount = Number(m[1].replace(",", "."));
        const rawUnit = (m[2] || "").toLowerCase().replace(/\.$/, "");
        if (rawUnit === "szt" || rawUnit === "opak" || !rawUnit) {
          unit = "szt.";
        } else if (["g", "kg", "ml", "l"].includes(rawUnit)) {
          unit = rawUnit;
        } else {
          unit = "szt.";
        }
        name = m[3].trim();
      }

      // Capitalize first letter
      const cleanName = name.charAt(0).toUpperCase() + name.slice(1);
      let prod = findMatchingProduct(cleanName);

      if (!prod) {
        if (amount !== null && unit) {
          prod = {
            id: uid("p"),
            name: cleanName,
            category: "Inne",
            mode: "quantity",
            unit,
            minThreshold: 0,
            stock: { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 0 }
          };
        } else {
          prod = {
            id: uid("p"),
            name: cleanName,
            category: "Przyprawy",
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

  function openRecipeModal(recipeId = null) {
    const form = document.getElementById("form-recipe");
    form.reset();
    document.getElementById("recipe-ingredients-rows").innerHTML = "";
    document.getElementById("rec-import-text").value = "";
    pendingRecipeImage = "";
    pendingRecipeImagePath = "";
    document.getElementById("rec-image-preview-wrap").classList.add("hidden");
    document.querySelectorAll("#rec-tags input[type='checkbox']").forEach((cb) => (cb.checked = false));
    const delBtn = document.getElementById("btn-delete-recipe");

    const recMembersBox = document.getElementById("rec-members");
    recMembersBox.innerHTML = state.familyMembers
      .map((m) => `<label class="tag-check"><input type="checkbox" value="${m.id}" /> 👤 ${escapeHtml(m.name)}</label>`)
      .join("");

    if (recipeId) {
      const r = state.recipes.find((rec) => rec.id === recipeId);
      if (!r) return;
      document.getElementById("modal-recipe-title").textContent = "Edytuj przepis";
      document.getElementById("rec-id").value = r.id;
      document.getElementById("rec-name").value = r.name;
      document.getElementById("rec-portions").value = r.portions;
      document.getElementById("rec-time").value = r.prepTime || "";
      document.getElementById("rec-notes").value = r.notes || "";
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
        pendingRecipeImage = r.imageDataUrl || "";
        pendingRecipeImagePath = r.imagePath || "";
        if (existingImgSrc) {
          document.getElementById("rec-image-preview").src = existingImgSrc;
          document.getElementById("rec-image-preview-wrap").classList.remove("hidden");
        }
      }
      r.ingredients.forEach((ing) => addIngredientRow(ing));
      delBtn.classList.remove("hidden");
    } else {
      document.getElementById("modal-recipe-title").textContent = "Nowy przepis";
      document.getElementById("rec-id").value = "";
      if (state.products.length > 0) addIngredientRow();
      delBtn.classList.add("hidden");
    }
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

  document.getElementById("location-filters").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    locationFilter = chip.dataset.loc;
    document.querySelectorAll("#location-filters .chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    renderPantry();
  });

  document.getElementById("btn-add-product").addEventListener("click", () => openProductModal());
  document.getElementById("prod-mode").addEventListener("change", toggleProductModeFields);
  document.getElementById("prod-unit").addEventListener("change", toggleProductModeFields);
  document.getElementById("prod-pkg-amt").addEventListener("input", syncCarbsBasisFromUnit);
  document.getElementById("prod-pkg-unit").addEventListener("change", syncCarbsBasisFromUnit);

  document.getElementById("form-product").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("prod-id").value;
    const mode = document.getElementById("prod-mode").value;
    const base = {
      id: id || uid("p"),
      name: document.getElementById("prod-name").value.trim(),
      category: document.getElementById("prod-category").value,
      mode
    };
    if (mode === "quantity") {
      base.unit = document.getElementById("prod-unit").value;
      base.minThreshold = Math.max(0, Number(document.getElementById("prod-min").value) || 0);
      const pkgAmt = Number(document.getElementById("prod-pkg-amt").value);
      if (base.unit === "szt." && pkgAmt > 0) {
        base.packageAmount = pkgAmt;
        base.packageUnit = document.getElementById("prod-pkg-unit").value;
      }
      const expiryVal = document.getElementById("prod-expiry").value;
      if (expiryVal) base.expiryDate = expiryVal;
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
    } else {
      base.location = document.getElementById("prod-status-loc").value;
      base.status = document.getElementById("prod-status-val").value;
    }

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
    state.products = state.products.filter((p) => p.id !== id);
    saveState();
    closeModal("modal-product");
    showToast("Usunięto produkt");
    renderAll();
  });

  // Pantry card actions
  document.getElementById("pantry-list").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const card = btn.closest(".product-card, .product-card-ref");
    const prod = card ? getProductById(card.dataset.id) : null;
    if (!prod) return;

    const action = btn.dataset.action;
    if (action === "adj-stock") {
      const loc = btn.dataset.loc;
      const delta = Number(btn.dataset.delta);
      const curr = Number(prod.stock?.[loc]) || 0;
      prod.stock[loc] = Math.max(0, Number((curr + delta).toFixed(2)));
      saveState();
      renderAll();
    } else if (action === "set-status") {
      prod.status = btn.dataset.status;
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

  async function loadRecipeImageFile(file) {
    try {
      pendingRecipeImage = await compressImage(file, 900);
      pendingRecipeImagePath = "";
      document.getElementById("rec-image-preview").src = pendingRecipeImage;
      document.getElementById("rec-image-preview-wrap").classList.remove("hidden");
    } catch {
      showToast("Nie udało się wczytać zdjęcia");
    }
  }

  document.getElementById("rec-image-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await loadRecipeImageFile(file);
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
          showToast("Wklejono zrzut ekranu — kliknij ✨ Odczytaj przepis");
          break;
        }
      }
    }
  });

  async function callGeminiVision(apiKey, base64Data, mimeType) {
    const existingNames = state.products.map((p) => p.name).join(", ");
    const prompt = `Odczytaj przepis kulinarny z tego zrzutu ekranu i zwróć WYŁĄCZNIE poprawny JSON w języku polskim o strukturze:
{
  "name": "Nazwa przepisu",
  "portions": 2,
  "prepTime": 20,
  "tags": ["szybkie"],
  "notes": "Krótki opis przygotowania (2-4 zdania)",
  "ingredients": [
    { "name": "Mąka pszenna", "mode": "quantity", "amount": 250, "unit": "g", "category": "Sypkie", "carbsPerBase": 71, "carbsBasis": "100g" },
    { "name": "Jajka", "mode": "quantity", "amount": 3, "unit": "szt.", "category": "Nabiał", "carbsPerBase": 0.6, "carbsBasis": "1szt" },
    { "name": "Sól", "mode": "status", "amount": 1, "unit": "status", "category": "Przyprawy" }
  ]
}
Zasady:
- Dozwolone tagi w "tags": tylko z listy ["szybkie", "czasochlonne", "keto", "slodkie"]. Ustaw "keto" jeśli przepis jest niskowęglowodanowy/keto, "szybkie" jeśli <= 30 min.
- Dozwolone jednostki w "unit" dla mode="quantity": WYŁĄCZNIE "g", "kg", "ml", "l", "szt.".
- ZAWSZE przeliczaj szklanki, łyżki, łyżeczki, garście na konkretne miary w "g" lub "ml" (np. 1 szklanka mąki = 150 g, 1 szklanka mleka/wody = 250 ml, 1 łyżka oleju/masła = 15 g/ml).
- Dla każdego składnika z mode="quantity" oszacuj realistyczną ilość węglowodanów netto (w gramach) w polu "carbsPerBase" oraz bazę w "carbsBasis": "100g" (dla g/kg), "100ml" (dla ml/l) lub "1szt" (dla szt.).
- Dla przypraw i drobiazgów (sól, pieprz, zioła, proszek do pieczenia, papryka) ustaw "mode": "status" i "unit": "status".
- Dozwolone wartości "category": "Warzywa i owoce", "Nabiał", "Mięso i ryby", "Sypkie", "Przetwory", "Przyprawy", "Napoje", "Inne".
- Jeśli składnik pasuje do istniejącego produktu ze spiżarni użytkownika, użyj dokładnie jego nazwy z tej listy: [${existingNames}].`;

    const body = {
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64Data } }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2
      }
    };

    const models = ["gemini-2.5-flash", "gemini-flash-latest"];
    let lastError = "Nie udało się połączyć z Gemini API";

    for (const model of models) {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        }
      );

      if (resp.status === 404) {
        lastError = `Model ${model} niedostępny`;
        continue;
      }

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error?.message || `Błąd API (${resp.status})`);
      }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      return JSON.parse(cleaned);
    }

    throw new Error(lastError);
  }

  async function callGeminiEstimateCarbs(apiKey, products) {
    const listText = products
      .map((p) => {
        const basis = getDefaultCarbsBasis(p.unit, p.packageAmount, p.packageUnit);
        return `- ${p.name} (oczekiwana baza: ${basis})`;
      })
      .join("\n");

    const prompt = `Oszacuj realistyczną zawartość węglowodanów netto (w gramach) dla poniższych produktów spożywczych.
Zwróć WYŁĄCZNIE poprawny JSON o strukturze:
{
  "items": [
    { "name": "Dokładna nazwa produktu z listy", "carbsPerBase": 3.5, "carbsBasis": "100g" }
  ]
}
Dozwolone wartości "carbsBasis": "100g", "100ml", "1szt" (dopasuj do oczekiwanej bazy z listy).
Produkty:
${listText}`;

    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1
      }
    };

    const models = ["gemini-2.5-flash", "gemini-flash-latest"];
    let lastError = "Nie udało się połączyć z Gemini API";

    for (const model of models) {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        }
      );

      if (resp.status === 404) {
        lastError = `Model ${model} niedostępny`;
        continue;
      }

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data?.error?.message || `Błąd API (${resp.status})`);
      }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      return JSON.parse(cleaned);
    }

    throw new Error(lastError);
  }

  document.getElementById("btn-ai-read-screenshot").addEventListener("click", async () => {
    if (!pendingRecipeImage) {
      showToast("Najpierw dodaj lub wklej zrzut ekranu");
      return;
    }
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    if (!apiKey) {
      showToast("Wpisz najpierw darmowy klucz Gemini API w ⚙️ Ustawieniach");
      renderFamilySettings();
      renderGeminiKeyStatus();
      openModal("modal-settings");
      return;
    }

    const btn = document.getElementById("btn-ai-read-screenshot");
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "⏳ Odczytuję przepis ze zrzutu...";

    try {
      const match = pendingRecipeImage.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) throw new Error("Nieprawidłowy format obrazu");
      const parsed = await callGeminiVision(apiKey, match[2], match[1]);

      if (parsed.name) document.getElementById("rec-name").value = parsed.name;
      if (parsed.portions) document.getElementById("rec-portions").value = Math.max(1, Number(parsed.portions) || 2);
      if (parsed.prepTime) document.getElementById("rec-time").value = Math.max(1, Number(parsed.prepTime) || 15);
      if (parsed.notes) document.getElementById("rec-notes").value = parsed.notes;

      if (Array.isArray(parsed.tags)) {
        document.querySelectorAll("#rec-tags input[type='checkbox']").forEach((cb) => {
          cb.checked = parsed.tags.includes(cb.value);
        });
      }

      if (Array.isArray(parsed.ingredients) && parsed.ingredients.length > 0) {
        document.getElementById("recipe-ingredients-rows").innerHTML = "";
        let createdProds = 0;
        let updatedCarbs = 0;
        const validCats = new Set(CATEGORY_ORDER.map((c) => c.key));
        const validUnits = new Set(["g", "kg", "ml", "l", "szt."]);
        const validCarbsBases = new Set(["100g", "100ml", "1szt"]);

        parsed.ingredients.forEach((ing) => {
          const cleanName = String(ing.name || "").trim();
          if (!cleanName) return;
          const capName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
          const isStatus = ing.mode === "status" || ing.unit === "status";
          const unit = isStatus ? "status" : validUnits.has(ing.unit) ? ing.unit : "g";
          const amt = isStatus ? 1 : Math.max(0.01, Number(ing.amount) || 1);
          const cat = validCats.has(ing.category) ? ing.category : isStatus ? "Przyprawy" : "Inne";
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
        showToast(
          createdProds > 0
            ? `✨ Odczytano przepis! (nowych produktów w bazie: ${createdProds})`
            : "✨ Odczytano przepis ze zrzutu!"
        );
      } else {
        showToast("Odczytano obraz, ale nie znaleziono listy składników");
      }
    } catch (err) {
      showToast(`Błąd AI: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  });

  document.getElementById("btn-remove-rec-image").addEventListener("click", () => {
    pendingRecipeImage = "";
    pendingRecipeImagePath = "";
    document.getElementById("rec-image-input").value = "";
    document.getElementById("rec-image-preview-wrap").classList.add("hidden");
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
    const card = e.target.closest(".recipe-card");
    if (!card) return;
    selectedRecipeId = card.dataset.recipeId;
    renderRecipes();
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
        ? state.recipes.filter((r) => Array.isArray(r.memberIds) && r.memberIds.includes(memberFilter))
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
      portions: Math.max(1, Number(document.getElementById("rec-portions").value) || 2),
      prepTime: prepTimeRaw ? Math.max(1, Number(prepTimeRaw)) : null,
      tags,
      memberIds,
      imageDataUrl: finalImageDataUrl,
      imagePath: finalImagePath,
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
      recipePortionsMap[recipe.id] = Math.max(1, curr + delta);
      renderRecipes();
    } else if (action === "zoom-recipe-img") {
      const src = getRecipeImageSrc(recipe);
      if (src) {
        document.getElementById("lightbox-img").src = src;
        openModal("modal-image");
      }
    } else if (action === "plan-recipe") {
      document.getElementById("plan-rec-id").value = recipe.id;
      document.getElementById("plan-rec-name").textContent = recipe.name;
      document.getElementById("plan-note").value = "";
      const sel = document.getElementById("plan-member");
      sel.innerHTML = [
        `<option value="">👥 Cała rodzina</option>`,
        ...state.familyMembers.map((m) => `<option value="${escapeHtml(m.name)}">👤 ${escapeHtml(m.name)}</option>`)
      ].join("");
      openModal("modal-plan");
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

  // Shopping events
  document.getElementById("low-stock-banner").addEventListener("click", (e) => {
    if (e.target.id !== "btn-sync-low") return;
    const openProductIds = new Set(
      state.shoppingList.filter((i) => !i.checked && i.productId).map((i) => i.productId)
    );
    let added = 0;
    state.products.forEach((p) => {
      if (isProductLow(p) && !openProductIds.has(p.id)) {
        state.shoppingList.unshift({
          id: uid("s"),
          productId: p.id,
          name: p.name,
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

    const category = document.getElementById("manual-item-cat").value || "Inne";

    state.shoppingList.unshift({
      id: uid("s"),
      productId: null,
      name,
      category,
      amount: amt,
      unit,
      source: "manual",
      sourceLabel: "Dopisane ręcznie",
      checked: false,
      targetLocation: "spizarnia"
    });
    document.getElementById("manual-item-name").value = "";
    document.getElementById("manual-item-amount").value = "";
    saveState();
    renderAll();
  });

  document.getElementById("shopping-list").addEventListener("click", (e) => {
    if (e.target.id === "btn-restock-all-checked") {
      const snapshotProducts = JSON.parse(JSON.stringify(state.products));
      const snapshotShopping = JSON.parse(JSON.stringify(state.shoppingList));
      let restocked = 0;
      const remaining = [];
      state.shoppingList.forEach((item) => {
        if (item.checked && item.productId) {
          const prod = getProductById(item.productId);
          if (prod) {
            if (prod.mode === "status") {
              prod.status = "ok";
            } else {
              const amtInProdUnit = item.amount ? convertForProduct(item.amount, item.unit, prod.unit, prod) : null;
              const amt = amtInProdUnit || getStepForUnit(prod.unit);
              const loc = item.targetLocation || getPreferredLocation(prod);
              prod.stock[loc] = Number(((Number(prod.stock?.[loc]) || 0) + amt).toFixed(2));
            }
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
    if (btn.dataset.action === "remove-shop-item") {
      state.shoppingList = state.shoppingList.filter((s) => s.id !== item.id);
      saveState();
      renderAll();
    } else if (btn.dataset.action === "restock-item") {
      const prod = getProductById(item.productId);
      if (!prod) return;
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

  document.getElementById("btn-clear-checked").addEventListener("click", () => {
    state.shoppingList = state.shoppingList.filter((i) => !i.checked);
    saveState();
    renderAll();
    showToast("Wyczyszczono kupione pozycje");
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

  document.getElementById("form-plan").addEventListener("submit", (e) => {
    e.preventDefault();
    const recipeId = document.getElementById("plan-rec-id").value;
    const day = document.getElementById("plan-day").value;
    const memberName = document.getElementById("plan-member").value;
    const prepNote = document.getElementById("plan-note").value.trim();
    state.mealPlan.push({ id: uid("mp"), recipeId, day, memberName, prepNote });
    saveState();
    closeModal("modal-plan");
    renderAll();
    showToast(`Zaplanowano na: ${day}`);
  });

  document.getElementById("meal-plan-box").addEventListener("click", (e) => {
    if (e.target.id === "btn-plan-to-shop") {
      const missing = evaluateMealPlan();
      let added = 0;
      missing.forEach((m) => {
        const existing = state.shoppingList.find((s) => s.productId === m.prod.id && !s.checked);
        if (!existing) {
          state.shoppingList.unshift({
            id: uid("s"),
            productId: m.prod.id,
            name: m.prod.name,
            amount: m.amount,
            unit: m.unit,
            source: "recipe",
            sourceLabel: "Plan posiłków (łącznie)",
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
          ? "Masz wszystkie składniki na cały plan!"
          : added > 0
          ? `Dodano ${added} łącznych braków z planu do zakupów`
          : "Wszystkie braki z planu są już na liście"
      );
      return;
    }

    const remBtn = e.target.closest("[data-action='remove-plan']");
    if (remBtn) {
      const chip = remBtn.closest(".plan-chip");
      state.mealPlan = state.mealPlan.filter((m) => m.id !== chip.dataset.planId);
      saveState();
      renderAll();
      return;
    }

    const chip = e.target.closest(".plan-chip");
    if (chip && chip.dataset.recId) {
      selectedRecipeId = chip.dataset.recId;
      renderRecipes();
    }
  });

  function renderGeminiKeyStatus() {
    const key = (localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
    const input = document.getElementById("input-gemini-key");
    const status = document.getElementById("gemini-key-status");
    if (input) input.value = key;
    if (status) {
      status.textContent = key
        ? "✅ Klucz zapisany — możesz używać „✨ Odczytaj przepis ze zrzutu (AI)”."
        : "Brak klucza (wymagany tylko do automatycznego odczytu ze zrzutów ekranu).";
    }
  }

  // Settings / Backup & Family Members
  document.getElementById("btn-settings").addEventListener("click", () => {
    renderFamilySettings();
    renderGeminiKeyStatus();
    openModal("modal-settings");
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

  document.getElementById("form-add-member").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("new-member-name");
    const name = input.value.trim();
    if (!name) return;
    state.familyMembers.push({ id: uid("m"), name });
    input.value = "";
    saveState();
    renderFamilySettings();
    renderRecipes();
    showToast(`Dodano domownika: ${name}`);
  });

  document.getElementById("family-members-list").addEventListener("click", (e) => {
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
        state = parsed;
        selectedRecipeId = state.recipes[0]?.id || null;
        saveState();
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
    selectedRecipeId = state.recipes[0]?.id || null;
    saveState();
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
        state = {
          products: Array.isArray(remote.products) ? remote.products : [],
          recipes: Array.isArray(remote.recipes) ? remote.recipes : [],
          shoppingList: Array.isArray(remote.shoppingList) ? remote.shoppingList : [],
          familyMembers: Array.isArray(remote.familyMembers)
            ? remote.familyMembers
            : createSeedState().familyMembers,
          mealPlan: Array.isArray(remote.mealPlan) ? remote.mealPlan : []
        };
        if (!state.recipes.some((r) => r.id === selectedRecipeId)) {
          selectedRecipeId = state.recipes[0]?.id || null;
        }
        saveState(true);
        renderAll();
      },
      onStatusChange: updateCloudUI,
      onImagesResolved: () => renderRecipes(),
      showToast
    });
  }

  // Register Service Worker for PWA installability & offline shell
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  // Initial render
  renderAll();
})();
