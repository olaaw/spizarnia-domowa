import { buildChefSkillInstructions } from "./chef-skill.js";
import {
  GEMINI_DISCOVERED_MODELS_STORAGE,
  GEMINI_FALLBACK_MODELS,
  GEMINI_MODEL_STORAGE,
  STATUS_META
} from "./constants.js";
import {
  findEmptyZeroStockProducts,
  findMatchingProduct,
  formatLocationBreakdown,
  getAllCategories,
  getAllRecipeCategories,
  getExpiryStatus,
  getMealPlanItemDateStr,
  getPantryStaples,
  getRecipeIngredientName,
  getRecipeRulesSummaryText,
  getTotalStock,
  isCategoryIncludedInRecipes,
  isChildMember,
  isCookedFridgeProduct,
  isProductLow
} from "./domain.js";
import {
  extractJsonFromText,
  formatNum,
  getDateStrWithOffset,
  getDefaultCarbsBasis,
  getPolishDayName,
  normSimple,
  parseSingleIngredientInput,
  sleepMs
} from "./utils.js";

const DISCOVERY_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const RETIRED_MODELS = new Set(["gemini-2.0-flash", "gemini-2.0-flash-lite", "gemini-1.5-flash", "gemini-1.5-pro"]);

function isUsableFlashModelName(name) {
  const n = String(name || "").toLowerCase();
  if (!n || !n.includes("flash")) return false;
  if (RETIRED_MODELS.has(n) || /^gemini-(1\.|2\.0-)/.test(n)) return false;
  if (/(image|tts|audio|embedding|robotics|computer-use|live|native-audio|thinking-exp|lite-preview-02|001$|002$|customtools|omni)/.test(n)) {
    return false;
  }
  return true;
}

function rankDiscoveredFlashModel(name) {
  const n = String(name || "").toLowerCase();
  const verMatch = n.match(/gemini-(\d+)(?:\.(\d+))?-/);
  const major = verMatch ? Number(verMatch[1]) : 0;
  const minor = verMatch && verMatch[2] ? Number(verMatch[2]) : 0;
  const isLite = n.includes("lite") ? 1 : 0;
  const isPreview = n.includes("preview") || n.includes("exp") ? 1 : 0;
  const isLatestAlias = n.endsWith("-latest") ? 1 : 0;
  // Prefer stable models over preview/exp first, then newer versions, concrete over -latest alias, full over lite
  return (isPreview ? 0 : 5000) + major * 1000 + minor * 50 - isLatestAlias * 20 - isLite * 5;
}

function getCachedDiscoveredModels() {
  try {
    const raw = localStorage.getItem(GEMINI_DISCOVERED_MODELS_STORAGE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.models) || typeof parsed.ts !== "number") return null;
    if (Date.now() - parsed.ts > DISCOVERY_CACHE_TTL_MS) return null;
    return parsed.models.filter((m) => typeof m === "string" && isUsableFlashModelName(m));
  } catch {
    return null;
  }
}

export async function discoverGeminiFlashModels(apiKey, { forceRefresh = false } = {}) {
  const key = String(apiKey || "").trim();
  if (!key) return [];
  if (!forceRefresh) {
    const cached = getCachedDiscoveredModels();
    if (cached && cached.length > 0) return cached;
  }
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 8000) : null;
  try {
    const resp = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=100", {
      method: "GET",
      headers: { "x-goog-api-key": key },
      ...(controller ? { signal: controller.signal } : {})
    });
    if (!resp.ok) return getCachedDiscoveredModels() || [];
    const data = await resp.json().catch(() => ({}));
    const list = Array.isArray(data?.models) ? data.models : [];
    const found = list
      .filter((m) => Array.isArray(m?.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
      .map((m) => String(m?.name || "").replace(/^models\//, "").trim())
      .filter((name) => isUsableFlashModelName(name));
    const uniqueSorted = [...new Set(found)].sort((a, b) => rankDiscoveredFlashModel(b) - rankDiscoveredFlashModel(a)).slice(0, 6);
    if (uniqueSorted.length > 0) {
      try {
        localStorage.setItem(GEMINI_DISCOVERED_MODELS_STORAGE, JSON.stringify({ ts: Date.now(), models: uniqueSorted }));
      } catch {
        // ignore storage quota errors
      }
    }
    return uniqueSorted;
  } catch {
    return getCachedDiscoveredModels() || [];
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export function getGeminiModelChain(discoveredModels = null) {
  let pref = (localStorage.getItem(GEMINI_MODEL_STORAGE) || "auto").trim();
  if (RETIRED_MODELS.has(pref)) pref = "auto";
  const discovered = Array.isArray(discoveredModels) ? discoveredModels : getCachedDiscoveredModels() || [];
  const merged = [...new Set([...discovered, ...GEMINI_FALLBACK_MODELS])].filter((m) => !RETIRED_MODELS.has(m));
  if (pref && pref !== "auto") {
    return [pref, ...merged.filter((m) => m !== pref)].slice(0, 5);
  }
  return merged.slice(0, 5);
}

function inferAiLoadingLabelFromParts(parts) {
  const txt = (Array.isArray(parts) ? parts : [])
    .map((p) => (typeof p?.text === "string" ? p.text.slice(0, 500) : ""))
    .join(" ");
  if (/paragon/i.test(txt)) return "Odczytuję produkty z paragonu…";
  if (/4 ŚWIEŻE, RÓŻNORODNE/i.test(txt)) return "Szukam 4 pomysłowych dań…";
  if (/WYMIANA POJEDYNCZEGO POSIŁKU/i.test(txt)) return "Wymieniam posiłek na nową propozycję…";
  if (/WYBRANY POMYSŁ DO ROZPISANIA/i.test(txt)) return "Rozpisuję przepis krok po kroku…";
  if (/gotowy, różnorodny, POMYSŁOWY i praktyczny jadłospis/i.test(txt)) return "Układam gotowy jadłospis…";
  if (/makroskładniki|kcal/i.test(txt) && /porcj/i.test(txt) && txt.length < 1800) return "Przeliczam makro i kalorie…";
  if (/Przerób|zmodyfikuj/i.test(txt)) return "Dopasowuję przepis z AI…";
  if (/dzieci/i.test(txt) && /dodatek/i.test(txt)) return "Dobieram dodatek dla dzieci…";
  if (/etykiet/i.test(txt)) return "Odczytuję etykietę produktu…";
  if (/Krok \d+/i.test(txt)) return "Asystent gotowania odpowiada…";
  if (/Odczytaj przepis/i.test(txt)) return "Odczytuję i porządkuję przepis…";
  return "Asystent AI pracuje…";
}

function emitAiActivity(delta, label = "") {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent("spizarnia:ai-activity", { detail: { delta, label } }));
  }
}

export function normalizeAiRecipePayload(raw, { fallbackTitle = "" } = {}) {
  if (!raw) return null;
  let obj = raw;
  for (let depth = 0; depth < 3; depth++) {
    if (Array.isArray(obj)) {
      obj = obj.find((el) => el && typeof el === "object" && !Array.isArray(el)) || null;
      if (!obj) return null;
      continue;
    }
    if (!obj || typeof obj !== "object") return null;
    if (
      !obj.name &&
      !obj.title &&
      !obj.ingredients &&
      !obj.skladniki &&
      obj["0"] &&
      typeof obj["0"] === "object"
    ) {
      obj = obj["0"];
      continue;
    }
    const nested =
      obj.recipe ||
      obj.przepis ||
      obj.meal ||
      obj.danie ||
      (!obj.ingredients && !obj.skladniki && !obj.notes && !obj.steps ? obj.data || obj.result : null);
    if (nested && typeof nested === "object") {
      obj = nested;
      continue;
    }
    break;
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;

  const rawName = String(
    obj.name || obj.title || obj.mealName || obj.dishName || obj.recipeName || obj.nazwa || fallbackTitle || ""
  ).trim();

  const rawIngList = Array.isArray(obj.ingredients)
    ? obj.ingredients
    : Array.isArray(obj.skladniki)
      ? obj.skladniki
      : Array.isArray(obj.ingredientList)
        ? obj.ingredientList
        : Array.isArray(obj.items)
          ? obj.items
          : [];

  const normalizedIngs = rawIngList
    .map((entry) => {
      if (typeof entry === "string") {
        const parsed = parseSingleIngredientInput(entry);
        if (!parsed || !parsed.name) return null;
        const hasQty = parsed.amount !== null && parsed.amount > 0 && parsed.unit;
        return {
          name: parsed.name,
          mode: hasQty ? "quantity" : "status",
          amount: hasQty ? parsed.amount : 1,
          unit: hasQty ? parsed.unit : "status"
        };
      }
      if (!entry || typeof entry !== "object") return null;
      const eName = String(entry.name || entry.item || entry.ingredient || entry.product || entry.title || entry.nazwa || "").trim();
      if (!eName) return null;
      const rawAmt = entry.amount ?? entry.qty ?? entry.quantity ?? entry.ilosc;
      const rawUnit = entry.unit ?? entry.jednostka ?? "";
      if ((rawAmt === undefined || rawAmt === null || rawAmt === "") && !rawUnit && /\d/.test(eName)) {
        const parsed = parseSingleIngredientInput(eName);
        if (parsed?.name && parsed.amount > 0 && parsed.unit) {
          return {
            ...entry,
            name: parsed.name,
            mode: entry.mode || "quantity",
            amount: parsed.amount,
            unit: parsed.unit
          };
        }
      }
      return {
        ...entry,
        name: eName,
        mode: entry.mode || (rawUnit === "status" ? "status" : "quantity"),
        amount: rawAmt ?? 1,
        unit: rawUnit || (entry.mode === "status" ? "status" : "szt.")
      };
    })
    .filter(Boolean);

  let cleanNotes = "";
  const rawStepsSource =
    obj.notes ??
    obj.steps ??
    obj.instructions ??
    obj.preparation ??
    obj.przygotowanie ??
    obj.kroki ??
    obj.opis ??
    obj.method ??
    "";
  if (Array.isArray(rawStepsSource)) {
    const lines = rawStepsSource
      .map((s) => {
        if (typeof s === "string") return s.trim();
        if (s && typeof s === "object") {
          return String(s.text || s.step || s.instruction || s.description || s.content || s.opis || "").trim();
        }
        return "";
      })
      .filter(Boolean)
      .map((line, i) => (/^\d+[.)]\s/.test(line) ? line : `${i + 1}. ${line}`));
    cleanNotes = lines.join("\n");
  } else if (typeof rawStepsSource === "string") {
    cleanNotes = rawStepsSource.trim();
  }

  const tags = Array.isArray(obj.tags) ? [...obj.tags] : [];
  if (obj.isKeto === true && !tags.includes("keto")) {
    tags.push("keto");
  }

  return {
    ...obj,
    name: rawName,
    notes: cleanNotes,
    ingredients: normalizedIngs,
    tags
  };
}

function validateAndNormalizeAiRecipe(raw, { fallbackTitle = "", minIngredients = 1, requireSteps = true } = {}) {
  const norm = normalizeAiRecipePayload(raw, { fallbackTitle });
  if (!norm) {
    throw new Error("Model zwrócił pusty obiekt przepisu");
  }
  if (!norm.name || normSimple(norm.name) === "przepis ai") {
    throw new Error("Brak nazwy przepisu w odpowiedzi AI");
  }
  if (!Array.isArray(norm.ingredients) || norm.ingredients.length < minIngredients) {
    throw new Error("Brak listy składników w odpowiedzi AI");
  }
  if (requireSteps && (!norm.notes || norm.notes.trim().length < 10)) {
    throw new Error("Brak kroków przygotowania w odpowiedzi AI");
  }
  return norm;
}

export async function callGeminiUnified(
  apiKey,
  parts,
  {
    expectJson = true,
    temperature = 0.25,
    fast = true,
    thinkingBudget = null,
    timeoutMs = 45000,
    loadingLabel = "",
    normalizeResult = null
  } = {}
) {
  emitAiActivity(1, loadingLabel || inferAiLoadingLabelFromParts(parts));
  try {
  const discovered = await discoverGeminiFlashModels(apiKey);
  const models = getGeminiModelChain(discovered);
  const effectiveTimeoutMs = Math.max(15000, Number(timeoutMs) || 45000);
  const timeoutSec = Math.round(effectiveTimeoutMs / 1000);
  let lastError = "Nie udało się połączyć z Gemini API";
  const failedSummary = [];

  for (let idx = 0; idx < models.length; idx++) {
    const model = models[idx];
    const supportsThinkingBudget = /^gemini-2\.5-/i.test(model);
    let resolvedThinkingBudget = null;
    if (supportsThinkingBudget) {
      if (typeof thinkingBudget === "number" && thinkingBudget >= 0) {
        resolvedThinkingBudget = thinkingBudget;
      } else if (fast) {
        resolvedThinkingBudget = 0;
      }
    }
    let useThinkingConfig = resolvedThinkingBudget !== null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const body = {
        contents: [{ parts }],
        generationConfig: {
          temperature,
          ...(expectJson ? { responseMimeType: "application/json" } : {}),
          ...(useThinkingConfig ? { thinkingConfig: { thinkingBudget: resolvedThinkingBudget } } : {})
        }
      };
      let resp;
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), effectiveTimeoutMs) : null;
      try {
        resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey
            },
            body: JSON.stringify(body),
            ...(controller ? { signal: controller.signal } : {})
          }
        );
      } catch (fetchErr) {
        const isTimeout = fetchErr?.name === "AbortError";
        lastError = isTimeout
          ? `Przekroczono czas oczekiwania na odpowiedź AI (${timeoutSec} s)`
          : "Brak połączenia z internetem lub zablokowane żądanie";
        failedSummary.push(`${model}: ${isTimeout ? `timeout ${timeoutSec}s` : "sieć"}`);
        if (!isTimeout) {
          throw new Error(`${lastError}. Sprawdź zasięg internetu i spróbuj ponownie.`);
        }
        break;
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }

      if (resp.status === 404) {
        lastError = `Model ${model} niedostępny`;
        failedSummary.push(`${model}: 404`);
        break;
      }

      const data = await resp.json().catch(() => ({}));
      const apiMsg = data?.error?.message || `Błąd API (${resp.status})`;

      if (resp.status === 400 && useThinkingConfig && /thinking|budget/i.test(apiMsg)) {
        useThinkingConfig = false;
        continue;
      }

      if (resp.status === 503 || resp.status === 429 || resp.status >= 500) {
        lastError =
          resp.status === 429
            ? `Przekroczony limit zapytań API (429) dla ${model}`
            : `Serwery Gemini chwilowo przeciążone (${resp.status})`;
        if (attempt === 0) {
          await sleepMs(1500);
          continue;
        }
        failedSummary.push(`${model}: ${resp.status}`);
        break;
      }

      if (!resp.ok) {
        if (resp.status === 401 || resp.status === 403 || /api key/i.test(apiMsg)) {
          throw new Error(`Nieprawidłowy klucz Gemini API: ${apiMsg}`);
        }
        lastError = apiMsg;
        failedSummary.push(`${model}: ${resp.status}`);
        break;
      }

      const candidateParts = data?.candidates?.[0]?.content?.parts || [];
      const text = candidateParts
        .filter((p) => !p?.thought)
        .map((p) => p?.text || "")
        .join("")
        .trim();
      if (!text) {
        lastError = `Model ${model} zwrócił pustą odpowiedź`;
        if (attempt === 0) continue;
        failedSummary.push(`${model}: pusta odpowiedź`);
        break;
      }
      if (!expectJson) return typeof normalizeResult === "function" ? normalizeResult(text) : text;
      let parsedJson;
      try {
        parsedJson = extractJsonFromText(text);
      } catch {
        lastError = `Nie udało się odczytać JSON z odpowiedzi (${model})`;
        if (attempt === 0) continue;
        failedSummary.push(`${model}: błędny JSON`);
        break;
      }
      if (typeof normalizeResult === "function") {
        try {
          return normalizeResult(parsedJson);
        } catch (valErr) {
          lastError = `${valErr?.message || "Niekompletna odpowiedź AI"} (${model})`;
          if (attempt === 0) continue;
          failedSummary.push(`${model}: niekompletne dane`);
          break;
        }
      }
      return parsedJson;
    }
  }

  const triedNote = failedSummary.length > 0 ? ` [Sprawdzone: ${failedSummary.join(", ")}]` : "";
  throw new Error(
    `${lastError}.${triedNote} Spróbuj ponownie za chwilę lub sprawdź modele w ⚙️ Ustawieniach.`
  );
  } finally {
    emitAiActivity(-1);
  }
}

export async function testGeminiConnectionAndModels(apiKey) {
  const key = String(apiKey || "").trim();
  if (!key) {
    return { ok: false, workingModel: "", availableModels: [], error: "Brak wpisanego klucza Gemini API." };
  }
  const availableModels = await discoverGeminiFlashModels(key, { forceRefresh: true });
  const chain = getGeminiModelChain(availableModels);
  const errors = [];
  for (const model of chain) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 15000) : null;
    try {
      const isGemini25 = /^gemini-2\.5-/i.test(model);
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Odpowiedz jednym słowem: OK" }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 16,
            ...(isGemini25 ? { thinkingConfig: { thinkingBudget: 0 } } : {})
          }
        }),
        ...(controller ? { signal: controller.signal } : {})
      });
      if (resp.ok) {
        return { ok: true, workingModel: model, availableModels: availableModels.length ? availableModels : chain, error: "" };
      }
      const data = await resp.json().catch(() => ({}));
      const msg = data?.error?.message || `HTTP ${resp.status}`;
      if (resp.status === 401 || resp.status === 403 || /api key/i.test(msg)) {
        return { ok: false, workingModel: "", availableModels, error: `Nieprawidłowy klucz API: ${msg}` };
      }
      errors.push(`${model}: ${resp.status}`);
    } catch (err) {
      errors.push(`${model}: ${err?.name === "AbortError" ? "timeout" : "błąd sieci"}`);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }
  return {
    ok: false,
    workingModel: "",
    availableModels: availableModels.length ? availableModels : chain,
    error: `Żaden model nie odpowiedział (${errors.join(", ")})`
  };
}

export async function callGeminiTextOrJson(apiKey, prompt, expectJson = true, temperature = 0.35) {
  return callGeminiUnified(apiKey, [{ text: prompt }], { expectJson, temperature });
}

export function buildRecipeExtractInstructions(state) {
  const culinary = (state?.products || []).filter((p) => isCategoryIncludedInRecipes(state, p.category));
  const nonSpices = culinary.filter((p) => p.mode !== "status" && p.category !== "Przyprawy");
  const spices = culinary.filter((p) => p.mode === "status" || p.category === "Przyprawy");
  const existingNames = [...nonSpices, ...spices]
    .map((p) => p.name)
    .slice(0, 220)
    .join(", ");
  const allowedCats = getAllCategories(state)
    .filter((c) => c.includeInRecipes !== false)
    .map((c) => `"${c.key}"`)
    .join(", ");
  const allowedRecCats = getAllRecipeCategories(state)
    .map((c) => `"${c.key}"`)
    .join(", ");

  return `Zwróć WYŁĄCZNIE poprawny JSON w języku polskim o strukturze:
{
  "name": "Nazwa przepisu",
  "mealCategory": "Obiady",
  "portions": 2,
  "prepTime": 20,
  "tags": ["szybkie"],
  "kidsSideNote": "",
  "whyItFits": "Krótkie 1 zdanie dlaczego pasuje (opcjonalnie)",
  "chefTip": "Opcjonalna 1 konkretna wskazówka szefa kuchni (np. jak uzyskać chrupkość lub głęboki smak)",
  "macrosPerPortion": {
    "kcal": 420,
    "protein": 28,
    "fat": 29,
    "netCarbs": 6.5
  },
  "notes": "1. Przygotuj składniki...\\n2. Podsmaż przez 8 min...\\n3. Piecz 15 min w 180°C i podawaj.",
  "ingredients": [
    { "name": "Mąka pszenna", "mode": "quantity", "amount": 250, "unit": "g", "category": "Sypkie", "carbsPerBase": 71, "carbsBasis": "100g" },
    { "name": "Jajka", "mode": "quantity", "amount": 3, "unit": "szt.", "category": "Nabiał", "carbsPerBase": 0.6, "carbsBasis": "1szt" },
    { "name": "Sól", "mode": "status", "amount": 1, "unit": "status", "category": "Przyprawy" }
  ]
}
Zasady jakości przepisu:
- "mealCategory": wybierz jedną z: [${allowedRecCats}].
- Dozwolone tagi w "tags": tylko z listy ["szybkie", "czasochlonne", "keto", "slodkie"]. Ustaw "keto" jeśli przepis ma <= 12 g węglowodanów netto na porcję, "szybkie" jeśli <= 30 min.
- "kidsSideNote": wypełnij WYŁĄCZNIE wtedy, gdy obowiązuje tryb Wspólny posiłek (baza Keto + dodatek) — wpisz samą treść klasycznego dodatku (np. "podaj z chrupiącymi grzankami z chleba rustykalnego" lub "dogotuj ryż jaśminowy"), BEZ prefiksu "Dla dzieci:" i BEZ imion domowników! W każdym innym trybie diety zwróć pusty string "".
- "notes": ZAWSZE zapisuj przygotowanie w czytelnych, ponumerowanych krokach (każdy krok w nowej linii: "1. ...", "2. ...", "3. ..."), podając konkretne techniki, temperatury i czasy w minutach (np. "8 min na średnim ogniu", "15 min w 180°C"), aby w aplikacji zadziałały minutniki.
- BUDOWANIE SMAKU: nie pisz ogólnikowo „dopraw do smaku” — użyj konkretnych przypraw i ziół (najlepiej z listy DOSTĘPNE PRZYPRAWY użytkowniczki), zadbaj o balans smaku (kwaśność, tłuszcz, aromat, tekstura).
- REALISTYCZNE ILOŚCI: dopasuj gramatury do realnych zapasów w domu (jeśli w domu jest np. 250 g produktu, nie wpisuj 500 g bez powodu).
- "macrosPerPortion": oszacuj realistyczne wartości odżywcze NA 1 PORCJĘ dania (kcal, białko w g, tłuszcz w g, węglowodany netto w g). W trybie KETO bezwzględnie zweryfikuj, że suma węglowodanów netto na porcję nie przekracza 10–12 g.
- WODA (zimna/ciepła/wrzątek/gazowana) to zawsze woda z kranu/filtra: wpisuj ją jako "Woda" w "ml" (mode="quantity"), NIGDY jako brakujący składnik do kupienia; nie łącz jej z produktami ze Spiżarni.
- Dozwolone jednostki w "unit" dla mode="quantity": WYŁĄCZNIE "g", "kg", "ml", "l", "szt.".
- ZAWSZE przeliczaj szklanki, łyżki, łyżeczki, garście, szczypty na dokładne miary w "g" lub "ml" (np. 1 szklanka mąki = 150 g, 1 szklanka płynu = 250 ml, 1 łyżka oleju/masła = 15 g/ml, 1 łyżeczka = 5 g/ml).
- Dla każdego składnika z mode="quantity" oszacuj realistyczną ilość węglowodanów netto (w gramach) w polu "carbsPerBase" oraz bazę w "carbsBasis": "100g" (dla g/kg), "100ml" (dla ml/l) lub "1szt" (dla szt.).
- Dla przypraw i drobiazgów (sól, pieprz, zioła, proszek do pieczenia, papryka) ustaw "mode": "status" i "unit": "status".
- Dozwolone wartości "category": ${allowedCats}.
- Jeśli składnik pasuje do istniejącego produktu ze spiżarni użytkownika, użyj dokładnie jego nazwy z tej listy: [${existingNames}].`;
}

function buildMealIdeasArraySchemaInstructions(state) {
  const allowedRecCats = getAllRecipeCategories(state)
    .map((c) => `"${c.key}"`)
    .join(", ");

  return `[
  {
    "title": "Konkretna, apetyczna nazwa dania",
    "styleTag": "np. 🥞 Na słodko / 🥪 Tosty na ciepło / 🍲 Domowy klasyk / 🥗 Lekka kolacja / 🥡 Szybkie z woka",
    "pitch": "1–2 apetyczne zdania: co w tym daniu jest pyszne, jaka tekstura/sos i dlaczego pasuje do pory dnia oraz zapasów",
    "prepTime": 20,
    "portions": 2,
    "mealCategory": "Śniadania",
    "isKeto": false,
    "estimatedCarbs": 32,
    "kidsSideNote": "wypełnij WYŁĄCZNIE w trybie Wspólny posiłek (baza Keto + dodatek) — wpisz samą treść klasycznego dodatku bez prefiksu 'Dla dzieci:' i bez imion domowników; w każdym innym trybie pusty string",
    "keyIngredients": ["Dokładna nazwa produktu z zapasów 1", "Produkt 2", "Produkt 3"],
    "usesPriority": ["Nazwa otwartego, ugotowanego lub z krótkim terminem produktu, który to danie zużywa"],
    "missingIngredients": ["Nazwa brakującego składnika — pusta tablica [] jeśli wszystko jest w domu"]
  }
]
Zasady dla tablicy "ideas":
- ZAWSZE zwróć DOKŁADNIE 4 wyraźnie różne pomysły — każdy z INNYM głównym składnikiem wiodącym (np. nie dawaj 3 dań z kurczaka ani 3 wariacji jajecznicy), inną techniką obróbki i innym profilem smakowym!
- BEZWZGLĘDNIE PRZESTRZEGAJ WYMAGAŃ UŻYTKOWNICZKI (filtry pory dnia, klimatu, czasu, sprzętu, zachcianki oraz wszystkie prośby i wykluczenia z rozmowy w czacie mają najwyższy priorytet!).
- ŚCIŚLE PRZESTRZEGAJ sekcji OBOWIĄZUJĄCY TRYB DIETY:
  * W trybie MIESZANE DO WYBORU zwróć 2 dania KLASYCZNE / ZWYKŁE (isKeto: false — z normalnymi składnikami jak pieczywo, makaron, ryż, owsianka, ziemniaki, owoce, BEZ keto-zamienników) oraz 2 dania KETO / niskowęglowodanowe (isKeto: true, <= 12 g węgli netto/porcję).
  * W trybie ZWYKŁE / KLASYCZNE zwróć 4 normalne domowe dania (isKeto: false, bez narzucania Keto i bez keto-zamienników).
  * W trybie TYLKO KETO lub WSPÓLNY POSIŁEK zwróć 4 dania z bazą 100% Keto (isKeto: true, <= 12 g węgli netto/porcję).
- DOPASUJ DO PORY DNIA: Śniadanie ma brzmieć jak prawdziwe śniadanie, Kolacja jak kolacja, Przekąska jak przekąska/deser/lunchbox, a Obiad jak obiad — nie proponuj ciężkich dań obiadowych na śniadanie ani przekąskę!
- TYLKO ŚWIEŻE, NOWE POMYSŁY (ZAKAZ POWTARZANIA):
  * NIE proponuj dań (ani ich bliskich przeformułowań!), które znajdują się na liście WCZEŚNIEJ PROPONOWANE / ODRZUCONE, w sekcji ZAPLANOWANE W KALENDARZU, OSTATNIO GOTOWANE PRZEPISY ani w sekcji ZAPISANE PRZEPISY UŻYTKOWNICZKI (użytkowniczka szuka zupełnie nowych inspiracji, których jeszcze nie ma w swoim przepiśniku!).
- UNIKAJ KLISZ I DZIWNYCH ZLEPKÓW: nie proponuj w kółko banalnego „omletu z warzywami” ani „kurczaka z warzywami na patelni”, ale też nie łącz na siłę niepasujących do siebie resztek w jedno dziwne danie — każdy pomysł ma być apetycznym, spójnym kulinarnie daniem.
- "mealCategory": wybierz jedną z: [${allowedRecCats}].
- SPÓJNOŚĆ SKŁADNIKÓW Z PRZYSZŁYM PRZEPISEM (ZERO NIESPODZIANEK):
  * W "keyIngredients" wymień główne składniki posiadane w domu (używaj dokładnych nazw produktów ze Spiżarni użytkowniczki; pomiń sól/pieprz/wodę/olej z Bazy kuchennej i drobne przyprawy).
  * W "missingIngredients" wymień WSZYSTKIE kluczowe składniki spoza domu, które będą potrzebne po rozpisaniu pełnego przepisu (pomiń Bazę kuchenną i Dostępne przyprawy). Jeśli "missingIngredients" jest puste [], danie MUSI dać się w 100% ugotować z obecnych zapasów i w ich realnych ilościach!`;
}

export function buildMealIdeasSchemaInstructions(state) {
  return `Zwróć WYŁĄCZNIE poprawny JSON w języku polskim o strukturze:
{
  "intro": "Krótkie 1 zdanie wprowadzenia (opcjonalnie)",
  "ideas": ${buildMealIdeasArraySchemaInstructions(state)}
}`;
}

export function buildAiContextSummary(state, audienceInstruction, { compact = false, ignoreCookedFridge = false } = {}) {
  const todayStr = getDateStrWithOffset(0);
  const culinaryProducts = (state?.products || []).filter((p) => isCategoryIncludedInRecipes(state, p.category));

  const preparedMeals = ignoreCookedFridge
    ? []
    : culinaryProducts
        .filter((p) => (p.isPreparedMeal || isCookedFridgeProduct(p)) && getTotalStock(p) > 0)
        .map((p) => `- ${p.name}: ${formatLocationBreakdown(p)}${p.isKetoMeal ? " [Keto]" : ""}`);

  const availableSpices = culinaryProducts
    .filter((p) => (p.mode === "status" || p.category === "Przyprawy") && (p.status !== "out" || (Number(p.pantrySpareCount) || 0) > 0))
    .map((p) => p.name);

  const mainFoodProducts = culinaryProducts.filter(
    (p) =>
      !p.isPreparedMeal &&
      !(ignoreCookedFridge && isCookedFridgeProduct(p)) &&
      !(p.mode === "status" || p.category === "Przyprawy")
  );

  const inStockRaw = mainFoodProducts.filter((p) => getTotalStock(p) > 0);
  const rankProductPriority = (p) => {
    const expUrgent = getExpiryStatus(p)?.urgent ? 6 : 0;
    const opened = p.isOpened ? 4 : 0;
    const hasFridge = (Number(p.stock?.lodowka) || 0) > 0 ? 2 : 0;
    const total = getTotalStock(p);
    const frozenAmt = Number(p.stock?.zamrazarka) || 0;
    const onlyFrozen = total > 0 && frozenAmt >= total - 0.0001 ? -2 : 0;
    return expUrgent + opened + hasFridge + onlyFrozen;
  };
  const inStockSorted = [...inStockRaw].sort((a, b) => rankProductPriority(b) - rankProductPriority(a));
  const inStock = inStockSorted
    .map((p) => {
      const total = getTotalStock(p);
      const frozenAmt = Number(p.stock?.zamrazarka) || 0;
      const isOnlyFrozen = total > 0 && frozenAmt >= total - 0.0001;
      const exp = getExpiryStatus(p);
      const expStr = exp ? `, termin: ${exp.entries.map((e) => e.date).join("/")}` : "";
      const pkgStr =
        p.unit === "szt." && Number(p.packageAmount) > 0 && p.packageUnit
          ? ` [1 szt. = ${formatNum(p.packageAmount)} ${p.packageUnit}, łącznie ~${formatNum(
              Math.round(total * Number(p.packageAmount) * 10) / 10
            )} ${p.packageUnit}]`
          : "";
      const frozenWarnStr = isOnlyFrozen ? " [TYLKO W ZAMRAŻARCE — wymaga rozmrożenia]" : "";
      const openStr = p.isOpened
        ? `, OTWARTE${
            p.openedRemaining > 0 && p.openedUnit
              ? ` (zostało ${formatNum(p.openedRemaining)} ${p.openedUnit})`
              : p.openedFraction
              ? ` (~${Math.round(p.openedFraction * 100)}%)`
              : ""
          }`
        : "";
      return `- ${p.name} (${p.category}): ${formatLocationBreakdown(p)}${pkgStr}${openStr}${expStr}${frozenWarnStr}`;
    })
    .slice(0, compact ? 95 : 160);

  const openedList = mainFoodProducts
    .filter((p) => p.isOpened && getTotalStock(p) > 0)
    .map(
      (p) =>
        `- ${p.name}${
          p.openedRemaining > 0 && p.openedUnit
            ? ` (zostało ${formatNum(p.openedRemaining)} ${p.openedUnit})`
            : p.openedFraction
            ? ` (~${Math.round(p.openedFraction * 100)}%)`
            : ""
        }`
    );

  const expiring = mainFoodProducts
    .filter((p) => Boolean(getExpiryStatus(p)?.urgent) && getTotalStock(p) > 0)
    .map((p) => {
      const exp = getExpiryStatus(p);
      return `- ${p.name}: ${exp.label} (${formatLocationBreakdown(p)})`;
    });

  const lowOrOut = (state?.products || [])
    .filter((p) => isProductLow(p))
    .map((p) => `- ${p.name} (${p.category})`)
    .slice(0, 30);

  const shoppingListsSummary = (state?.shoppingLists || [])
    .map((l) => `${l.name} (id: ${l.id})`)
    .join(", ");

  const openShop = (state?.shoppingList || [])
    .filter((i) => !i.checked)
    .map((i) => {
      const listObj = (state?.shoppingLists || []).find((l) => l.id === i.listId);
      const listStr = listObj ? ` [${listObj.name}]` : "";
      return `- ${i.name}${i.amount && i.unit && i.unit !== "status" ? ` (${formatNum(i.amount)} ${i.unit})` : ""}${listStr}`;
    });

  const family = (state?.familyMembers || []).map((m) => {
    const ageStr = m.age !== null && m.age !== "" ? `${m.age} lat` : "wiek niepodany";
    const dietStr = isChildMember(m)
      ? "dziecko (BEZ keto — je wszystko)"
      : m.diet === "keto"
        ? "dieta KETO (tylko Keto)"
        : "standard (je wszystko)";
    return `- ${m.name}: ${ageStr}, ${dietStr}`;
  });

  const staples = getPantryStaples(state).filter((st) => {
    const matched = findMatchingProduct(state, st);
    return !(matched && matched.explicitOut && (matched.mode === "status" ? matched.status === "out" : getTotalStock(matched) <= 0));
  });

  const upcomingPlanDates = new Set([0, 1, 2, 3, 4, 5, 6].map((off) => getDateStrWithOffset(off)));
  const plannedMeals = (state?.mealPlan || [])
    .filter((item) => upcomingPlanDates.has(getMealPlanItemDateStr(item)))
    .map((item) => {
      const rec = item.recipeId ? (state?.recipes || []).find((r) => r.id === item.recipeId) : null;
      const title = rec ? rec.name : item.customTitle || "";
      if (!title) return "";
      const iso = getMealPlanItemDateStr(item);
      return `- ${getPolishDayName(iso)} (${iso}, ${item.slot || "obiad"}): ${title}${item.done ? " [już zrobione]" : ""}`;
    })
    .filter(Boolean)
    .slice(0, 20);

  const recentlyCooked = (state?.recipes || [])
    .filter((r) => r.lastCookedAt)
    .sort((a, b) => String(b.lastCookedAt).localeCompare(String(a.lastCookedAt)))
    .slice(0, 10)
    .map((r) => `- ${r.name} (gotowane: ${String(r.lastCookedAt).slice(0, 10)})`);

  const recipeSummaries = (state?.recipes || []).slice(0, compact ? 25 : 40).map((r) => {
    const fav = r.favorite ? " ⭐" : "";
    const keto = (r.tags || []).includes("keto") ? " [Keto]" : "";
    return `- ${r.name} (id: ${r.id}, kat: ${r.mealCategory || "Obiady"}, ${r.portions || 2} porcji)${keto}${fav}`;
  });

  const shoppingBlock = compact
    ? ""
    : `
KOŃCZY SIĘ / BRAK W DOMU (poniżej progu alertu):
${lowOrOut.length ? lowOrOut.join("\n") : "- brak"}

LISTY ZAKUPOWE (SKLEPY): ${shoppingListsSummary || "Ogólna"}
AKTUALNA LISTA ZAKUPÓW (do kupienia):
${openShop.length ? openShop.join("\n") : "- pusta"}
`;

  return `Dzisiejsza data: ${todayStr} (${getPolishDayName(todayStr)})

OBOWIĄZUJĄCY TRYB DIETY DLA TEGO ZAPYTANIA (MA NAJWYŻSZY PRIORYTET NAD POLAMI DIETY W SEKCJI RODZINA!):
${audienceInstruction}

RODZINA (informacyjnie o domownikach — NIE narzucaj Keto z tej listy, jeśli OBOWIĄZUJĄCY TRYB DIETY powyżej mówi o trybie Mieszanym lub Zwykłym!):
${family.length ? family.join("\n") : "- brak dodanych domowników"}

BAZA KUCHENNA (zakładaj, że użytkowniczka zawsze ma te produkty w domu, NIE traktuj ich jako brak):
${staples.length ? staples.join(", ") : "brak"}

DOSTĘPNE PRZYPRAWY W DOMU (używaj ich aktywnie do budowania smaku):
${availableSpices.length ? availableSpices.join(", ") : "- brak wpisanych (używaj podstawowych)"}

OTWARTE OPAKOWANIA (zużyj priorytetowo):
${openedList.length ? openedList.join("\n") : "- brak"}

PRODUKTY Z KRÓTKIM TERMINEM / PRZETERMINOWANE:
${expiring.length ? expiring.join("\n") : "- brak"}

ZAPASY KULINARNE W DOMU (główne produkty spożywcze z ilościami i miejscem):
${inStock.length ? inStock.join("\n") : "- spiżarnia jest pusta"}

GOTOWE UGOTOWANE DANIA W DOMU (w Lodówce / Zamrażarce):
${preparedMeals.length ? preparedMeals.join("\n") : "- brak"}

ZAPLANOWANE W KALENDARZU (najbliższe 7 dni — nie dubluj tych samych dań w nowych pomysłach):
${plannedMeals.length ? plannedMeals.join("\n") : "- brak"}

OSTATNIO GOTOWANE PRZEPISY (dla różnorodności unikaj powtarzania dokładnie tego samego):
${recentlyCooked.length ? recentlyCooked.join("\n") : "- brak"}
${shoppingBlock}
ZAPISANE PRZEPISY UŻYTKOWNICZKI (użytkowniczka przegląda je sama w zakładce Przepisy — NIE proponuj ich ponownie jako „nowych pomysłów”, służą wyłącznie do edycji gdy sama o nie poprosi lub do wstawienia w jadłospis):
${recipeSummaries.length ? recipeSummaries.join("\n") : "- brak"}

REGUŁY KUCHNI I TWORZENIA PRZEPISÓW (ZAWSZE PRZESTRZEGAJ!):
${getRecipeRulesSummaryText(state)}`;
}

export async function callGeminiVision(state, apiKey, dataUrls) {
  const arr = Array.isArray(dataUrls) ? dataUrls : [dataUrls];
  const parts = [
    {
      text: `Odczytaj kompletny przepis kulinarny z ${
        arr.length > 1
          ? `tych ${arr.length} zrzutów ekranu / zdjęć (połącz składniki i kroki w jeden spójny przepis)`
          : "tego zrzutu ekranu"
      }.
WAŻNE: Zawsze samodzielnie wywnioskuj i uzupełnij WSZYSTKIE pola (nawet jeśli nie są wprost napisane na zdjęciu):
- "name": czytelna polska nazwa dania
- "mealCategory": najlepiej pasująca kategoria posiłku
- "portions": realistyczna liczba porcji (domyślnie 2 lub 4)
- "prepTime": szacowany całkowity czas przygotowania w minutach
- "tags": dobierz odpowiednie tagi (np. "szybkie" jeśli <= 30 min, "keto" jeśli <= 12g węglowodanów netto/porcję, "slodkie" dla deserów/słodkich śniadań)
- "macrosPerPortion": realistyczne kcal, białko, tłuszcz i węglowodany netto na 1 porcję
- "ingredients" i "notes" w ponumerowanych krokach 1. 2. 3.\n${buildRecipeExtractInstructions(state)}`
    }
  ];
  for (const url of arr) {
    const match = String(url || "").match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
    }
  }
  if (parts.length < 2) throw new Error("Brak poprawnych zdjęć do odczytu");
  return callGeminiUnified(apiKey, parts, {
    expectJson: true,
    temperature: 0.2,
    fast: true,
    thinkingBudget: 0,
    timeoutMs: 60000,
    normalizeResult: (raw) => validateAndNormalizeAiRecipe(raw, { minIngredients: 1, requireSteps: false })
  });
}

export async function callGeminiFromUrl(state, apiKey, fetchedPage) {
  const contentText = fetchedPage.jsonLd
    ? `JSON-LD ze strony:\n${fetchedPage.jsonLd}\n\nFRAGMENT TEKSTU:\n${(fetchedPage.text || "").slice(0, 4500)}`
    : `TYTUŁ: ${fetchedPage.title || ""}\n\nTREŚĆ STRONY:\n${(fetchedPage.text || "").slice(0, 8000)}`;
  const prompt = `Wyodrębnij kompletny przepis kulinarny z poniższej strony internetowej (${fetchedPage.url}).\n${buildRecipeExtractInstructions(state)}\n\n${contentText}`;
  return callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: 0.2,
    normalizeResult: (raw) =>
      validateAndNormalizeAiRecipe(raw, { fallbackTitle: fetchedPage.title || "", minIngredients: 1, requireSteps: false })
  });
}

export async function callGeminiFromPastedText(state, apiKey, rawText) {
  const prompt = `Uporządkuj albo ułóż kompletny przepis kulinarny na podstawie poniższego tekstu.
WAŻNE — DWA PRZYPADKI:
1) Jeśli tekst zawiera przepis lub luźny opis głosowy (np. "pół kilo mielonego, jajko, dwie łyżki bułki, smażyć po 5 minut") — wyodrębnij wszystkie składniki i kroki.
2) Jeśli tekst to SAMA NAZWA DANIA lub krótki pomysł bez listy składników (np. "Mięso z ud kurczaka w sosie pad thai", "Pulpety w sosie koperkowym") — SAMODZIELNIE ułóż kompletny, sprawdzony domowy przepis na to danie (pełna lista składników w "ingredients" NIE MOŻE być pusta + dokładne kroki przygotowania 1. 2. 3. w "notes").
Zamień wszelkie potoczne określenia ("pół kilo", "ćwierć kostki", "szklanka", "łyżka", "łyżeczka", "garść") na dokładne miary wyłącznie w g, ml lub szt., dobierz kategorię posiłku i oszacuj makro na porcję.
REGUŁY KUCHNI DOMU:
${getRecipeRulesSummaryText(state)}

${buildRecipeExtractInstructions(state)}

TEKST WEJŚCIOWY:
${String(rawText || "").slice(0, 9000)}`;
  const shortLine = String(rawText || "").trim().split(/\r?\n/)[0]?.slice(0, 90) || "";
  return callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: 0.25,
    normalizeResult: (raw) =>
      validateAndNormalizeAiRecipe(raw, { fallbackTitle: shortLine, minIngredients: 1, requireSteps: true })
  });
}

export function hasExplicitKetoRequestInText(text) {
  const t = normSimple(text || "");
  if (!t) return false;
  if (/\b(bez\s+keto|nie\s+keto|poza\s+keto)\b/.test(t)) return false;
  return /\bketo(geniczn\w*)?\b/.test(t);
}

export function isStrictKetoInstruction(audienceInstruction = "", customHint = "") {
  const a = String(audienceInstruction || "");
  if (/WYŁĄCZNIE KETO|BAZA KETO|\(dieta KETO\)|WYBRANEGO POMYSŁU — KETO/i.test(a)) return true;
  if (hasExplicitKetoRequestInText(customHint)) return true;
  return false;
}

export const STRICT_KETO_RULES_BLOCK = `TWARDE ZASADY ŚCISŁEJ DIETY KETO (BEZWZGLĘDNY PRIORYTET — ZERO WYJĄTKÓW!):
- LIMIT WĘGLOWODANÓW NETTO: każdy posiłek MUSI mieć maksymalnie ok. 10–12 g węglowodanów netto na 1 porcję (cały dzień ok. 25–30 g W netto).
- ABSOLUTNY ZAKAZ W BAZIE POSIŁKU:
  * ZERO płatków owsianych, owsianki, jaglanki, kaszy manny, musli zbożowego,
  * ZERO zwykłego mleka krowiego (NIGDY nie rób dań „na mleku”! Zamiast mleka używaj śmietanki 30%/36%, mleczka kokosowego, niesłodzonego napoju migdałowego lub wody ze śmietanką),
  * ZERO zwykłego ryżu (dozwolony WYŁĄCZNIE „ryż z kalafiora” lub „ryż konjac/shirataki”),
  * ZERO kasz (gryczana, jaglana, pęczak, bulgur, kuskus),
  * ZERO zwykłego makaronu pszennego/ryżowego (dozwolony WYŁĄCZNIE „makaron z cukinii”, „makaron konjac/shirataki” lub domowy makaron keto),
  * ZERO ziemniaków, batatów, frytek ziemniaczanych, klusek i mąki pszennej/żytniej/kukurydzianej/ryżowej/owsianej/bułki tartej,
  * ZERO zwykłego chleba, bułek i tortilli pszennych (dozwolone WYŁĄCZNIE keto chlebki/bułeczki/wrapy z mąki migdałowej, kokosowej, twarogu, jajek, sera lub siemienia),
  * ZERO cukru, miodu, syropu klonowego oraz słodkich owoców (ZERO gruszki, banana, jabłka, winogron, mango, rodzynek i daktyli!) oraz strączków (soczewica, ciecierzyca, fasola, kukurydza).
- PEŁNA ZGODA NA KETO-WYPIEKI I KETO DANIA NA SŁODKO:
  * Śmiało proponuj też pyszne keto chlebki, bułeczki, naleśniki, placuszki, gofry czy desery na bazie mąki migdałowej, mąki kokosowej, łuski babki jajowatej, mielonego siemienia lnianego, twarogu, mascarpone, śmietanki 30%/36%, jajek, masła, orzechów (pekan, włoskie, migdały), kakao, gorzkiej czekolady 85%+ oraz erytrytolu i owoców jagodowych (maliny, borówki, truskawki, jeżyny) — nawet jeśli mąkę migdałową/kokosową czy erytrytol trzeba dopisać do missingIngredients (zakupów)!`;

export function detectKetoViolationInText(title = "", macrosSummary = "") {
  const t = normSimple(title || "");
  if (!t) return null;
  if (/\b(owsiank\w*|platk\w*\s+owsian\w*|jaglank\w*|kasz\w*\s+mann\w*|musli\s+zboz\w*)\b/.test(t)) {
    return "owsianka / płatki owsiane";
  }
  if (/\b(gruszk\w*|banan\w*|winogron\w*|rodzynk\w*|daktyl\w*)\b/.test(t)) {
    return "owoce wysokowęglowodanowe (gruszka/banan/winogrona)";
  }
  if (/\bryz\w*\b/.test(t) && !/\b(kalafior\w*|konjac\w*|shirataki|keto)\b/.test(t)) {
    return "zwykły ryż";
  }
  if (/\b(kasz(a|y|e|ka|ce)\b|kuskus\w*|bulgur\w*|peczak\w*)/.test(t) && !/\b(kalafior\w*|keto)\b/.test(t)) {
    return "kasza";
  }
  if (
    /\b(makaron\w*|spaghetti|penne|tagliatelle|fusilli|lasagne)\b/.test(t) &&
    !/\b(cukini\w*|konjac\w*|shirataki|keto|migdal\w*|serow\w*|jajeczn\w*)\b/.test(t)
  ) {
    return "zwykły makaron";
  }
  if (/\b(ziemniak\w*|ziemniaczan\w*|kartofl\w*|batat\w*|kopytk\w*|gnocchi)\b/.test(t)) {
    return "ziemniaki / bataty";
  }
  if (/\bna\s+mleku\b/.test(t) && !/\bmleku\s+(kokosow\w*|migdalow\w*|sojow\w*)\b/.test(t)) {
    return "zwykłe mleko";
  }
  if (/\b(miod\b|miodow\w*|z\s+miodem)\b/.test(t) && !/\bbez\s+miodu\b/.test(t)) {
    return "miód";
  }
  if (/\b(soczewic\w*|ciecierzyc\w*)\b/.test(t)) {
    return "strączki wysokowęglowodanowe";
  }
  const mStr = String(macrosSummary || "");
  const carbMatch = mStr.match(/\bw(?:\s*netto)?\s*:\s*(\d+(?:[.,]\d+)?)\s*g/i);
  if (carbMatch) {
    const carbs = Number(String(carbMatch[1]).replace(",", "."));
    if (Number.isFinite(carbs) && carbs > 15) {
      return `zbyt dużo węglowodanów (${carbs} g W > 15 g)`;
    }
  }
  return null;
}

export function detectKetoViolationInRecipe(rec) {
  if (!rec || typeof rec !== "object") return null;
  const titleViolation = detectKetoViolationInText(rec.name || "");
  if (titleViolation) return titleViolation;
  const netCarbs = Number(rec.macrosPerPortion?.netCarbs);
  if (Number.isFinite(netCarbs) && netCarbs > 15) {
    return `zbyt dużo węglowodanów netto na porcję (${netCarbs} g > 15 g)`;
  }
  const ings = Array.isArray(rec.ingredients) ? rec.ingredients : [];
  for (const ing of ings) {
    const n = normSimple(ing?.name || "");
    if (!n) continue;
    if (/\b(platk\w*\s+owsian\w*|owsiank\w*|maka\s+pszenn\w*|maka\s+zytni\w*|maka\s+kukurydzian\w*|maka\s+ryzow\w*|bulka\s+tart\w*)\b/.test(n)) {
      return `zakazany składnik Keto (${ing.name})`;
    }
    if (/\bryz\w*\b/.test(n) && !/\b(kalafior\w*|konjac\w*|shirataki|ocet)\b/.test(n)) {
      return `zakazany składnik Keto (${ing.name})`;
    }
    if (/\b(ziemniak\w*|batat\w*|gruszk\w*|banan\w*|miod\b|cukier\s+bial\w*|cukier\s+trzcin\w*)\b/.test(n)) {
      return `zakazany składnik Keto (${ing.name})`;
    }
    if (/^cukier$/.test(n)) {
      return `zakazany składnik Keto (${ing.name})`;
    }
    if (/\bmleko\b/.test(n) && !/\b(kokosow\w*|migdalow\w*|sojow\w*)\b/.test(n)) {
      return `zwykłe mleko (${ing.name}) zamiast śmietanki / mleczka kokosowego / napoju migdałowego`;
    }
  }
  return null;
}

export async function callGeminiModifyRecipe(state, apiKey, currentRecipeObj, instruction, audienceInstruction) {
  const isStrictKeto = isStrictKetoInstruction(audienceInstruction, instruction);
  const ctx = buildAiContextSummary(state, audienceInstruction);
  const prompt = `Jesteś wysokiej klasy analitykiem kulinarnym i dietetycznym aplikacji „Spiżarnia Domowa”.
Zmodyfikuj poniższy przepis zgodnie z prośbą użytkowniczki (zaktualizuj też odpowiednio nazwę jeśli zmienił się charakter dania, np. dopisz "(Keto)", przelicz gramatury, kroki 1. 2. 3. oraz makro na porcję):
PROŚBA: ${instruction}
${isStrictKeto ? `\n${STRICT_KETO_RULES_BLOCK}\n` : ""}
OBECNY PRZEPIS (JSON):
${JSON.stringify(currentRecipeObj, null, 2)}

AKTUALNA SPIŻARNIA I RODZINA:
${ctx}

${buildRecipeExtractInstructions(state)}`;
  return callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: 0.35,
    fast: false,
    thinkingBudget: 512,
    timeoutMs: 55000,
    normalizeResult: (raw) => {
      const norm = validateAndNormalizeAiRecipe(raw, {
        fallbackTitle: currentRecipeObj?.name || "",
        minIngredients: 1,
        requireSteps: true
      });
      if (isStrictKeto) {
        const violation = detectKetoViolationInRecipe(norm);
        if (violation) {
          throw new Error(`Przerobiony przepis nadal narusza Keto (${violation})`);
        }
        if (!Array.isArray(norm.tags)) norm.tags = [];
        if (!norm.tags.includes("keto")) norm.tags.push("keto");
      }
      return norm;
    }
  });
}

export async function callGeminiEstimateCarbs(apiKey, products) {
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

  return callGeminiUnified(apiKey, [{ text: prompt }], { expectJson: true, temperature: 0.1 });
}

export async function callGeminiEstimateRecipeMacros(state, apiKey, recipe) {
  const portions = Math.max(1, Number(recipe?.portions) || 1);
  const ingLines = (recipe?.ingredients || [])
    .map((ing) => {
      const name = getRecipeIngredientName(state, ing);
      if (ing.mode === "status" || ing.unit === "status") return `- ${name} (przyprawa)`;
      const basis = ing.carbsBasis || getDefaultCarbsBasis(ing.unit, 0, "ml");
      return `- ${name}: ${formatNum(ing.amount)} ${ing.unit} (baza węgli: ${basis})`;
    })
    .join("\n");

  const prompt = `Oszacuj realistyczne wartości odżywcze NA 1 PORCJĘ dla przepisu „${recipe?.name || "Przepis"}” (cały przepis to ${portions} porcji) oraz węglowodany netto dla każdego składnika ilościowego.
Składniki na cały przepis (${portions} porcji):
${ingLines || "- brak"}

Zwróć WYŁĄCZNIE poprawny JSON:
{
  "macrosPerPortion": {
    "kcal": 380,
    "protein": 26,
    "fat": 24,
    "netCarbs": 7.5
  },
  "ingredientCarbs": [
    { "name": "Dokładna nazwa składnika", "carbsPerBase": 3.5, "carbsBasis": "100g" }
  ]
}`;
  return callGeminiUnified(apiKey, [{ text: prompt }], { expectJson: true, temperature: 0.15 });
}

export async function callGeminiKidsSideSuggestion(state, apiKey, recipe, kids) {
  const products = state?.products || [];
  const kidsDesc =
    kids.length > 0
      ? kids.map((k) => `${k.name} (${k.age} lat)`).join(", ")
      : "dzieci (nie są na diecie keto)";
  const ingNames = (recipe.ingredients || [])
    .map((i) => getRecipeIngredientName(state, i))
    .filter(Boolean)
    .join(", ");
  const availableSides = products
    .filter((p) => isCategoryIncludedInRecipes(state, p.category) && p.mode === "quantity" && getTotalStock(p) > 0)
    .map((p) => p.name)
    .slice(0, 40)
    .join(", ");

  const prompt = `Rodzice gotują przepis keto „${recipe.name}” (składniki: ${ingNames || "brak"}) dla całej rodziny, ale dzieci NIE są na diecie keto: ${kidsDesc}.
Dostępne produkty w domu użytkownika: [${availableSides || "brak listy"}].
Zaproponuj 3 krótkie, praktyczne i smaczne pomysły na dodatek węglowodanowy, który można szybko ugotować/podać dodatkowo dla dzieci do tego dania (dopasowane do ich wieku i najlepiej z produktów dostępnych w domu).
Zwróć WYŁĄCZNIE poprawny JSON:
{
  "suggestions": [
    "Krótki pomysł 1 (1 zdanie, konkretna gramatura np. 150 g makaronu)",
    "Krótki pomysł 2 (1 zdanie)",
    "Krótki pomysł 3 (1 zdanie)"
  ]
}`;

  const parsed = await callGeminiUnified(apiKey, [{ text: prompt }], { expectJson: true, temperature: 0.4 });
  return Array.isArray(parsed?.suggestions) ? parsed.suggestions.map(String) : [];
}

function buildIngredientSourceInstruction(ingredientSource = "mixed") {
  if (ingredientSource === "home") {
    return "ŹRÓDŁO SKŁADNIKÓW — Z TEGO CO JEST W DOMU: Opieraj propozycje na obecnych ZAPASACH KULINARNYCH (priorytetowo OTWARTE OPAKOWANIA i KRÓTKI TERMIN), DOSTĘPNYCH PRZYPRAWACH i BAZIE KUCHENNEJ. Celuj w 0 braków (missingIngredients = []) lub maksymalnie 1 drobny dodatek i pilnuj realnych ilości dostępnych w domu.";
  }
  if (ingredientSource === "free") {
    return "ŹRÓDŁO SKŁADNIKÓW — PEŁNA SWOBODA (NIE OGRANICZAJ SIĘ DO ZAWARTOŚCI DOMU): Wymyślaj świetne, różnorodne, inspirujące dania bez ograniczania się do obecnych zapasów w lodówce i spiżarni! Śmiało korzystaj ze składników spoza domu (nie musisz na siłę zużywać otwartych paczek). W missingIngredients wypisz wszystkie potrzebne składniki spoza ZAPASÓW KULINARNYCH.";
  }
  return "ŹRÓDŁO SKŁADNIKÓW — ZAPASY Z DOMU + MAŁE ZAKUPY: Bazuj na produktach obecnych w domu (szczególnie otwarte opakowania i krótkie terminy), ale możesz dobrać 1–3 świeże składniki do dokupienia w sklepie (wpisz je w missingIngredients), żeby dania były naprawdę apetyczne i różnorodne. Gdy używasz składnika z domu, trzymaj się jego realnej ilości.";
}

function formatRecentChatTurnsForPrompt(chatHistory, limit = 10) {
  return (Array.isArray(chatHistory) ? chatHistory : []).slice(-limit).map((t) => {
    if (t.role === "user") {
      return `UŻYTKOWNICZKA: ${t.text}`;
    }
    const extraParts = [];
    if (Array.isArray(t.ideas) && t.ideas.length > 0) {
      const compactIdeas = t.ideas.map((id, i) => {
        const dietTag = id.isKeto ? "Keto" : "Klasyczne";
        const miss = Array.isArray(id.missingIngredients) && id.missingIngredients.length
          ? `, do kupienia: ${id.missingIngredients.join(", ")}`
          : ", wszystko w domu";
        return `${i + 1}. ${id.title} [${dietTag}] (${id.styleTag || ""}, ${id.prepTime || "?"} min, składniki z domu: ${(id.keyIngredients || []).join(", ")}${miss})`;
      });
      extraParts.push(`[Zaproponowane pomysły w tej wiadomości:\n${compactIdeas.join("\n")}]`);
    }
    if (t.recipe?.name) {
      extraParts.push(`[Zaproponowany przepis w tej wiadomości: ${JSON.stringify(t.recipe)}]`);
    }
    if (t.plan?.days) {
      extraParts.push(`[Zaproponowany plan w tej wiadomości: ${JSON.stringify(t.plan)}]`);
    }
    return `ASYSTENT AI: ${t.text || ""}${extraParts.length ? `\n${extraParts.join("\n")}` : ""}`;
  });
}

function collectBannedIdeaNames(state, rejectedNames = [], chatHistory = []) {
  const seen = new Set();
  const out = [];
  const pushUnique = (raw) => {
    const clean = String(raw || "").trim();
    const key = normSimple(clean);
    if (!clean || !key || seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  (Array.isArray(rejectedNames) ? rejectedNames : []).slice(-32).forEach(pushUnique);
  (Array.isArray(chatHistory) ? chatHistory : []).forEach((t) => {
    if (Array.isArray(t?.ideas)) t.ideas.forEach((id) => pushUnique(id?.title));
    if (t?.recipe?.name) pushUnique(t.recipe.name);
  });
  (state?.recipes || []).slice(0, 40).forEach((r) => pushUnique(r?.name));
  return out;
}

function buildSlotDiversityInstruction(mealSlot = "", mealCategory = "", vibePrompt = "", { isKeto = false } = {}) {
  if (vibePrompt && vibePrompt.trim()) {
    return `- WYBRANY KLIMAT POSIŁKU (OBOWIĄZKOWO): ${vibePrompt.trim()}. Wszystkie 4 pomysły muszą pasować do tego klimatu, ale wyraźnie różnić się składnikami i pomysłem na podanie!`;
  }
  const slotNorm = normSimple(mealSlot || mealCategory || "");
  if (isKeto) {
    if (slotNorm.includes("sniad")) {
      return `- RÓŻNORODNOŚĆ ŚNIADANIOWA KETO (4 INNE KLIMATY ŚNIADANIA KETO — ZERO OWSIANKI I ZWYKŁEGO CHLEBA!): 1) keto śniadanie na słodko (np. placuszki/naleśniki/gofry z mąki migdałowej lub kokosowej i erytrytolu z mascarpone i malinami), 2) wytrawne śniadanie na ciepło / jajeczne (np. szakszuka z fetą, omlet z łososiem/boczkiem i szpinakiem), 3) świeże keto bułeczki/chlebek migdałowo-twarogowy lub wrap serowy z dodatkami, 4) szybkie śniadanie Keto w 5 minut bez gotowania (np. kremowa pasta jajeczno-awokadowa, talerz śródziemnomorski z serami i oliwkami).`;
    }
    if (slotNorm.includes("kolac")) {
      return `- RÓŻNORODNOŚĆ KOLACYJNA KETO (4 INNE KLIMATY KOLACJI KETO): 1) lekka kolacja Keto na ciepło (np. mała zapiekanka z cukinią i mozzarellą, krem warzywny ze śmietanką i prażonymi pestkami), 2) sycąca sałatka z ciepłym białkiem (halloumi, kurczak, boczek, łosoś) i wyrazistym dressingiem, 3) ciepłe keto tosty/chlebki migdałowe lub serowe wrapy z patelni, 4) lekka kolacja serowo-jajeczna.`;
    }
    if (slotNorm.includes("przekas") || slotNorm.includes("deser") || slotNorm.includes("lunch")) {
      return `- RÓŻNORODNOŚĆ PRZEKĄSEK KETO (4 INNE KLIMATY): 1) keto deser z erytrytolem (np. mus mascarpone z kakao/malinami, keto babeczka migdałowa), 2) słona chrupiąca przekąska Keto (np. chipsy serowe z dipem, roladki z łososia/szynki), 3) keto pozycja do lunchboxa, 4) kremowy keto koktajl na mleczku kokosowym/śmietance z owocami jagodowymi.`;
    }
    if (slotNorm.includes("zup")) {
      return `- RÓŻNORODNOŚĆ ZUP KETO (ZERO ZIEMNIAKÓW, MAKARONU PSZENNEGO I RYŻU!): Zaproponuj 4 wyraźnie różne zupy Keto (np. aksamitny krem warzywny ze śmietanką i chrupiącym boczkiem/pestkami, rozgrzewająca tajska zupa kokosowa z kurczakiem, sycąca zupa jednogarnkowa z mięsem, zupa serowo-brokułowa).`;
    }
    return `- RÓŻNORODNOŚĆ OBIADOWA KETO (4 INNE KLIMATY OBIADU KETO — ZERO RYŻU, ZIEMNIAKÓW I MAKARONU PSZENNEGO!): 1) kremowe danie z patelni w sosie śmietanowo-serowym lub ziołowym, 2) sycąca zupa Keto lub danie jednogarnkowe, 3) szybkie danie z woka na ryżu z kalafiora lub z makaronem z cukinii, 4) aromatyczne danie z piekarnika z chrupiącą serową lub orzechową kruszonką.`;
  }
  if (slotNorm.includes("sniad")) {
    return `- RÓŻNORODNOŚĆ ŚNIADANIOWA (4 INNE KLIMATY ŚNIADANIA): Niech każdy z 4 pomysłów reprezentuje inny styl prawdziwego śniadania: 1) śniadanie na słodko (np. placuszki, owsianka, twarożek/jogurt z owocami), 2) śniadanie wytrawne na ciepło / jajeczne (np. szakszuka, ciekawy omlet, jajecznica z dodatkami), 3) kanapki, chrupiące tosty lub wrap śniadaniowy, 4) szybkie lekkie śniadanie w 5 minut bez gotowania (np. pasta twarogowa, serek wiejski, talerz śniadaniowy). Nie proponuj ciężkich dań obiadowych!`;
  }
  if (slotNorm.includes("kolac")) {
    return `- RÓŻNORODNOŚĆ KOLACYJNA (4 INNE KLIMATY KOLACJI): Kolacja ma być lżejsza i szybsza niż główny obiad. Zaproponuj 4 różne kierunki: 1) lekka kolacja na ciepło (np. mała zapiekanka, krem warzywny, danie z patelni), 2) sycąca świeża sałatka z białkowym dodatkiem i dobrym sosem, 3) ciepłe tosty, grzanki, quesadilla lub wrapy, 4) lekka kolacja serowo-nabiałowa lub jajeczna.`;
  }
  if (slotNorm.includes("przekas") || slotNorm.includes("deser") || slotNorm.includes("lunch")) {
    return `- RÓŻNORODNOŚĆ PRZEKĄSEK (4 INNE KLIMATY PRZEKĄSKI): Zaproponuj mniejsze, proste formy (nie pełne obiady!): 1) przekąska na słodko / mały deser, 2) słona chrupiąca przekąska lub dip z dodatkami, 3) coś wygodnego do pudełka / do ręki, 4) koktajl / smoothie lub lekka miseczka owocowo-jogurtowa.`;
  }
  if (slotNorm.includes("zup")) {
    return `- RÓŻNORODNOŚĆ ZUP: Zaproponuj 4 wyraźnie różne zupy (np. klasyczna polska zupa, aksamitny krem warzywny, sycąca zupa jednogarnkowa z mięsem/strączkami, aromatyczna rozgrzewająca zupa w stylu kuchni świata).`;
  }
  return `- RÓŻNORODNOŚĆ OBIADOWA (4 INNE KLIMATY OBIADU): Każdy z 4 pomysłów niech ma inny charakter: 1) klasyczny domowy obiad, 2) sycąca zupa albo danie jednogarnkowe, 3) szybkie danie z patelni / woka (lub z makaronem/ryżem/kaszą, jeśli tryb diety na to pozwala), 4) aromatyczne danie z piekarnika.`;
}

export async function callGeminiGenerateMealIdeas(state, apiKey, opts = {}) {
  const {
    audienceInstruction = "",
    mealSlot = "",
    mealCategory = "",
    vibePrompt = "",
    maxTime = "",
    styleHint = "",
    ingredientSource = "mixed",
    mustUseIngredients = [],
    cookedItemsToUse = [],
    ignoreCookedFridge = false,
    customCraving = "",
    rejectedNames = [],
    chatHistory = []
  } = opts;

  const isStrictKeto = isStrictKetoInstruction(audienceInstruction, customCraving);
  const effectiveSource = styleHint === "only_have" ? "home" : ingredientSource || "mixed";
  const ctx = buildAiContextSummary(state, audienceInstruction, { ignoreCookedFridge });
  const filterLines = [buildIngredientSourceInstruction(effectiveSource)];
  if (mealCategory && mealCategory !== "any") filterLines.push(`- PORA POSIŁKU / KATEGORIA (OBOWIĄZKOWO): WYŁĄCZNIE "${mealCategory}"`);
  filterLines.push(buildSlotDiversityInstruction(mealSlot, mealCategory, vibePrompt, { isKeto: isStrictKeto }));
  if (maxTime) {
    filterLines.push(
      `- MAKSYMALNY CZAS PRZYGOTOWANIA (OBOWIĄZKOWO): do ${maxTime} minut (każdy pomysł musi mieć prepTime <= ${maxTime};${
        Number(maxTime) <= 30
          ? " NIE używaj surowego mięsa ani ryb oznaczonych [TYLKO W ZAMRAŻARCE — wymaga rozmrożenia]!"
          : ""
      })`
    );
  }
  if (styleHint === "only_have") {
    filterLines.push("- Użyj WYŁĄCZNIE składników, które już są w ZAPASACH KULINARNYCH, PRZYPRAWACH lub BAZIE KUCHENNEJ (zero dokupowania, missingIngredients = []).");
  } else if (styleHint) {
    filterLines.push(`- SPRZĘT / STYL PRZYGOTOWANIA (OBOWIĄZKOWO): ${styleHint}`);
  }
  if (Array.isArray(cookedItemsToUse) && cookedItemsToUse.length > 0) {
    filterLines.push(
      `- WYKORZYSTAJ UGOTOWANE RZECZY Z LODÓWKI (PRIORYTET UŻYTKOWNICZKI!): Użytkowniczka ma już w Lodówce ugotowane: ${cookedItemsToUse.join(
        ", "
      )} i poprosiła, aby wziąć je pod uwagę! Zaproponuj smaczne pomysły na wybraną porę dnia, które twórczo wykorzystują te ugotowane rzeczy jako bazę lub składnik (np. nowe danie na ich bazie, zapiekanka, odsmażenie z dodatkami, sałatka, wrap, zupa albo świeży sos/dodatek tworzący z nimi pełny posiłek) — i wpisz je w "usesPriority" oraz "keyIngredients".`
    );
  } else if (ignoreCookedFridge) {
    filterLines.push(
      `- POMIŃ GOTOWE / UGOTOWANE WCZEŚNIEJ DANIA Z LODÓWKI: Użytkowniczka poprosiła o 4 zupełnie świeże pomysły robione od podstaw.`
    );
  }
  if (Array.isArray(mustUseIngredients) && mustUseIngredients.length > 0) {
    filterLines.push(`- OBOWIĄZKOWO WYKORZYSTAJ W POMYSŁACH: ${mustUseIngredients.join(", ")}`);
  }
  if (customCraving && customCraving.trim()) {
    filterLines.push(`- ZACHCIANKA / WARUNEK UŻYTKOWNICZKI (NAJWYŻSZY PRIORYTET — wszystkie 4 pomysły muszą to spełniać!): ${customCraving.trim()}`);
  }

  const bannedList = collectBannedIdeaNames(state, rejectedNames, chatHistory);
  if (bannedList.length > 0) {
    filterLines.push(
      `- TWARDY ZAKAZ POWTARZANIA: NIE proponuj żadnego z poniższych dań (wcześniej proponowanych, odrzuconych lub już zapisanych w przepiśniku) ani ich kosmetycznych przeróbek pod lekko zmienioną nazwą:\n  [${bannedList.join(" | ")}]\n  Wymyśl 4 zupełnie inne, świeże dania!`
    );
  }

  const userChatTurns = formatRecentChatTurnsForPrompt(chatHistory, 6);
  const chatContextBlock =
    userChatTurns.length > 0
      ? `\nKONTEKST Z DOTYCHCZASOWEJ ROZMOWY W CZACIE (uszanuj wcześniejsze prośby, wykluczenia i preferencje użytkowniczki):\n${userChatTurns.join("\n\n")}\n`
      : "";

  const stockRuleLine =
    effectiveSource === "free"
      ? "Nie ograniczaj wyboru ani gramatur do obecnych zapasów — jeśli składnika nie ma w domu, po prostu wpisz go w missingIngredients."
      : effectiveSource === "mixed"
        ? "Oprzyj każdy pomysł na zapasach obecnych w domu (sprawdzając ich realne ilości oraz przeliczniki [1 szt. = X g/ml]) i dobierz najwyżej 1–3 świeże składniki do dokupienia (wpisz je wszystkie w missingIngredients)."
        : "Sprawdzaj realne ilości i przeliczniki opakowań [1 szt. = X g/ml] w ZAPASACH KULINARNYCH (nie proponuj dania wymagającego 500 g mięsa ani 300 ml śmietanki, jeśli w domu jest tylko 150 g lub 1 szt. = 200 ml).";

  const isSurpriseVibe = /ZASKOCZ|POMYSŁOW/i.test(vibePrompt || "");
  const chefSkillBlock = buildChefSkillInstructions({ mode: "ideas", surprise: isSurpriseVibe, isKeto: isStrictKeto });

  const prompt = `Jesteś kreatywnym szefem kuchni i doradcą kulinarnym aplikacji „Spiżarnia Domowa”.
Zaproponuj 4 ŚWIEŻE, RÓŻNORODNE i naprawdę APETYCZNE, POMYSŁOWE propozycje na posiłek, ściśle spełniające wszystkie ustawione filtry, zachcianki użytkowniczki oraz OBOWIĄZUJĄCY TRYB DIETY.
${stockRuleLine}
${isStrictKeto ? `\n${STRICT_KETO_RULES_BLOCK}\n` : ""}
${chefSkillBlock}

WYMAGANIA I FILTRY (SPRAWDŹ KAŻDY PUNKT PRZED WYGENEROWANIEM ODPOWIEDZI!):
${filterLines.join("\n")}
${chatContextBlock}
${buildMealIdeasSchemaInstructions(state)}

DANE DOMU:
${ctx}`;

  return callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: isSurpriseVibe ? 0.8 : 0.72,
    fast: false,
    thinkingBudget: 1024,
    timeoutMs: 60000,
    normalizeResult: (raw) => {
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.ideas)
          ? raw.ideas
          : Array.isArray(raw?.proposals)
            ? raw.proposals
            : Array.isArray(raw?.meals)
              ? raw.meals
              : [];
      const cleaned = list
        .filter((it) => it && typeof it === "object")
        .map((it) => ({
          ...it,
          title: String(it.title || it.name || it.mealName || "").trim()
        }))
        .filter((it) => Boolean(it.title));
      if (cleaned.length === 0) {
        throw new Error("Brak listy pomysłów w odpowiedzi AI");
      }
      if (isStrictKeto) {
        for (const it of cleaned) {
          const v = detectKetoViolationInText(it.title);
          if (v) {
            throw new Error(`Pomysł „${it.title}” narusza dietę Keto (${v})`);
          }
          it.isKeto = true;
        }
      }
      return {
        intro: typeof raw?.intro === "string" ? raw.intro : "",
        ideas: cleaned
      };
    }
  });
}

export async function callGeminiExpandIdeaToRecipe(state, apiKey, idea, opts = {}) {
  const {
    audienceInstruction = "",
    styleHint = "",
    vibePrompt = "",
    maxTime = "",
    ingredientSource = "mixed",
    mustUseIngredients = [],
    cookedItemsToUse = [],
    ignoreCookedFridge = false,
    customCraving = "",
    chatHistory = []
  } = opts;
  const isStrictKeto =
    (typeof idea === "object" && idea !== null && idea.isKeto === true) ||
    (!(typeof idea === "object" && idea !== null && idea.isKeto === false) &&
      isStrictKetoInstruction(audienceInstruction, customCraving));
  const effectiveSource = styleHint === "only_have" ? "home" : ingredientSource || "mixed";
  const ctx = buildAiContextSummary(state, audienceInstruction, { ignoreCookedFridge });
  const ideaSummary = typeof idea === "string" ? idea : JSON.stringify(idea, null, 2);

  const extraLines = [buildIngredientSourceInstruction(effectiveSource)];
  if (typeof idea === "object" && idea !== null && typeof idea.isKeto === "boolean") {
    if (idea.isKeto) {
      extraLines.push(
        "- TEN WYBRANY POMYSŁ JEST W WERSJI KETO (isKeto: true): zachowaj niskowęglowodanowy charakter (tag \"keto\", <= 10–12 g węgli netto na porcję)."
      );
    } else {
      extraLines.push(
        "- TEN WYBRANY POMYSŁ JEST KLASYCZNY / NIE-KETO (isKeto: false): przygotuj normalny, pełnowartościowy domowy przepis z naturalnymi składnikami tego dania (NIE przerabiaj go na Keto i NIE używaj keto-zamienników!)."
      );
    }
  }
  if (typeof idea === "object" && idea !== null && Array.isArray(idea.missingIngredients)) {
    if (idea.missingIngredients.length === 0) {
      extraLines.push(
        "- SPÓJNOŚĆ Z KARTĄ POMYSŁU (ZERO NOWYCH BRAKÓW!): Karta tego pomysłu miała 0 braków (missingIngredients = []). Używaj WYŁĄCZNIE produktów obecnych w ZAPASACH KULINARNYCH (w ilościach nieprzekraczających realnego stanu i przelicznika opakowania!), DOSTĘPNYCH PRZYPRAW oraz BAZY KUCHENNEJ — nie dokładaj nowych składników spoza domu!"
      );
    } else {
      extraLines.push(
        `- SPÓJNOŚĆ Z KARTĄ POMYSŁU: Trzymaj się składników z karty pomysłu (keyIngredients + missingIngredients: ${idea.missingIngredients.join(", ")}) i nie dokładaj niespodziewanych dodatkowych produktów spoza domu.`
      );
    }
  }
  if (vibePrompt && vibePrompt.trim()) {
    extraLines.push(`- Klimat posiłku: ${vibePrompt.trim()}`);
  }
  if (maxTime) {
    extraLines.push(`- Maksymalny czas przygotowania: do ${maxTime} minut`);
  }
  if (styleHint === "only_have") {
    extraLines.push("- Użyj WYŁĄCZNIE składników, które już są w ZAPASACH KULINARNYCH, PRZYPRAWACH lub BAZIE KUCHENNEJ.");
  } else if (styleHint) {
    extraLines.push(`- Uwzględnij sprzęt / styl: ${styleHint}`);
  }
  if (Array.isArray(mustUseIngredients) && mustUseIngredients.length > 0) {
    extraLines.push(`- Obowiązkowo wykorzystaj: ${mustUseIngredients.join(", ")}`);
  }
  if (Array.isArray(cookedItemsToUse) && cookedItemsToUse.length > 0) {
    extraLines.push(`- Uwzględnij dostępne w Lodówce już ugotowane rzeczy (jeśli pasują do wybranego pomysłu): ${cookedItemsToUse.join(", ")}`);
  }
  if (customCraving && customCraving.trim()) {
    extraLines.push(`- Dodatkowe życzenie / warunek użytkowniczki (OBOWIĄZKOWO): ${customCraving.trim()}`);
  }

  const recentChat = formatRecentChatTurnsForPrompt(chatHistory, 6);
  const chatBlock =
    recentChat.length > 0
      ? `\nUSTALENIA Z ROZMOWY W CZACIE (bezwzględnie zachowaj wszystkie prośby użytkowniczki, np. wykluczone składniki, liczbę porcji, ostrość czy styl):\n${recentChat.join("\n\n")}\n`
      : "";

  const chefSkillBlock = buildChefSkillInstructions({
    mode: "recipe",
    surprise: /ZASKOCZ|POMYSŁOW/i.test(vibePrompt || ""),
    isKeto: isStrictKeto
  });

  const prompt = `Jesteś domowym szefem kuchni i dietetykiem aplikacji „Spiżarnia Domowa”.
Rozpisz poniższy WYBRANY POMYSŁ w kompletny, dopracowany, sprawdzony w praktyce przepis domowy.
Zachowaj dokładnie charakter, styl diety (Klasyczny vs Keto), smak i kluczowe składniki tego pomysłu, doprecyzuj dokładne gramatury (g/ml/szt. — dopasowane do realnego stanu zapasów w domu!), konkretne przyprawy z DOSTĘPNYCH PRZYPRAW (nie ogólnikowe „dopraw do smaku”), jasne kroki 1. 2. 3. z temperaturami i czasami w minutach oraz praktyczną wskazówkę "chefTip".
${isStrictKeto ? `\n${STRICT_KETO_RULES_BLOCK}\n` : ""}
${chefSkillBlock}

WYBRANY POMYSŁ DO ROZPISANIA:
${ideaSummary}
${extraLines.length ? `\nDODATKOWE WARUNKI:\n${extraLines.join("\n")}` : ""}${chatBlock}
${buildRecipeExtractInstructions(state)}

DANE DOMU:
${ctx}`;

  const ideaTitleFallback = typeof idea === "string" ? idea : String(idea?.title || idea?.name || "").trim();

  return callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: 0.4,
    fast: false,
    thinkingBudget: 1024,
    timeoutMs: 60000,
    normalizeResult: (raw) => {
      const norm = validateAndNormalizeAiRecipe(raw, {
        fallbackTitle: ideaTitleFallback,
        minIngredients: 2,
        requireSteps: true
      });
      if (isStrictKeto) {
        const violation = detectKetoViolationInRecipe(norm);
        if (violation) {
          throw new Error(`Rozpisany przepis narusza dietę Keto (${violation})`);
        }
        if (!Array.isArray(norm.tags)) norm.tags = [];
        if (!norm.tags.includes("keto")) norm.tags.push("keto");
      }
      return norm;
    }
  });
}

export async function callGeminiGenerateFilteredRecipe(state, apiKey, opts = {}) {
  const {
    audienceInstruction = "",
    mealCategory = "",
    maxTime = "",
    styleHint = "",
    mustUseIngredients = [],
    customCraving = "",
    rejectedNames = []
  } = opts;

  const ctx = buildAiContextSummary(state, audienceInstruction);
  const filterLines = [];
  if (mealCategory && mealCategory !== "any") filterLines.push(`- Pora posiłku / kategoria: WYŁĄCZNIE "${mealCategory}"`);
  if (maxTime) filterLines.push(`- Maksymalny czas przygotowania: do ${maxTime} minut`);
  if (styleHint === "only_have") {
    filterLines.push("- Użyj WYŁĄCZNIE składników, które już są w ZAPASACH KULINARNYCH lub BAZIE KUCHENNEJ (zero dokupowania!).");
  } else if (styleHint) {
    filterLines.push(`- Sprzęt / styl przygotowania: ${styleHint}`);
  }
  if (Array.isArray(mustUseIngredients) && mustUseIngredients.length > 0) {
    filterLines.push(`- OBOWIĄZKOWO wykorzystaj w przepisie: ${mustUseIngredients.join(", ")}`);
  }
  if (customCraving && customCraving.trim()) {
    filterLines.push(`- Dodatkowe życzenie użytkowniczki: ${customCraving.trim()}`);
  }
  if (Array.isArray(rejectedNames) && rejectedNames.length > 0) {
    filterLines.push(`- NIE proponuj ponownie tych odrzuconych dań: ${rejectedNames.slice(-10).join(", ")}. Wymyśl coś zupełnie innego!`);
  }

  const prompt = `Jesteś domowym szefem kuchni i dietetykiem aplikacji „Spiżarnia Domowa”.
Wymyśl 1 konkretny, dopracowany przepis dopasowany do pory posiłku oraz sekcji OBOWIĄZUJĄCY TRYB DIETY, który najlepiej wykorzystuje obecne zapasy (priorytetowo OTWARTE OPAKOWANIA i KRÓTKI TERMIN).

WYMAGANIA DO TEGO PRZEPISU:
${filterLines.length ? filterLines.join("\n") : "- Wybierz najlepsze smaczne danie z obecnych zapasów."}

${buildRecipeExtractInstructions(state)}

DANE DOMU:
${ctx}`;

  return callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: 0.5,
    fast: false,
    thinkingBudget: 512,
    timeoutMs: 60000,
    normalizeResult: (raw) =>
      validateAndNormalizeAiRecipe(raw, {
        minIngredients: 2,
        requireSteps: true
      })
  });
}

export async function callGeminiGenerateMealPlan(state, apiKey, { audienceInstruction = "", daysCount = 4, customHint = "", rejectedNames = [] } = {}) {
  const ctx = buildAiContextSummary(state, audienceInstruction);
  const count = Math.min(7, Math.max(2, Number(daysCount) || 4));
  const upcomingDays = [];
  for (let i = 0; i < count; i++) {
    const iso = getDateStrWithOffset(i);
    const label = i === 0 ? `Dziś (${getPolishDayName(iso)})` : i === 1 ? `Jutro (${getPolishDayName(iso)})` : getPolishDayName(iso);
    upcomingDays.push(`- dzień ${i + 1}: dateStr="${iso}", day="${label}"`);
  }

  const allowedCats = getAllCategories(state)
    .filter((c) => c.includeInRecipes !== false)
    .map((c) => `"${c.key}"`)
    .join(", ");

  const recentBanLine =
    Array.isArray(rejectedNames) && rejectedNames.length > 0
      ? `UNIKAJ POWTARZANIA OSTATNIO PROPONOWANYCH DAŃ: [${rejectedNames.slice(-20).join(" | ")}]\n`
      : "";

  const prompt = `Jesteś domowym analitykiem kuchni „Spiżarnia Domowa”.
Ułóż praktyczny, różnorodny plan obiadów na ${count} dni („zero marnowania”) zgodnie z sekcją OBOWIĄZUJĄCY TRYB DIETY, priorytetowo zużywając OTWARTE OPAKOWANIA, KRÓTKIE TERMINY i obecne zapasy (każdy dzień ma mieć inny charakter i inny główny składnik!).
${customHint ? `DODATKOWE WSKAZÓWKI UŻYTKOWNICZKI: ${customHint}\n` : ""}${recentBanLine}Dni do zaplanowania:
${upcomingDays.join("\n")}

Zwróć WYŁĄCZNIE poprawny JSON po polsku:
{
  "summary": "Krótkie 1-2 zdaniowe podsumowanie planu",
  "days": [
    {
      "dateStr": "${getDateStrWithOffset(0)}",
      "day": "Dziś (${getPolishDayName(getDateStrWithOffset(0))})",
      "slot": "obiad",
      "mealName": "Konkretna nazwa obiadu",
      "isKeto": false,
      "macrosSummary": "~520 kcal · B: 34g · W netto: 42g",
      "kidsSide": "wypełnij wyłącznie w trybie Wspólny posiłek (Keto + dodatek) — sama treść dodatku bez prefiksu 'Dla dzieci:' i bez imion; w przeciwnym razie pusty string",
      "prepNote": "np. 🧊 Wyjąć mięso z zamrażarki wieczorem (lub pusty string)",
      "usesExpiring": ["Nazwa produktu z krótkim terminem lub otwartego"],
      "missingIngredients": [{ "name": "Brokuł", "amount": 1, "unit": "szt.", "category": "Warzywa" }]
    }
  ]
}
(Uwaga: ustaw "isKeto": true wyłącznie wtedy, gdy OBOWIĄZUJĄCY TRYB DIETY wymaga Keto/Wspólnego posiłku albo gdy danie naturalnie ma <= 12 g węgli netto na porcję.)
Dozwolone kategorie w missingIngredients: ${allowedCats}.
Dozwolone jednostki w missingIngredients: "g", "kg", "ml", "l", "szt.".

DANE DOMU:
${ctx}`;

  return callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: 0.5,
    fast: false,
    thinkingBudget: 512,
    timeoutMs: 65000
  });
}

export async function callGeminiAuditPantry(state, apiKey, audienceInstruction = "") {
  const ctx = buildAiContextSummary(state, audienceInstruction);
  const emptyCount = findEmptyZeroStockProducts(state).length;
  const allowedCats = getAllCategories(state)
    .map((c) => `"${c.key}"`)
    .join(", ");

  const prompt = `Jesteś analitykiem domowej spiżarni i zakupów aplikacji „Spiżarnia Domowa”.
Przeanalizuj poniższe dane i przygotuj konkretny, zwięzły raport:
1. "urgentExpiring": produkty otwarte i z krótkim terminem — co z nimi szybko zrobić (konkretne pomysły).
2. "shoppingDuplicates": czy na liście zakupów są pozycje, które już są w dużym zapasie w domu.
3. "restockSuggestions": co ważnego się kończy (poniżej progu alertu) i jeszcze nie ma tego na liście zakupów.
(Informacyjnie: w bazie jest ${emptyCount} pustych kart ze stanem 0 bez progu alertu.)

Zwróć WYŁĄCZNIE poprawny JSON po polsku:
{
  "summary": "Krótkie podsumowanie stanu spiżarni (1-2 zdania)",
  "urgentExpiring": [{ "item": "Nazwa produktu", "advice": "Jak szybko zużyć" }],
  "shoppingDuplicates": [{ "item": "Nazwa z zakupów", "reason": "Masz już X w Spiżarni" }],
  "restockSuggestions": [{ "name": "Nazwa", "reason": "Kończy się w domu", "category": "Nabiał" }]
}
Dozwolone kategorie: ${allowedCats}.

DANE DOMU:
${ctx}`;

  return callGeminiUnified(apiKey, [{ text: prompt }], { expectJson: true, temperature: 0.25 });
}

export async function callGeminiAssistantChat(
  state,
  apiKey,
  chatHistory,
  userMessage,
  audienceInstruction = "",
  opts = {}
) {
  const { activeFiltersSummary = "", ingredientSource = "home", rejectedNames = [] } = opts;
  const ctx = buildAiContextSummary(state, audienceInstruction);
  const msgNorm = normSimple(userMessage);

  // Include full details ONLY for saved recipes that explicitly match words in user's message
  const allRecipes = state?.recipes || [];
  const matchedRecipes = allRecipes.filter((r) => {
    const rNorm = normSimple(r.name);
    if (!rNorm) return false;
    if (msgNorm.includes(rNorm)) return true;
    const words = rNorm.split(/\s+/).filter((w) => w.length >= 4);
    return words.some((w) => msgNorm.includes(w));
  });
  const detailedRecipes = matchedRecipes.slice(0, 8).map((r) => ({
    id: r.id,
    name: r.name,
    mealCategory: r.mealCategory || "Obiady",
    portions: r.portions || 2,
    prepTime: r.prepTime || null,
    tags: r.tags || [],
    kidsSideNote: r.kidsSideNote || "",
    notes: r.notes || "",
    ingredients: (r.ingredients || []).map((ing) => ({
      name: getRecipeIngredientName(state, ing),
      mode: ing.mode || (ing.unit === "status" ? "status" : "quantity"),
      amount: ing.amount,
      unit: ing.unit,
      category: ing.category
    }))
  }));

  const recentTurns = formatRecentChatTurnsForPrompt(chatHistory, 10);
  const bannedIdeas = collectBannedIdeaNames(state, rejectedNames, chatHistory);

  const upcomingDatesRef = [0, 1, 2, 3, 4, 5, 6]
    .map((off) => {
      const iso = getDateStrWithOffset(off);
      const tag = off === 0 ? "dziś" : off === 1 ? "jutro" : off === 2 ? "pojutrze" : "";
      return `${getPolishDayName(iso)}${tag ? ` (${tag})` : ""} = ${iso}`;
    })
    .join(", ");

  const filtersBlock = activeFiltersSummary
    ? `\nAKTYWNE FILTRY USTAWIONE PRZEZ UŻYTKOWNICZKĘ W PANELU ASYSTENTA (trzymaj się ich, CHYBA ŻE w NOWEJ WIADOMOŚCI poniżej użytkowniczka wyraźnie prosi o coś innego — jej słowa w wiadomości mają zawsze pierwszeństwo!):\n${activeFiltersSummary}\n`
    : "";

  const bannedBlock =
    bannedIdeas.length > 0
      ? `\nZAKAZ POWTARZANIA PRZY NOWYCH POMYSŁACH ("ideas"): NIE proponuj ponownie żadnego z tych dań (wcześniej proponowanych w sesji ani już zapisanych w przepiśniku użytkowniczki), chyba że użytkowniczka wprost wymieni dane danie po nazwie/numerze:\n[${bannedIdeas.join(" | ")}]\n`
      : "";

  const prompt = `Jesteś inteligentnym, kreatywnym i konwersacyjnym Szefem Kuchni / Asystentem aplikacji „Spiżarnia Domowa”.
Rozmawiasz z użytkowniczką po polsku — naturalnie, konkretnie, bez lania wody, zawsze używając dokładnych miar (g, kg, ml, l, szt. — NIGDY szklanek ani łyżek!).

ZASADA PAMIĘCI I POSŁUSZEŃSTWA (NAJWYŻSZY PRIORYTET!):
- Uważnie przeczytaj DOTYCHCZASOWĄ ROZMOWĘ oraz NOWĄ WIADOMOŚĆ UŻYTKOWNICZKI.
- NIGDY nie gub warunków podanych przez użytkowniczkę we wcześniejszych wiadomościach ani w filtrach (np. wykluczonych składników „bez X”, wymaganych składników, pory posiłku, limitu czasu, ostrości, sprzętu, liczby porcji), dopóki użytkowniczka sama ich nie odwoła!
- Domyślne podejście do składników (o ile użytkowniczka nie napisała w wiadomości inaczej): ${buildIngredientSourceInstruction(ingredientSource)}

Zwróć WYŁĄCZNIE poprawny JSON o następującej strukturze:
{
  "reply": "Twoja odpowiedź tekstowa dla użytkowniczki (krótka, konkretna i pomocna)",
  "ideas": null,
  "recipe": null,
  "targetExistingRecipeId": null,
  "plan": null,
  "proposedActions": []
}

KIEDY WYPEŁNIAĆ DODATKOWE POLA JSON (BARDZO WAŻNE!):
1. "ideas" (BURZA MÓZGÓW / SZUKANIE POMYSŁÓW): Wypełnij tablicą 4 RÓŻNORODNYCH, CAŁKIEM NOWYCH pomysłów ZAWSZE, gdy:
   - użytkowniczka pyta otwarcie o pomysły / inspiracje (np. "co mogę zrobić z kurczaka?", "jakieś fajne pomysły na szybki obiad?", "mam otwartą śmietankę, podpowiedz coś", "chcę coś kremowego na kolację", "daj inne pomysły", "coś bardziej pikantnego"),
   - użytkowniczka szuka kierunku i jeszcze NIE wybrała jednego konkretnego dania.
   Wtedy zostaw "recipe": null, żeby użytkowniczka mogła spokojnie wybrać jeden z 4 pomysłów albo dopytać!
   Struktura tablicy "ideas" (wstaw tablicę 4 obiektów bezpośrednio do pola "ideas"):
   ${buildMealIdeasArraySchemaInstructions(state)}

2. "recipe" (PEŁNY PRZEPIS): Wypełnij pełnym, dopracowanym obiektem przepisu (i zostaw "ideas": null) TYLKO wtedy, gdy:
   - użytkowniczka prosi o konkretne danie po nazwie (np. "daj przepis na szakszukę", "zrób przepis na pad thai z kurczakiem"),
   - użytkowniczka wybiera / łączy wcześniejsze pomysły z rozmowy (np. "rozpisz nr 2", "wybieram ten z piekarnika", "połącz pomysł 1 z 3 w przepis") — zachowaj wtedy styl diety (Klasyczny vs Keto) wybranego pomysłu oraz wszystkie warunki z rozmowy!,
   - użytkowniczka prosi o modyfikację poprzedniego przepisu z rozmowy (np. "zamień kurczaka na indyka", "zrób na 4 porcje", "dodaj boczek", "przerób to na keto") — zwróć zaktualizowany kompletny obiekt "recipe",
   - użytkowniczka prosi o przerobienie jej zapisanego przepisu z bazy — wypełnij "recipe" ORAZ wpisz ID tego oryginalnego przepisu w "targetExistingRecipeId" (np. "r_123").
   Gdy wypełniasz "recipe", jego struktura MUSI być zgodna z:
   ${buildRecipeExtractInstructions(state)}

3. "plan": Wypełnij obiektem planu { "summary": "...", "days": [{ "dateStr": "YYYY-MM-DD", "day": "Środa", "slot": "obiad", "mealName": "...", "isKeto": true, "macrosSummary": "~450 kcal · W: 6g", "kidsSide": "", "prepNote": "", "usesExpiring": [], "missingIngredients": [{ "name": "...", "amount": 1, "unit": "szt.", "category": "Warzywa" }] }] } TYLKO wtedy, gdy użytkowniczka prosi o plan posiłków/obiadów/śniadań/kolacji na kilka dni ("slot" ustaw z ["sniadanie", "obiad", "kolacja", "przekaska"] zgodnie z porą posiłku, domyślnie "obiad"). (Kalendarz dat: ${upcomingDatesRef}).

4. "proposedActions": Tablica akcji do zatwierdzenia 1 kliknięciem przez użytkowniczkę. Wypełnij TYLKO gdy użytkowniczka wyraźnie prosi o operację na zakupach, kalendarzu lub stanie spiżarni (nigdy nie wymyślaj niechcianych akcji!). Dozwolone typy obiektów w "proposedActions":
   - Dopisanie do listy zakupów:
     { "type": "add_shopping", "label": "Dopisz do zakupów (Lidl): Masło, Jajka", "listName": "Lidl lub Ogólna", "items": [{ "name": "Masło", "amount": 200, "unit": "g", "category": "Nabiał" }] }
   - Aktualizacja stanu produktu w Spiżarni / otwartego opakowania:
     { "type": "update_pantry", "label": "Śmietanka 30%: oznacz jako otwarte (zostało 1/2)", "productName": "Dokładna nazwa produktu", "location": "lodowka", "stockDelta": null, "setStock": null, "unit": "szt.", "setStatus": null, "setOpened": true, "openedFraction": 0.5, "openedRemaining": null, "openedUnit": null }
     (Uwaga: "stockDelta" np. -200 gdy mówi "zużyłam 200 g masła"; "setStatus" z ["ok","low","out"] dla przypraw; "setOpened": false gdy mówi "zużyłam do końca otwarte opakowanie").
   - Dodanie pojedynczego posiłku do Kalendarza posiłków:
     { "type": "add_calendar", "label": "Dodaj do Kalendarza na Środę (Kolacja): Kurczak keto", "dateStr": "YYYY-MM-DD", "slot": "obiad", "title": "Nazwa dania", "recipeId": null, "prepNote": "" }
     (Uwaga: pole "slot" MUSI mieć wartość z ["sniadanie", "obiad", "kolacja", "przekaska"] dopasowaną do pory posiłku z rozmowy — np. śniadanie -> "sniadanie", obiad/zupa -> "obiad", kolacja -> "kolacja", przekąska/deser/lunchbox -> "przekaska").
${filtersBlock}${bannedBlock}
SZCZEGÓŁY PASUJĄCYCH ZAPISANYCH PRZEPISÓW Z BAZY (wyłącznie gdy użytkowniczka o nie pyta lub chce je przerobić):
${detailedRecipes.length ? JSON.stringify(detailedRecipes, null, 2) : "brak"}

DANE DOMU:
${ctx}

DOTYCHCZASOWA ROZMOWA:
${recentTurns.length ? recentTurns.join("\n\n") : "(początek rozmowy)"}

NOWA WIADOMOŚĆ UŻYTKOWNICZKI (SPEŁNIJ WSZYSTKIE ZAWARTE W NIEJ PROŚBY!):
${userMessage}`;

  return callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: 0.6,
    fast: false,
    thinkingBudget: 1024,
    timeoutMs: 65000,
    normalizeResult: (raw) => {
      const obj = Array.isArray(raw) ? raw.find((el) => el && typeof el === "object") : raw;
      if (!obj || typeof obj !== "object") {
        throw new Error("Niepoprawna odpowiedź czatu AI");
      }
      let normRecipe = null;
      if (obj.recipe && typeof obj.recipe === "object") {
        normRecipe = validateAndNormalizeAiRecipe(obj.recipe, { minIngredients: 1, requireSteps: true });
      }
      const rawIdeas = Array.isArray(obj.ideas)
        ? obj.ideas
        : Array.isArray(obj.ideas?.ideas)
          ? obj.ideas.ideas
          : null;
      const normIdeas = rawIdeas
        ? rawIdeas
            .filter((it) => it && typeof it === "object")
            .map((it) => ({ ...it, title: String(it.title || it.name || it.mealName || "").trim() }))
            .filter((it) => Boolean(it.title))
        : null;
      const asksExplicitRecipe =
        /\b(przepis\s+na|daj\s+przepis|wyszukaj\s+przepis|znajdz\s+przepis|uloz\s+przepis|rozpisz)\b/.test(msgNorm);
      if (asksExplicitRecipe && !normRecipe && (!normIdeas || normIdeas.length === 0) && !obj.plan) {
        throw new Error("AI nie dołączyło przepisu do odpowiedzi");
      }
      return {
        ...obj,
        reply: String(obj.reply || obj.text || obj.message || "").trim(),
        ideas: normIdeas && normIdeas.length > 0 ? normIdeas : null,
        recipe: normRecipe
      };
    }
  });
}

export async function callGeminiCookingStepHelp(state, apiKey, recipe, stepIdx, stepText, question) {
  const ingLines = (recipe?.ingredients || [])
    .map((ing) => {
      const name = getRecipeIngredientName(state, ing);
      if (ing.mode === "status" || ing.unit === "status") return `- ${name} (przyprawa)`;
      return `- ${name}: ${formatNum(ing.amount)} ${ing.unit}`;
    })
    .join("\n");
  const availableStock = (state?.products || [])
    .filter((p) => isCategoryIncludedInRecipes(state, p.category) && (p.mode === "status" ? p.status !== "out" : getTotalStock(p) > 0))
    .map((p) => p.name)
    .slice(0, 60)
    .join(", ");

  const prompt = `Jesteś pomocnym asystentem gotowania na żywo w kuchni aplikacji „Spiżarnia Domowa”.
Użytkowniczka właśnie gotuje przepis: „${recipe?.name || "Przepis"}” i jest na KROKU ${stepIdx + 1}:
„${stepText}”

Składniki przepisu:
${ingLines || "- brak"}

Dostępne produkty w domu użytkowniczki (na wypadek zamienników):
${availableStock || "brak listy"}

PYTANIE UŻYTKOWNICZKI:
${question}

Odpowiedz po polsku BARDZO zwięźle (2–4 konkretne zdania, bez lania wody, używaj dokładnych miar g/ml/°C/min, gotowe do szybkiego przeczytania w trakcie gotowania).`;

  return callGeminiUnified(apiKey, [{ text: prompt }], { expectJson: false, temperature: 0.35, fast: true });
}

export async function callGeminiGenerateFullMenu(
  state,
  apiKey,
  {
    audienceInstruction = "",
    scope = "day",
    startDateStr = "",
    targetDates = [],
    includeSnacks = false,
    ingredientSource = "mixed",
    menuStyle = "surprise",
    customHint = ""
  } = {}
) {
  const isStrictKeto = isStrictKetoInstruction(audienceInstruction, customHint);
  const isWeekScope = scope === "week";
  const ctx = buildAiContextSummary(state, audienceInstruction, { compact: isWeekScope });
  const isMissingDinners = scope === "missing_dinners" && Array.isArray(targetDates) && targetDates.length > 0;
  const count = isMissingDinners ? targetDates.length : isWeekScope ? 7 : 1;
  const baseDate = startDateStr ? new Date(`${startDateStr}T12:00:00`) : new Date();
  const expectedDays = [];
  const daysSpec = [];
  if (isMissingDinners) {
    targetDates.forEach((iso, i) => {
      const dayName = getPolishDayName(iso);
      expectedDays.push({ dateStr: iso, day: dayName });
      daysSpec.push(`- dzień ${i + 1}: dateStr="${iso}", day="${dayName}"`);
    });
  } else {
    for (let i = 0; i < count; i++) {
      const d = new Date(baseDate.getTime());
      d.setDate(d.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const dayNum = String(d.getDate()).padStart(2, "0");
      const iso = `${y}-${m}-${dayNum}`;
      const dayName = getPolishDayName(iso);
      expectedDays.push({ dateStr: iso, day: dayName });
      daysSpec.push(`- dzień ${i + 1}: dateStr="${iso}", day="${dayName}"`);
    }
  }
  const firstExpected = expectedDays[0] || { dateStr: getDateStrWithOffset(0), day: getPolishDayName(getDateStrWithOffset(0)) };

  const allowedCats = getAllCategories(state)
    .filter((c) => c.includeInRecipes !== false)
    .map((c) => `"${c.key}"`)
    .join(", ");

  const slotsDesc = isMissingDinners
    ? `WYŁĄCZNIE 1 posiłek dziennie: "obiad" (Obiad) na podane puste dni tygodnia`
    : includeSnacks
      ? `4 posiłki dziennie: "sniadanie" (Śniadanie), "obiad" (Obiad), "przekaska" (Przekąska), "kolacja" (Kolacja)`
      : `3 posiłki dziennie: "sniadanie" (Śniadanie), "obiad" (Obiad), "kolacja" (Kolacja)`;

  const scopeTitle = isMissingDinners
    ? `brakujące obiady na ${count} dni tygodnia`
    : count === 1
      ? "1 dzień"
      : "cały tydzień (7 dni)";

  const sourceInstr = buildIngredientSourceInstruction(ingredientSource);
  const chefSkillBlock = buildChefSkillInstructions({
    mode: "menu",
    surprise: menuStyle !== "classic",
    isKeto: isStrictKeto
  });

  const slotsDietaryGuide = isStrictKeto
    ? `DOPASUJ POSIŁKI DO PORY DNIA W 100% W DIECIE KETO (<= 10–12 g W netto na posiłek, ~25–30 g W dziennie!):
- "sniadanie": zróżnicowane prawdziwe śniadania KETO — przeplataj: keto śniadania na słodko i keto-wypieki (np. placuszki, naleśniki lub gofry z mąki migdałowej/kokosowej i erytrytolu z mascarpone/śmietanką i malinami/borówkami), świeże keto bułeczki lub chlebek migdałowo-twarogowy z dodatkami oraz wytrawne dania jajeczne (szakszuka z fetą, omlety, frittaty, pasty z awokado/łososiem). ZERO owsianki, płatków owsianych, zwykłego mleka, gruszek, bananów i zwykłego chleba!
- "obiad": pełnowartościowe, różnorodne obiady KETO (mięsa, ryby, dania z woka na ryżu z kalafiora, makaron z cukinii w kremowym sosie, aromatyczne curry kokosowe BEZ zwykłego ryżu, zapiekanki serowo-warzywne, sycące zupy Keto). ZERO zwykłego ryżu, kasz, ziemniaków i makaronu pszennego!
- "kolacja": lżejsze i pyszne kolacje KETO (sałatki z grillowanym halloumi/kurczakiem/boczkiem/łososiem i prażonymi orzechami, ciepłe keto tosty migdałowe lub serowe wrapy, kremy warzywne ze śmietanką, lekkie dania jajeczno-serowe).
- "przekaska": lekkie przekąski KETO (mus z mascarpone z erytrytolem i owocami jagodowymi, keto babeczki/ciasteczka migdałowe, orzechy pekan/migdały, koreczki serowo-wędlinowe, koktajl na mleczku kokosowym).`
    : `DOPASUJ POSIŁKI DO PORY DNIA:
- "sniadanie": zróżnicowane prawdziwe śniadania (na zmianę: na słodko np. owsianka/placuszki, kanapki/tosty, dania jajeczne, twarożki — stosownie do wybranej diety).
- "obiad": pełnowartościowe, różnorodne obiady (klasyczne, zupy, makarony/kasze, piekarnik/patelnia — stosownie do wybranej diety).
- "kolacja": lżejsze i przyjemne kolacje (sałatki, ciepłe tosty/wrapy, lekkie dania na ciepło, kolacje serowo-nabiałowe — bez ciężkich dwudaniowych obiadów).
- "przekaska": lekkie przekąski (owoce z jogurtem, mały deser, słona przekąska, smoothie lub pozycja do lunchboxa).`;

  const exampleIsKeto = isStrictKeto ? "true" : "false";
  const exampleBreakfastMacros = isStrictKeto ? "~430 kcal · W: 6g" : "~390 kcal · W: 38g";
  const exampleDinnerMacros = isStrictKeto ? "~560 kcal · W: 8g" : "~540 kcal · W: 45g";
  const exampleSupperMacros = isStrictKeto ? "~380 kcal · W: 5g" : "~350 kcal · W: 24g";

  const prompt = `Jesteś dietetykiem i szefem kuchni aplikacji „Spiżarnia Domowa”.
Ułóż gotowy, różnorodny, POMYSŁOWY i praktyczny jadłospis (${scopeTitle}) — ${slotsDesc}.
ŚCIŚLE PRZESTRZEGAJ sekcji OBOWIĄZUJĄCY TRYB DIETY${isStrictKeto ? " (CAŁY JADŁOSPIS MUSI BYĆ W 100% ŚCISŁYM KETO!)" : " (nie narzucaj Keto, jeśli wybrano zróżnicowany domowy jadłospis lub tryb Zwykły!)"}.
${isStrictKeto ? `\n${STRICT_KETO_RULES_BLOCK}\n` : ""}
${chefSkillBlock}
${slotsDietaryGuide}
${sourceInstr}
Możesz też (ale nie musisz) wykorzystywać pasujące ZAPISANE PRZEPISY UŻYTKOWNICZKI${isStrictKeto ? " (WYŁĄCZNIE te zgodne z Keto, oznaczone [Keto]!)" : ""} (wpisując ich "recipeId" tylko jeśli używasz zapisanego przepisu).
WAŻNE O DATACH: Zwróć DOKŁADNIE ${expectedDays.length} dni z poniższej listy i użyj DOKŁADNIE podanych wartości "dateStr" oraz "day" (NIE wstawiaj dzisiejszej daty, jeśli wybrano inny termin!).
${customHint ? `DODATKOWE ŻYCZENIE UŻYTKOWNICZKI: ${customHint}\n` : ""}
Dni do zaplanowania:
${daysSpec.join("\n")}

Zwróć WYŁĄCZNIE poprawny JSON po polsku:
{
  "summary": "Krótkie 1-2 zdaniowe podsumowanie jadłospisu",
  "days": [
    {
      "dateStr": "${firstExpected.dateStr}",
      "day": "${firstExpected.day}",
      "meals": [
        ${
          isMissingDinners
            ? `{
          "slot": "obiad",
          "title": "Nazwa obiadu",
          "recipeId": null,
          "isKeto": ${exampleIsKeto},
          "macrosSummary": "${exampleDinnerMacros}",
          "prepNote": "np. 🧊 Wyjąć mięso rano"
        }`
            : `{
          "slot": "sniadanie",
          "title": "Nazwa śniadania",
          "recipeId": null,
          "isKeto": ${exampleIsKeto},
          "macrosSummary": "${exampleBreakfastMacros}",
          "prepNote": ""
        },
        {
          "slot": "obiad",
          "title": "Nazwa obiadu",
          "recipeId": null,
          "isKeto": ${exampleIsKeto},
          "macrosSummary": "${exampleDinnerMacros}",
          "prepNote": "np. 🧊 Wyjąć mięso rano"
        },
        {
          "slot": "kolacja",
          "title": "Nazwa kolacji",
          "recipeId": null,
          "isKeto": ${exampleIsKeto},
          "macrosSummary": "${exampleSupperMacros}",
          "prepNote": ""
        }`
        }
      ]
    }
  ],
  "missingIngredients": [
    { "name": "Brokuł", "amount": 1, "unit": "szt.", "category": "Warzywa" }
  ]
}
(Uwaga: pole "isKeto" ustawiaj na true wtedy, gdy wybrano tryb Tylko Keto / Wspólny albo gdy dany posiłek ma <= 12 g węglowodanów netto na porcję; dla dań tradycyjnych ustawiaj false.)
Dozwolone wartości "slot": ${isMissingDinners ? '"obiad"' : `"sniadanie", "obiad", "kolacja"${includeSnacks ? ', "przekaska"' : ""}`}.
Dozwolone kategorie w missingIngredients: ${allowedCats}.
Dozwolone jednostki w missingIngredients: "g", "kg", "ml", "l", "szt.".

DANE DOMU:
${ctx}`;

  const result = await callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: 0.5,
    fast: false,
    thinkingBudget: 512,
    timeoutMs: isWeekScope ? 95000 : 65000,
    normalizeResult: (raw) => {
      if (!raw || typeof raw !== "object" || !Array.isArray(raw.days) || raw.days.length === 0) {
        throw new Error("Brak dni w wygenerowanym jadłospisie");
      }
      if (isStrictKeto) {
        for (const dayObj of raw.days) {
          const meals = Array.isArray(dayObj?.meals) ? dayObj.meals : [];
          for (const meal of meals) {
            if (!meal?.title) continue;
            const violation = detectKetoViolationInText(meal.title, meal.macrosSummary || "");
            if (violation) {
              throw new Error(`Posiłek „${meal.title}” narusza zasady Keto (${violation})`);
            }
            meal.isKeto = true;
          }
        }
      }
      return raw;
    }
  });

  if (result && Array.isArray(result.days) && expectedDays.length > 0) {
    result.days = result.days.slice(0, expectedDays.length).map((d, idx) => ({
      ...d,
      dateStr: expectedDays[idx].dateStr,
      day: expectedDays[idx].day
    }));
  }
  return result;
}

export async function callGeminiReceipt(state, apiKey, dataUrls) {
  const arr = (Array.isArray(dataUrls) ? dataUrls : [dataUrls]).filter(Boolean).slice(0, 5);
  const allowedCats = getAllCategories(state)
    .map((c) => `"${c.key}"`)
    .join(", ");

  const existingProducts = (state?.products || [])
    .slice(0, 180)
    .map((p) => {
      const pkg =
        p.mode === "quantity" && p.unit === "szt." && p.packageAmount > 0 && p.packageUnit
          ? `, 1 szt.=${formatNum(p.packageAmount)}${p.packageUnit}`
          : "";
      const u = p.mode === "status" ? "status (przyprawa/pojemnik)" : p.unit || "szt.";
      return `- id:"${p.id}" | "${p.name}" | kat:"${p.category}" | jednostka:${u}${pkg}`;
    })
    .join("\n");

  const openShopping = [...(state?.shoppingList || [])]
    .sort((a, b) => Number(Boolean(b?.checked)) - Number(Boolean(a?.checked)))
    .slice(0, 120)
    .map((i) => {
      const listObj = (state?.shoppingLists || []).find((l) => l.id === i.listId);
      const listName = listObj ? listObj.name : "Ogólna";
      const qty = i.amount && i.unit && i.unit !== "status" ? ` (${formatNum(i.amount)} ${i.unit})` : "";
      const st = i.checked ? " [odhaczone w sklepie]" : "";
      return `- shopId:"${i.id}" | "${i.name}"${qty} | lista:"${listName}"${st}`;
    })
    .join("\n");

  const promptText = `Odczytaj wszystkie kupione produkty z ${
    arr.length > 1
      ? `tych ${arr.length} zdjęć / screenów paragonu (mogą to być kolejne części długiego paragonu z zakładką albo kolejne ekrany e-paragonu — połącz je w jedną listę i USUŃ zduplikowane pozycje powtarzające się na łączeniu zdjęć)`
      : "tego zdjęcia / screena paragonu sklepowego"
  }.

ZASADY KRYTYCZNE:
1. CAŁKOWICIE POMIŃ (nie dodawaj do "items"):
   - reklamówki, torby zakupowe, siatki, opakowania zwrotne, kaucje za butelki/puszki,
   - wiersze rabatów/opustów (np. "RABAT", "OPUST", "PROMOCJA"), sumy częściowe, kwoty PLN, podatki PTU/VAT, numery kart, płatności.
   - Nie zwracaj żadnych cen ani kwot.
2. ROZSZYFRUJ SKRÓTY PARAGONOWE na czyste, naturalne polskie nazwy produktów:
   - Np. "SER MOZZAR.BIEDR.125G" -> "Mozzarella", "FILET KURCZ.LUZ" -> "Pierś z kurczaka", "PAP.TOAL.RUMIAN.8SZT" -> "Papier toaletowy", "ROGAL 7DAYS MAX 80G" -> "Rogalik 7Days".
3. DOPASOWANIE DO SPIŻARNI UŻYTKOWNICZKI ("matchedProductId"):
   - Jeśli pozycja z paragonu to ten sam produkt co na liście ISTNIEJĄCYCH PRODUKTÓW W DOMU poniżej, wpisz jego dokładne "id" w "matchedProductId", użyj jego nazwy w "name" oraz PRZELICZ kupioną ilość na jego jednostkę z domu!
   - Np. jeśli w domu jest "Pierś z kurczaka" w "g", a na paragonie "0,642 kg", zwróć "amount": 642, "unit": "g". Jeśli w domu jest "Mozzarella" w "szt.", a na paragonie "2 x 125g", zwróć "amount": 2, "unit": "szt.".
   - Jeśli produktu nie ma w domu, ustaw "matchedProductId": null.
4. DOPASOWANIE DO LISTY ZAKUPÓW ("matchedShoppingId"):
   - Jeśli kupiona pozycja odpowiada czemuś z AKTUALNEJ LISTY ZAKUPÓW poniżej (nawet pod ogólniejszą nazwą, np. na liście "rogalik" albo "chusteczki", a na paragonie "7DAYS" / "CHUST.DADA"), wpisz jej "shopId" w "matchedShoppingId". Każdą pozycję z listy zakupów dopasuj maksymalnie raz. W przeciwnym razie ustaw null.
5. JEDNOSTKI I GRAMATURY (ZASADY KRYTYCZNE — zakaz absurdów typu „510 szt. gruszek” albo „1520 g kurczaka”!):
   - Dozwolone "unit" dla mode="quantity": WYŁĄCZNIE "szt.", "g", "kg", "ml", "l".
   - UWAGA NA WAGĘ NA PARAGONIE: jeśli przy owocach, warzywach, mięsie lub wędlinie na paragonie jest waga ułamkowa (np. "0,510", "0,730", "1,520 kg", "0,642 x 19,99"), to ZAWSZE jest waga w "kg" (np. "amount": 0.51, "unit": "kg"; "amount": 0.73, "unit": "kg"; "amount": 1.52, "unit": "kg") — NIGDY NIE ZAMIENIAJ jej na "szt." (błąd krytyczny: "510 szt." gruszek)! Nawet jeśli w domu istniał produkt z błędną jednostką "szt.", dla owoców/warzyw/mięsa z wagi użyj "kg" (powyżej 0.3 kg) lub "g" (poniżej 300 g).
   - Produkty powyżej 1000 g ZAWSZE zapisuj w "kg" (np. "1.52 kg" zamiast "1520 g"), a płyny powyżej 1000 ml w "l" (chyba że to paczki na sztuki, np. "2 szt." mleka z "packageAmount": 1000, "packageUnit": "ml").
   - Orzechy, bakalie, pestki, nasiona, mąki, kasze, ryż, płatki, erytrytol, kakao (np. "ORZECHY PEKAN 150G", "MAKA MIGDAL.500G"): ZAWSZE zapisuj w "g" (lub "kg" od 1000 g), np. "amount": 150, "unit": "g" — NIE zapisuj pojedynczej paczki orzechów jako gołe "1 szt." bez wagi! Jeśli gramatura nie jest wprost napisana na paragonie, oszacuj realistyczną wagę w "g" (np. 150–200 g dla orzechów, 500 g dla mąki migdałowej).
   - Pozostałe produkty paczkowane / butelkowane / słoiki / nabiał na sztuki (np. "Mozzarella 125g x 2", "Mleko 1L x 3", "Serek Bieluch 150g", "Płyn do naczyń 500ml"): ustaw "mode": "quantity", "unit": "szt.", "amount": liczba sztuk (np. 2), a pojemność 1 opakowania ZAWSZE wpisz w "packageAmount" (np. 125) i "packageUnit" ("g" / "ml" / "kg" / "l").
   - Przyprawy i suszone zioła w torebkach/słoiczkach (np. "Papryka słodka 20g", "Oregano", "Pieprz czarny"): ustaw "category": "Przyprawy", "mode": "status", "unit": "status", "amount": liczba kupionych opakowań (np. 1 lub 2).
6. KATEGORIE, MIEJSCA I WĘGLOWODANY (KETO):
   - "category": wybierz jedną z: [${allowedCats}]. Produkty niespożywcze (środki czystości, ręczniki papierowe, proszki, kosmetyki) przypisz do "Chemia", a leki/plastry/suplementy do "Apteczka". Mrożonki i lody do "Mrożonki".
   - "targetLocation": wybierz najlepsze miejsce w domu spośród: "lodowka", "spizarnia", "kuchnia", "zamrazarka", "lazienka", "apteczka" (nabiał/mięso/wędliny/świeże warzywa -> "lodowka"; mrożonki/lody -> "zamrazarka"; przyprawy -> "kuchnia"; leki/witaminy/suplementy/plastry/opatrunki -> "apteczka"; sypkie/puszki/napoje/słodycze ORAZ cała chemia domowa, pranie, kosmetyki, papier, środki czystości -> domyślnie "spizarnia", CHYBA ŻE dany produkt istnieje już w ISTNIEJĄCYCH PRODUKTACH W DOMU w "lazienka", wtedy "lazienka").
   - Dla produktów spożywczych z mode="quantity" oszacuj realistyczne węglowodany netto w "carbsPerBase" oraz "carbsBasis" ("100g", "100ml" lub "1szt"). Dla Chemii, Apteczki i Przypraw ustaw null.

ISTNIEJĄCE PRODUKTY W DOMU:
${existingProducts || "- brak"}

AKTUALNA LISTA ZAKUPÓW (do kupienia):
${openShopping || "- pusta"}

Zwróć WYŁĄCZNIE poprawny JSON po polsku o strukturze:
{
  "storeName": "Rozpoznana nazwa sklepu (np. Biedronka, Lidl) lub pusty string",
  "items": [
    {
      "rawLine": "Krótki fragment z paragonu, np. SER MOZZAR.125G x2",
      "name": "Mozzarella",
      "matchedProductId": null,
      "matchedShoppingId": null,
      "category": "Nabiał",
      "mode": "quantity",
      "amount": 2,
      "unit": "szt.",
      "packageAmount": 125,
      "packageUnit": "g",
      "targetLocation": "lodowka",
      "carbsPerBase": 2.2,
      "carbsBasis": "100g"
    }
  ]
}`;

  const parts = [{ text: promptText }];
  for (const url of arr) {
    const match = String(url || "").match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
    }
  }
  if (parts.length < 2) throw new Error("Brak poprawnych zdjęć paragonu do odczytu");
  return callGeminiUnified(apiKey, parts, { expectJson: true, temperature: 0.1, fast: false, thinkingBudget: 512, timeoutMs: 60000 });
}

export async function callGeminiReceiptVoiceEdit(apiKey, currentRows, commandText) {
  const rowsSummary = (currentRows || []).map((r) => ({
    rowId: r.rowId,
    name: r.name,
    includeHome: Boolean(r.includeHome),
    crossOffShopping: Boolean(r.crossOffShopping),
    hasShoppingMatch: Boolean(r.matchedShoppingId),
    mode: r.mode,
    amount: r.amount,
    unit: r.unit,
    targetLocation: r.targetLocation,
    category: r.category
  }));

  const prompt = `Użytkowniczka przegląda listę produktów odczytanych z paragonu przed dodaniem ich do domu i wydała polecenie głosowe / tekstowe:
POLECENIE: "${String(commandText || "").trim()}"

AKTUALNA LISTA POZYCJI Z PARAGONU (JSON):
${JSON.stringify(rowsSummary, null, 2)}

ZASADY INTERPRETACJI POLECENIA:
1. "odrzuć X", "bez X", "usuń X", "zjadłam X", "nie dodawaj X":
   - ustaw dla pasujących pozycji "includeHome": false.
   - WAŻNE: NIE zmieniaj "crossOffShopping" na false przy zwykłym odrzuceniu z domu (bo produkt został kupiony na paragonie, np. zjedzony po drodze, więc nadal ma zniknąć z listy zakupów) — CHYBA ŻE użytkowniczka wyraźnie powie "zostaw X na liście zakupów" lub "to błąd odczytu / nie kupiłam X", wtedy ustaw także "crossOffShopping": false.
2. "przywróć X", "jednak dodaj X", "zaznacz X": ustaw "includeHome": true.
3. Zmiana miejsca ("X daj do zamrażarki / lodówki / spiżarni / kuchni / łazienki / pralki / apteczki"): zmień "targetLocation" na "zamrazarka", "lodowka", "spizarnia", "kuchnia", "lazienka" lub "apteczka".
4. Podział pozycji ("połowę kurczaka do zamrażarki, połowę do lodówki" lub "1 mleko do lodówki, 2 do spiżarni"):
   - zmodyfikuj ilość w oryginalnym wierszu i dodaj nową pozycję w tablicy "addedRows" z drugą częścią ilości i drugim "targetLocation" (skopiuj "sourceRowId" z dzielonego wiersza).
5. Zmiana ilości, jednostki lub nazwy ("zmień ilość X na 3 szt.", "nazwij X jako..."): zaktualizuj odpowiednie pola ("unit" wyłącznie z: "szt.", "g", "kg", "ml", "l", "status").

Zwróć WYŁĄCZNIE poprawny JSON po polsku:
{
  "summary": "Krótkie potwierdzenie co zmieniono (1 zdanie, np. Odznaczono Rogalik 7Days i przeniesiono Pierś z kurczaka do Zamrażarki)",
  "updates": [
    {
      "rowId": "id_wiersza",
      "includeHome": false,
      "crossOffShopping": true,
      "name": "Opcjonalnie poprawiona nazwa",
      "amount": 2,
      "unit": "szt.",
      "targetLocation": "lodowka"
    }
  ],
  "addedRows": [
    {
      "sourceRowId": "id_dzielonego_wiersza",
      "name": "Nazwa",
      "amount": 1,
      "unit": "szt.",
      "targetLocation": "zamrazarka"
    }
  ]
}`;

  return callGeminiUnified(apiKey, [{ text: prompt }], { expectJson: true, temperature: 0.15, fast: true });
}

export async function callGeminiFillMissingDaySlots(state, apiKey, opts = {}) {
  const {
    audienceInstruction = "",
    missingSlots = [], // [{ slot: "kolacja", label: "Kolacja", mealCategory: "Kolacje" }]
    chosenMeals = [], // [{ slot: "sniadanie", label: "Śniadanie", title: "Jajecznica..." }]
    ingredientSource = "mixed",
    cookedItemsToUse = [],
    ignoreCookedFridge = true,
    rejectedNames = []
  } = opts;

  if (!Array.isArray(missingSlots) || missingSlots.length === 0) {
    return { meals: [] };
  }

  const allowedRecCats = getAllRecipeCategories(state)
    .map((c) => `"${c.key}"`)
    .join(", ");

  const isStrictKeto = isStrictKetoInstruction(audienceInstruction);
  const ctx = buildAiContextSummary(state, audienceInstruction, { ignoreCookedFridge });
  const sourceInstr = buildIngredientSourceInstruction(ingredientSource);
  const chefSkillBlock = buildChefSkillInstructions({ mode: "ideas", surprise: false, isKeto: isStrictKeto });

  const chosenBlock =
    Array.isArray(chosenMeals) && chosenMeals.length > 0
      ? `\nPOSIŁKI JUŻ WYBRANE NA TEN SAM DZIEŃ Z PRZEPIŚNIKA UŻYTKOWNICZKI (dobierz brakujące pory dnia tak, aby dzień był smacznie zróżnicowany i NIE powtarzał tych samych dań ani dominujących składników):\n${chosenMeals
          .map((m) => `- ${m.label} (${m.slot}): ${m.title}`)
          .join("\n")}\n`
      : "";

  const cookedLine =
    Array.isArray(cookedItemsToUse) && cookedItemsToUse.length > 0
      ? `- Użytkowniczka zaznaczyła, aby w razie dopasowania uwzględnić gotowe ugotowane rzeczy z Lodówki: ${cookedItemsToUse.join(", ")}.`
      : "- Zaproponuj świeże, apetyczne posiłki (pomiń wcześniej ugotowane dania z Lodówki).";

  const bannedList = collectBannedIdeaNames(state, rejectedNames, []);
  const bannedBlock =
    bannedList.length > 0
      ? `- ZAKAZ POWTARZANIA: nie proponuj dań z listy wcześniej odrzuconych ani już zapisanych w przepiśniku:\n  [${bannedList.join(" | ")}]`
      : "";

  const slotsRequestLines = missingSlots
    .map(
      (s) =>
        `- slot: "${s.slot}" (${s.label}, kategoria docelowa: "${s.mealCategory}") — ${
          s.slot === "sniadanie"
            ? "prawdziwe, apetyczne śniadanie"
            : s.slot === "obiad"
              ? "pełnowartościowy, wyrazisty obiad lub sycąca zupa"
              : s.slot === "kolacja"
                ? "lżejsza, pyszna kolacja (inna niż obiad!)"
                : "lekka przekąska, mały deser lub pozycja do lunchboxa"
        }`
    )
    .join("\n");

  const prompt = `Jesteś kreatywnym szefem kuchni aplikacji „Spiżarnia Domowa”.
Użytkowniczka komponuje posiłki na CAŁY DZIEŃ ze swoich przepisów, ale na poniższe pory dnia nie ma w przepiśniku pasującego przepisu — dopowiedz po DOKŁADNIE JEDNYM dopracowanym pomyśle na każdą brakującą porę dnia:
${slotsRequestLines}
${chosenBlock}
${isStrictKeto ? `\n${STRICT_KETO_RULES_BLOCK}\n` : ""}
${chefSkillBlock}
WYMAGANIA:
${sourceInstr}
${cookedLine}
- ŚCIŚLE PRZESTRZEGAJ sekcji OBOWIĄZUJĄCY TRYB DIETY (w trybie Mieszane dopasuj naturalny domowy posiłek lub niskowęglowodanowy tak, by cały dzień był spójny; w trybie Zwykłe ustaw isKeto: false bez keto-zamienników; w trybie Tylko Keto lub Wspólny ustaw isKeto: true i <= 12 g węgli netto/porcję).
- "kidsSideNote": wypełnij WYŁĄCZNIE w trybie Wspólny posiłek (baza Keto + dodatek) — wpisz samą treść klasycznego dodatku bez prefiksu "Dla dzieci:" i bez imion; w każdym innym trybie pusty string "".
- W "keyIngredients" podaj główne składniki posiadane w domu (dokładne nazwy ze Spiżarni), a w "missingIngredients" wszystkie kluczowe składniki do dokupienia ([] jeśli wszystko jest w domu w wystarczającej ilości).
${bannedBlock}

Zwróć WYŁĄCZNIE poprawny JSON po polsku:
{
  "meals": [
    {
      "slot": "${missingSlots[0].slot}",
      "title": "Konkretna, apetyczna nazwa posiłku",
      "styleTag": "np. 🥗 Lekka kolacja / 🍳 Na ciepło / 🍲 Domowy obiad",
      "pitch": "1–2 apetyczne zdania dlaczego pasuje do pory dnia i zapasów",
      "prepTime": 15,
      "portions": 2,
      "mealCategory": "${missingSlots[0].mealCategory}",
      "isKeto": false,
      "estimatedCarbs": 24,
      "kidsSideNote": "",
      "keyIngredients": ["Produkt z domu 1", "Produkt 2"],
      "usesPriority": ["Nazwa otwartego lub z krótkim terminem produktu, jeśli zużywa"],
      "missingIngredients": []
    }
  ]
}
(Dozwolone "mealCategory": [${allowedRecCats}]. Zwróć dokładnie ${missingSlots.length} obiekt(y) w "meals" — po jednym dla każdego zamówionego "slot"!)

DANE DOMU:
${ctx}`;

  return callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: 0.65,
    fast: false,
    thinkingBudget: 512,
    timeoutMs: 60000,
    normalizeResult: (raw) => {
      const meals = Array.isArray(raw?.meals) ? raw.meals : Array.isArray(raw) ? raw : [];
      if (isStrictKeto) {
        for (const m of meals) {
          if (!m?.title) continue;
          const v = detectKetoViolationInText(m.title);
          if (v) {
            throw new Error(`Propozycja „${m.title}” narusza zasady Keto (${v})`);
          }
          m.isKeto = true;
        }
      }
      return { ...raw, meals };
    }
  });
}

export async function callGeminiReplaceSingleMenuMeal(
  state,
  apiKey,
  {
    audienceInstruction = "",
    slot = "obiad",
    mealCategory = "Obiady",
    dayLabel = "",
    rejectedTitles = [],
    otherPlanTitles = [],
    ingredientSource = "mixed",
    menuStyle = "surprise",
    customHint = ""
  } = {}
) {
  const isStrictKeto = isStrictKetoInstruction(audienceInstruction, customHint);
  const ctx = buildAiContextSummary(state, audienceInstruction);
  const sourceInstr = buildIngredientSourceInstruction(ingredientSource);
  const chefSkillBlock = buildChefSkillInstructions({
    mode: "recipe",
    surprise: menuStyle !== "classic",
    isKeto: isStrictKeto
  });
  const avoidAll = [...new Set([...(rejectedTitles || []), ...(otherPlanTitles || [])].map((t) => String(t || "").trim()).filter(Boolean))];
  const slotHuman =
    slot === "sniadanie"
      ? "Śniadanie"
      : slot === "kolacja"
        ? "Kolacja"
        : slot === "przekaska"
          ? "Przekąska"
          : "Obiad";

  const prompt = `Jesteś szefem kuchni i dietetykiem aplikacji „Spiżarnia Domowa”.
WYMIANA POJEDYNCZEGO POSIŁKU W JADŁOSPISIE (${dayLabel ? `${dayLabel} — ` : ""}${slotHuman}, dział: "${mealCategory}").
Użytkowniczka obejrzała poprzedni przepis i poprosiła o WYMIANĘ tego jednego posiłku na zupełnie inne, świeże, apetyczne danie oraz od razu pełny rozpisany przepis.
${isStrictKeto ? `\n${STRICT_KETO_RULES_BLOCK}\n` : ""}
${chefSkillBlock}
${sourceInstr}
${customHint ? `DODATKOWE ŻYCZENIE UŻYTKOWNICZKI: ${customHint}\n` : ""}
${avoidAll.length ? `ZAKAZ POWTARZANIA — NIE proponuj żadnego z poniższych dań (odrzuconych ani obecnych w innych dniach jadłospisu):\n[${avoidAll.slice(-35).join(" | ")}]\n` : ""}
Dopasuj charakter posiłku idealnie do pory dnia "${slotHuman}" (dział "${mealCategory}") oraz sekcji OBOWIĄZUJĄCY TRYB DIETY.

${buildRecipeExtractInstructions(state)}

DANE DOMU:
${ctx}`;

  return callGeminiUnified(apiKey, [{ text: prompt }], {
    expectJson: true,
    temperature: 0.65,
    fast: false,
    thinkingBudget: 1024,
    timeoutMs: 60000,
    normalizeResult: (raw) => {
      const norm = validateAndNormalizeAiRecipe(raw, {
        minIngredients: 2,
        requireSteps: true
      });
      if (isStrictKeto) {
        const violation = detectKetoViolationInRecipe(norm);
        if (violation) {
          throw new Error(`Nowa propozycja narusza zasady Keto (${violation})`);
        }
        if (!Array.isArray(norm.tags)) norm.tags = [];
        if (!norm.tags.includes("keto")) norm.tags.push("keto");
      }
      if (!norm.mealCategory) norm.mealCategory = mealCategory;
      return norm;
    }
  });
}
