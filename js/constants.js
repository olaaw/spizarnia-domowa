export const STORAGE_KEY = "spizarnia_domowa_v1";
export const GEMINI_KEY_STORAGE = "spizarnia_gemini_key";
export const GEMINI_MODEL_STORAGE = "spizarnia_gemini_model";
export const GEMINI_DISCOVERED_MODELS_STORAGE = "spizarnia_gemini_discovered_models_v1";
export const AI_RECENT_SUGGESTIONS_STORAGE = "spizarnia_ai_recent_ideas_v1";
export const GEMINI_FALLBACK_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-flash-latest"
];

export const DEFAULT_PANTRY_STAPLES = ["Sól", "Pieprz", "Woda", "Olej", "Oliwa"];

export const COMMON_KITCHEN_SPICES = [
  {
    group: "Podstawowe i papryki",
    items: [
      "Sól",
      "Pieprz czarny",
      "Pieprz ziołowy",
      "Papryka słodka",
      "Papryka ostra",
      "Papryka wędzona",
      "Czosnek granulowany",
      "Cebula suszona",
      "Chili"
    ]
  },
  {
    group: "Zioła w pojemnikach",
    items: [
      "Oregano",
      "Bazylia",
      "Tymianek",
      "Majeranek",
      "Rozmaryn",
      "Zioła prowansalskie",
      "Koper suszony",
      "Natka pietruszki",
      "Lubczyk"
    ]
  },
  {
    group: "Do zup, mięs i korzenne",
    items: [
      "Liść laurowy",
      "Ziele angielskie",
      "Kurkuma",
      "Curry",
      "Kminek",
      "Kolendra",
      "Imbir mielony",
      "Gałka muszkatołowa",
      "Cynamon",
      "Czarnuszka",
      "Gorczyca",
      "Goździki"
    ]
  },
  {
    group: "Mieszanki przypraw",
    items: [
      "Przyprawa do kurczaka",
      "Przyprawa do mięsa mielonego",
      "Przyprawa do gyrosa",
      "Przyprawa do ziemniaków",
      "Jarzynka / Uniwersalna"
    ]
  }
];

export const DEFAULT_RECIPE_RULES = {
  presets: ["Opis przygotowania zawsze w ponumerowanych krokach 1. 2. 3."],
  dislikes: "",
  customRules: ""
};

export const DEFAULT_KITCHEN_EQUIPMENT = [
  { id: "eq_wok", name: "Wok", icon: "🥡" },
  { id: "eq_patelnia_grill", name: "Patelnia grillowa", icon: "🥩" },
  { id: "eq_piekarnik", name: "Piekarnik", icon: "🥘" },
  { id: "eq_jednogarnkowe", name: "Jednogarnkowe", icon: "🍲" }
];

export const DEFAULT_RECIPE_CATEGORIES = [
  { key: "Śniadania", icon: "🍳" },
  { key: "Obiady", icon: "🍲" },
  { key: "Zupy", icon: "🥣" },
  { key: "Kolacje", icon: "🌙" },
  { key: "Przekąski", icon: "🥪" },
  { key: "Lunchbox / Do pracy i szkoły", icon: "🍱" },
  { key: "Desery i wypieki", icon: "🍰" },
  { key: "Sosy i dodatki", icon: "🥫" },
  { key: "Inne", icon: "🍽️" }
];

export const LOCATIONS = [
  { id: "lodowka", label: "Lodówka", icon: "❄️" },
  { id: "kuchnia", label: "Kuchnia", icon: "🥣" },
  { id: "spizarnia", label: "Spiżarnia", icon: "📦" },
  { id: "zamrazarka", label: "Zamrażarka", icon: "🧊" },
  { id: "lazienka", label: "Łazienka", icon: "🧺" },
  { id: "apteczka", label: "Apteczka", icon: "💊" }
];

export const FLAT_ZONE_IDS = new Set(["lazienka", "apteczka"]);

export const DEFAULT_KITCHEN_CABINETS = [
  { id: "cab_przyprawy", name: "Przyprawy", icon: "🧂" },
  { id: "cab_slodkie", name: "Słodkie", icon: "🍫" },
  { id: "cab_gotowe", name: "Gotowe produkty", icon: "🥫" },
  { id: "cab_inne", name: "Inne", icon: "📦" }
];

export const DEFAULT_ZONE_SECTIONS = {
  lodowka: [
    { id: "sec_lod_nabial", name: "Nabiał i jajka", icon: "🥛" },
    { id: "sec_lod_warzywa", name: "Warzywa i owoce", icon: "🥦" },
    { id: "sec_lod_wedliny", name: "Wędliny i mięso", icon: "🥓" },
    { id: "sec_lod_gotowe", name: "Gotowe dania / obiady", icon: "🍲" },
    { id: "sec_lod_sloiki", name: "Słoiki i sosy", icon: "🥫" },
    { id: "sec_lod_napoje", name: "Napoje", icon: "🥤" },
    { id: "sec_lod_inne", name: "Inne", icon: "📦" }
  ],
  kuchnia: DEFAULT_KITCHEN_CABINETS,
  spizarnia: [
    { id: "sec_spi_sypkie", name: "Sypkie", icon: "🌾" },
    { id: "sec_spi_przetwory", name: "Przetwory i puszki", icon: "🥫" },
    { id: "sec_spi_przyprawy", name: "Przyprawy i dodatki", icon: "🧂" },
    { id: "sec_spi_napoje", name: "Napoje", icon: "🥤" },
    { id: "sec_spi_slodycze", name: "Słodycze i przekąski", icon: "🍫" },
    { id: "sec_spi_warzywa", name: "Warzywa i owoce", icon: "🥔" },
    { id: "sec_spi_dom", name: "Chemia", icon: "🧴" },
    { id: "sec_spi_inne", name: "Inne", icon: "📦" }
  ],
  zamrazarka: [
    { id: "sec_zam_mieso", name: "Mięso i ryby", icon: "🥩" },
    { id: "sec_zam_warzywa", name: "Warzywa i owoce", icon: "🥦" },
    { id: "sec_zam_gotowe", name: "Gotowe i mrożonki", icon: "🥟" },
    { id: "sec_zam_slodkie", name: "Lody i słodkie", icon: "🍨" },
    { id: "sec_zam_pieczywo", name: "Pieczywo", icon: "🥖" },
    { id: "sec_zam_inne", name: "Inne", icon: "📦" }
  ],
  lazienka: [],
  apteczka: []
};

export const MEAL_SLOTS = [
  { id: "sniadanie", label: "Śniadanie", icon: "🍳" },
  { id: "obiad", label: "Obiad", icon: "🍲" },
  { id: "kolacja", label: "Kolacja", icon: "🌙" },
  { id: "przekaska", label: "Przekąska", icon: "🥪" }
];

export const MEAL_SLOT_VIBES = {
  sniadanie: [
    { id: "", label: "🎲 Dowolny (miks)" },
    {
      id: "sniad_pomyslowe",
      label: "✨ Zaskocz mnie / Pomysłowe",
      prompt:
        "POMYSŁOWE, NIEOCZYWISTE ŚNIADANIE w stylu nowoczesnej kawiarni lub kuchni świata (np. szakszuka z fetą i kminem, tureckie jajka çılbır z jogurtem czosnkowym i masłem paprykowym, pieczona owsianka z karmelizowanym owocem i prażonymi orzechami, wytrawne placuszki z ziołami i dipem — ZERO banalnych schematów!)"
    },
    {
      id: "sniad_slodko",
      label: "🥞 Na słodko",
      prompt:
        "Śniadanie NA SŁODKO (np. placuszki, naleśniki, owsianka, jaglanka, twarożek lub jogurt z owocami, omlet na słodko — dopasowane do wybranego trybu diety)"
    },
    {
      id: "sniad_jajka",
      label: "🍳 Jajeczne / na ciepło",
      prompt:
        "Śniadanie WYTRAWNE NA CIEPŁO / JAJECZNE (np. szakszuka, jajecznica z dodatkami, omlet wytrawny, jajka sadzone lub zapiekane)"
    },
    {
      id: "sniad_kanapki",
      label: "🥪 Kanapki i tosty",
      prompt:
        "Śniadanie KANAPKOWE / TOSTY / WRAPY (np. chrupiące tosty na ciepło, grzanki, bogate kanapki, pasta kanapkowa, tortilla śniadaniowa; w wariancie Keto: chaffle, pieczywo keto lub roladki)"
    },
    {
      id: "sniad_szybko",
      label: "🥣 Bez gotowania",
      prompt:
        "Szybkie śniadanie NA ZIMNO / BEZ GOTOWANIA w 5 minut (np. twarożek ze szczypiorkiem i rzodkiewką, serek wiejski, miska jogurtu/skyru z dodatkami, talerz śniadaniowy)"
    }
  ],
  obiad: [
    { id: "", label: "🎲 Dowolny (miks)" },
    {
      id: "obiad_pomyslowe",
      label: "✨ Zaskocz mnie / Pomysłowe",
      prompt:
        "POMYSŁOWY, RESTAURACYJNY OBIAD W DOMU z kuchni świata (azjatycki wok z glazurą i sezamem, śródziemnomorska zapiekanka z serem i ziołami, meksykański bowl/tacos, kremowy makaron cytrynowo-czosnkowy, aromatyczne curry lub nowoczesny comfort food z chrupiącym wykończeniem — ZERO nudnych dań!)"
    },
    {
      id: "obiad_zupa",
      label: "🥣 Zupa",
      overrideCategory: "Zupy",
      prompt: "Sycąca ZUPA obiadowa (klasyczna domowa zupa, gęsty krem warzywny albo aromatyczna zupa jednogarnkowa)"
    },
    {
      id: "obiad_klasyk",
      label: "🍖 Klasyczny domowy",
      prompt:
        "KLASYCZNY DOMOWY OBIAD (np. soczyste mięso, drób, ryba, kotlety, pulpety albo gulasz z sosem i dobrze dobranymi dodatkami)"
    },
    {
      id: "obiad_makaron_ryz",
      label: "🍝 Makaron / ryż / kasza",
      prompt:
        "Obiad z MAKARONEM, RYŻEM, KASZĄ lub KLUSKAMI (np. makaron w kremowym lub pomidorowym sosie, risotto, kaszotto, stir-fry; wyłącznie w trybie Tylko Keto użyj zamiennika typu makaron z cukinii/konjac lub ryż z kalafiora)"
    },
    {
      id: "obiad_szybki",
      label: "🥘 Szybki z patelni / piekarnika",
      prompt: "SZYBKI OBIAD z jednej patelni lub jednej blachy z piekarnika (mało zmywania, konkretny wyrazisty smak)"
    }
  ],
  kolacja: [
    { id: "", label: "🎲 Dowolny (miks)" },
    {
      id: "kol_pomyslowe",
      label: "✨ Zaskocz mnie / Pomysłowe",
      prompt:
        "POMYSŁOWA, APETYCZNA KOLACJA z charakterem (np. chrupiące quesadillas z aromatycznym farszem, ciepła sałatka śródziemnomorska z pieczonym serem i orzechami, azjatyckie wrapy/tosty z sosem, wytrawna tarta/frittata z ziołami — ZERO nudnych kanapek!)"
    },
    {
      id: "kol_cieplo",
      label: "🍲 Na ciepło",
      prompt:
        "Kolacja NA CIEPŁO, ale lżejsza niż duży dwudaniowy obiad (np. mała zapiekanka, lekka zupa krem, warzywa na ciepło z serem/jajkiem, szybkie danie z patelni)"
    },
    {
      id: "kol_salatka",
      label: "🥗 Sałatka / lekka",
      prompt:
        "LEKKA KOLACJA / SAŁATKA (świeża, chrupiąca sałatka z sycącym dodatkiem jak kurczak, ser feta/mozzarella/halloumi, jajko lub tuńczyk oraz dopracowanym sosem)"
    },
    {
      id: "kol_tosty",
      label: "🥪 Tosty / kanapki / wrapy",
      prompt:
        "Kolacja KANAPKOWA / TOSTY / WRAPY (np. ciepłe tosty, grzanki z piekarnika, quesadilla, wrap, domowa pasta na pieczywo; w wariancie Keto wrap w omlecie/sałacie lub keto grzanki)"
    },
    {
      id: "kol_nabial",
      label: "🧀 Nabiałowa / z jajek",
      prompt:
        "Kolacja NABIAŁOWA lub JAJECZNA (np. twarożek lub serek wiejski z dodatkami, caprese z mozzarellą, lekka frittata lub omlet kolacyjny)"
    }
  ],
  przekaska: [
    { id: "", label: "🎲 Dowolny (miks)" },
    {
      id: "przek_pomyslowe",
      label: "✨ Zaskocz mnie / Pomysłowe",
      prompt:
        "POMYSŁOWA, KREATYWNA PRZEKĄSKA (np. pieczone owoce pod chrupiącą kruszonką orzechową, domowy dip ziołowo-serowy z chrupiącymi warzywami, wytrawne roladki lub deser z kontrastem smakowym — nie zwykły jogurt z owocem!)"
    },
    {
      id: "przek_slodko",
      label: "🍰 Na słodko / deser",
      overrideCategory: "Desery i wypieki",
      prompt:
        "Przekąska NA SŁODKO / SZYBKI DESER (np. deser w pucharku, domowe ciasteczka/placuszki, owoce pod kruszonką lub z kremem)"
    },
    {
      id: "przek_slono",
      label: "🧀 Słona / chrupiąca",
      prompt:
        "SŁONA PRZEKĄSKA (np. kremowy dip lub hummus z warzywami, chrupiące kąski z piekarnika, roladki z szynki/sera, koreczki)"
    },
    {
      id: "przek_lunchbox",
      label: "🍱 Do pudełka (lunchbox)",
      overrideCategory: "Lunchbox / Do pracy i szkoły",
      prompt:
        "Przekąska lub posiłek DO PUDEŁKA / LUNCHBOX do pracy albo szkoły (wygodny do zabrania, pyszny na zimno lub po szybkim odgrzaniu)"
    },
    {
      id: "przek_koktajl",
      label: "🥤 Koktajl / owocowa",
      prompt: "KOKTAJL / SMOOTHIE lub lekka miseczka owocowo-jogurtowa"
    }
  ]
};

export const DEDUCT_ORDER = ["kuchnia", "lodowka", "spizarnia", "zamrazarka"];

export const STATUS_META = {
  ok: { label: "🟢 Mam", short: "Mam", cls: "ok" },
  low: { label: "🟡 Kończy się", short: "Kończy się", cls: "warn" },
  out: { label: "🔴 Brak", short: "Brak", cls: "danger" }
};

export const TAG_META = {
  szybkie: { label: "⚡ Szybkie", cls: "tag-szybkie" },
  czasochlonne: { label: "🍲 Czasochłonne", cls: "tag-czasochlonne" },
  keto: { label: "🥑 Keto", cls: "tag-keto" },
  slodkie: { label: "🍰 Na słodko", cls: "" }
};

export const CATEGORY_ORDER = [
  { key: "Warzywa", icon: "🥦", includeInRecipes: true },
  { key: "Owoce", icon: "🍎", includeInRecipes: true },
  { key: "Pieczywo", icon: "🥖", includeInRecipes: true },
  { key: "Wędliny", icon: "🥓", includeInRecipes: true },
  { key: "Nabiał", icon: "🥛", includeInRecipes: true },
  { key: "Mięso i ryby", icon: "🥩", includeInRecipes: true },
  { key: "Mrożonki", icon: "❄️", includeInRecipes: true },
  { key: "Sypkie", icon: "🌾", includeInRecipes: true },
  { key: "Przetwory", icon: "🥫", includeInRecipes: true },
  { key: "Przyprawy", icon: "🧂", includeInRecipes: true },
  { key: "Napoje", icon: "🥤", includeInRecipes: true },
  { key: "Słodycze", icon: "🍫", includeInRecipes: true },
  { key: "Apteczka", icon: "💊", includeInRecipes: false },
  { key: "Chemia", icon: "🧴", includeInRecipes: false },
  { key: "Inne", icon: "🛍️", includeInRecipes: true }
];

export const DEFAULT_SHOPPING_LIST = { id: "list_default", name: "Ogólna", icon: "🛒" };

export const SHOPPING_HISTORY_MAX_DAYS = 30;
export const SHOPPING_HISTORY_MAX_ITEMS = 100;

export const CATEGORY_KEYWORDS = {
  Apteczka: [
    "ibuprom", "apap", "paracetamol", "ibuprofen", "nurofen", "syrop na", "syrop ", "tabletki na",
    "witamina", "witaminy", "magnez", "plaster", "plastry", "bandaz", "bandaż", "gaza",
    "octenisept", "termometr", "krople do", "spray do nosa", "rutinoscorbin", "gripex",
    "theraflu", "stoperan", "smecta", "elektrolit", "probiotyk", "suplement", "masc", "maść",
    "lek ", "leki", "apteczk", "aspiryna", "no-spa", "nospa", "xylometazolin", "panthenol",
    "woda utleniona", "sol fizjolog", "alergi", "zyrtec", "allertec", "pastylki na gardl", "strepsils"
  ],
  Chemia: [
    "plyn do naczyn", "plyn do prania", "plyn do pluk", "plyn do podlog", "plyn do szyb",
    "plyn do wc", "plyn do mycia", "plyn micelar", "plyn do kapieli", "plyn do lazienk",
    "do plukania", "do bialego", "do koloru", "do czarnego", "do tkanin",
    "proszek do prania", "proszek do czysz", "proszek do zmywark", "proszek pior",
    "zel do prania", "zel do wc", "zel do toal", "chusteczki do prania", "maszynka do gol", "pianka do gol", "nic dentyst",
    "kapsulk", "papier toalet", "recznik papier", "mydlo", "szampon",
    "odzywka do wlos", "pasta do zeb", "szczoteczk", "zel pod prysznic", "domestos", "kostka wc",
    "gabk", "zmywak", "worki na smieci", "folia alumini", "folia spozyw", "papier do piecz",
    "chusteczk", "pieluch", "pampers", "dezodorant", "antyperspir",
    "krem do rak", "krem do twarz", "krem do cial", "krem do stop", "krem nawilz", "krem z filtrem",
    "balsam", "odplamiacz", "wybielacz", "tabletki do zmywark", "sol do zmywark", "nablys", "cif", "ajax",
    "mleczko do czysz", "odswiezacz", "wacik", "patyczki higien", "podpask", "tampon", "wkladki higien", "chemia",
    "coccolino", "lenor", "persil", "ariel", "vizir", "perwoll", "woolite", "vanish", "calgon",
    "ludwik", "fairy", "finish", "somat", "bref", "harpic", "cillit", "pronto", "sidolux",
    "dove", "nivea", "pantene", "garnier", "colgate", "elmex", "sensodyne", "listerine"
  ],
  Pieczywo: [
    "chleb", "bulki", "bulka", "buleczk", "bagietk", "kajzerk", "grahamk", "ciabatt", "focacci",
    "tortill", "pita", "pieczyw", "tosty", "tostowy", "chałk", "chalk", "rogal ", "precel", "brioszk"
  ],
  Wędliny: [
    "szynk", "kielbas", "parowk", "kabanos", "salami", "poledwic", "wedlin", "pasztet",
    "boczek wedz", "boczek plast", "baleron", "schab wedz", "szynka", "mortadel", "metk", "frankfurterk", "krupniok", "kaszank"
  ],
  Słodycze: [
    "czekolad", "ciastk", "ciasto", "zelk", "baton", "cukierk", "wafel", "wafelk", "lody",
    "chips", "chrupk", "paluszk", "krakers", "biszkopt", "herbatnik", "piernik", "krowk",
    "ptasie mleczko", "nutella", "krem czekolad", "chalwa", "sezamk", "lizak", "landrynk",
    "draze", "orzeszki w", "slodycz", "paczek", "paczki", "drozdzowk", "rogalik", "babeczk",
    "muffin", "brownie", "sernik", "szarlotk", "pralink", "trufel", "pianki", "marshmallow"
  ],
  Owoce: [
    "jablk", "banan", "gruszk", "pomarancz", "mandarynk", "cytryn", "limonk", "grejpfrut",
    "truskawk", "malin", "borowk", "jagod", "jezyn", "porzeczk", "agrest", "czeresni",
    "wisni", "sliwk", "brzoskwini", "nektarynk", "morel", "winogron", "arbuz", "melon",
    "ananas", "mango", "kiwi", "granat", "awokado", "figa", "figi", "daktyl", "rodzynk",
    "zurawin", "kokos", "marakuj", "liczi", "kaki", "papaj", "owoc"
  ],
  Warzywa: [
    "pomidor", "ogorek", "ogork", "marchew", "pietruszk", "seler", "por", "cebul", "czosnek",
    "ziemniak", "batat", "papryk", "cukini", "baklazan", "brokul", "kalafior", "kapust",
    "salat", "szpinak", "rukol", "roszponk", "jarmuz", "rzodkiew", "burak", "dynia", "dyni",
    "fasolk", "groszek", "kukurydz", "pieczark", "grzyb", "szparag", "kalarep", "szczypior",
    "koperek", "koper", "bazyli", "mieta", "natka", "boczniak", "warzyw", "wlosczyzn", "rzepa"
  ],
  Nabiał: [
    "mleko", "maslo", "jajk", "jaja", "ser ", "ser zolty", "ser bialy", "twarog", "twarozek",
    "jogurt", "kefir", "maslank", "smietan", "serek", "mozzarell", "parmezan", "feta", "ricott",
    "mascarpone", "cheddar", "gouda", "camembert", "brie", "halloumi", "skyr", "oscypek", "nabial"
  ],
  "Mięso i ryby": [
    "kurczak", "indyk", "wolowin", "wieprzowin", "schab", "karkowk", "mielon", "boczek",
    "zelberk", "udk", "skrzydelk", "piers z", "watrobk", "kaczka", "losos", "dorsz",
    "tunczyk", "makrel", "sledz", "pstrag", "krewetk", "ryba", "ryby", "filet", "mieso", "porcja rosol"
  ],
  Mrożonki: [
    "mrozon", "mrozony", "mrozona", "mrozone", "zamraz", "pierogi", "uszka", "kopytk",
    "kluski slask", "pyzy", "frytki", "lody", "pizza mroz", "warzywa na patelni",
    "mieszanka warzywn", "mieszanka chinsk", "nuggets", "paluszki ryb", "zapiekank",
    "szpinak mroz", "truskawki mroz", "maliny mroz", "borowki mroz", "groszek mroz",
    "brokuly mroz", "kalafior mroz", "fasolka mroz", "owoce mroz", "sorbet"
  ],
  Sypkie: [
    "maka", "ryz", "makaron", "kasza", "platki", "owsian", "cukier", "erytrytol", "ksylitol",
    "bulka tarta", "drozdze", "proszek do piecz", "soda", "kakao", "skrobia", "budyn", "kisiel",
    "galaretk", "otręb", "otreb", "siemie", "chia", "orzech", "migdal", "pestki", "slonecznik",
    "sezam", "wiorki", "kuskus", "quinoa", "soczewic", "ciecierzyc", "fasola", "groch"
  ],
  Przetwory: [
    "passat", "koncentrat", "przecier", "pomidory z puszki", "pomidory krojone", "ketchup",
    "musztard", "majonez", "sos ", "pesto", "dzem", "konfitur", "miod", "oliwk", "kapar",
    "ogorki kiszon", "ogorki konserwow", "kapusta kiszon", "fasola w puszce", "kukurydza w puszce",
    "groszek w puszce", "tunczyk w puszce", "mleczko kokosowe", "oliwa", "olej", "ocet", "sloik"
  ],
  Przyprawy: [
    "sol", "pieprz", "oregano", "tymianek", "rozmaryn", "majeranek", "curry", "kurkum",
    "cynamon", "imbir", "kminek", "kmin", "kolendr", "lisc laurow", "ziele angiel", "galka muszk",
    "chili", "chilli", "cayenne", "przypraw", "ziola", "vegeta", "kostka rosol", "bulion",
    "wanili", "kardamon", "gozdzik", "gorczyc", "czarnuszk", "papryka slodka", "papryka ostra",
    "papryka wedzona", "czosnek granul"
  ],
  Napoje: [
    "woda", "sok ", "nektar", "cola", "pepsi", "sprite", "fanta", "herbata", "herbat", "kawa",
    "kawy", "napoj", "mleko roslinne", "napoj owsiany", "napoj migdal", "piwo", "wino",
    "kompot", "lemoniad", "izotonik", "energetyk", "syrop do wody"
  ]
};
