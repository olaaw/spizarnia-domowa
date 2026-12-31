import { CATEGORY_KEYWORDS } from "./constants.js";

export function normSimple(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .trim();
}

export function normalizeText(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .trim();
}

export function isFruitName(name) {
  const n = normSimple(name);
  if (!n) return false;
  return CATEGORY_KEYWORDS.Owoce.some((kw) => n.includes(kw));
}

export function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatNum(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "0";
  const num = Number(n);
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
}

export function convertAmount(amount, fromUnit, toUnit) {
  if (fromUnit === toUnit) return amount;
  if (fromUnit === "kg" && toUnit === "g") return amount * 1000;
  if (fromUnit === "g" && toUnit === "kg") return amount / 1000;
  if (fromUnit === "l" && toUnit === "ml") return amount * 1000;
  if (fromUnit === "ml" && toUnit === "l") return amount / 1000;
  return null;
}

export function extractPackageFromName(name) {
  const raw = String(name || "");
  if (!raw) return null;
  const re = /(?:^|[\s(,/-])(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l)(?=$|[\s),/-])/gi;
  let lastMatch = null;
  let m;
  while ((m = re.exec(raw)) !== null) {
    const val = Number(String(m[1]).replace(",", "."));
    const unitRaw = String(m[2]).toLowerCase();
    if (!(val > 0)) continue;
    if (unitRaw === "kg") lastMatch = { amount: Number((val * 1000).toFixed(1)), unit: "g" };
    else if (unitRaw === "l") lastMatch = { amount: Number((val * 1000).toFixed(1)), unit: "ml" };
    else lastMatch = { amount: Number(val.toFixed(1)), unit: unitRaw };
  }
  return lastMatch;
}

const DEFAULT_PACKAGE_RULES = [
  { re: /\bmaslo\s+klarowane\b|\bghee\b/, amount: 500, unit: "g" },
  { re: /\bmaslo\s+orzechowe\b/, amount: 350, unit: "g" },
  { re: /\bmaslo\b/, amount: 200, unit: "g" },
  { re: /\bsmietank/, amount: 250, unit: "ml" },
  { re: /\bsmietan/, amount: 200, unit: "g" },
  { re: /\bmlek[oa]\s+kokos|\bmleczko\s+kokos/, amount: 400, unit: "ml" },
  { re: /\bmleko\b/, amount: 1000, unit: "ml" },
  { re: /\bmaka\s+(migdalow|kokosow|orzechow)/, amount: 500, unit: "g" },
  { re: /\bmaka\b/, amount: 1000, unit: "g" },
  { re: /\bmozzarell/, amount: 125, unit: "g" },
  { re: /\bmascarpone\b|\bricott/, amount: 250, unit: "g" },
  { re: /\bhalloumi\b/, amount: 225, unit: "g" },
  { re: /\bfeta\b|\bser\s+sałatkow|\bser\s+salatkow/, amount: 200, unit: "g" },
  { re: /\btwarog|\bser\s+bialy\b/, amount: 250, unit: "g" },
  { re: /\bserek\s+wiejski\b/, amount: 200, unit: "g" },
  { re: /\bserek\b|\bphiladelphi|\balmette\b/, amount: 150, unit: "g" },
  { re: /\bcheddar\b|\bparmezan|\bgrana\s+padano|\bgouda\b|\bedamski\b|\bser\s+zolty|\bser\s+tarty|\bser\s+starty|\bser\s+plastry/, amount: 150, unit: "g" },
  { re: /\bskyr\b/, amount: 150, unit: "g" },
  { re: /\bjogurt\b/, amount: 400, unit: "g" },
  { re: /\bkefir\b|\bmaslank/, amount: 400, unit: "ml" },
  { re: /\bpassat/, amount: 700, unit: "g" },
  { re: /\bkoncentrat\s+pomidor/, amount: 200, unit: "g" },
  { re: /\bpomidory\s+(w\s+puszce|krojon|pelati)/, amount: 400, unit: "g" },
  { re: /\bpesto\b/, amount: 190, unit: "g" },
  { re: /\boliwa\b|\bolej\b|\bocet\b/, amount: 500, unit: "ml" },
  { re: /\bsos\s+sojowy\b/, amount: 150, unit: "ml" },
  { re: /\bmajonez\b/, amount: 400, unit: "g" },
  { re: /\bketchup\b/, amount: 450, unit: "g" },
  { re: /\bmusztard/, amount: 180, unit: "g" },
  { re: /\bmakaron\b/, amount: 500, unit: "g" },
  { re: /\bryz\b|\bkasza\b/, amount: 400, unit: "g" },
  { re: /\bplatki\s+owsian/, amount: 500, unit: "g" },
  { re: /\berytrytol\b|\bksylitol\b/, amount: 500, unit: "g" },
  { re: /\bcukier\b/, amount: 1000, unit: "g" },
  { re: /\bkakao\b/, amount: 100, unit: "g" },
  { re: /\bwiorki\s+kokos|\bmigdal|\borzech|\bpekan|\bnerkowc|\bpistacj|\blaskow|\bwlosk|\bpestk|\bnasion|\bchia\b|\bsiemi[eę]|\bsezam|\bmak\b|\bslonecznik|\bdyni/, amount: 150, unit: "g" },
  { re: /\bbieluch\b|\balmette\b|\bphiladelphi|\bserek\s+smietank/, amount: 150, unit: "g" },
  { re: /\bboczek\b|\bszynk|\bwedlin|\bsalami\b/, amount: 150, unit: "g" },
  { re: /\bkielbas/, amount: 300, unit: "g" },
  { re: /\bparowk/, amount: 250, unit: "g" },
  { re: /\btunczyk\b/, amount: 170, unit: "g" },
  { re: /\blosos\s+wedzon/, amount: 100, unit: "g" },
  { re: /\btofu\b/, amount: 180, unit: "g" },
  { re: /\bciecierzyc|\bfasol|\bkukurydz|\bgroszek\b|\bsoczewic/, amount: 400, unit: "g" },
  { re: /\bchleb\b/, amount: 500, unit: "g" },
  { re: /\btortill/, amount: 240, unit: "g" }
];

export function guessDefaultPackageSize(name, category = "") {
  const fromName = extractPackageFromName(name);
  if (fromName) return fromName;
  const n = normSimple(name);
  if (!n) return null;
  for (const rule of DEFAULT_PACKAGE_RULES) {
    if (rule.re.test(n)) {
      return { amount: rule.amount, unit: rule.unit };
    }
  }
  return null;
}

export function convertForProduct(amount, fromUnit, toUnit, product) {
  const direct = convertAmount(amount, fromUnit, toUnit);
  if (direct !== null) return direct;
  if (product?.unit === "szt.") {
    let pkgAmt = product?.packageAmount > 0 ? Number(product.packageAmount) : 0;
    let pkgUnit = product?.packageUnit || "";
    if (!(pkgAmt > 0 && pkgUnit)) {
      const guessed = guessDefaultPackageSize(product?.name, product?.category);
      if (guessed) {
        pkgAmt = guessed.amount;
        pkgUnit = guessed.unit;
      }
    }
    if (pkgAmt > 0 && pkgUnit) {
      if (fromUnit === "szt.") {
        return convertAmount(amount * pkgAmt, pkgUnit, toUnit);
      }
      if (toUnit === "szt.") {
        const inPkg = convertAmount(amount, fromUnit, pkgUnit);
        return inPkg !== null ? inPkg / pkgAmt : null;
      }
    }
  }
  return null;
}

export function moveItemInArray(arr, fromIdx, toIdx) {
  if (fromIdx < 0 || toIdx < 0 || fromIdx >= arr.length || toIdx >= arr.length || fromIdx === toIdx) return arr;
  const copy = [...arr];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

export function getStepForUnit(unit) {
  if (unit === "g" || unit === "ml") return 50;
  if (unit === "kg" || unit === "l") return 0.5;
  return 1;
}

export function isKitchenHouseholdItem(name = "") {
  const n = normSimple(name);
  if (!n) return false;
  return /do\s+naczyn|zmywark|nablys|recznik\s+papier|papier\s+do\s+piecz|folia\s+alumini|folia\s+spozyw|worki\s+na\s+smiec|worek\s+na\s+smiec|zmywak|druciak|gabk.*naczyn|sciereczk|serwetk|wykalaczk|slomk|woreczk.*mroz|woreczk.*sniadani|torebk.*strun|filtr\s+do\s+wod|filtr\s+do\s+kaw|do\s+piekarnik|do\s+kuchni|do\s+ekspres|do\s+czajnik/.test(
    n
  );
}

export function isBathroomHouseholdItem(name = "") {
  const n = normSimple(name);
  if (!n) return false;
  if (isKitchenHouseholdItem(n)) return false;
  return /do\s+prania|piorac|do\s+pluk|odplamiacz|wybielacz|kapsulk|pralk|papier\s+toalet|do\s+wc|kostka\s+wc|domestos|do\s+lazienk|do\s+kabin|mydl|szampon|odzywk|pod\s+prysznic|do\s+kapiel|pasta\s+do\s+zeb|szczoteczk|nic\s+dentyst|jamy\s+ustn|dezodorant|antyperspir|krem\b|balsam|micelar|tonik|do\s+twarz|do\s+golen|maszynk|wacik|patyczki\s+higien|podpask|tampon|wkladk|pieluch|pampers|chusteczk|lakier\s+do\s+wlos|odswiezacz/.test(
    n
  );
}

export function getDefaultLocationForCategory(category, itemName = "") {
  if (category === "Mrożonki") return "zamrazarka";
  if (
    category === "Nabiał" ||
    category === "Warzywa" ||
    category === "Owoce" ||
    category === "Warzywa i owoce" ||
    category === "Mięso i ryby" ||
    category === "Wędliny"
  ) {
    return "lodowka";
  }
  if (category === "Przyprawy") return "kuchnia";
  if (category === "Apteczka") return "apteczka";
  if (category === "Chemia") {
    if (isKitchenHouseholdItem(itemName)) return "spizarnia";
    return "lazienka";
  }
  return "spizarnia";
}

export function getDefaultCarbsBasis(unit, packageAmount, packageUnit) {
  if (unit === "ml" || unit === "l") return "100ml";
  if (unit === "szt.") {
    if (Number(packageAmount) > 0 && (packageUnit === "ml" || packageUnit === "l")) return "100ml";
    if (Number(packageAmount) > 0 && (packageUnit === "g" || packageUnit === "kg")) return "100g";
    return "1szt";
  }
  return "100g";
}

export function pluralizePl(n, one, few, many) {
  const abs = Math.abs(Number(n) || 0);
  if (abs === 1) return one;
  if (!Number.isInteger(abs)) return few;
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return few;
  return many;
}

export function formatPortionWord(n) {
  return pluralizePl(n, "porcja", "porcje", "porcji");
}

export function formatDateIsoLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getDateStrWithOffset(daysFromToday = 0) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysFromToday);
  return formatDateIsoLocal(d);
}

export function getPolishDayName(dateStr) {
  const [y, m, d] = String(dateStr || "").split("-").map(Number);
  if (!y || !m || !d) return "Dzień";
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const names = ["Niedziela", "Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota"];
  return names[dt.getDay()] || "Dzień";
}

export function getWeekDays(weekOffset = 0) {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const dow = today.getDay(); // 0=Sun, 1=Mon...
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const mon = new Date(today);
  mon.setDate(today.getDate() + diffToMon + weekOffset * 7);
  const shortNames = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Ndz"];
  const fullNames = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"];
  const todayIso = formatDateIsoLocal(today);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(mon);
    dt.setDate(mon.getDate() + i);
    const iso = formatDateIsoLocal(dt);
    const dd = String(dt.getDate()).padStart(2, "0");
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    days.push({
      dateStr: iso,
      shortName: shortNames[i],
      fullName: fullNames[i],
      shortDate: `${dd}.${mm}`,
      isToday: iso === todayIso,
      isPast: iso < todayIso
    });
  }
  return days;
}

export function stemPolishWord(w) {
  return w.replace(/ie(?=[rkln])/g, "").replace(/e(?=k$)/g, "");
}

export function polishWordsMatch(a, b) {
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

const MEANINGFUL_STOP_WORDS = new Set([
  "z", "ze", "do", "w", "we", "na", "i", "o", "od", "po", "u", "bez", "dla", "lub", "oraz"
]);

export function tokenizeMeaningful(str) {
  return normalizeText(str)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !/^\d+$/.test(t) && !MEANINGFUL_STOP_WORDS.has(t));
}

export function convertCulinaryUnitToExact(amount, rawUnit, ingredientName) {
  const u = normSimple(rawUnit).replace(/\.$/, "");
  const n = normSimple(ingredientName);
  const isLiquid = /wod|mlek|oliw|olej|ocet|smietan|bulion|sok|wino|syrop|miod|sos|passat|kefir|maslank/.test(n);
  const isFlour = /mak|skrob|kakao|cukier pud|otręb|otreb/.test(n);
  const isSugarOrSalt = /cukier|erytrytol|ksylitol|sol|soda|proszek/.test(n);
  const isButterOrFat = /masl|smalec|olej kokos|margaryn|majonez|mascarpone|serek/.test(n);

  if (/^(lyzeczk|lyzecz|tsp)/.test(u)) {
    if (isLiquid) return { amount: Number((amount * 5).toFixed(1)), unit: "ml" };
    if (isFlour) return { amount: Number((amount * 3).toFixed(1)), unit: "g" };
    return { amount: Number((amount * 5).toFixed(1)), unit: "g" };
  }
  if (/^(lyzk|lyze|tbsp)/.test(u)) {
    if (isLiquid) return { amount: Number((amount * 15).toFixed(1)), unit: "ml" };
    if (isFlour) return { amount: Number((amount * 10).toFixed(1)), unit: "g" };
    if (isButterOrFat) return { amount: Number((amount * 15).toFixed(1)), unit: "g" };
    if (isSugarOrSalt) return { amount: Number((amount * 15).toFixed(1)), unit: "g" };
    return { amount: Number((amount * 15).toFixed(1)), unit: "g" };
  }
  if (/^(szklank|szkl|cup)/.test(u)) {
    if (isLiquid) return { amount: Math.round(amount * 250), unit: "ml" };
    if (isFlour) return { amount: Math.round(amount * 150), unit: "g" };
    if (isSugarOrSalt) return { amount: Math.round(amount * 200), unit: "g" };
    return { amount: Math.round(amount * 180), unit: "g" };
  }
  if (/^(garsc|garst)/.test(u)) {
    return { amount: Math.round(amount * 30), unit: "g" };
  }
  if (/^(szczypt)/.test(u)) {
    return { amount: Math.max(1, Math.round(amount * 1)), unit: "g" };
  }
  if (/^(plaster|plastr)/.test(u)) {
    return { amount: Math.round(amount * 20), unit: "g" };
  }
  if (/^(zabek|zabk)/.test(u)) {
    return { amount: Math.round(amount * 5), unit: "g" };
  }
  return null;
}

export function parseVoiceShoppingInput(raw) {
  const text = String(raw || "").trim();
  if (!text) return { name: "", amount: null, unit: null };

  const wordToNum = [
    ["półtorej", "1.5"],
    ["półtora", "1.5"],
    ["pół", "0.5"],
    ["dwadzieścia", "20"],
    ["piętnaście", "15"],
    ["dwanaście", "12"],
    ["jedenaście", "11"],
    ["dziesięć", "10"],
    ["dziewięć", "9"],
    ["osiem", "8"],
    ["siedem", "7"],
    ["sześć", "6"],
    ["pięć", "5"],
    ["cztery", "4"],
    ["trzy", "3"],
    ["dwie", "2"],
    ["dwa", "2"],
    ["jedną", "1"],
    ["jedna", "1"],
    ["jedno", "1"],
    ["jeden", "1"]
  ];

  let normalized = text;
  wordToNum.forEach(([word, num]) => {
    const re = new RegExp(`(^|[\\s,])${word}(?=[\\s,.]|$)`, "gi");
    normalized = normalized.replace(re, `$1${num}`);
  });

  const mapUnit = (uRaw) => {
    const u = normSimple(uRaw).replace(/\.$/, "");
    if (["szt", "sztuk", "sztuki", "sztuka", "sztuke"].includes(u)) return "szt.";
    if (["kg", "kilo", "kilogram", "kilograma", "kilogramy", "kilogramow"].includes(u)) return "kg";
    if (["g", "gram", "grama", "gramy", "gramow"].includes(u)) return "g";
    if (["ml", "mililitr", "mililitra", "mililitry", "mililitrow"].includes(u)) return "ml";
    if (["l", "litr", "litra", "litry", "litrow"].includes(u)) return "l";
    return null;
  };

  const unitPattern =
    "(?:sztuk[aię]?|szt\\.?|kilogram(?:ów|y|a)?|kilo|kg|mililitr(?:ów|y|a)?|ml|gram(?:ów|y|a)?|g|litr(?:ów|y|a)?|l)";

  let amount = null;
  let unit = null;
  let cleaned = normalized;

  const qtyUnitRe = new RegExp(
    `(?:^|\\s)(\\d+(?:[.,]\\d+)?)(?!\\s*%)\\s*(${unitPattern})(?=$|[\\s,.])`,
    "i"
  );
  const m1 = cleaned.match(qtyUnitRe);
  if (m1) {
    amount = Number(m1[1].replace(",", "."));
    unit = mapUnit(m1[2]);
    cleaned = cleaned.replace(m1[0], " ").replace(/\s+/g, " ").trim();
  } else {
    const trailRe = /\s+(\d+(?:[.,]\d+)?)(?!\s*%)\s*$/;
    const m2 = cleaned.match(trailRe);
    if (m2) {
      amount = Number(m2[1].replace(",", "."));
      unit = "szt.";
      cleaned = cleaned.replace(trailRe, "").trim();
    } else {
      const leadRe = /^(\d+(?:[.,]\d+)?)(?!\s*%)\s+(.+)$/;
      const m3 = cleaned.match(leadRe);
      if (m3) {
        amount = Number(m3[1].replace(",", "."));
        unit = "szt.";
        cleaned = m3[2].trim();
      }
    }
  }

  cleaned = cleaned.replace(/^[,.\-–]+|[,.\-–]+$/g, "").trim();
  return {
    name: cleaned || text,
    amount: amount && !Number.isNaN(amount) && amount > 0 ? amount : null,
    unit
  };
}

export function compressImage(file, maxWidth = 900, quality = 0.68, maxHeight = 0) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let scale = Math.min(1, maxWidth / img.width);
        if (maxHeight > 0 && img.height * scale > maxHeight) {
          scale = Math.min(scale, maxHeight / img.height);
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function loadScriptOnce(src, globalCheck) {
  if (globalCheck()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(globalCheck())), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve(Boolean(globalCheck()));
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
}

export function captureVideoFrameDataUrl(video) {
  if (!video || video.readyState < 2 || !video.videoWidth) return null;
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1024 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function extractJsonFromText(rawText) {
  const text = String(rawText || "").trim();
  if (!text) throw new Error("Pusta odpowiedź modelu");
  const stripped = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(stripped);
  } catch {
    const firstBrace = stripped.indexOf("{");
    const lastBrace = stripped.lastIndexOf("}");
    const firstBracket = stripped.indexOf("[");
    const lastBracket = stripped.lastIndexOf("]");
    const trySlices = [];
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      trySlices.push({ start: firstBrace, slice: stripped.slice(firstBrace, lastBrace + 1) });
    }
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      trySlices.push({ start: firstBracket, slice: stripped.slice(firstBracket, lastBracket + 1) });
    }
    trySlices.sort((a, b) => a.start - b.start);
    for (const cand of trySlices) {
      try {
        return JSON.parse(cand.slice);
      } catch {
        // try next slice
      }
    }
    throw new Error("Niepoprawny format JSON");
  }
}

export function parseSingleIngredientInput(rawText) {
  const raw = String(rawText || "")
    .replace(/^[-•*\s]+/, "")
    .trim();
  if (!raw) return null;

  const spokenNums = [
    ["półtorej", "1.5"],
    ["półtora", "1.5"],
    ["pół", "0.5"],
    ["ćwierć", "0.25"],
    ["dziesięć", "10"],
    ["osiem", "8"],
    ["siedem", "7"],
    ["sześć", "6"],
    ["pięć", "5"],
    ["cztery", "4"],
    ["trzy", "3"],
    ["dwie", "2"],
    ["dwa", "2"],
    ["jedną", "1"],
    ["jedna", "1"],
    ["jedno", "1"],
    ["jeden", "1"]
  ];

  let preNormalized = raw;
  spokenNums.forEach(([word, num]) => {
    const re = new RegExp(`(^|[\\s,])${word}(?=[\\s,.]|$)`, "gi");
    preNormalized = preNormalized.replace(re, `$1${num}`);
  });

  const normalizedLine = preNormalized
    .replace(/(^|[\s\d,.])kilo(?:gram(?:ów|ow|y|a)?)?(?=[\s,.]|$)/gi, "$1kg")
    .replace(/(^|[\s\d,.])gram(?:ów|ow|y|a)?(?=[\s,.]|$)/gi, "$1g")
    .replace(/(^|[\s\d,.])mililitr(?:ów|ow|y|a)?(?=[\s,.]|$)/gi, "$1ml")
    .replace(/(^|[\s\d,.])litr(?:ów|ow|y|a)?(?=[\s,.]|$)/gi, "$1l")
    .replace(/(^|[\s\d,.])sztuk[aięe]?(?=[\s,.]|$)/gi, "$1szt.")
    .replace(/\b1\/2\b/g, "0.5")
    .replace(/\b1\/4\b/g, "0.25")
    .replace(/\b3\/4\b/g, "0.75")
    .replace(/\b1\/3\b/g, "0.33")
    .replace(/½/g, "0.5 ")
    .replace(/¼/g, "0.25 ")
    .replace(/¾/g, "0.75 ")
    .replace(/\s+/g, " ")
    .trim();

  const unitRe =
    "(kg|g|ml|l|szt\\.?|opak(?:owan(?:ie|ia|i|ń|iem|iu)?|\\.)?|łyżeczk[aieę]?|łyżeczek|łyżecz\\.?|lyzeczk[aie]?|lyzeczek|łyżk[aieę]?|łyżek|lyzk[aie]?|lyzek|szklank[aieę]?|szklanek|szkl\\.?|garśc[i]?|garść|garsc[i]?|szczypt[ayę]?|plastr(?:y|ów|ow|em|ami)?|plaster(?:ek|ki|ków|kow)?|ząb(?:ek|ki|ków)?|zab(?:ek|ki|kow)?)";

  // Pattern 1: "2 łyżki oliwy" / "300 g kurczaka" / "3 jajka"
  const leadMatch = normalizedLine.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*${unitRe}?\\s+(.+)$`, "i"));
  // Pattern 2: "oliwa 2 łyżki" / "kurczak 300 g"
  const trailMatch = !leadMatch
    ? normalizedLine.match(new RegExp(`^(.+?)\\s*[—–-]?\\s*(\\d+(?:[.,]\\d+)?)\\s*${unitRe}$`, "i"))
    : null;

  let amount = null;
  let rawUnit = "";
  let name = normalizedLine;

  if (leadMatch) {
    amount = Number(leadMatch[1].replace(",", "."));
    rawUnit = (leadMatch[2] || "").trim();
    name = leadMatch[3].trim();
  } else if (trailMatch) {
    name = trailMatch[1].trim();
    amount = Number(trailMatch[2].replace(",", "."));
    rawUnit = (trailMatch[3] || "").trim();
  }

  let unit = null;
  let convertedFrom = "";

  if (amount !== null && !Number.isNaN(amount) && amount > 0) {
    const rawUnitNorm = normSimple(rawUnit).replace(/\.$/, "");
    const converted = rawUnit ? convertCulinaryUnitToExact(amount, rawUnit, name) : null;
    if (converted) {
      convertedFrom = `${formatNum(amount)} ${rawUnit}`;
      amount = converted.amount;
      unit = converted.unit;
    } else if (rawUnitNorm === "szt" || rawUnitNorm.startsWith("opak") || !rawUnitNorm) {
      unit = "szt.";
    } else if (["g", "kg", "ml", "l"].includes(rawUnitNorm)) {
      unit = rawUnitNorm;
    } else {
      unit = "szt.";
    }
  }

  const cleanName = name ? name.charAt(0).toUpperCase() + name.slice(1) : "";
  return {
    name: cleanName,
    amount,
    unit,
    convertedFrom
  };
}

export function extractStepTimers(stepText) {
  const text = String(stepText || "");
  if (!text) return [];
  const timers = [];
  const seenSec = new Set();

  const unitToMultiplier = (uRaw) => {
    const u = normSimple(uRaw).replace(/\.$/, "");
    if (u.startsWith("godz") || u === "h") return 3600;
    if (u.startsWith("sek")) return 1;
    return 60;
  };

  const formatTimerLabel = (val, uRaw) => {
    const mult = unitToMultiplier(uRaw);
    if (mult === 3600) return `${formatNum(val)} godz.`;
    if (mult === 1) return `${Math.round(val)} sek`;
    return `${formatNum(val)} min`;
  };

  // Match ranges first ("10-12 minut", "15 do 20 min") and single durations ("15 min", "1,5 godz.")
  const re =
    /(\d+(?:[.,]\d+)?)(?:\s*(?:–|-|do)\s*(\d+(?:[.,]\d+)?))?\s*(min(?:ut[ayę]?|\.)?|godz(?:in[ayę]?|\.)?|sek(?:und[ayę]?|\.)?)(?=$|[\s,.;:!?)])/gi;

  let m;
  while ((m = re.exec(text)) !== null) {
    const first = Number(m[1].replace(",", "."));
    const second = m[2] ? Number(m[2].replace(",", ".")) : null;
    const chosen = second && !Number.isNaN(second) ? second : first;
    if (!chosen || Number.isNaN(chosen) || chosen <= 0) continue;
    const mult = unitToMultiplier(m[3]);
    const seconds = Math.round(chosen * mult);
    if (seconds < 5 || seconds > 12 * 3600 || seenSec.has(seconds)) continue;
    seenSec.add(seconds);
    timers.push({
      seconds,
      label: second ? `${formatNum(first)}–${formatTimerLabel(second, m[3])}` : formatTimerLabel(chosen, m[3])
    });
  }
  return timers;
}

export function splitRecipeSteps(notesText) {
  const raw = String(notesText || "").trim();
  if (!raw) return [];
  let lines = raw
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 1 && /\b2[.)]\s+/.test(lines[0])) {
    lines = lines[0]
      .split(/\s+(?=\d+[.)]\s+)/)
      .map((l) => l.trim())
      .filter(Boolean);
  }

  return lines
    .map((line) => line.replace(/^\s*(?:krok\s*\d+[:.)]?|\d+[.)]|[-•*])\s*/i, "").trim())
    .filter(Boolean);
}

/**
 * Scales ingredient quantities inside a recipe step text (e.g. "60 g mąki", "2 szt. jajek", "50 ml śmietanki 30%")
 * while leaving times (min, godz, sek), temperatures (°C, stopni), percentages (30%), and dimensions (cm) untouched.
 */
export function scaleRecipeStepText(stepText, scaleFactor) {
  const text = String(stepText || "");
  if (!text || !Number.isFinite(scaleFactor) || Math.abs(scaleFactor - 1) < 0.001) {
    return text;
  }

  const formatScaled = (val, unitLower) => {
    const raw = val * scaleFactor;
    if (unitLower === "g" || unitLower === "ml") {
      if (raw >= 10) return formatNum(Math.round(raw));
      return formatNum(Math.round(raw * 2) / 2);
    }
    if (unitLower === "kg" || unitLower === "l") {
      return formatNum(Math.round(raw * 100) / 100);
    }
    // szt., ząbki, plastry, garści, pęczki
    if (raw >= 4) return formatNum(Math.round(raw * 2) / 2);
    return formatNum(Math.round(raw * 4) / 4);
  };

  // Match number (or range like 2-3) followed by culinary quantity unit, excluding %, °, min/godz/cm/lat
  const qtyRegex =
    /(^|[^\p{L}\d°%])(\d+(?:[.,]\d+)?)(?:\s*([-–])\s*(\d+(?:[.,]\d+)?))?(\s*)(kg|g|ml|l(?!\.)|szt\.?|sztuk[aię]?|ząb(?:ek|ki|ków)|plastr(?:y|ów|ek)?|garś(?:ć|ci)|pęcz(?:ek|ki|ków))(?![\p{L}\d°%])/giu;

  return text.replace(qtyRegex, (match, prefix, n1Str, dash, n2Str, space, unit) => {
    const uLower = unit.toLowerCase();
    // Extra safety: don't touch "g" if somehow part of something weird, already guarded by lookahead
    const n1 = Number(String(n1Str).replace(",", "."));
    if (!Number.isFinite(n1) || n1 <= 0) return match;
    const s1 = formatScaled(n1, uLower);
    if (n2Str) {
      const n2 = Number(String(n2Str).replace(",", "."));
      if (Number.isFinite(n2) && n2 > 0) {
        const s2 = formatScaled(n2, uLower);
        return `${prefix}${s1}${dash}${s2}${space}${unit}`;
      }
    }
    return `${prefix}${s1}${space}${unit}`;
  });
}

export function formatRelativeCookedDate(ts) {
  if (!ts) return "";
  const dt = new Date(Number(ts));
  if (Number.isNaN(dt.getTime())) return "";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dt);
  target.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today - target) / 86400000);
  if (diffDays <= 0) return "dziś";
  if (diffDays === 1) return "wczoraj";
  if (diffDays < 7) return `${diffDays} dni temu`;
  return dt.toLocaleDateString("pl-PL", { day: "2-digit", month: "2-digit", year: "numeric" });
}

const LOOSE_PRODUCE_RE =
  /\b(mandarynk|gruszk|jablk|banan|pomarancz|winogron|sliwk|brzoskw|nektarynk|truskawk|czere|wisni|malin|borowk|ziemniak|marchew|cebul|pomidor|ogork|papryk|burak|cukini|dyni|kapust|brokul|kalafior|por\b|seler|pietruszk|batat|pieczyw|pieczark)/i;

const DRY_WEIGHT_GOODS_RE =
  /\b(pekan|orzech|migdal|nerkowc|pistacj|pestk|nasion|chia|siemie|sezam|platki|maka|kasza|ryz|erytrytol|ksylitol|cukier|kakao|wiorki|bakali|rodzynk|zurawin|daktyl|morel.*susz|sliwk.*susz|makaron)/i;

const NON_WEIGHT_SMALL_COUNT_RE =
  /\b(jajk|tabletk|kapsulk|plastr|wacik|chusteczk|patyczk|rekawicz|worek|worki|papier|saszetk|bateri|zmywak|gabk|kapsuł)/i;

/**
 * Normalizes unit and amount for receipt OCR items and pantry unit diagnostics.
 * - Guards against absurd "szt." (e.g. 510 szt. gruszek -> 0.51 kg).
 * - Converts >= 1000 g -> kg, >= 1000 ml -> l, and loose produce >= 300 g -> kg.
 * - Converts nuts/flours/dry goods from "1 szt." into grams using packageAmount or default package size.
 */
export function normalizeSmartUnitAndAmount({
  name = "",
  category = "",
  amount = 1,
  unit = "szt.",
  packageAmount = null,
  packageUnit = null,
  rawLine = ""
} = {}) {
  let amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0) amt = 1;
  let u = unit || "szt.";
  let pkgAmt = Number(packageAmount) > 0 ? Number(packageAmount) : null;
  let pkgUnit = pkgAmt && ["g", "kg", "ml", "l"].includes(packageUnit) ? packageUnit : null;

  const n = normSimple(name);
  const catN = normSimple(category);
  const rawN = normSimple(rawLine);
  const isNonWeightCount = NON_WEIGHT_SMALL_COUNT_RE.test(n) || catN === "apteczka" || catN === "chemia";
  const isLooseProduce =
    LOOSE_PRODUCE_RE.test(n) || catN === "owoce" || catN === "warzywa" || catN === "warzywa i owoce";
  const isDryWeight = DRY_WEIGHT_GOODS_RE.test(n);

  // 1. Guard against absurd "szt." from misread grams on receipt (e.g. "gruszki 510 szt.")
  if (u === "szt." && !isNonWeightCount && amt >= 25) {
    const rawLooksWeighted = /\b(kg|g)\b|\d+[.,]\d{2,3}/.test(rawN);
    if (isLooseProduce || isDryWeight || catN.includes("mieso") || catN.includes("wedlin") || catN.includes("nabial") || rawLooksWeighted) {
      u = "g";
    }
  }

  // 2. Nuts, flours, seeds, dry goods saved as "1 szt." -> convert to grams so recipes never warn "Inna jednostka"
  if (u === "szt." && isDryWeight) {
    if (pkgAmt && (pkgUnit === "g" || pkgUnit === "kg")) {
      const totalG = pkgUnit === "kg" ? amt * pkgAmt * 1000 : amt * pkgAmt;
      amt = totalG;
      u = "g";
      pkgAmt = null;
      pkgUnit = null;
    } else {
      const guessed = guessDefaultPackageSize(name, category);
      if (guessed && (guessed.unit === "g" || guessed.unit === "kg")) {
        const totalG = guessed.unit === "kg" ? amt * guessed.amount * 1000 : amt * guessed.amount;
        amt = totalG;
        u = "g";
        pkgAmt = null;
        pkgUnit = null;
      }
    }
  }

  // 3. Natural kg / l scaling: >= 1000 g -> kg, >= 1000 ml -> l, loose produce >= 300 g -> kg
  if (u === "g" && (amt >= 1000 || (isLooseProduce && amt >= 300))) {
    amt = Number((amt / 1000).toFixed(2));
    u = "kg";
  } else if (u === "ml" && amt >= 1000) {
    amt = Number((amt / 1000).toFixed(2));
    u = "l";
  } else {
    amt = Number(amt.toFixed(2));
  }

  return { amount: amt, unit: u, packageAmount: pkgAmt, packageUnit: pkgUnit };
}

/**
 * Formats quantity nicely for display (e.g. 1520 g -> "1,52 kg", 1250 ml -> "1,25 l") without mutating stored data.
 */
export function formatDisplayQuantity(amount, unit) {
  const num = Number(amount) || 0;
  if (unit === "g" && num >= 1000) {
    return `${formatNum(Number((num / 1000).toFixed(2)))} kg`;
  }
  if (unit === "ml" && num >= 1000) {
    return `${formatNum(Number((num / 1000).toFixed(2)))} l`;
  }
  return `${formatNum(num)} ${unit || "szt."}`;
}
