import { GEMINI_FALLBACK_MODELS, GEMINI_MODEL_STORAGE, STATUS_META } from "./constants.js";
import {
  findMatchingProduct,
  formatLocationBreakdown,
  getAllCategories,
  getAllRecipeCategories,
  getExpiryStatus,
  getPantryStaples,
  getRecipeRulesSummaryText,
  getTotalStock,
  isCategoryIncludedInRecipes,
  isChildMember,
  isProductLow
} from "./domain.js";
import { formatNum, getDefaultCarbsBasis, sleepMs } from "./utils.js";

export function getGeminiModelChain() {
  const pref = (localStorage.getItem(GEMINI_MODEL_STORAGE) || "auto").trim();
  if (pref && pref !== "auto") {
    return [pref, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== pref)];
  }
  return [...GEMINI_FALLBACK_MODELS];
}

export async function callGeminiUnified(
  apiKey,
  parts,
  { expectJson = true, temperature = 0.25, fast = true } = {}
) {
  const models = getGeminiModelChain();
  let lastError = "Nie udało się połączyć z Gemini API";

  for (let idx = 0; idx < models.length; idx++) {
    const model = models[idx];
    let useNoThinking = fast && /^gemini-2\.5-/i.test(model);
    for (let attempt = 0; attempt < 2; attempt++) {
      const body = {
        contents: [{ parts }],
        generationConfig: {
          temperature,
          ...(expectJson ? { responseMimeType: "application/json" } : {}),
          ...(useNoThinking ? { thinkingConfig: { thinkingBudget: 0 } } : {})
        }
      };
      let resp;
      try {
        resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey
            },
            body: JSON.stringify(body)
          }
        );
      } catch {
        lastError = "Brak połączenia z internetem lub zablokowane żądanie";
        break;
      }

      if (resp.status === 404) {
        lastError = `Model ${model} niedostępny`;
        break;
      }

      const data = await resp.json().catch(() => ({}));
      const apiMsg = data?.error?.message || `Błąd API (${resp.status})`;

      if (resp.status === 400 && useNoThinking && /thinking/i.test(apiMsg)) {
        useNoThinking = false;
        continue;
      }

      if (resp.status === 503 || resp.status === 429 || resp.status >= 500) {
        lastError = `Model ${model} chwilowo przeciążony (${resp.status})`;
        if (attempt === 0) {
          await sleepMs(750);
          continue;
        }
        break;
      }

      if (!resp.ok) {
        if (resp.status === 401 || resp.status === 403 || /api key/i.test(apiMsg)) {
          throw new Error(`Nieprawidłowy klucz Gemini API: ${apiMsg}`);
        }
        lastError = apiMsg;
        break;
      }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (!text.trim()) {
        lastError = `Model ${model} zwrócił pustą odpowiedź`;
        break;
      }
      if (!expectJson) return text.trim();
      const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      try {
        return JSON.parse(cleaned);
      } catch {
        lastError = `Nie udało się odczytać JSON z odpowiedzi (${model})`;
        break;
      }
    }
  }

  throw new Error(
    `${lastError}. Spróbuj ponownie za chwilę lub zmień model na „Flash Lite” w ⚙️ Ustawieniach.`
  );
}

export async function callGeminiTextOrJson(apiKey, prompt, expectJson = true, temperature = 0.35) {
  return callGeminiUnified(apiKey, [{ text: prompt }], { expectJson, temperature });
}

export function buildRecipeExtractInstructions(state) {
  const existingNames = (state?.products || [])
    .filter((p) => isCategoryIncludedInRecipes(state, p.category))
    .map((p) => p.name)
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
  "notes": "Krótki opis przygotowania (2-4 zdania)",
  "ingredients": [
    { "name": "Mąka pszenna", "mode": "quantity", "amount": 250, "unit": "g", "category": "Sypkie", "carbsPerBase": 71, "carbsBasis": "100g" },
    { "name": "Jajka", "mode": "quantity", "amount": 3, "unit": "szt.", "category": "Nabiał", "carbsPerBase": 0.6, "carbsBasis": "1szt" },
    { "name": "Sól", "mode": "status", "amount": 1, "unit": "status", "category": "Przyprawy" }
  ]
}
Zasady:
- "mealCategory": wybierz jedną z: [${allowedRecCats}].
- Dozwolone tagi w "tags": tylko z listy ["szybkie", "czasochlonne", "keto", "slodkie"]. Ustaw "keto" jeśli przepis jest niskowęglowodanowy/keto, "szybkie" jeśli <= 30 min.
- Dozwolone jednostki w "unit" dla mode="quantity": WYŁĄCZNIE "g", "kg", "ml", "l", "szt.".
- ZAWSZE przeliczaj szklanki, łyżki, łyżeczki, garście, szczypty na dokładne miary w "g" lub "ml" (np. 1 szklanka mąki = 150 g, 1 szklanka płynu = 250 ml, 1 łyżka oleju/masła = 15 g/ml, 1 łyżeczka = 5 g/ml).
- Dla każdego składnika z mode="quantity" oszacuj realistyczną ilość węglowodanów netto (w gramach) w polu "carbsPerBase" oraz bazę w "carbsBasis": "100g" (dla g/kg), "100ml" (dla ml/l) lub "1szt" (dla szt.).
- Dla przypraw i drobiazgów (sól, pieprz, zioła, proszek do pieczenia, papryka) ustaw "mode": "status" i "unit": "status".
- Dozwolone wartości "category": ${allowedCats}.
- Jeśli składnik pasuje do istniejącego produktu ze spiżarni użytkownika, użyj dokładnie jego nazwy z tej listy: [${existingNames}].`;
}

export function buildAiContextSummary(state, audienceInstruction) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const culinaryProducts = (state?.products || []).filter((p) => isCategoryIncludedInRecipes(state, p.category));

  const inStock = culinaryProducts
    .filter((p) => (p.mode === "status" ? p.status !== "out" : getTotalStock(p) > 0))
    .map((p) => {
      if (p.mode === "status") {
        return `- ${p.name} (${p.category}): ${STATUS_META[p.status]?.short || p.status}`;
      }
      const exp = getExpiryStatus(p);
      const expStr = exp ? `, termin: ${exp.entries.map((e) => e.date).join("/")}` : "";
      const openStr = p.isOpened
        ? `, OTWARTE${p.openedRemaining > 0 && p.openedUnit ? ` (zostało ${formatNum(p.openedRemaining)} ${p.openedUnit})` : ""}`
        : "";
      return `- ${p.name} (${p.category}): ${formatLocationBreakdown(p)}${openStr}${expStr}`;
    })
    .slice(0, 80);

  const openedList = culinaryProducts
    .filter((p) => p.isOpened)
    .map((p) => `- ${p.name}${p.openedRemaining > 0 && p.openedUnit ? ` (zostało ${formatNum(p.openedRemaining)} ${p.openedUnit})` : ""}`);

  const expiring = culinaryProducts
    .filter((p) => Boolean(getExpiryStatus(p)?.urgent))
    .map((p) => {
      const exp = getExpiryStatus(p);
      return `- ${p.name}: ${exp.label} (${formatLocationBreakdown(p)})`;
    });

  const lowOrOut = (state?.products || [])
    .filter((p) => isProductLow(p))
    .map((p) => `- ${p.name} (${p.category})`)
    .slice(0, 30);

  const openShop = (state?.shoppingList || [])
    .filter((i) => !i.checked)
    .map((i) => `- ${i.name}${i.amount && i.unit && i.unit !== "status" ? ` (${formatNum(i.amount)} ${i.unit})` : ""}`);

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

  const recipeNames = (state?.recipes || []).map((r) => r.name).slice(0, 30);

  return `Dzisiejsza data: ${todayStr}
${audienceInstruction}

RODZINA:
${family.length ? family.join("\n") : "- brak dodanych domowników"}

BAZA KUCHENNA (zakładaj, że użytkowniczka zawsze ma te produkty w domu, NIE traktuj ich jako brak):
${staples.length ? staples.join(", ") : "brak"}

OTWARTE OPAKOWANIA (zużyj priorytetowo):
${openedList.length ? openedList.join("\n") : "- brak"}

PRODUKTY Z KRÓTKIM TERMINEM / PRZETERMINOWANE:
${expiring.length ? expiring.join("\n") : "- brak"}

ZAPASY KULINARNE W DOMU (wyłącznie kategorie spożywcze):
${inStock.length ? inStock.join("\n") : "- spiżarnia jest pusta"}

KOŃCZY SIĘ / BRAK W DOMU:
${lowOrOut.length ? lowOrOut.join("\n") : "- brak"}

AKTUALNA LISTA ZAKUPÓW (do kupienia):
${openShop.length ? openShop.join("\n") : "- pusta"}

ZAPISANE PRZEPISY:
${recipeNames.length ? recipeNames.join(", ") : "brak"}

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
      }.\n${buildRecipeExtractInstructions(state)}`
    }
  ];
  for (const url of arr) {
    const match = String(url || "").match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
    }
  }
  if (parts.length < 2) throw new Error("Brak poprawnych zdjęć do odczytu");
  return callGeminiUnified(apiKey, parts, { expectJson: true, temperature: 0.2 });
}

export async function callGeminiFromUrl(state, apiKey, fetchedPage) {
  const contentText = fetchedPage.jsonLd
    ? `JSON-LD ze strony:\n${fetchedPage.jsonLd}\n\nFRAGMENT TEKSTU:\n${(fetchedPage.text || "").slice(0, 4000)}`
    : `TYTUŁ: ${fetchedPage.title || ""}\n\nTREŚĆ STRONY:\n${fetchedPage.text || ""}`;
  const prompt = `Wyodrębnij kompletny przepis kulinarny z poniższej strony internetowej (${fetchedPage.url}).\n${buildRecipeExtractInstructions(state)}\n\n${contentText}`;
  return callGeminiUnified(apiKey, [{ text: prompt }], { expectJson: true, temperature: 0.2 });
}

export async function callGeminiModifyRecipe(state, apiKey, currentRecipeObj, instruction, audienceInstruction) {
  const ctx = buildAiContextSummary(state, audienceInstruction);
  const prompt = `Jesteś wysokiej klasy analitykiem kulinarnym i dietetycznym aplikacji „Spiżarnia Domowa”.
Zmodyfikuj poniższy przepis zgodnie z prośbą użytkowniczki:
PROŚBA: ${instruction}

OBECNY PRZEPIS (JSON):
${JSON.stringify(currentRecipeObj, null, 2)}

AKTUALNA SPIŻARNIA I RODZINA:
${ctx}

${buildRecipeExtractInstructions(state)}`;
  return callGeminiUnified(apiKey, [{ text: prompt }], { expectJson: true, temperature: 0.35 });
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

export async function callGeminiKidsSideSuggestion(state, apiKey, recipe, kids) {
  const products = state?.products || [];
  const kidsDesc =
    kids.length > 0
      ? kids.map((k) => `${k.name} (${k.age} lat)`).join(", ")
      : "dzieci (nie są na diecie keto)";
  const ingNames = recipe.ingredients
    .map((i) => products.find((p) => p.id === i.productId)?.name)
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
    "Krótki pomysł 1 (1 zdanie)",
    "Krótki pomysł 2 (1 zdanie)",
    "Krótki pomysł 3 (1 zdanie)"
  ]
}`;

  const parsed = await callGeminiUnified(apiKey, [{ text: prompt }], { expectJson: true, temperature: 0.4 });
  return Array.isArray(parsed?.suggestions) ? parsed.suggestions.map(String) : [];
}
