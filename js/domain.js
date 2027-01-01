import {
  CATEGORY_KEYWORDS,
  CATEGORY_ORDER,
  COMMON_KITCHEN_SPICES,
  DEDUCT_ORDER,
  DEFAULT_KITCHEN_CABINETS,
  DEFAULT_KITCHEN_EQUIPMENT,
  DEFAULT_PANTRY_STAPLES,
  DEFAULT_RECIPE_CATEGORIES,
  DEFAULT_RECIPE_RULES,
  DEFAULT_SHOPPING_LIST,
  DEFAULT_ZONE_SECTIONS,
  FLAT_ZONE_IDS,
  LOCATIONS,
  SHOPPING_HISTORY_MAX_DAYS,
  SHOPPING_HISTORY_MAX_ITEMS,
  STATUS_META
} from "./constants.js";
import {
  convertAmount,
  convertForProduct,
  formatDisplayQuantity,
  formatNum,
  getDateStrWithOffset,
  getDefaultCarbsBasis,
  getDefaultLocationForCategory,
  getWeekDays,
  guessDefaultPackageSize,
  isFruitName,
  normalizeText,
  normSimple,
  polishWordsMatch,
  tokenizeMeaningful,
  uid
} from "./utils.js";

export function getAllCategories(state) {
  const flags = state?.categoryRecipeFlags || {};
  const overrides = state?.categoryOverrides && typeof state.categoryOverrides === "object" ? state.categoryOverrides : {};
  const builtIn = CATEGORY_ORDER
    .filter((c) => c.key === "Inne" || !overrides[c.key]?.deleted)
    .map((c) => {
      const ov = overrides[c.key] || {};
      return {
        ...c,
        label: ov.name && String(ov.name).trim() ? String(ov.name).trim() : c.key,
        icon: ov.icon && String(ov.icon).trim() ? String(ov.icon).trim() : c.icon,
        builtIn: true,
        includeInRecipes: flags[c.key] !== undefined ? Boolean(flags[c.key]) : c.includeInRecipes !== false
      };
    });
  const builtInKeys = new Set(CATEGORY_ORDER.map((c) => c.key));
  const custom = (Array.isArray(state?.customCategories) ? state.customCategories : [])
    .filter((c) => c && c.key && !builtInKeys.has(c.key))
    .map((c) => ({
      key: c.key,
      label: c.label && String(c.label).trim() ? String(c.label).trim() : c.key,
      icon: c.icon || "📦",
      builtIn: false,
      includeInRecipes: flags[c.key] !== undefined ? Boolean(flags[c.key]) : c.includeInRecipes !== false
    }));
  const inneIdx = builtIn.findIndex((c) => c.key === "Inne");
  if (inneIdx >= 0 && custom.length > 0) {
    return [...builtIn.slice(0, inneIdx), ...custom, ...builtIn.slice(inneIdx)];
  }
  return [...builtIn, ...custom];
}

export function getCategoryDisplayName(state, catKey) {
  if (!catKey) return "Inne";
  const found = getAllCategories(state).find((c) => c.key === catKey);
  return found ? found.label || found.key : catKey;
}

export function isCategoryIncludedInRecipes(state, catKey) {
  const all = getAllCategories(state);
  const found = all.find((c) => c.key === catKey);
  return found ? found.includeInRecipes !== false : true;
}

export function getAllRecipeCategories(state) {
  const overrides =
    state?.recipeCategoryOverrides && typeof state.recipeCategoryOverrides === "object"
      ? state.recipeCategoryOverrides
      : {};
  const builtIn = DEFAULT_RECIPE_CATEGORIES
    .filter((c) => c.key === "Inne" || !overrides[c.key]?.deleted)
    .map((c) => {
      const ov = overrides[c.key] || {};
      return {
        key: c.key,
        label: ov.name && String(ov.name).trim() ? String(ov.name).trim() : c.key,
        icon: ov.icon && String(ov.icon).trim() ? String(ov.icon).trim() : c.icon,
        builtIn: true
      };
    });
  const builtInKeys = new Set(DEFAULT_RECIPE_CATEGORIES.map((c) => c.key));
  const custom = (Array.isArray(state?.customRecipeCategories) ? state.customRecipeCategories : [])
    .filter((c) => c && c.key && !builtInKeys.has(c.key))
    .map((c) => ({
      key: c.key,
      label: c.label && String(c.label).trim() ? String(c.label).trim() : c.key,
      icon: c.icon || "🍽️",
      builtIn: false
    }));
  const inneIdx = builtIn.findIndex((c) => c.key === "Inne");
  if (inneIdx >= 0 && custom.length > 0) {
    return [...builtIn.slice(0, inneIdx), ...custom, ...builtIn.slice(inneIdx)];
  }
  return [...builtIn, ...custom];
}

export function getRecipeCategoryDisplayName(state, catKey) {
  if (!catKey) return "Obiady";
  const found = getAllRecipeCategories(state).find((c) => c.key === catKey);
  return found ? found.label || found.key : catKey;
}

export function guessEquipmentIcon(name = "") {
  const n = normSimple(name);
  if (/wok/.test(n)) return "🥡";
  if (/grill/.test(n)) return "🥩";
  if (/piekarnik|blach|naczyni.*zaroodporn/.test(n)) return "🥘";
  if (/garn|jednogarnk|wolnowar|szybkowar/.test(n)) return "🍲";
  if (/blend|mikser|malakser|thermo|lidlo|robot/.test(n)) return "🥤";
  if (/tost|opiekacz|panini/.test(n)) return "🥪";
  if (/gofr/.test(n)) return "🧇";
  if (/parowar|para/.test(n)) return "🥦";
  if (/mikrofal/.test(n)) return "♨️";
  return "🍳";
}

export function getKitchenEquipment(state) {
  if (Array.isArray(state?.kitchenEquipment)) {
    return state.kitchenEquipment
      .filter((e) => e && e.id && e.name)
      .map((e) => ({
        id: e.id,
        name: String(e.name).trim(),
        icon: (e.icon && String(e.icon).trim()) || guessEquipmentIcon(e.name)
      }));
  }
  return DEFAULT_KITCHEN_EQUIPMENT.map((e) => ({ ...e }));
}

const SPICE_RACK_CUSTOM_GROUP = "Własne przyprawy";

export const BUILT_IN_SPICE_GROUP_ICONS = {
  "Podstawowe i papryki": "🌶️",
  "Zioła w pojemnikach": "🌿",
  "Do zup, mięs i korzenne": "🍲",
  "Mieszanki przypraw": "🍗",
  "Własne przyprawy": "🧂"
};

export function guessSpiceGroupIcon(name = "") {
  const n = normSimple(name);
  if (/slodk|wypiek|ciast|deser|piernik|wanili|cynamon/.test(n)) return "🍰";
  if (/azj|chin|indyj|orient|tajsk|japon|sushi|curry|ramen/.test(n)) return "🥢";
  if (/grill|bbq|wedz|ognisk|stek/.test(n)) return "🔥";
  if (/ostr|pikant|chili|papryk/.test(n)) return "🌶️";
  if (/ziol|zielon|ogrod/.test(n)) return "🌿";
  if (/ryb|owoc.*morz/.test(n)) return "🐟";
  if (/zup|rosol|bulion|mieso|obiad/.test(n)) return "🍲";
  if (/wlosk|pizz|makaron|srodziem/.test(n)) return "🍝";
  return "🧂";
}

const SPICE_RACK_ALIASES = {
  pieprz: "pieprz czarny",
  chilli: "chili",
  "czosnek suszony": "czosnek granulowany",
  "koperek suszony": "koper suszony",
  "natka pietruszki suszona": "natka pietruszki",
  "pietruszka suszona": "natka pietruszki",
  "liscie laurowe": "lisc laurowy",
  imbir: "imbir mielony",
  "imbir suszony": "imbir mielony",
  jarzynka: "jarzynka / uniwersalna",
  vegeta: "jarzynka / uniwersalna",
  "przyprawa uniwersalna": "jarzynka / uniwersalna"
};

const SPICE_RACK_LOOKUP = (() => {
  const map = new Map();
  COMMON_KITCHEN_SPICES.forEach((grp, groupIndex) => {
    (grp.items || []).forEach((itemName, itemIndex) => {
      map.set(normSimple(itemName), {
        groupIndex,
        groupName: grp.group,
        itemIndex,
        canonicalName: itemName,
        isCustom: false
      });
    });
  });
  return map;
})();

export function classifySpiceForRack(name) {
  const key = normSimple(name);
  if (key) {
    const direct = SPICE_RACK_LOOKUP.get(key);
    if (direct) return direct;
    const aliasTarget = SPICE_RACK_ALIASES[key];
    if (aliasTarget && SPICE_RACK_LOOKUP.has(aliasTarget)) {
      return SPICE_RACK_LOOKUP.get(aliasTarget);
    }
  }
  return {
    groupIndex: COMMON_KITCHEN_SPICES.length,
    groupName: SPICE_RACK_CUSTOM_GROUP,
    itemIndex: 9999,
    canonicalName: null,
    isCustom: true
  };
}

export function getOrderedSpiceGroups(state = null) {
  const overrides =
    state?.spiceGroupOverrides && typeof state.spiceGroupOverrides === "object"
      ? state.spiceGroupOverrides
      : {};
  const builtInMain = COMMON_KITCHEN_SPICES
    .filter((grp) => !overrides[grp.group]?.deleted)
    .map((grp) => {
      const ov = overrides[grp.group] || {};
      return {
        key: grp.group,
        id: grp.group,
        name: ov.name && String(ov.name).trim() ? String(ov.name).trim() : grp.group,
        icon: (ov.icon && String(ov.icon).trim()) || BUILT_IN_SPICE_GROUP_ICONS[grp.group] || "🧂",
        builtIn: true,
        isFallbackCustom: false
      };
    });
  const builtInKeys = new Set([
    ...COMMON_KITCHEN_SPICES.map((g) => normSimple(g.group)),
    normSimple(SPICE_RACK_CUSTOM_GROUP)
  ]);
  const custom = (Array.isArray(state?.customSpiceGroups) ? state.customSpiceGroups : [])
    .filter((g) => g && g.id && g.name && !builtInKeys.has(normSimple(g.id)))
    .map((g) => ({
      key: g.id,
      id: g.id,
      name: String(g.name).trim(),
      icon: (g.icon && String(g.icon).trim()) || guessSpiceGroupIcon(g.name),
      builtIn: false,
      isFallbackCustom: false
    }));
  const fbOv = overrides[SPICE_RACK_CUSTOM_GROUP] || {};
  const fallbackGroup = {
    key: SPICE_RACK_CUSTOM_GROUP,
    id: SPICE_RACK_CUSTOM_GROUP,
    name: fbOv.name && String(fbOv.name).trim() ? String(fbOv.name).trim() : SPICE_RACK_CUSTOM_GROUP,
    icon: (fbOv.icon && String(fbOv.icon).trim()) || BUILT_IN_SPICE_GROUP_ICONS[SPICE_RACK_CUSTOM_GROUP] || "🧂",
    builtIn: true,
    isFallbackCustom: true
  };
  const includeFallback = !fbOv.deleted || (builtInMain.length === 0 && custom.length === 0);
  const defaultList = includeFallback ? [...builtInMain, ...custom, fallbackGroup] : [...builtInMain, ...custom];
  const savedOrder = Array.isArray(state?.spiceGroupOrder) ? state.spiceGroupOrder : [];
  if (savedOrder.length === 0) return defaultList;

  const byKey = new Map(defaultList.map((g) => [g.key, g]));
  const ordered = [];
  const used = new Set();
  savedOrder.forEach((k) => {
    if (byKey.has(k) && !used.has(k)) {
      ordered.push(byKey.get(k));
      used.add(k);
    }
  });
  // Insert any newly created custom groups before an unplaced fallback group ("Własne przyprawy")
  defaultList.forEach((g) => {
    if (!used.has(g.key) && !g.isFallbackCustom) {
      const fbIdx = ordered.findIndex((x) => x.isFallbackCustom);
      if (fbIdx >= 0 && !savedOrder.includes(SPICE_RACK_CUSTOM_GROUP)) {
        ordered.splice(fbIdx, 0, g);
      } else {
        ordered.push(g);
      }
      used.add(g.key);
    }
  });
  if (includeFallback && !used.has(fallbackGroup.key)) {
    ordered.push(fallbackGroup);
  }
  return ordered;
}

export function resolveProductSpiceGroup(state, item) {
  const allGroups = getOrderedSpiceGroups(state);
  const indexed = allGroups.map((g, idx) => ({ ...g, orderIndex: idx }));
  const byKey = new Map(indexed.map((g) => [g.key, g]));
  const rawName = typeof item === "object" && item !== null ? item.name : item;
  const auto = classifySpiceForRack(rawName);
  const explicitKey =
    typeof item === "object" && item !== null && typeof item.spiceGroup === "string"
      ? item.spiceGroup.trim()
      : "";

  if (explicitKey) {
    const matched =
      byKey.get(explicitKey) ||
      indexed.find((g) => normSimple(g.name) === normSimple(explicitKey)) ||
      null;
    if (matched) {
      return {
        groupKey: matched.key,
        groupId: matched.id || "",
        groupName: matched.name,
        icon: matched.icon,
        builtIn: matched.builtIn,
        orderIndex: matched.orderIndex,
        itemIndex: auto.groupName === matched.name ? auto.itemIndex : 9999,
        canonicalName: auto.canonicalName,
        isCustom: !matched.builtIn || matched.isFallbackCustom,
        isExplicit: true
      };
    }
  }

  const autoMatched = byKey.get(auto.groupName) || indexed[indexed.length - 1];
  return {
    groupKey: autoMatched.key,
    groupId: autoMatched.id || "",
    groupName: autoMatched.name,
    icon: autoMatched.icon,
    builtIn: autoMatched.builtIn,
    orderIndex: autoMatched.orderIndex,
    itemIndex: auto.itemIndex,
    canonicalName: auto.canonicalName,
    isCustom: auto.isCustom,
    isExplicit: false
  };
}

export function compareSpicesByRackOrder(a, b, state = null) {
  const ca = resolveProductSpiceGroup(state, a);
  const cb = resolveProductSpiceGroup(state, b);
  if (ca.orderIndex !== cb.orderIndex) return ca.orderIndex - cb.orderIndex;
  if (ca.itemIndex !== cb.itemIndex) return ca.itemIndex - cb.itemIndex;
  return String(a?.name ?? a ?? "").localeCompare(String(b?.name ?? b ?? ""), "pl", {
    sensitivity: "base"
  });
}

export function groupSpicesByRackOrder(items, state = null, options = {}) {
  const { includeEmptyCustom = false } = options || {};
  const allGroups = getOrderedSpiceGroups(state);
  const buckets = new Map();

  if (includeEmptyCustom) {
    allGroups.forEach((g, idx) => {
      buckets.set(g.key, {
        key: g.key,
        id: g.id || g.key,
        orderIndex: idx,
        group: g.name,
        icon: g.icon,
        builtIn: g.builtIn,
        items: []
      });
    });
  }

  const sorted = [...(items || [])].sort((a, b) => compareSpicesByRackOrder(a, b, state));
  sorted.forEach((item) => {
    const meta = resolveProductSpiceGroup(state, item);
    if (!buckets.has(meta.groupKey)) {
      buckets.set(meta.groupKey, {
        key: meta.groupKey,
        id: meta.groupId || "",
        orderIndex: meta.orderIndex,
        group: meta.groupName,
        icon: meta.icon,
        builtIn: meta.builtIn,
        items: []
      });
    }
    buckets.get(meta.groupKey).items.push(item);
  });
  return [...buckets.values()].sort((a, b) => a.orderIndex - b.orderIndex);
}

function applyZoneSectionOrder(list, savedOrder) {
  if (!Array.isArray(savedOrder) || savedOrder.length === 0) return list;
  const byId = new Map(list.map((s) => [s.id, s]));
  const ordered = [];
  const used = new Set();
  savedOrder.forEach((id) => {
    if (byId.has(id) && !used.has(id)) {
      ordered.push(byId.get(id));
      used.add(id);
    }
  });
  list.forEach((s) => {
    if (!used.has(s.id)) {
      const inneIdx = ordered.findIndex((x) => x.id.endsWith("_inne") && !savedOrder.includes(x.id));
      if (inneIdx >= 0) ordered.splice(inneIdx, 0, s);
      else ordered.push(s);
      used.add(s.id);
    }
  });
  return ordered;
}

export function getKitchenCabinets(state) {
  const overrides =
    state?.zoneSectionOverrides && typeof state.zoneSectionOverrides === "object"
      ? state.zoneSectionOverrides
      : {};
  const rawBuiltIn = DEFAULT_KITCHEN_CABINETS
    .filter((c) => !overrides[c.id]?.deleted)
    .map((c) => {
      const ov = overrides[c.id] || {};
      return {
        id: c.id,
        name: ov.name && String(ov.name).trim() ? String(ov.name).trim() : c.name,
        icon: (ov.icon && String(ov.icon).trim()) || c.icon,
        builtIn: true
      };
    });
  const builtInIds = new Set(DEFAULT_KITCHEN_CABINETS.map((c) => c.id));
  const custom = (Array.isArray(state?.kitchenCabinets) ? state.kitchenCabinets : [])
    .filter((c) => c && c.id && c.name && !builtInIds.has(c.id))
    .map((c) => ({ id: c.id, name: String(c.name).trim(), icon: c.icon || "🗄️", builtIn: false }));

  let combined = [];
  const inneIdx = rawBuiltIn.findIndex((c) => c.id === "cab_inne");
  if (inneIdx >= 0 && custom.length > 0) {
    combined = [...rawBuiltIn.slice(0, inneIdx), ...custom, ...rawBuiltIn.slice(inneIdx)];
  } else {
    combined = [...rawBuiltIn, ...custom];
  }
  if (combined.length === 0) {
    const fb = DEFAULT_KITCHEN_CABINETS[DEFAULT_KITCHEN_CABINETS.length - 1];
    combined = [{ ...fb, builtIn: true }];
  }
  const savedOrder = state?.zoneSectionOrders?.kuchnia;
  return applyZoneSectionOrder(combined, savedOrder);
}

export function guessKitchenCabinetIdForCategory(category) {
  if (category === "Przyprawy") return "cab_przyprawy";
  if (category === "Słodycze") return "cab_slodkie";
  if (category === "Przetwory" || category === "Pieczywo" || category === "Sypkie") return "cab_gotowe";
  return "cab_inne";
}

export function resolveProductKitchenCabinetId(state, product) {
  return resolveProductZoneSectionId(state, product, "kuchnia");
}

export function guessZoneSectionIcon(name = "", locId = "") {
  const n = normSimple(name);
  if (/nabial|mleko|jogurt|jaj/.test(n)) return "🥛";
  if (/ser\b|sery|twarog/.test(n)) return "🧀";
  if (/wedlin|szynk|kielbas|boczek/.test(n)) return "🥓";
  if (/mies|kurczak|wolow|wieprz|ryb|stek/.test(n)) return "🥩";
  if (/warzyw|salat|zielenin/.test(n)) return "🥦";
  if (/owoc/.test(n)) return "🍎";
  if (/obiad|gotow|zup|dani|garn/.test(n)) return "🍲";
  if (/sloik|sos|przetwor|puszk|konserw/.test(n)) return "🥫";
  if (/napoj|wod|sok|alkohol|piw|win/.test(n)) return "🥤";
  if (/kaw|herbat/.test(n)) return "☕";
  if (/slod|czekolad|ciast|przekask|lody|deser/.test(n)) return locId === "zamrazarka" ? "🍨" : "🍫";
  if (/pieczyw|chleb|bulk/.test(n)) return "🥖";
  if (/sypki|mak|ryz|makaron|kasz|platk|nasion|ziarn|orzech/.test(n)) return "🌾";
  if (/przypraw|ziol/.test(n)) return "🧂";
  if (/aptek|lek|witamin|suplement/.test(n)) return "💊";
  if (/chemi|czyst|dom|kosmetyk/.test(n)) return "🧴";
  if (/mroz|pierog/.test(n)) return "🥟";
  return "🗄️";
}

export function isFlatZone(locId) {
  return FLAT_ZONE_IDS.has(locId);
}

export function createEmptyStock() {
  const obj = {};
  LOCATIONS.forEach((l) => {
    obj[l.id] = 0;
  });
  return obj;
}

export function getZoneSections(state, locId) {
  if (isFlatZone(locId)) return [];
  if (locId === "kuchnia") {
    return getKitchenCabinets(state).map((c) => ({ ...c, location: "kuchnia" }));
  }
  const overrides =
    state?.zoneSectionOverrides && typeof state.zoneSectionOverrides === "object"
      ? state.zoneSectionOverrides
      : {};
  const defaults = DEFAULT_ZONE_SECTIONS[locId] || [];
  const builtIn = defaults
    .filter((s) => !overrides[s.id]?.deleted)
    .map((s) => {
      const ov = overrides[s.id] || {};
      return {
        id: s.id,
        name: ov.name && String(ov.name).trim() ? String(ov.name).trim() : s.name,
        icon: (ov.icon && String(ov.icon).trim()) || s.icon,
        location: locId,
        builtIn: true
      };
    });
  const builtInIds = new Set(defaults.map((s) => s.id));
  const custom = (Array.isArray(state?.shelves) ? state.shelves : [])
    .filter(
      (sh) =>
        sh &&
        sh.id &&
        sh.name &&
        !builtInIds.has(sh.id) &&
        (sh.location === locId || (!sh.location && locId === "spizarnia"))
    )
    .map((sh) => ({
      id: sh.id,
      name: String(sh.name).trim(),
      icon: sh.icon || guessZoneSectionIcon(sh.name, locId),
      location: sh.location || locId,
      builtIn: false
    }));
  let combined = [];
  const inneIdx = builtIn.findIndex((s) => s.id.endsWith("_inne"));
  if (inneIdx >= 0 && custom.length > 0) {
    combined = [...builtIn.slice(0, inneIdx), ...custom, ...builtIn.slice(inneIdx)];
  } else {
    combined = [...builtIn, ...custom];
  }
  if (combined.length === 0 && defaults.length > 0) {
    const fb = defaults[defaults.length - 1];
    combined = [{ ...fb, location: locId, builtIn: true }];
  }
  const savedOrder = state?.zoneSectionOrders?.[locId];
  return applyZoneSectionOrder(combined, savedOrder);
}

export function guessZoneSectionId(locId, category, itemName = "") {
  if (locId === "kuchnia") {
    return guessKitchenCabinetIdForCategory(category);
  }
  if (locId === "lodowka") {
    const n = normSimple(itemName);
    if (
      /zupa|obiad|gulasz|leczo|bigos|pierogi|nalesnik|krokiet|kotlet|pulpet|golabk|lasagne|zapiekank|danie|ugotowan|salatk/.test(
        n
      )
    ) {
      return "sec_lod_gotowe";
    }
    if (category === "Nabiał") return "sec_lod_nabial";
    if (category === "Warzywa" || category === "Owoce") return "sec_lod_warzywa";
    if (category === "Wędliny" || category === "Mięso i ryby") return "sec_lod_wedliny";
    if (category === "Przetwory" || category === "Przyprawy") return "sec_lod_sloiki";
    if (category === "Napoje") return "sec_lod_napoje";
    if (category === "Mrożonki") {
      if (/kurczak|indyk|wolow|wieprz|schab|mielon|ryb|losos|dorsz|krewetk|mieso|wedlin|boczek|kielbas/.test(n)) {
        return "sec_lod_wedliny";
      }
      if (/truskawk|malin|borowk|jagod|owoc|warzyw|szpinak|brokul|kalafior|groszek|fasolk|boczniak|grzyb/.test(n)) {
        return "sec_lod_warzywa";
      }
      return "sec_lod_gotowe";
    }
    return "sec_lod_inne";
  }
  if (locId === "spizarnia") {
    if (category === "Sypkie" || category === "Pieczywo") return "sec_spi_sypkie";
    if (category === "Przetwory") return "sec_spi_przetwory";
    if (category === "Przyprawy") return "sec_spi_przyprawy";
    if (category === "Napoje" || category === "Nabiał") return "sec_spi_napoje";
    if (category === "Słodycze") return "sec_spi_slodycze";
    if (category === "Warzywa" || category === "Owoce") return "sec_spi_warzywa";
    if (category === "Apteczka" || category === "Chemia") return "sec_spi_dom";
    return "sec_spi_inne";
  }
  if (locId === "zamrazarka") {
    if (category === "Mięso i ryby" || category === "Wędliny") return "sec_zam_mieso";
    if (category === "Warzywa" || category === "Owoce") return "sec_zam_warzywa";
    if (category === "Pieczywo") return "sec_zam_pieczywo";
    if (category === "Słodycze") return "sec_zam_slodkie";
    if (category === "Mrożonki") {
      const n = normSimple(itemName);
      if (/lody|sorbet/.test(n)) return "sec_zam_slodkie";
      if (/kurczak|indyk|wolow|wieprz|schab|mielon|ryb|losos|dorsz|krewetk|mieso/.test(n)) return "sec_zam_mieso";
      if (/truskawk|malin|borowk|jagod|owoc|warzyw|szpinak|brokul|kalafior|groszek|fasolk|boczniak|grzyb/.test(n)) {
        return "sec_zam_warzywa";
      }
      return "sec_zam_gotowe";
    }
    return "sec_zam_inne";
  }
  return "";
}

export function resolveProductZoneSectionId(state, product, locId) {
  const sections = getZoneSections(state, locId);
  const validIds = new Set(sections.map((s) => s.id));
  const fallbackId = sections.find((s) => s.id.endsWith("_inne"))?.id || sections[0]?.id || "";
  if (!product) return fallbackId;

  const perZone = product.zoneShelves && typeof product.zoneShelves === "object" ? product.zoneShelves[locId] : "";
  if (perZone && validIds.has(perZone)) return perZone;

  if (product.isPreparedMeal) {
    if (locId === "lodowka" && validIds.has("sec_lod_gotowe")) return "sec_lod_gotowe";
    if (locId === "zamrazarka" && validIds.has("sec_zam_gotowe")) return "sec_zam_gotowe";
  }

  if (locId === "kuchnia") {
    if (product.kitchenCabinetId && validIds.has(product.kitchenCabinetId)) {
      return product.kitchenCabinetId;
    }
  } else if (product.shelfId && validIds.has(product.shelfId)) {
    return product.shelfId;
  }

  // Match custom shelf/cabinet whose name matches product category (e.g. custom "Warzywa" shelf in Kuchnia)
  const catNorm = normSimple(product.category || "");
  if (catNorm) {
    const matchingCustom = sections.find((s) => !s.builtIn && normSimple(s.name) === catNorm);
    if (matchingCustom) return matchingCustom.id;
  }

  const guessed = guessZoneSectionId(locId, product.category, product.name);
  return validIds.has(guessed) ? guessed : fallbackId;
}

export function getProductZoneSectionMeta(state, product, locId) {
  const sections = getZoneSections(state, locId);
  const id = resolveProductZoneSectionId(state, product, locId);
  return sections.find((s) => s.id === id) || sections[sections.length - 1] || { id: "", name: "Inne", icon: "📦" };
}

export function setProductZoneSection(product, locId, sectionId) {
  if (!product || !locId) return;
  if (!product.zoneShelves || typeof product.zoneShelves !== "object") {
    product.zoneShelves = {};
  }
  if (sectionId) {
    product.zoneShelves[locId] = sectionId;
  } else {
    delete product.zoneShelves[locId];
  }
  if (locId === "kuchnia") {
    product.kitchenCabinetId = sectionId || "";
  } else {
    product.shelfId = sectionId || "";
  }
}

export function guessRecipeMealCategory(recipe) {
  if (recipe?.mealCategory) return recipe.mealCategory;
  const n = normSimple(recipe?.name || "");
  if (/lunchbox|do pracy|do szkoly|na wynos|pudelk/.test(n)) return "Lunchbox / Do pracy i szkoły";
  if (/zupa|zup |rosol|barszcz|zurek|krem z |pomidorow|ogorkow|kapusniak|gulaszow/.test(n)) return "Zupy";
  if (/jajecznic|omlet|owsiank|kanapk|tost|nalesnik|placki|placuszki|shakshuka|szakszuka|sniadani/.test(n)) return "Śniadania";
  if (/ciasto|sernik|szarlotk|muffin|brownie|ciastk|deser|lody|tiramisu|panna cotta|mus czekolad|babeczk/.test(n) || (recipe?.tags || []).includes("slodkie")) {
    return "Desery i wypieki";
  }
  if (/sos |pesto|dip |dressing|majonez|ketchup|hummus|pasta do/.test(n)) return "Sosy i dodatki";
  if (/salatk|sałatk|wrap|tortill|kolacj/.test(n)) return "Kolacje";
  if (/przekask|chipsy|krakers|paluszk/.test(n)) return "Przekąski";
  return "Obiady";
}

export function getPantryStaples(state) {
  if (Array.isArray(state?.pantryStaples)) return state.pantryStaples;
  return [...DEFAULT_PANTRY_STAPLES];
}

const HARMLESS_PRODUCT_MODIFIERS = new Set([
  "swiezy", "swieza", "swieze", "swiezych", "bio", "eko", "uht", "pasteryzowane",
  "naturalny", "naturalna", "naturalne", "zwykly", "zwykla", "zwykle",
  "czerwony", "czerwona", "czerwone", "zolty", "zolta", "zolte", "zielony", "zielona", "zielone",
  "bialy", "biala", "biale", "s", "m", "l", "xl", "duzy", "duza", "duze", "maly", "mala", "male"
]);

const HARMLESS_STAPLE_MODIFIERS = new Set([
  "morska", "morski", "kuchenna", "kuchenny", "himalajska", "jodowana", "gruboziarnista", "drobna", "smaku",
  "czarny", "czarnego", "mielony", "mielonego", "ziarnisty", "swiezo",
  "zimna", "zimnej", "ciepla", "cieplej", "goraca", "goracej", "letnia", "letniej",
  "wrzaca", "wrzacej", "przegotowana", "przegotowanej", "mineralna", "niegazowana", "gazowana", "kranowa",
  "roslinny", "roslinnego", "rzepakowy", "rzepakowego", "slonecznikowy", "slonecznikowego", "smazenia",
  "oliwek", "extra", "virgin", "tloczona", "zimno"
]);

function extractPercentMarkers(str) {
  const matches = String(str || "").match(/\d+(?:[.,]\d+)?\s*%/g) || [];
  return matches.map((m) => m.replace(/\s+/g, "").replace(",", "."));
}

function hasIncompatiblePercents(a, b) {
  const pa = extractPercentMarkers(a);
  const pb = extractPercentMarkers(b);
  if (pa.length === 0 || pb.length === 0) return false;
  return !pa.some((x) => pb.includes(x));
}

function matchesCategoryKeyword(n, kw) {
  const trimmed = kw.trim();
  if (!trimmed) return false;
  if (trimmed === "sol") {
    return /(?:^|\s)sol(?:i|a)?(?:\s|$)/.test(n);
  }
  if (trimmed === "por") {
    return /(?:^|\s)por(?:a|y|em|ow)?(?:\s|$)/.test(n);
  }
  if (kw.endsWith(" ")) {
    return new RegExp(`(?:^|\\s)${trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\s|$)`).test(n);
  }
  if (trimmed.length <= 4 && !trimmed.includes(" ")) {
    return new RegExp(`(?:^|\\s)${trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(n);
  }
  return n.includes(trimmed);
}

export function findMatchingStaple(state, name) {
  const n = normSimple(name);
  if (!n) return null;
  const nTokens = tokenizeMeaningful(name);
  for (const st of getPantryStaples(state)) {
    const s = normSimple(st);
    if (!s) continue;
    if (n === s) return st;
    const sTokens = tokenizeMeaningful(st);
    if (nTokens.length === 0 || sTokens.length === 0) continue;
    if (
      nTokens.length === sTokens.length &&
      sTokens.every((tok, idx) => polishWordsMatch(tok, nTokens[idx]))
    ) {
      return st;
    }
    if (
      nTokens.length > sTokens.length &&
      sTokens.every((tok, idx) => polishWordsMatch(tok, nTokens[idx]))
    ) {
      const extraTokens = nTokens.slice(sTokens.length);
      if (extraTokens.every((tok) => HARMLESS_STAPLE_MODIFIERS.has(tok))) {
        return st;
      }
    }
  }
  return null;
}

export function isPantryStapleName(state, name) {
  return Boolean(findMatchingStaple(state, name));
}

export function migrateCategoryName(state, cat, itemName = "") {
  if (cat === "Warzywa i owoce") {
    return isFruitName(itemName) ? "Owoce" : "Warzywa";
  }
  const valid = new Set(getAllCategories(state).map((c) => c.key));
  return valid.has(cat) ? cat : "Inne";
}

export function findMatchingProduct(state, rawName) {
  const products = Array.isArray(state?.products) ? state.products : [];
  const target = normalizeText(rawName);
  if (!target) return null;
  const exact = products.find((p) => normalizeText(p.name) === target);
  if (exact) return exact;

  const tTokens = tokenizeMeaningful(rawName);
  if (tTokens.length === 0) return null;

  // 1. Exact meaningful token count match (with compatible %)
  let best = products.find((p) => {
    if (hasIncompatiblePercents(rawName, p.name)) return false;
    const pTokens = tokenizeMeaningful(p.name);
    if (pTokens.length !== tTokens.length) return false;
    return tTokens.every((tok, idx) => polishWordsMatch(tok, pTokens[idx]));
  });
  if (best) return best;

  // 2. Single-token query matching multi-token non-spice product only when extra tokens are harmless modifiers
  if (tTokens.length === 1) {
    best = products.find((p) => {
      if (hasIncompatiblePercents(rawName, p.name)) return false;
      if (p.mode === "status" || p.category === "Przyprawy") return false;
      const pTokens = tokenizeMeaningful(p.name);
      if (pTokens.length < 2 || !polishWordsMatch(tTokens[0], pTokens[0])) return false;
      return pTokens.slice(1).every((tok) => HARMLESS_PRODUCT_MODIFIERS.has(tok));
    });
    if (best) return best;
  }

  // 3. Multi-token query matching single-token product only when extra tokens are harmless modifiers
  if (tTokens.length >= 2) {
    best = products.find((p) => {
      if (hasIncompatiblePercents(rawName, p.name)) return false;
      const pTokens = tokenizeMeaningful(p.name);
      if (pTokens.length !== 1 || !polishWordsMatch(tTokens[0], pTokens[0])) return false;
      return tTokens.slice(1).every((tok) => HARMLESS_PRODUCT_MODIFIERS.has(tok));
    });
    if (best) return best;
  }

  return null;
}

export function guessCategoryByName(state, name) {
  const n = normSimple(name);
  if (!n) return "Inne";
  if (state?.categoryMemory && state.categoryMemory[n]) {
    return state.categoryMemory[n];
  }
  if (Array.isArray(state?.products)) {
    const matched = findMatchingProduct(state, name);
    if (matched?.category) {
      return migrateCategoryName(state, matched.category, matched.name);
    }
  }
  const checkOrder = [
    "Apteczka",
    "Chemia",
    "Mrożonki",
    "Pieczywo",
    "Wędliny",
    "Słodycze",
    "Przetwory",
    "Napoje",
    "Nabiał",
    "Mięso i ryby",
    "Sypkie",
    "Przyprawy",
    "Owoce",
    "Warzywa"
  ];
  for (const cat of checkOrder) {
    const keywords = CATEGORY_KEYWORDS[cat] || [];
    if (keywords.some((kw) => matchesCategoryKeyword(n, kw))) {
      return cat;
    }
  }
  return "Inne";
}

export function createSeedState() {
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
      expiryDate: getDateStrWithOffset(2),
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
      stock: { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 500, lazienka: 0, apteczka: 0 }
    },
    {
      id: "p_kapsulki_pranie",
      name: "Kapsułki do prania",
      category: "Chemia",
      mode: "quantity",
      unit: "szt.",
      minThreshold: 1,
      stock: { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 0, lazienka: 1, apteczka: 0 }
    },
    {
      id: "p_ibuprom",
      name: "Ibuprom",
      category: "Apteczka",
      mode: "quantity",
      unit: "szt.",
      minThreshold: 1,
      expiryDate: getDateStrWithOffset(180),
      expiryEntries: [{ date: getDateStrWithOffset(180), note: "1 op.", location: "apteczka" }],
      stock: { lodowka: 0, kuchnia: 0, spizarnia: 0, zamrazarka: 0, lazienka: 0, apteczka: 1 }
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
    { id: "m_ja", name: "Ja", age: 34, diet: "keto" },
    { id: "m_partner", name: "Partner", age: 36, diet: "keto" },
    { id: "m_dzieci", name: "Dzieci", age: 6, diet: "standard" }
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
      category: "Nabiał",
      listId: DEFAULT_SHOPPING_LIST.id,
      amount: 200,
      unit: "g",
      source: "auto_low",
      sourceLabel: "Kończy się w domu",
      checked: false,
      targetLocation: "lodowka"
    }
  ];

  return {
    products,
    recipes,
    shoppingList,
    shoppingLists: [{ ...DEFAULT_SHOPPING_LIST }],
    familyMembers,
    mealPlan: [],
    categoryMemory: {},
    customCategories: [],
    categoryRecipeFlags: { Apteczka: false, Chemia: false },
    customRecipeCategories: [],
    pantryStaples: [...DEFAULT_PANTRY_STAPLES],
    shelves: [],
    kitchenCabinets: [],
    zoneSectionOverrides: {},
    zoneSectionOrders: {},
    customSpiceGroups: [],
    spiceGroupOverrides: {},
    spiceGroupOrder: [],
    categoryOverrides: {},
    recipeCategoryOverrides: {},
    pantryCategoryOrder: [],
    shoppingCategoryOrders: {},
    shoppingHistory: [],
    kitchenEquipment: DEFAULT_KITCHEN_EQUIPMENT.map((e) => ({ ...e })),
    recipeRules: { ...DEFAULT_RECIPE_RULES, presets: [...DEFAULT_RECIPE_RULES.presets] },
    bathroomMedicineMigratedV1: true
  };
}

export function createEmptyState() {
  return {
    products: [],
    recipes: [],
    shoppingList: [],
    shoppingLists: [{ ...DEFAULT_SHOPPING_LIST }],
    familyMembers: [],
    mealPlan: [],
    categoryMemory: {},
    customCategories: [],
    categoryRecipeFlags: { Apteczka: false, Chemia: false },
    customRecipeCategories: [],
    pantryStaples: [...DEFAULT_PANTRY_STAPLES],
    shelves: [],
    kitchenCabinets: [],
    zoneSectionOverrides: {},
    zoneSectionOrders: {},
    customSpiceGroups: [],
    spiceGroupOverrides: {},
    spiceGroupOrder: [],
    categoryOverrides: {},
    recipeCategoryOverrides: {},
    pantryCategoryOrder: [],
    shoppingCategoryOrders: {},
    shoppingHistory: [],
    kitchenEquipment: DEFAULT_KITCHEN_EQUIPMENT.map((e) => ({ ...e })),
    recipeRules: { ...DEFAULT_RECIPE_RULES, presets: [...DEFAULT_RECIPE_RULES.presets] },
    bathroomMedicineMigratedV1: true
  };
}

export function pruneShoppingHistory(list) {
  if (!Array.isArray(list)) return [];
  const cutoff = Date.now() - SHOPPING_HISTORY_MAX_DAYS * 86400000;
  return list
    .filter((h) => h && h.name && (!h.archivedAt || Number(h.archivedAt) >= cutoff))
    .slice(0, SHOPPING_HISTORY_MAX_ITEMS);
}

export function normalizeState(raw) {
  const s = raw && typeof raw === "object" ? raw : createEmptyState();
  if (!Array.isArray(s.products)) s.products = [];
  if (!Array.isArray(s.recipes)) s.recipes = [];
  if (!Array.isArray(s.shoppingList)) s.shoppingList = [];
  if (!Array.isArray(s.familyMembers)) s.familyMembers = [];
  if (!Array.isArray(s.mealPlan)) s.mealPlan = [];
  if (!s.categoryMemory || typeof s.categoryMemory !== "object") s.categoryMemory = {};
  if (!Array.isArray(s.customCategories)) s.customCategories = [];
  if (!s.categoryRecipeFlags || typeof s.categoryRecipeFlags !== "object") {
    s.categoryRecipeFlags = { Apteczka: false, Chemia: false };
  } else {
    if (s.categoryRecipeFlags.Apteczka === undefined) s.categoryRecipeFlags.Apteczka = false;
    if (s.categoryRecipeFlags.Chemia === undefined) s.categoryRecipeFlags.Chemia = false;
  }
  if (!Array.isArray(s.customRecipeCategories)) s.customRecipeCategories = [];
  s.customRecipeCategories.forEach((c) => {
    if (!c || !c.key) return;
    const n = normSimple(c.label || c.key);
    if (n.includes("salatk") && (!c.icon || c.icon === "🍽️")) {
      c.icon = "🥗";
    }
  });
  if (!Array.isArray(s.pantryStaples)) s.pantryStaples = [...DEFAULT_PANTRY_STAPLES];
  if (!Array.isArray(s.shelves)) s.shelves = [];
  if (!Array.isArray(s.kitchenCabinets)) s.kitchenCabinets = [];
  if (!s.zoneSectionOverrides || typeof s.zoneSectionOverrides !== "object") s.zoneSectionOverrides = {};
  if (!s.zoneSectionOrders || typeof s.zoneSectionOrders !== "object") s.zoneSectionOrders = {};

  // Consolidate built-in "sec_spi_dom" ("🧴 Chemia") with any duplicate custom "Chemia" / "Dom i czystość" shelf in Spiżarnia
  if (
    s.zoneSectionOverrides?.spizarnia?.sec_spi_dom &&
    normSimple(s.zoneSectionOverrides.spizarnia.sec_spi_dom.name) === "dom i czystosc"
  ) {
    delete s.zoneSectionOverrides.spizarnia.sec_spi_dom;
  }
  const mergedChemShelfIds = new Set();
  s.shelves = s.shelves.filter((sh) => {
    if (!sh || typeof sh !== "object") return false;
    const loc = sh.location || "spizarnia";
    const shNorm = normSimple(sh.name || "");
    if (loc === "spizarnia" && (shNorm === "chemia" || shNorm === "dom i czystosc")) {
      if (sh.id) mergedChemShelfIds.add(sh.id);
      return false;
    }
    return true;
  });
  if (mergedChemShelfIds.size > 0 && Array.isArray(s.zoneSectionOrders?.spizarnia)) {
    const updatedOrder = [];
    s.zoneSectionOrders.spizarnia.forEach((secId) => {
      const mapped = mergedChemShelfIds.has(secId) ? "sec_spi_dom" : secId;
      if (!updatedOrder.includes(mapped)) updatedOrder.push(mapped);
    });
    s.zoneSectionOrders.spizarnia = updatedOrder;
  }
  if (!Array.isArray(s.customSpiceGroups)) s.customSpiceGroups = [];
  if (!s.spiceGroupOverrides || typeof s.spiceGroupOverrides !== "object") s.spiceGroupOverrides = {};
  if (!Array.isArray(s.spiceGroupOrder)) s.spiceGroupOrder = [];
  if (!s.categoryOverrides || typeof s.categoryOverrides !== "object") s.categoryOverrides = {};
  if (!s.recipeCategoryOverrides || typeof s.recipeCategoryOverrides !== "object") s.recipeCategoryOverrides = {};
  if (!Array.isArray(s.pantryCategoryOrder)) s.pantryCategoryOrder = [];
  if (!s.shoppingCategoryOrders || typeof s.shoppingCategoryOrders !== "object") s.shoppingCategoryOrders = {};
  s.shoppingHistory = pruneShoppingHistory(s.shoppingHistory);
  if (!Array.isArray(s.kitchenEquipment)) {
    s.kitchenEquipment = DEFAULT_KITCHEN_EQUIPMENT.map((e) => ({ ...e }));
  } else {
    s.kitchenEquipment = s.kitchenEquipment
      .filter((e) => e && e.id && e.name && !/air\s?fry/i.test(String(e.name)))
      .map((e) => ({
        id: String(e.id),
        name: String(e.name).trim(),
        icon: (e.icon && String(e.icon).trim()) || guessEquipmentIcon(e.name)
      }));
  }
  if (!s.recipeRules || typeof s.recipeRules !== "object") {
    s.recipeRules = { ...DEFAULT_RECIPE_RULES, presets: [...DEFAULT_RECIPE_RULES.presets] };
  } else {
    if (!Array.isArray(s.recipeRules.presets)) s.recipeRules.presets = [];
    s.recipeRules.presets = s.recipeRules.presets.filter((p) => !/air\s?fry/i.test(String(p || "")));
    if (typeof s.recipeRules.dislikes !== "string") s.recipeRules.dislikes = "";
    if (typeof s.recipeRules.customRules !== "string") s.recipeRules.customRules = "";
  }

  if (!Array.isArray(s.shoppingLists) || s.shoppingLists.length === 0) {
    s.shoppingLists = [{ ...DEFAULT_SHOPPING_LIST }];
  }
  const validListIds = new Set(s.shoppingLists.map((l) => l.id));
  const fallbackListId = s.shoppingLists[0]?.id || DEFAULT_SHOPPING_LIST.id;

  const validCats = new Set(getAllCategories(s).map((c) => c.key));

  const sanitizeStoredImageFields = (item) => {
    if (!item || typeof item !== "object") return;
    if (typeof item.imageDataUrl === "string" && item.imageDataUrl && !item.imageDataUrl.startsWith("data:image/")) {
      const signMatch = item.imageDataUrl.match(/\/storage\/v1\/object\/sign\/recipe-images\/([^?#]+)/);
      if (signMatch && signMatch[1] && !item.imagePath) {
        try {
          item.imagePath = decodeURIComponent(signMatch[1]);
        } catch {
          item.imagePath = signMatch[1];
        }
      }
      item.imageDataUrl = "";
    }
  };

  s.products.forEach((p) => {
    sanitizeStoredImageFields(p);
    if (p.category === "Warzywa i owoce") {
      p.category = isFruitName(p.name) ? "Owoce" : "Warzywa";
    } else if (!validCats.has(p.category)) {
      p.category = "Inne";
    }
    const sitsOnChemShelf =
      p.shelfId === "sec_spi_dom" ||
      mergedChemShelfIds.has(p.shelfId) ||
      p.zoneShelves?.spizarnia === "sec_spi_dom" ||
      mergedChemShelfIds.has(p.zoneShelves?.spizarnia);
    if (sitsOnChemShelf && !p.isPreparedMeal) {
      p.category = "Chemia";
      p.shelfId = "sec_spi_dom";
      if (!p.zoneShelves || typeof p.zoneShelves !== "object") p.zoneShelves = {};
      p.zoneShelves.spizarnia = "sec_spi_dom";
    }
    if (p.category === "Chemia") {
      p.mode = "quantity";
      if (!p.unit || p.unit === "status") p.unit = "szt.";
      p.shelfId = "sec_spi_dom";
      if (!p.zoneShelves || typeof p.zoneShelves !== "object") p.zoneShelves = {};
      p.zoneShelves.spizarnia = "sec_spi_dom";
      p.isOpened = false;
      delete p.packageAmount;
      delete p.packageUnit;
      delete p.carbsPerBase;
      delete p.carbsBasis;
      if (!p.chemZeroThresholdMigrated) {
        p.minThreshold = 0;
        p.chemZeroThresholdMigrated = true;
      }
    }
    if (typeof p.spiceGroup !== "string") p.spiceGroup = "";
    if (p.mode === "status") {
      if (!LOCATIONS.some((l) => l.id === p.location)) p.location = "kuchnia";
      if (!["ok", "low", "out"].includes(p.status)) p.status = "ok";
      p.pantrySpareCount = Math.max(0, Math.round(Number(p.pantrySpareCount) || 0));
    }
    if (p.mode === "quantity") {
      if (!p.stock || typeof p.stock !== "object") {
        p.stock = createEmptyStock();
      } else {
        LOCATIONS.forEach((loc) => {
          p.stock[loc.id] = Math.max(0, Number(p.stock[loc.id]) || 0);
        });
      }
      if (p.category === "Chemia") {
        const lazAmt = Number(p.stock?.lazienka) || 0;
        const spiAmt = Number(p.stock?.spizarnia) || 0;
        if (lazAmt > 0 && spiAmt <= 0) {
          p.homeLocation = "lazienka";
        } else if (spiAmt > 0) {
          p.homeLocation = "spizarnia";
        } else if (p.homeLocation !== "lazienka" && p.homeLocation !== "spizarnia") {
          p.homeLocation = "spizarnia";
        }
      } else if (p.unit === "szt." && !(Number(p.packageAmount) > 0) && !p.isPreparedMeal) {
        const guessedPkg = guessDefaultPackageSize(p.name, p.category);
        if (guessedPkg) {
          p.packageAmount = guessedPkg.amount;
          p.packageUnit = guessedPkg.unit;
        }
      }
      if (!Array.isArray(p.expiryEntries)) {
        p.expiryEntries = p.expiryDate ? [{ date: p.expiryDate, note: "", location: "" }] : [];
      } else {
        p.expiryEntries = p.expiryEntries
          .filter((e) => e && e.date)
          .sort((a, b) => a.date.localeCompare(b.date));
        p.expiryDate = p.expiryEntries[0]?.date || "";
      }
      if (p.isPreparedMeal) {
        p.isPreparedMeal = true;
        p.sourceRecipeId = p.sourceRecipeId || null;
        p.isKetoMeal = Boolean(p.isKetoMeal);
        p.mealCategory = p.mealCategory || "Obiady";
        if (p.macrosPerPortion && typeof p.macrosPerPortion === "object") {
          const toNumOrNull = (v) =>
            v !== null && v !== undefined && v !== "" && !Number.isNaN(Number(v)) ? Number(Number(v).toFixed(1)) : null;
          p.macrosPerPortion = {
            kcal: toNumOrNull(p.macrosPerPortion.kcal),
            protein: toNumOrNull(p.macrosPerPortion.protein),
            fat: toNumOrNull(p.macrosPerPortion.fat),
            netCarbs: toNumOrNull(p.macrosPerPortion.netCarbs)
          };
        } else {
          p.macrosPerPortion = null;
        }
      }
    }
  });

  if (!s.bathroomMedicineMigratedV1) {
    const alreadyHasNewLocs = s.products.some(
      (p) =>
        p.location === "lazienka" ||
        p.location === "apteczka" ||
        (Number(p.stock?.lazienka) || 0) > 0 ||
        (Number(p.stock?.apteczka) || 0) > 0
    );
    if (!alreadyHasNewLocs) {
      s.products.forEach((p) => {
        const dest = getDefaultLocationForCategory(p.category, p.name);
        if (dest !== "apteczka" && dest !== "lazienka") return;
        if (p.mode === "status") {
          if (!p.location || p.location === "spizarnia") {
            p.location = dest;
          }
        } else if (p.mode === "quantity" && p.stock) {
          const spizAmt = Number(p.stock.spizarnia) || 0;
          if (spizAmt > 0) {
            p.stock[dest] = Number(((Number(p.stock[dest]) || 0) + spizAmt).toFixed(3));
            p.stock.spizarnia = 0;
          }
          if (Array.isArray(p.expiryEntries)) {
            p.expiryEntries.forEach((e) => {
              if (e && (!e.location || e.location === "spizarnia")) {
                e.location = dest;
              }
            });
          }
        }
      });
      s.shoppingList.forEach((item) => {
        if (!item || typeof item !== "object") return;
        const dest = getDefaultLocationForCategory(item.category, item.name);
        if ((dest === "apteczka" || dest === "lazienka") && (!item.targetLocation || item.targetLocation === "spizarnia")) {
          item.targetLocation = dest;
        }
      });
    }
    s.bathroomMedicineMigratedV1 = true;
  }

  s.recipes.forEach((r) => {
    sanitizeStoredImageFields(r);
    if (!r.mealCategory) {
      r.mealCategory = guessRecipeMealCategory(r);
    }
    r.favorite = Boolean(r.favorite);
    r.lastCookedAt = r.lastCookedAt ? Number(r.lastCookedAt) : null;
    r.cookedCount = r.cookedCount ? Math.max(0, Number(r.cookedCount)) : 0;
    if (r.macrosPerPortion && typeof r.macrosPerPortion === "object") {
      const toNumOrNull = (v) =>
        v !== null && v !== undefined && v !== "" && !Number.isNaN(Number(v)) ? Number(Number(v).toFixed(1)) : null;
      r.macrosPerPortion = {
        kcal: toNumOrNull(r.macrosPerPortion.kcal),
        protein: toNumOrNull(r.macrosPerPortion.protein),
        fat: toNumOrNull(r.macrosPerPortion.fat),
        netCarbs: toNumOrNull(r.macrosPerPortion.netCarbs)
      };
    } else {
      r.macrosPerPortion = null;
    }
    if (!Array.isArray(r.ingredients)) r.ingredients = [];
    r.ingredients = r.ingredients
      .filter((ing) => ing && typeof ing === "object")
      .map((ing) => {
        const linked = ing.productId ? s.products.find((p) => p.id === ing.productId) : null;
        const matched = linked || (ing.name ? findMatchingProduct(s, ing.name) : null);
        const name = (ing.name && String(ing.name).trim()) || matched?.name || "";
        const isStatus = ing.mode === "status" || ing.unit === "status" || (!ing.unit && matched?.mode === "status");
        const mode = isStatus ? "status" : "quantity";
        const unit = isStatus ? "status" : ing.unit || matched?.unit || "g";
        const rawCat = ing.category || matched?.category || (name ? guessCategoryByName(s, name) : "Inne");
        const category = validCats.has(rawCat) ? rawCat : "Inne";
        const normalizedIng = {
          ...ing,
          productId: matched ? matched.id : ing.productId || null,
          name,
          mode,
          amount: isStatus ? 1 : Math.max(0.01, Number(ing.amount) || 1),
          unit,
          category
        };
        if (!isStatus) {
          const hasOwnCarbs =
            ing.carbsPerBase !== undefined &&
            ing.carbsPerBase !== null &&
            ing.carbsPerBase !== "" &&
            !Number.isNaN(Number(ing.carbsPerBase));
          if (hasOwnCarbs) {
            normalizedIng.carbsPerBase = Number(Number(ing.carbsPerBase).toFixed(1));
            normalizedIng.carbsBasis = ing.carbsBasis || getDefaultCarbsBasis(unit, 0, "ml");
          } else if (
            matched &&
            matched.carbsPerBase !== undefined &&
            matched.carbsPerBase !== null &&
            matched.carbsPerBase !== ""
          ) {
            normalizedIng.carbsPerBase = Number(Number(matched.carbsPerBase).toFixed(1));
            normalizedIng.carbsBasis =
              matched.carbsBasis || getDefaultCarbsBasis(matched.unit, matched.packageAmount, matched.packageUnit);
          }
        }
        return normalizedIng;
      });
  });

  s.shoppingList.forEach((item) => {
    sanitizeStoredImageFields(item);
    if (item.category) {
      if (item.category === "Warzywa i owoce") {
        item.category = isFruitName(item.name) ? "Owoce" : "Warzywa";
      } else if (!validCats.has(item.category)) {
        item.category = "Inne";
      }
    }
    if (!item.listId || !validListIds.has(item.listId)) {
      item.listId = fallbackListId;
    }
  });

  s.familyMembers.forEach((m) => {
    if (m.age === undefined) m.age = null;
    if (!m.diet) m.diet = "standard";
  });

  s.mealPlan.forEach((m) => {
    if (!m || typeof m !== "object") return;
    m.done = Boolean(m.done);
    if (m.draftRecipe && typeof m.draftRecipe !== "object") {
      delete m.draftRecipe;
    }
  });

  return s;
}

export function isUntouchedSeedState(s) {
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

export function getOrderedCategoriesByKeys(state, orderKeys) {
  const all = getAllCategories(state);
  if (!Array.isArray(orderKeys) || orderKeys.length === 0) return all;
  const byKey = new Map(all.map((c) => [c.key, c]));
  const ordered = [];
  const used = new Set();
  orderKeys.forEach((k) => {
    if (byKey.has(k) && !used.has(k)) {
      ordered.push(byKey.get(k));
      used.add(k);
    }
  });
  all.forEach((c) => {
    if (!used.has(c.key)) ordered.push(c);
  });
  return ordered;
}

export function isChildMember(m) {
  return m && m.age !== null && m.age !== undefined && m.age !== "" && Number(m.age) < 18;
}

export function getMemberPortionWeight(m) {
  if (!m || m.age === null || m.age === undefined || m.age === "") return 1;
  const age = Number(m.age);
  if (Number.isNaN(age)) return 1;
  if (age < 3) return 0.3;
  if (age <= 6) return 0.5;
  if (age <= 12) return 0.7;
  if (age < 18) return 0.9;
  return 1;
}

export function calculatePortionsForMembers(state, memberIds) {
  const members = (state?.familyMembers || []).filter((m) => memberIds.includes(m.id));
  if (members.length === 0) return 1;
  const raw = members.reduce((sum, m) => sum + getMemberPortionWeight(m), 0);
  return Math.max(1, Math.round(raw * 2) / 2);
}

export function getPreferredLocation(prod) {
  if (!prod) return "spizarnia";
  if (prod.mode === "status") return prod.location || "kuchnia";
  const bestLoc = LOCATIONS.reduce((best, loc) => {
    const val = Number(prod.stock?.[loc.id]) || 0;
    if (!best || val > best.val) return { id: loc.id, val };
    return best;
  }, null);
  if (bestLoc && bestLoc.val > 0) return bestLoc.id;
  if (prod.homeLocation && LOCATIONS.some((l) => l.id === prod.homeLocation)) {
    return prod.homeLocation;
  }
  return getDefaultLocationForCategory(prod.category, prod.name);
}

export function getTotalStock(product) {
  if (product.mode === "status") return 0;
  return LOCATIONS.reduce((sum, loc) => sum + (Number(product.stock?.[loc.id]) || 0), 0);
}

export function isStatusJarLow(product) {
  if (!product || product.mode !== "status") return false;
  return product.status === "low" || (product.status === "out" && product.explicitOut !== false);
}

export function isProductLow(product) {
  if (!product) return false;
  if (product.mode === "status") {
    if ((Number(product.pantrySpareCount) || 0) > 0) return false;
    return isStatusJarLow(product);
  }
  const min = Number(product.minThreshold) || 0;
  if (min <= 0) return false;
  const total = getTotalStock(product);
  return total <= min;
}

export function isProductOut(product) {
  if (!product) return false;
  if (product.mode === "status") {
    if ((Number(product.pantrySpareCount) || 0) > 0) return false;
    return product.status === "out" && product.explicitOut !== false;
  }
  const min = Number(product.minThreshold) || 0;
  return min > 0 && getTotalStock(product) <= 0;
}

export function findEmptyZeroStockProducts(state) {
  const products = Array.isArray(state?.products) ? state.products : [];
  return products.filter((p) => {
    if (!p) return false;
    if (p.category === "Chemia") return false;
    if (typeof p.spiceGroup !== "string") p.spiceGroup = "";
    if (p.mode === "status") {
      return p.status === "out" && !p.explicitOut;
    }
    const total = getTotalStock(p);
    const min = Number(p.minThreshold) || 0;
    return total <= 0 && min <= 0 && !p.isOpened;
  });
}

// Woda w przepisach (zimna, ciepła, wrzątek, gazowana, mineralna...) = woda z kranu/filtra.
// Nigdy nie łączy się z produktami w Spiżarni, nie jest odejmowana i nigdy nie jest brakiem.
// Wyjątki (osobne produkty): woda kokosowa, utleniona, toniczna, smakowa, różana itp.
export function isTapWaterIngredientName(name) {
  const n = normSimple(name);
  if (!n) return false;
  if (!/^woda(\s|$)/.test(n) && !/^(wrzatek|lod|kostki lodu)$/.test(n)) return false;
  if (/(kokos|utlen|fizjolog|toni|smakow|rozan|kwiat|pomaran|cytryn|brzoskw|migdal|ryzow|sojow|owsian|destylow|micelar)/.test(n)) return false;
  return true;
}

export function resolveRecipeIngredientProduct(state, ing) {
  if (!ing) return null;
  if (ing.name && isTapWaterIngredientName(ing.name)) return null;
  const products = Array.isArray(state?.products) ? state.products : [];
  if (ing.productId) {
    const exact = products.find((p) => p.id === ing.productId);
    if (exact) return exact;
  }
  if (ing.name) {
    return findMatchingProduct(state, ing.name);
  }
  return null;
}

export function getRecipeIngredientName(state, ing) {
  if (ing?.name && String(ing.name).trim()) return String(ing.name).trim();
  const prod = resolveRecipeIngredientProduct(state, ing);
  return prod?.name || "Składnik";
}

export function deductProductStockForCooking(prod, neededAmount, neededUnit) {
  if (!prod || prod.mode === "status") return;

  // 1. Priority deduction from opened package (🔓 Otwarte)
  if (prod.isOpened) {
    let effRem = null;
    let effUnit = null;
    if (prod.openedRemaining > 0 && prod.openedUnit) {
      if (
        prod.unit !== "szt." &&
        prod.openedUnit === "szt." &&
        !(prod.packageAmount > 0) &&
        Number(prod.openedRemaining) > 0 &&
        Number(prod.openedRemaining) < 1
      ) {
        const totalNow = getTotalStock(prod);
        effRem = totalNow > 0 ? Number((totalNow * Number(prod.openedRemaining)).toFixed(2)) : null;
        effUnit = prod.unit;
      } else {
        effRem = Number(prod.openedRemaining);
        effUnit = prod.openedUnit;
      }
    } else if (prod.openedFraction > 0) {
      if (prod.packageAmount > 0 && prod.packageUnit) {
        effRem = Number((prod.packageAmount * prod.openedFraction).toFixed(2));
        effUnit = prod.packageUnit;
      } else if (prod.unit !== "szt.") {
        const totalNow = getTotalStock(prod);
        effRem = totalNow > 0 ? Number((totalNow * prod.openedFraction).toFixed(2)) : null;
        effUnit = prod.unit;
      } else {
        effRem = Number(prod.openedFraction);
        effUnit = prod.unit;
      }
    }

    if (effRem !== null && effUnit) {
      const deductOpen = convertForProduct(neededAmount, neededUnit, effUnit, prod);
      if (deductOpen !== null) {
        const nextRem = Number((effRem - deductOpen).toFixed(2));
        if (nextRem <= 0.001) {
          prod.isOpened = false;
          delete prod.openedRemaining;
          delete prod.openedFraction;
          delete prod.openedUnit;
          delete prod.openedDate;
        } else {
          prod.openedRemaining = nextRem;
          prod.openedUnit = effUnit;
          if (prod.unit === "szt." && prod.packageAmount > 0 && prod.packageUnit) {
            const remInPkg = convertAmount(nextRem, effUnit, prod.packageUnit);
            if (remInPkg !== null) {
              prod.openedFraction = Number(Math.min(1, Math.max(0.01, remInPkg / prod.packageAmount)).toFixed(2));
            }
          }
        }
      }
    }
  }

  // 2. Deduct from location stocks (prefer locations with already-partial units first, then DEDUCT_ORDER)
  let toDeductInProdUnit = convertForProduct(neededAmount, neededUnit, prod.unit, prod);
  if (toDeductInProdUnit === null) return;

  const orderedLocs = [...DEDUCT_ORDER].sort((a, b) => {
    const va = Number(prod.stock?.[a]) || 0;
    const vb = Number(prod.stock?.[b]) || 0;
    const fa = va > 0 && !Number.isInteger(va) ? 1 : 0;
    const fb = vb > 0 && !Number.isInteger(vb) ? 1 : 0;
    return fb - fa;
  });

  for (const locId of orderedLocs) {
    if (toDeductInProdUnit <= 0) break;
    const avail = Number(prod.stock?.[locId]) || 0;
    if (avail <= 0) continue;
    const take = Math.min(avail, toDeductInProdUnit);
    prod.stock[locId] = Number((avail - take).toFixed(2));
    toDeductInProdUnit = Number((toDeductInProdUnit - take).toFixed(2));
  }

  if (getTotalStock(prod) <= 0) {
    prod.isOpened = false;
    delete prod.openedRemaining;
    delete prod.openedFraction;
    delete prod.openedUnit;
    delete prod.openedDate;
  }
}

export function formatPreparedPortionWord(n) {
  const num = Number(n) || 0;
  if (!Number.isInteger(num)) return "porcji";
  const abs = Math.abs(num);
  if (abs === 1) return "porcja";
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "porcje";
  return "porcji";
}

export function formatStockValue(val, prod) {
  const base = formatDisplayQuantity(val, prod?.unit || "szt.");
  if (prod?.isPreparedMeal && prod?.unit === "szt.") {
    return `${base} (${formatNum(val)} ${formatPreparedPortionWord(val)})`;
  }
  if (prod?.unit === "szt." && prod?.packageAmount > 0 && prod?.packageUnit && !Number.isInteger(val) && val > 0) {
    const approx = Math.round(val * prod.packageAmount);
    return `${base} (~${approx} ${prod.packageUnit})`;
  }
  return base;
}

export function getProductExpiryEntries(prod) {
  if (!prod || prod.mode === "status") return [];
  if (Array.isArray(prod.expiryEntries) && prod.expiryEntries.length > 0) {
    return prod.expiryEntries
      .filter((e) => e && e.date)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  if (prod.expiryDate) {
    return [{ date: prod.expiryDate, note: "", location: "" }];
  }
  return [];
}

export function getExpiryStatus(prod) {
  const entries = getProductExpiryEntries(prod);
  if (entries.length === 0) return null;
  const nearest = entries[0].date;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${nearest}T00:00:00`);
  const diffDays = Math.round((exp - today) / 86400000);
  const extra = entries.length > 1 ? ` (+${entries.length - 1})` : "";
  const isMedicine =
    prod.category === "Apteczka" ||
    prod.location === "apteczka" ||
    (Number(prod.stock?.apteczka) || 0) > 0;
  const urgentThresholdDays = isMedicine ? 30 : 3;
  if (diffDays < 0) return { cls: "danger", label: `⏰ Przeterminowane${extra}`, urgent: true, entries };
  if (diffDays === 0) return { cls: "warn", label: `⏰ Ważne do dziś${extra}`, urgent: true, entries };
  if (diffDays <= urgentThresholdDays) return { cls: "warn", label: `⏰ Ważne ${diffDays} dn.${extra}`, urgent: true, entries };
  return { cls: "ok", label: `📅 Do ${nearest}${extra}`, urgent: false, entries };
}

export function formatLocationBreakdown(product) {
  if (product.mode === "status") {
    const loc = LOCATIONS.find((l) => l.id === product.location);
    const spare = Math.max(0, Math.round(Number(product.pantrySpareCount) || 0));
    const base = `${STATUS_META[product.status].label} (${loc ? loc.label : "Kuchnia"})`;
    return spare > 0 ? `${base} + 📦 Zapas w Spiżarni: ${spare} op.` : base;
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

export function calculateIngredientCarbsFromMeta(meta, amount, unit, prodForConversion = null) {
  if (!meta) return null;
  if (meta.mode === "status" || unit === "status") return 0;
  if (meta.carbsPerBase === null || meta.carbsPerBase === undefined || meta.carbsPerBase === "") return null;
  const carbsVal = Number(meta.carbsPerBase);
  if (Number.isNaN(carbsVal) || carbsVal < 0) return null;

  const refProd = prodForConversion || meta;
  const basis =
    meta.carbsBasis || getDefaultCarbsBasis(refProd.unit || unit, refProd.packageAmount, refProd.packageUnit);
  if (basis === "100g") {
    const grams = convertForProduct(amount, unit, "g", refProd);
    return grams !== null ? Number(((grams / 100) * carbsVal).toFixed(1)) : null;
  }
  if (basis === "100ml") {
    const ml = convertForProduct(amount, unit, "ml", refProd);
    return ml !== null ? Number(((ml / 100) * carbsVal).toFixed(1)) : null;
  }
  if (basis === "1szt") {
    const pcs = convertForProduct(amount, unit, "szt.", refProd);
    return pcs !== null ? Number((pcs * carbsVal).toFixed(1)) : null;
  }
  return null;
}

export function calculateIngredientCarbs(prod, amount, unit) {
  return calculateIngredientCarbsFromMeta(prod, amount, unit, prod);
}

export function calculateRecipeCarbs(state, recipe, targetPortions = null) {
  const basePortions = recipe.portions || 1;
  const portions = targetPortions || basePortions;
  const scale = portions / basePortions;
  let totalCarbs = 0;
  let hasAny = false;
  const missingProds = [];
  const missingIngNames = [];
  const perIngredient = [];

  (recipe.ingredients || []).forEach((ing) => {
    const prod = resolveRecipeIngredientProduct(state, ing);
    const isStatus = ing.mode === "status" || ing.unit === "status" || prod?.mode === "status";
    if (isStatus) {
      perIngredient.push(null);
      return;
    }
    const scaledAmount = Number(((ing.amount || 1) * scale).toFixed(2));
    let c = prod ? calculateIngredientCarbs(prod, scaledAmount, ing.unit) : null;
    if (c === null && ing.carbsPerBase !== undefined && ing.carbsPerBase !== null && ing.carbsPerBase !== "") {
      c = calculateIngredientCarbsFromMeta(ing, scaledAmount, ing.unit, prod);
    }
    perIngredient.push(c);
    if (c === null) {
      if (prod) {
        if (!missingProds.some((p) => p.id === prod.id)) missingProds.push(prod);
      } else {
        const iName = getRecipeIngredientName(state, ing);
        if (iName && !missingIngNames.includes(iName)) missingIngNames.push(iName);
      }
    } else {
      hasAny = true;
      totalCarbs += c;
    }
  });

  if (!hasAny && recipe.macrosPerPortion?.netCarbs !== null && recipe.macrosPerPortion?.netCarbs !== undefined) {
    hasAny = true;
    const perPortionFallback = Number(recipe.macrosPerPortion.netCarbs);
    return {
      totalCarbs: Number((perPortionFallback * portions).toFixed(1)),
      perPortion: perPortionFallback,
      portions,
      hasAny,
      missingProds,
      missingIngNames,
      perIngredient
    };
  }

  totalCarbs = Number(totalCarbs.toFixed(1));
  const perPortion = Number((totalCarbs / portions).toFixed(1));
  return { totalCarbs, perPortion, portions, hasAny, missingProds, missingIngNames, perIngredient };
}

export function evaluateRecipe(state, recipe, targetPortions = null) {
  const basePortions = recipe.portions || 1;
  const scale = targetPortions ? targetPortions / basePortions : 1;

  const details = (recipe.ingredients || []).map((ing) => {
    const isStatusIng = ing.mode === "status" || ing.unit === "status";
    const scaledAmount = isStatusIng ? 1 : Number(((ing.amount || 1) * scale).toFixed(2));
    const prod = resolveRecipeIngredientProduct(state, ing);
    const displayName = getRecipeIngredientName(state, ing);

    if (!prod) {
      if (isTapWaterIngredientName(displayName)) {
        return {
          ing,
          displayName,
          scaledAmount,
          prod: null,
          isStaple: true,
          isTapWater: true,
          status: "ok",
          missingAmount: 0,
          missingUnit: ing.unit || "ml",
          haveText: ""
        };
      }
      if (isPantryStapleName(state, displayName)) {
        return {
          ing,
          displayName,
          scaledAmount,
          prod: null,
          isStaple: true,
          status: "ok",
          missingAmount: 0,
          missingUnit: isStatusIng ? "status" : ing.unit || "g",
          haveText: "🧂 Baza kuchenna (zakładam, że masz)"
        };
      }
      return {
        ing,
        displayName,
        scaledAmount,
        prod: null,
        status: "out",
        missingAmount: isStatusIng ? 1 : scaledAmount,
        missingUnit: isStatusIng ? "status" : ing.unit || "szt.",
        haveText: isStatusIng ? "Brak w Spiżarni — przyprawa do kupienia" : `Brak w domu — dokupić ${formatNum(scaledAmount)} ${ing.unit || "szt."}`
      };
    }

    if (prod.mode === "status") {
      const isStaple = isPantryStapleName(state, prod.name);
      if (prod.status === "out" && isStaple && !prod.explicitOut) {
        return {
          ing,
          displayName: prod.name,
          scaledAmount: 1,
          prod,
          isStaple: true,
          status: "ok",
          missingAmount: 0,
          missingUnit: "status",
          haveText: "🧂 Baza kuchenna (zakładam, że masz)"
        };
      }
      const spare = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0));
      if (prod.status === "out" && spare > 0) {
        return {
          ing,
          displayName: prod.name,
          scaledAmount: 1,
          prod,
          status: "warn",
          missingAmount: 0,
          missingUnit: "status",
          haveText: `🧂 Pusty pojemnik w Kuchni · 📦 Masz ${spare} op. zapasu w Spiżarni`
        };
      }
      const st = prod.status === "ok" ? "ok" : prod.status === "low" ? "warn" : "out";
      return {
        ing,
        displayName: prod.name,
        scaledAmount: 1,
        prod,
        status: st,
        missingAmount: prod.status === "out" ? 1 : 0,
        missingUnit: "status",
        haveText: formatLocationBreakdown(prod)
      };
    }

    const totalInProdUnit = getTotalStock(prod);
    if (totalInProdUnit <= 0 && isPantryStapleName(state, prod.name) && !prod.explicitOut) {
      return {
        ing,
        displayName: prod.name,
        scaledAmount,
        prod,
        isStaple: true,
        status: "ok",
        missingAmount: 0,
        missingUnit: ing.unit,
        haveText: "🧂 Baza kuchenna (zakładam, że masz)"
      };
    }
    if (isStatusIng) {
      return {
        ing,
        displayName: prod.name,
        scaledAmount: 1,
        prod,
        status: totalInProdUnit > 0 ? "ok" : "out",
        missingAmount: totalInProdUnit > 0 ? 0 : 1,
        missingUnit: prod.unit || "szt.",
        haveText: totalInProdUnit > 0 ? formatLocationBreakdown(prod) : "Brak w domu"
      };
    }
    const convertedTotal = convertForProduct(totalInProdUnit, prod.unit, ing.unit, prod);
    if (convertedTotal === null) {
      return {
        ing,
        displayName: prod.name,
        scaledAmount,
        prod,
        status: totalInProdUnit > 0 ? "warn" : "out",
        missingAmount: scaledAmount,
        missingUnit: ing.unit,
        haveText:
          totalInProdUnit > 0
            ? `Inna jednostka w domu (${formatNum(totalInProdUnit)} ${prod.unit})`
            : `Brak w domu — brakuje ${formatNum(scaledAmount)} ${ing.unit}`
      };
    }
    const diff = scaledAmount - convertedTotal;
    if (diff <= 0.0001) {
      const openHint = prod.isOpened ? " · 🔓 otwarte" : "";
      return {
        ing,
        displayName: prod.name,
        scaledAmount,
        prod,
        status: "ok",
        missingAmount: 0,
        missingUnit: ing.unit,
        haveText: `${formatLocationBreakdown(prod)} (łącznie ${formatNum(totalInProdUnit)} ${prod.unit}${openHint})`
      };
    }
    return {
      ing,
      displayName: prod.name,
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

export function doesRecipeMatchAudience(state, r, audienceKey) {
  if (!audienceKey || audienceKey === "all") return true;
  const isKetoRec = Array.isArray(r.tags) && r.tags.includes("keto");
  if (audienceKey === "diet_standard") {
    return !isKetoRec;
  }
  if (audienceKey === "diet_keto" || audienceKey === "diet_shared") {
    return isKetoRec;
  }
  const member = (state?.familyMembers || []).find((m) => m.id === audienceKey);
  if (!member) return true;
  if (!isChildMember(member) && member.diet === "keto") {
    return isKetoRec;
  }
  return true;
}

export function getMealPlanItemDateStr(item) {
  if (item.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(item.dateStr)) return item.dateStr;
  const day = String(item.day || "").trim();
  if (day === "Dziś") return getDateStrWithOffset(0);
  if (day === "Jutro") return getDateStrWithOffset(1);
  const curWeek = getWeekDays(0);
  const found = curWeek.find((d) => d.fullName === day);
  return found ? found.dateStr : getDateStrWithOffset(0);
}

export function evaluateMealPlan(state, items = null) {
  const list = Array.isArray(items) ? items : state?.mealPlan || [];
  const recipes = state?.recipes || [];

  const totalsByProd = new Map();
  const statusOutProds = new Map();
  const unlinkedTotals = new Map(); // normKey -> { name, category, unit, amount, isStatus }

  list.forEach((item) => {
    if (!item || item.done) return;
    const rec = item.recipeId
      ? recipes.find((r) => r.id === item.recipeId)
      : item.draftRecipe && Array.isArray(item.draftRecipe.ingredients)
        ? item.draftRecipe
        : null;
    if (!rec) return;
    (rec.ingredients || []).forEach((ing) => {
      const prod = resolveRecipeIngredientProduct(state, ing);
      const dispName = getRecipeIngredientName(state, ing);
      if (!prod) {
        if (isTapWaterIngredientName(dispName) || isPantryStapleName(state, dispName)) return;
        const isStatus = ing.mode === "status" || ing.unit === "status";
        const key = `${normSimple(dispName)}::${isStatus ? "status" : ing.unit || "szt."}`;
        const prev = unlinkedTotals.get(key);
        const addAmt = isStatus ? 1 : Number(ing.amount) || 1;
        if (prev) {
          if (!isStatus) prev.amount = Number((prev.amount + addAmt).toFixed(2));
        } else {
          unlinkedTotals.set(key, {
            name: dispName,
            category: ing.category || guessCategoryByName(state, dispName),
            unit: isStatus ? "status" : ing.unit || "szt.",
            amount: isStatus ? null : addAmt,
            isStatus
          });
        }
        return;
      }
      if (prod.mode === "status") {
        const spare = Math.max(0, Math.round(Number(prod.pantrySpareCount) || 0));
        if (prod.status === "out" && spare === 0 && !(isPantryStapleName(state, prod.name) && !prod.explicitOut)) {
          statusOutProds.set(prod.id, prod);
        }
        return;
      }
      if (getTotalStock(prod) <= 0 && isPantryStapleName(state, prod.name) && !prod.explicitOut) return;
      const amtInProdUnit = convertForProduct(ing.amount || 1, ing.unit, prod.unit, prod);
      if (amtInProdUnit === null) return;
      totalsByProd.set(prod.id, {
        prod,
        needed: (totalsByProd.get(prod.id)?.needed || 0) + amtInProdUnit
      });
    });
  });

  const missing = [];
  totalsByProd.forEach(({ prod, needed }) => {
    const have = getTotalStock(prod);
    const diff = needed - have;
    if (diff > 0.0001) {
      const buyAmount = prod.unit === "szt." ? Math.ceil(diff) : Number(diff.toFixed(2));
      missing.push({ prod, name: prod.name, category: prod.category, amount: buyAmount, unit: prod.unit });
    }
  });
  statusOutProds.forEach((prod) => {
    missing.push({ prod, name: prod.name, category: prod.category, amount: null, unit: "status" });
  });
  unlinkedTotals.forEach((u) => {
    missing.push({ prod: null, name: u.name, category: u.category, amount: u.amount, unit: u.unit });
  });

  return missing;
}

export function getRecipeRulesSummaryText(state) {
  const r = state?.recipeRules || { presets: [], dislikes: "", customRules: "" };
  const eq = getKitchenEquipment(state);
  const lines = [];
  if (eq.length > 0) {
    lines.push(`- Dostępny sprzęt w kuchni: ${eq.map((e) => e.name).join(", ")}`);
  }
  if (Array.isArray(r.presets) && r.presets.length > 0) {
    lines.push(`- Preferencje i styl gotowania: ${r.presets.join("; ")}`);
  }
  if (r.dislikes && r.dislikes.trim()) {
    lines.push(`- UNIKAJ / ALERGIE / NIE LUBIMY: ${r.dislikes.trim()}`);
  }
  if (r.customRules && r.customRules.trim()) {
    lines.push(`- Własne zasady domu: ${r.customRules.trim()}`);
  }
  return lines.length > 0
    ? lines.join("\n")
    : "- brak dodatkowych reguł (stosuj standard: konkretne miary g/ml/szt., krótkie numerowane kroki)";
}

// ============================================================================
// Pakiet 1: #5 Gotowe porcje po ugotowaniu, #11 Otwórz 1 szt. do Lodówki, #7 Rozmrażanie
// ============================================================================

export function storePreparedMealPortions(
  state,
  recipe,
  { portions = 2, location = "lodowka", expiryDate = "" } = {}
) {
  const destLoc = location === "zamrazarka" ? "zamrazarka" : "lodowka";
  const count = Math.max(0.5, Number(Number(portions).toFixed(2)) || 1);
  const defaultOffset = destLoc === "zamrazarka" ? 60 : 3;
  const effExpiry =
    expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(expiryDate) ? expiryDate : getDateStrWithOffset(defaultOffset);

  const carbsInfo = calculateRecipeCarbs(state, recipe);
  const perPortionCarbs = carbsInfo.hasAny
    ? carbsInfo.perPortion
    : recipe.macrosPerPortion?.netCarbs !== null && recipe.macrosPerPortion?.netCarbs !== undefined
    ? Number(recipe.macrosPerPortion.netCarbs)
    : null;

  const isKetoMeal = Boolean(Array.isArray(recipe.tags) && recipe.tags.includes("keto"));
  const mealCategory = recipe.mealCategory || guessRecipeMealCategory(recipe);
  const macrosPerPortion = recipe.macrosPerPortion
    ? {
        kcal: recipe.macrosPerPortion.kcal ?? null,
        protein: recipe.macrosPerPortion.protein ?? null,
        fat: recipe.macrosPerPortion.fat ?? null,
        netCarbs:
          recipe.macrosPerPortion.netCarbs !== null && recipe.macrosPerPortion.netCarbs !== undefined
            ? recipe.macrosPerPortion.netCarbs
            : perPortionCarbs
      }
    : perPortionCarbs !== null
    ? { kcal: null, protein: null, fat: null, netCarbs: perPortionCarbs }
    : null;

  const recNorm = normSimple(recipe.name);
  let prod = (state.products || []).find(
    (p) =>
      p &&
      p.isPreparedMeal &&
      p.mode === "quantity" &&
      ((recipe.id && p.sourceRecipeId === recipe.id) || normSimple(p.name) === recNorm)
  );

  const noteLabel =
    destLoc === "zamrazarka"
      ? `Zamrożone (${getDateStrWithOffset(0)})`
      : `Ugotowane (${getDateStrWithOffset(0)})`;

  let isNew = false;
  if (!prod) {
    isNew = true;
    prod = {
      id: uid("p_meal"),
      name: recipe.name,
      category: destLoc === "zamrazarka" ? "Mrożonki" : "Inne",
      mode: "quantity",
      unit: "szt.",
      minThreshold: 0,
      stock: createEmptyStock(),
      zoneShelves: {
        lodowka: "sec_lod_gotowe",
        zamrazarka: "sec_zam_gotowe"
      },
      shelfId: destLoc === "zamrazarka" ? "sec_zam_gotowe" : "sec_lod_gotowe",
      isPreparedMeal: true,
      sourceRecipeId: recipe.id || null,
      mealCategory,
      isKetoMeal,
      macrosPerPortion,
      carbsPerBase: perPortionCarbs !== null ? Number(Number(perPortionCarbs).toFixed(1)) : null,
      carbsBasis: "1szt",
      expiryEntries: [{ date: effExpiry, note: noteLabel, location: destLoc }],
      expiryDate: effExpiry
    };
    prod.stock[destLoc] = count;
    state.products.unshift(prod);
  } else {
    if (!prod.stock || typeof prod.stock !== "object") {
      prod.stock = createEmptyStock();
    }
    prod.stock[destLoc] = Number(((Number(prod.stock[destLoc]) || 0) + count).toFixed(2));
    prod.isPreparedMeal = true;
    if (recipe.id) prod.sourceRecipeId = recipe.id;
    prod.mealCategory = mealCategory;
    prod.isKetoMeal = isKetoMeal;
    if (macrosPerPortion) prod.macrosPerPortion = macrosPerPortion;
    if (perPortionCarbs !== null) {
      prod.carbsPerBase = Number(Number(perPortionCarbs).toFixed(1));
      prod.carbsBasis = "1szt";
    }
    if (!prod.zoneShelves || typeof prod.zoneShelves !== "object") prod.zoneShelves = {};
    prod.zoneShelves.lodowka = prod.zoneShelves.lodowka || "sec_lod_gotowe";
    prod.zoneShelves.zamrazarka = prod.zoneShelves.zamrazarka || "sec_zam_gotowe";
    if (!Array.isArray(prod.expiryEntries)) prod.expiryEntries = [];
    const existingEntry = prod.expiryEntries.find((e) => e.date === effExpiry && e.location === destLoc);
    if (!existingEntry) {
      prod.expiryEntries.push({ date: effExpiry, note: noteLabel, location: destLoc });
    }
    prod.expiryEntries = prod.expiryEntries
      .filter((e) => e && e.date)
      .sort((a, b) => a.date.localeCompare(b.date));
    prod.expiryDate = prod.expiryEntries[0]?.date || "";
  }

  return { product: prod, isNew, destLoc, portions: count, expiryDate: effExpiry };
}

export function doesPreparedMealFitSlot(prod, slotId) {
  const cat = prod?.mealCategory || "Obiady";
  if (cat === "Sosy i dodatki") return false;
  if (slotId === "sniadanie") return cat === "Śniadania";
  if (slotId === "obiad") return cat === "Obiady" || cat === "Zupy" || cat === "Inne" || cat.startsWith("Lunchbox");
  if (slotId === "kolacja") return cat === "Kolacje" || cat === "Zupy" || cat === "Śniadania" || cat.startsWith("Lunchbox");
  if (slotId === "przekaska") return cat === "Przekąski" || cat === "Desery i wypieki" || cat.startsWith("Lunchbox");
  return true;
}

export function doesPreparedMealMatchAudience(state, prod, audienceKey) {
  if (!audienceKey || audienceKey === "all") return true;
  const isKeto = Boolean(prod?.isKetoMeal);
  if (audienceKey === "diet_standard") return !isKeto;
  if (audienceKey === "diet_keto" || audienceKey === "diet_shared") return isKeto;
  const member = (state?.familyMembers || []).find((m) => m.id === audienceKey);
  if (!member) return true;
  if (!isChildMember(member) && member.diet === "keto") return isKeto;
  return true;
}

export function isCookedFridgeProduct(prod) {
  if (!prod || prod.mode !== "quantity") return false;
  const fridgeStock = Number(prod.stock?.lodowka) || 0;
  if (fridgeStock <= 0) return false;
  if (prod.isPreparedMeal) return true;
  const fridgeShelf = prod.zoneShelves?.lodowka || prod.shelfId || "";
  return fridgeShelf === "sec_lod_gotowe";
}

export function getCookedFridgeItemsForDecide(state) {
  return (state?.products || [])
    .filter((p) => isCookedFridgeProduct(p))
    .sort((a, b) => {
      const aExp = a.expiryDate || "9999-12-31";
      const bExp = b.expiryDate || "9999-12-31";
      return aExp.localeCompare(bExp);
    });
}

export function getAvailablePreparedMealsForDecide(state, slotId, audienceKey) {
  const all = (state?.products || []).filter(
    (p) => p && p.isPreparedMeal && p.mode === "quantity" && getTotalStock(p) > 0
  );
  const matching = all.filter(
    (p) => doesPreparedMealFitSlot(p, slotId) && doesPreparedMealMatchAudience(state, p, audienceKey)
  );
  return matching.sort((a, b) => {
    const aFridge = (Number(a.stock?.lodowka) || 0) > 0 ? 1 : 0;
    const bFridge = (Number(b.stock?.lodowka) || 0) > 0 ? 1 : 0;
    if (bFridge !== aFridge) return bFridge - aFridge;
    const aExp = a.expiryDate || "9999-12-31";
    const bExp = b.expiryDate || "9999-12-31";
    return aExp.localeCompare(bExp);
  });
}

export function getOnePackageInProductUnit(prod) {
  if (!prod || prod.mode !== "quantity") return null;
  if (prod.unit === "szt.") return 1;
  if (prod.packageAmount > 0 && prod.packageUnit) {
    const converted = convertAmount(Number(prod.packageAmount), prod.packageUnit, prod.unit);
    if (converted !== null && converted > 0) return Number(converted.toFixed(3));
  }
  return null;
}

export function canOpenOneFromPantryToFridge(state, prod) {
  if (!prod || prod.mode !== "quantity" || prod.isPreparedMeal) return false;
  if (
    prod.category === "Chemia" ||
    prod.category === "Apteczka" ||
    prod.shelfId === "sec_spi_dom" ||
    prod.zoneShelves?.spizarnia === "sec_spi_dom"
  ) {
    return false;
  }
  if (!isCategoryIncludedInRecipes(state, prod.category)) return false;
  const spizStock = Number(prod.stock?.spizarnia) || 0;
  if (spizStock <= 0) return false;
  const onePkg = getOnePackageInProductUnit(prod);
  if (onePkg === null || onePkg <= 0) return false;
  return spizStock >= onePkg - 0.0001;
}

export function openOneFromPantryToFridge(prod) {
  const onePkg = getOnePackageInProductUnit(prod);
  if (!onePkg || !prod || prod.mode !== "quantity") return null;
  const spizStock = Number(prod.stock?.spizarnia) || 0;
  if (spizStock < onePkg - 0.0001) return null;

  if (!prod.stock || typeof prod.stock !== "object") {
    prod.stock = createEmptyStock();
  }
  prod.stock.spizarnia = Math.max(0, Number((spizStock - onePkg).toFixed(3)));
  prod.stock.lodowka = Number(((Number(prod.stock.lodowka) || 0) + onePkg).toFixed(3));

  prod.isOpened = true;
  prod.openedDate = getDateStrWithOffset(0);
  prod.openedFraction = 1;
  if (prod.packageAmount > 0 && prod.packageUnit) {
    prod.openedRemaining = Number(prod.packageAmount);
    prod.openedUnit = prod.packageUnit;
  } else {
    prod.openedRemaining = onePkg;
    prod.openedUnit = prod.unit;
  }

  if (Array.isArray(prod.expiryEntries) && prod.expiryEntries.length > 0) {
    if (prod.stock.spizarnia <= 0) {
      prod.expiryEntries.forEach((e) => {
        if (e && e.location === "spizarnia") e.location = "lodowka";
      });
    } else {
      const spizEntry = prod.expiryEntries.find((e) => e && e.location === "spizarnia");
      if (spizEntry) spizEntry.location = "lodowka";
    }
  }

  return { movedAmount: onePkg, unit: prod.unit };
}

export function transferFrozenToFridge(prod, amount) {
  if (!prod || prod.mode !== "quantity") return 0;
  const frozenAvail = Number(prod.stock?.zamrazarka) || 0;
  if (frozenAvail <= 0) return 0;
  const hasExplicitAmount = amount !== undefined && amount !== null && amount !== "";
  const want = hasExplicitAmount ? Number(amount) : frozenAvail;
  if (!Number.isFinite(want) || want <= 0) return 0;
  const actual = Math.min(frozenAvail, Number(want.toFixed(3)));
  if (actual <= 0) return 0;

  prod.stock.zamrazarka = Math.max(0, Number((frozenAvail - actual).toFixed(3)));
  prod.stock.lodowka = Number(((Number(prod.stock?.lodowka) || 0) + actual).toFixed(3));

  const fridgeCapDate = getDateStrWithOffset(3);
  if (Array.isArray(prod.expiryEntries) && prod.expiryEntries.length > 0) {
    if (prod.stock.zamrazarka <= 0) {
      prod.expiryEntries.forEach((e) => {
        if (e && e.location === "zamrazarka") {
          e.location = "lodowka";
          if (!e.date || e.date > fridgeCapDate) e.date = fridgeCapDate;
          if (prod.isPreparedMeal || /zamro/i.test(String(e.note || ""))) {
            e.note = prod.isPreparedMeal ? "Rozmrożone porcje" : "Rozmrożone";
          }
        }
      });
    } else {
      const frozenDates = prod.expiryEntries
        .filter((e) => e && e.location === "zamrazarka" && e.date)
        .map((e) => e.date)
        .sort();
      const thawedDate = frozenDates[0] && frozenDates[0] < fridgeCapDate ? frozenDates[0] : fridgeCapDate;
      const hasFridgeEarlier = prod.expiryEntries.some(
        (e) => e && e.location === "lodowka" && e.date && e.date <= thawedDate
      );
      if (!hasFridgeEarlier) {
        prod.expiryEntries.push({
          date: thawedDate,
          note: prod.isPreparedMeal ? "Rozmrożone porcje" : "Rozmrożone",
          location: "lodowka"
        });
      }
    }
    prod.expiryEntries.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    prod.expiryDate = prod.expiryEntries[0]?.date || "";
  } else if (prod.isPreparedMeal) {
    prod.expiryEntries = [{ date: fridgeCapDate, note: "Rozmrożone porcje", location: "lodowka" }];
    prod.expiryDate = fridgeCapDate;
  }
  return actual;
}

export function getDefrostReminders(state) {
  const plan = Array.isArray(state?.mealPlan) ? state.mealPlan : [];
  if (plan.length === 0) return [];

  const todayStr = getDateStrWithOffset(0);
  const tomorrowStr = getDateStrWithOffset(1);
  const slotOrder = { sniadanie: 0, obiad: 1, przekaska: 2, kolacja: 3 };

  const targetItems = plan
    .map((item) => ({ item, dateStr: getMealPlanItemDateStr(item) }))
    .filter(({ item, dateStr }) => !item?.done && (dateStr === todayStr || dateStr === tomorrowStr))
    .sort((a, b) => {
      if (a.dateStr !== b.dateStr) return a.dateStr.localeCompare(b.dateStr);
      return (slotOrder[a.item.slot || "obiad"] ?? 1) - (slotOrder[b.item.slot || "obiad"] ?? 1);
    });

  if (targetItems.length === 0) return [];

  const nonFrozenPool = new Map();
  const frozenPool = new Map();
  (state?.products || []).forEach((p) => {
    if (!p || p.mode !== "quantity") return;
    const nonFrozen =
      (Number(p.stock?.lodowka) || 0) + (Number(p.stock?.kuchnia) || 0) + (Number(p.stock?.spizarnia) || 0);
    const frozen = Number(p.stock?.zamrazarka) || 0;
    nonFrozenPool.set(p.id, nonFrozen);
    frozenPool.set(p.id, frozen);
  });

  const preparedMeals = (state?.products || []).filter(
    (p) => p && p.isPreparedMeal && p.mode === "quantity" && getTotalStock(p) > 0
  );

  const byProd = new Map();

  const shouldSkipDefrost = (prod, planItem) => {
    if (!prod || prod.mode !== "quantity") return true;
    if (prod.category === "Słodycze") return true;
    if (/\blody\b|\bsorbet\b/.test(normSimple(prod.name))) return true;
    if (Array.isArray(planItem.defrostDismissedIds) && planItem.defrostDismissedIds.includes(prod.id)) return true;
    return false;
  };

  const addThawRequirement = (prod, needInProdUnit, planItem, dateStr, mealTitle) => {
    if (shouldSkipDefrost(prod, planItem)) return;
    const availOutside = nonFrozenPool.get(prod.id) || 0;
    const useOutside = Math.min(availOutside, needInProdUnit);
    nonFrozenPool.set(prod.id, Math.max(0, Number((availOutside - useOutside).toFixed(3))));
    const remainingNeed = Number((needInProdUnit - useOutside).toFixed(3));
    if (remainingNeed <= 0.0001) return;

    const availFrozen = frozenPool.get(prod.id) || 0;
    if (availFrozen <= 0.0001) return;
    const takeFrozen = Math.min(availFrozen, remainingNeed);
    frozenPool.set(prod.id, Math.max(0, Number((availFrozen - takeFrozen).toFixed(3))));

    const isToday = dateStr === todayStr;
    const recEntry = byProd.get(prod.id) || {
      prod,
      productId: prod.id,
      rawAmount: 0,
      unit: prod.unit,
      hasToday: false,
      hasTomorrow: false,
      planIds: [],
      meals: []
    };
    recEntry.rawAmount = Number((recEntry.rawAmount + takeFrozen).toFixed(3));
    if (isToday) recEntry.hasToday = true;
    else recEntry.hasTomorrow = true;
    if (!recEntry.planIds.includes(planItem.id)) recEntry.planIds.push(planItem.id);
    recEntry.meals.push({
      planId: planItem.id,
      title: mealTitle,
      isToday,
      dayLabel: isToday ? "dziś" : "jutro",
      slot: planItem.slot || "obiad"
    });
    byProd.set(prod.id, recEntry);
  };

  targetItems.forEach(({ item, dateStr }) => {
    const rec = item.recipeId
      ? (state?.recipes || []).find((r) => r.id === item.recipeId)
      : item.draftRecipe && Array.isArray(item.draftRecipe.ingredients)
        ? item.draftRecipe
        : null;
    const mealTitle = rec?.name || item.customTitle || "Posiłek";

    // Check if an already-prepared frozen meal covers this planned item
    const matchingPrepared = preparedMeals.find((pm) => {
      if (rec && pm.sourceRecipeId === rec.id) return true;
      if (rec && normSimple(pm.name) === normSimple(rec.name)) return true;
      if (!rec && item.customTitle && normSimple(pm.name) === normSimple(item.customTitle)) return true;
      return false;
    });

    if (matchingPrepared) {
      const outsideReady = nonFrozenPool.get(matchingPrepared.id) || 0;
      const frozenReady = frozenPool.get(matchingPrepared.id) || 0;
      if (outsideReady >= 1) {
        nonFrozenPool.set(matchingPrepared.id, outsideReady - 1);
        return;
      }
      if (frozenReady > 0) {
        addThawRequirement(matchingPrepared, 1, item, dateStr, mealTitle);
        return;
      }
    }

    if (!rec) return;
    (rec.ingredients || []).forEach((ing) => {
      if (ing.mode === "status" || ing.unit === "status") return;
      const prod = resolveRecipeIngredientProduct(state, ing);
      if (!prod || prod.mode !== "quantity") return;
      const amtInProd = convertForProduct(ing.amount || 1, ing.unit, prod.unit, prod);
      if (amtInProd === null || amtInProd <= 0) return;
      addThawRequirement(prod, amtInProd, item, dateStr, mealTitle);
    });
  });

  return Array.from(byProd.values())
    .map((entry) => {
      const totalFrozen = Number(entry.prod.stock?.zamrazarka) || 0;
      const roundedNeed = Math.max(0.001, Number(entry.rawAmount.toFixed(3)));
      const amountToThaw =
        entry.unit === "szt." && !entry.prod.isPreparedMeal
          ? Math.min(totalFrozen, Math.ceil(entry.rawAmount))
          : Math.min(totalFrozen, roundedNeed);
      const whenLabel =
        entry.hasToday && entry.hasTomorrow ? "na dziś i jutro" : entry.hasToday ? "na dziś" : "na jutro";
      return {
        prod: entry.prod,
        productId: entry.productId,
        amountToThaw,
        unit: entry.unit,
        hasToday: entry.hasToday,
        hasTomorrow: entry.hasTomorrow,
        whenLabel,
        planIds: entry.planIds,
        meals: entry.meals
      };
    })
    .filter((entry) => entry.amountToThaw > 0);
}
