# Spiżarnia Domowa — Rejestr znalezionych błędów (Audyt 2026-12-23)

Ten plik przechowuje uporządkowaną listę błędów wykrytych podczas audytu kodu i testów w przeglądarce (`desktop` + `mobile 390×844`).
Po naprawieniu i przetestowaniu danego punktu zmień `[ ]` na `[x]`.

> **Jak wracać do tej listy później?**
> W dowolnej nowej rozmowie wpisz np.:
> - `/spizarnia pokaż listę błędów`
> - `/spizarnia napraw kolejne błędy` (lub np. `/spizarnia napraw błędy P1` / `/spizarnia napraw błąd nr 3`)

---

## 🔴 Priorytet P0 — Krytyczne (awarie funkcji i rozsypany układ)

- [x] **1. Awaria dwóch generatorów AI (`ReferenceError: aiDietTarget is not defined`) i zawieszenie pigułki AI w tle**
  - **Pliki:** `js/main.js` (`runDecideAiGeneration` ok. linii 5997, `#btn-generate-full-menu` ok. linii 9362, `getAiAudienceInstruction` ok. linii 8651).
  - **Objaw:** Kliknięcie `✨ Wymyśl z lodówki (AI)` (w zakładce `Przepisy → ✨ Co dziś zjeść?`) oraz `✨ Wygeneruj gotowy jadłospis` (w `📅 Plan posiłków → ✨ Uzupełnij plan z AI`) rzuca nieobsłużony wyjątek `ReferenceError: aiDietTarget is not defined` przed blokiem `try/finally`. Zapytanie do Gemini nie jest wysyłane, przycisk `✨ Wymyśl z lodówki (AI)` zostaje trwale zablokowany (`disabled`), a pływająca pigułka `#ai-bg-pill` (`⏳ Szukam pomysłu na posiłek z zapasów...`) wisi bez końca na wszystkich ekranach.
  - **Rozwiązanie:** Usunąć odwołania do niezadeklarowanej zmiennej `aiDietTarget` i przekazywać docelową grupę odbiorców (`explicitTarget`) bezpośrednio w argumencie `getAiAudienceInstruction(explicitTarget)`.

- [x] **2. Rozsypana siatka kafelków działów i listy przepisów na komputerze (`≥ 780 px` / `≥ 900 px`)**
  - **Pliki:** `styles.css` (`.recipes-grid`, `.recipes-layout`, `.recipe-group-grid`) oraz `js/main.js` (`renderRecipes`).
  - **Objaw:** Kontener `#recipes-list` ma starą klasę `.recipes-grid` z `display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr))`. Wewnętrzna siatka `.cookbook-chapters-grid` wpada do pierwszej kolumny (~260 px) i dzieli ją na 3 wąskie paski (~78 px na kafelek), przez co nazwy działów łamią się pionowo litera po literze. Po wejściu w dział nagłówek `.cookbook-list-header` i karty przepisów wpadają w osobne kolumny obok siebie, a `.recipes-layout` powyżej `900 px` rezerwuje pustą prawą połowę ekranu (`1fr 1.1fr`) nawet wtedy, gdy żaden przepis nie jest otwarty.
  - **Rozwiązanie:** Zmienić `.recipes-grid` na układ kolumnowy (`flex-direction: column`), przełączać `.recipes-layout` w tryb 2-kolumnowy na desktopie wyłącznie wtedy, gdy jednocześnie widoczna jest lista i otwarty podgląd przepisu (`.is-split-detail`), a na pełnej szerokości układać karty przepisów w responsywnej siatce.

---

## 🟠 Priorytet P1 — Ważne błędy logiki i spójności danych

- [x] **3. `🔓 Zaczęte opakowanie` — ułamki (`¾`, `½`, `¼`) psują jednostkę dla produktów w `g`, `kg`, `ml`, `l` i blokują odejmowanie przy gotowaniu**
  - **Pliki:** `js/main.js` (`#prod-opened-details` ok. linii 3984, `#open-pkg-quick-btns` ok. linii 7079), `index.html` (`#prod-opened-unit`, `#open-pkg-unit`).
  - **Objaw:** Dla produktów liczonych bezpośrednio w gramach/ml (np. `Masło — 100 g`) kliknięcie `½ (50%)` wpisuje `0.5` i wymusza jednostkę `szt.` (`zostało 0.5 szt.` zamiast `50 g`). Podczas gotowania `deductProductStockForCooking` (`js/domain.js`) nie może przeliczyć `g` na `szt.`, więc otwarte opakowanie nie zmniejsza się ani nie zamyka po zużyciu. Brakuje też jednostek `kg` i `l` w listach wyboru otwartego opakowania.
  - **Rozwiązanie:** Przeliczać ułamek względem pojemności pojedynczego opakowania lub aktualnego stanu w domu z zachowaniem właściwej jednostki (`g`/`ml`/`kg`/`l`/`szt.`) oraz dodać brakujące jednostki do `<select>`.

- [x] **4. Błędna plakietka półki (`📦 Inne ▾`) w szybkich alertach (`🔓 Otwarte`, `⚠️ Kończy się`, `⏰ Krótki termin`)**
  - **Pliki:** `js/main.js` (`renderProductCard`, `renderCompactProductRow`, `#pantry-quick-alerts`).
  - **Objaw:** Włączenie globalnego filtra alertu nie zeruje `active3DZone` (lub `renderProductCard` używa `active3DZone` mimo widoku globalnego). Jeśli wcześniej otwarto np. `Zamrażarkę` w 3D, a następnie kliknięto `⏰ Krótki termin`, to produkt z `Lodówki` (np. `Masło`) pokazuje plakietkę półki z `Zamrażarki` (`📦 Inne ▾`), a kliknięcie jej przypisuje półkę w złym meblu.
  - **Rozwiązanie:** W widokach globalnych alertów (`opened` / `low` / `expiring`) nie używać `active3DZone` na karcie produktu (pokazywać półkę przy konkretnej lokalizacji produktu) i czyścić `active3DZone` przy przejściu w filtr globalny.

- [x] **5. Plan posiłków (`evaluateMealPlan`) ignoruje zapas przypraw w Spiżarni (`pantrySpareCount`)**
  - **Pliki:** `js/domain.js` (`evaluateMealPlan` ok. linii 1286).
  - **Objaw:** Gdy przyprawa ma pusty pojemnik w Kuchni (`status === "out"`), ale ma zapasowe torebki w Spiżarni (`pantrySpareCount > 0`), pojedynczy przepis nie zgłasza braku, natomiast przycisk `🛒 Wyślij braki na Zakupy` w `📅 Planie posiłków` dopisuje tę przyprawę do listy zakupów.
  - **Rozwiązanie:** Uwzględnić `(Number(prod.pantrySpareCount) || 0) > 0` w `evaluateMealPlan` tak samo jak w `evaluateRecipe`.

- [x] **6. Błędy synchronizacji chmury i zdjęć w Supabase Storage (`cloud.js` + `js/main.js`)**
  - **Pliki:** `cloud.js` (`signIn`, `onAuthStateChange`), `js/main.js` (`openRecipeModal`, `persistRecipeFromModal`, `btn-remove-prod-image`, `btn-clear-checked`, `zero-stock-cleanup`).
  - **Objawy:**
    1. Przy edycji przepisu z chmury do `pendingRecipeImage` trafia tymczasowy (1-godzinny) link podpisany `https://.../object/sign/...`; kliknięcie `📑 Zapisz jako wariant` zapisuje ten wygasający link w `imageDataUrl` bez `imagePath` — po godzinie zdjęcie w wariancie przestaje się wyświetlać.
    2. `signIn()` wywołuje `handleSignedIn()` dwa razy równolegle (bezpośrednio oraz przez `onAuthStateChange("SIGNED_IN")`).
    3. `🗑️ Usuń kupione` oraz czyszczenie pustych produktów `0` nie usuwają powiązanych plików `imagePath` ze Storage, a `Usuń zdjęcie` w formularzu produktu przypadkowo kasuje też kod `pendingProductEan`.
  - **Rozwiązanie:** Kopiować lub zachowywać poprawne zdjęcie przy tworzeniu wariantu (nie zapisywać tymczasowych linków `https://` w `imageDataUrl`), zabezpieczyć `handleSignedIn` przed równoległym podwójnym uruchomieniem, sprzątać nieużywane `imagePath` i nie zerować `pendingProductEan` przy usuwaniu samego zdjęcia.

- [x] **7. Ręczne dopisywanie na Zakupach nie parsuje ilości z tekstu (np. „mleko 2 l”), a odhaczenie w sklepie wyzwala baner braków**
  - **Pliki:** `js/main.js` (`#manual-shopping-form` ok. linii 7318, `renderShopping` ok. linii 2871).
  - **Objaw:** Mimo podpowiedzi w polu *„Dopisz szybko (np. chleb, mleko 2 l)”*, wpisanie `mleko 2 l` bez osobnego pola ilości tworzy produkt o dosłownej nazwie `„mleko 2 l”` bez ilości i jednostki. Z kolei po odhaczeniu produktu w sklepie (`checked: true`) u góry wyskakuje baner `⚠️ W domu kończy się...` proponujący ponowne dopisanie tego samego produktu na listę.
  - **Rozwiązanie:** Gdy pole ilości jest puste, przepuszczać wpisany tekst przez parser ilości/jednostki (`parseVoiceShoppingInput`), a w `#low-stock-banner` traktować pozycje znajdujące się już w sekcji `✅ Kupione` (czekające na dodanie do domu) jako obsłużone.

- [x] **8. Przesunięcie daty o 1 dzień po północy (UTC zamiast czasu lokalnego)**
  - **Pliki:** `js/domain.js` (linia 380), `js/main.js` (linie ok. 3980, 4168, 4431, 7106, 8384, 9187).
  - **Objaw:** Użycie `new Date().toISOString().slice(0, 10)` zwraca datę UTC, przez co w Polsce między `00:00` a `01:00`/`02:00` data otwarcia opakowania (`openedDate`) i nazwa pliku kopii JSON mają wczorajszą datę.
  - **Rozwiązanie:** Zastąpić wywołania lokalnym pomocnikiem `getDateStrWithOffset(0)` / `formatDateIsoLocal(new Date())`.

---

## 🟡 Priorytet P2 — Błędy UI/UX, PWA i porządki w kodzie

- [x] **9. Baner `#rec-idea-expand-bar` („💡 Masz samą nazwę dania? AI może samo rozpisać...”) nie znika po dodaniu składników**
  - **Pliki:** `js/main.js` (`syncRecipeIdeaExpandBar` ok. linii 5442, `addIngredientRow`).
  - **Objaw:** `syncRecipeIdeaExpandBar` szuka selektora `.ing-row`, podczas gdy wiersze składników mają klasę `.ing-row-edit`, i nie odświeża się po dodaniu/usunięciu wiersza.

- [x] **10. Przycisk „Wstecz” na telefonie (Android / przeglądarka) zamyka całą zakładkę Przepisy zamiast cofnąć z podglądu przepisu**
  - **Pliki:** `js/main.js` (`switchTab`, `popstate`, otwieranie przepisu i działu).
  - **Objaw:** Fizyczny przycisk/gest „Wstecz” podczas czytania otwartego przepisu wyrzuca bezpośrednio do zakładki `Spiżarnia`, zamiast wrócić najpierw do listy przepisów / działów.

- [x] **11. Wolny start PWA przy słabym zasięgu w sklepie przez zewnętrzny skrypt CDN Supabase**
  - **Pliki:** `index.html` (linia 1681), `sw.js`.
  - **Objaw:** Synchroniczny `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/...">` nie jest cache'owany przez `sw.js` — przy zawieszonym połączeniu mobilnym w sklepie opóźnia start modułu `js/main.js`.

- [x] **12. Drobne usterki UI, językowe, martwy kod i ostrzeżenie Supabase Auth**
  - **Czat AI → Kalendarz bez pory posiłku (`slot`):** `add_calendar`, `save-full-plan` i `save-plan-day` (`js/main.js`, `js/gemini.js`) nie zapisują `slot`, przez co śniadanie/kolacja z czatu trafia jako `Obiad`. *(naprawione)*
  - **Mikrofon w Asystencie kroku gotowania (`#btn-cook-assist-voice`):** używa nieistniejącej klasy CSS `.is-listening` zamiast `.listening` z `js/voice.js` i nie obsługuje braku uprawnień mikrofonu. *(naprawione)*
  - **Podświetlenie braków w `✨ Co dziś zjeść?`:** `js/main.js` (ok. linii 1969) sprawdza `d.status === "missing"` zamiast `"out"`. *(naprawione)*
  - **Widok 3D na ekranie `390 px`:** skrajna prawa kropka alertu na plakietce `📦 Spiżarnia` bywa lekko przycięta przy krawędzi (`js/scene3d.js` / `styles.css`). *(naprawione)*
  - **Krok porcji i odmiana w komunikatach:** przyciski `−`/`+` zmieniają porcje o `0.5` zamiast o `1`; w toastach pojawia się `Dodano 1 produktów` / `Dodano 5 składniki`. *(naprawione)*
  - **Martwy kod po Etapach 17–19:** nieużywany `#modal-suggest-wizard` w `index.html` oraz osierocone listenery dawnego paska filtrów Spiżarni w `js/main.js`. *(usunięte)*
  - **Supabase Auth (ustawienie ręczne w panelu chmury):** w panelu projektu `dvbynvdipszkgctoxsjn` warto włączyć *Leaked Password Protection* (dostępne w planie Supabase Pro: *Authentication → Attack Protection*).

---

## 🛡️ Dogłębny audyt bezpieczeństwa danych i pracy offline (2026-12-27)

- [x] **13. Ciche nadpisywanie świeżych zmian lokalnych starszym stanem z chmury (`cloud.js`)**
  - **Pliki:** `cloud.js` (`schedulePush`, `pushStateNow`, `pullOrInitCloudState`, `visibilitychange`, `pagehide`, `subscribeRealtime`).
  - **Objaw:** Flaga `spizarnia_pending_offline_push_v1` zapisywała się wyłącznie przy `navigator.onLine === false` lub po błędzie sieciowym. Zamknięcie/zablokowanie telefonu w ciągu `650 ms` po zapisie (np. po rozłożeniu paragonu lub odhaczeniu zakupów) albo kliknięcie czegokolwiek podczas startowego `getSession()` / `pullOrInitCloudState()` skutkowało bezwarunkowym nadpisaniem nowszego `localStorage` starszym rekordem z Supabase przy kolejnym otwarciu. Dodatkowo wybudzenie otwartej karty (`visibilitychange === "visible"`) nie sprawdzało, czy w chmurze pojawiła się nowsza wersja z drugiego urządzenia (`updated_at`), przez co pierwsze kliknięcie na telefonie mogło nadpisać zmiany zrobione wcześniej na komputerze.
  - **Rozwiązanie:** Natychmiast oznaczać lokalne zmiany jako oczekujące na synchronizację (`pendingOfflinePush = true` + lokalny znacznik czasu i licznik rewizji `localMutationRev`), wysyłać oczekujący zapis przy `visibilitychange === "hidden"` / `pagehide`, blokować nadpisanie lokalnego stanu przez spóźniony `pull` / echo Realtime, a przy wybudzeniu karty (`visibilitychange === "visible"`) sprawdzać `updated_at` w `pantry_state` i dociągać nowszą wersję z chmury.

- [x] **14. Ryzyko wykasowania całego cache'u offline PWA podczas aktualizacji na słabym zasięgu (`sw.js`)**
  - **Pliki:** `sw.js` (`install`, `fetch`).
  - **Objaw:** W zdarzeniu `install` wywołanie `await cache.addAll(SHELL_ASSETS).catch(() => {})` połykało błąd atomowego pobierania plików, a `self.skipWaiting()` i tak aktywowało nowego Service Workera, który w `activate` kasował poprzedni sprawny cache — zostawiając aplikację z pustym cachem i zwracając `undefined` do `event.respondWith(...)` bez internetu.
  - **Rozwiązanie:** Pobrać atomowo wszystkie pliki `SHELL_ASSETS` z `{ cache: "reload" }` przed `self.skipWaiting()` (w razie błędu sieci przerwać instalację nowego SW, zachowując poprzedni działający cache), zachowywać kopię skryptów CDN ze starego cache'u oraz zawsze zwracać poprawny obiekt `Response` w trybie offline.

- [x] **15. Fizyczne kasowanie zdjęć z Supabase Storage przed wygaśnięciem `Cofnij` oraz gubienie zdjęć przy skanie paragonu (`js/main.js`)**
  - **Pliki:** `js/main.js` (`deleteCloudImageIfUnreferenced`, `showToast`, `commitReceiptToHomeAndShopping`, `btn-restock-all-checked`, `form-restock`).
  - **Objaw:** Po zatwierdzeniu paragonu lub kliknięciu `📥 Dodaj wszystkie kupione do domu` pliki `imagePath` usuwanych pozycji zakupowych były od razu kasowane z Supabase Storage, zanim użytkowniczka zdążyła kliknąć `Cofnij` (po cofnięciu zdjęcie było martwe). Dodatkowo `commitReceiptToHomeAndShopping` nie przenosiło zdjęcia z pozycji listy zakupów na nowo tworzony produkt w Spiżarni, a `Cofnij` przy `btn-restock-all-checked` i `form-restock` nie cofało wpisów dopisanych do `shoppingHistory`.
  - **Rozwiązanie:** Wstrzymywać fizyczne usuwanie osieroconych plików w Supabase Storage do czasu wygaśnięcia okna `Cofnij` (i ponownie weryfikować `isImagePathReferencedInState`), przenosić zdjęcie z dopasowanej pozycji zakupowej na produkt przy zatwierdzaniu paragonu oraz przywracać `shoppingHistory` przy cofnięciu przeniesienia zakupów.

---

## 🔍 Audyt kodu (2026-12-28) — otwarte błędy

### 🔴 Priorytet P0 — Krytyczne (awarie funkcji i utrata danych)

- [x] **16. Mikrofon na podglądzie paragonu zawsze rzuca `ReferenceError: voice is not defined`**
  - **Pliki:** `js/main.js` (linie 13101–13107, destrukturyzacja w liniach 8145–8152).
  - **Objaw:** Kliknięcie `🎤` (`#btn-receipt-voice-mic`) na podglądzie paragonu wywołuje `voice.startVoiceDictation(...)`, podczas gdy `createVoiceController(...)` jest rozpakowane bezpośrednio do `startVoiceDictation` i obiekt `voice` nie istnieje.
  - **Rozwiązanie:** Zamienić `voice.startVoiceDictation(...)` na `startVoiceDictation(...)`.

- [x] **17. Edycja gotowego dania kasuje wszystkie jego metadane (`🍲 Gotowe danie`)**
  - **Pliki:** `js/main.js` (`#form-product` submit, linie 4861–4869, 4963–4965), `js/domain.js` (linie 1946–1954).
  - **Objaw:** Zapis formularza produktu podmienia cały obiekt `state.products[idx] = base`, tracąc `isPreparedMeal`, `sourceRecipeId`, `mealCategory`, `isKetoMeal` i `macrosPerPortion`. Po poprawieniu np. nazwy, daty czy półki gotowe danie traci plakietki, makro, przyciski `Zjedz 1 porcję` / `Rozmroź 1 porcję` i auto-usuwanie przy `0`.
  - **Rozwiązanie:** Przy edycji (`prevProd`) zachować pola gotowego dania (oraz ewentualne inne nieformularzowe pola metadanych).

- [x] **18. Dodanie zdjęcia do istniejącego przepisu z chmury usuwa oba zdjęcia i kasuje stare ze Storage**
  - **Pliki:** `js/main.js` (`loadRecipeImageFile`, linie 6100–6102).
  - **Objaw:** Po dopchnięciu nowego `data:image/...` kod ustawia `pendingRecipeImage = pendingRecipeImages[0]` (czyli wygasający link `https://...` starego zdjęcia z chmury) i jednocześnie zeruje `pendingRecipeImagePath = ""`. Przy zapisie URL `https://` jest odrzucany, nowe zdjęcie ginie, a stare zostaje usunięte z Supabase Storage.
  - **Rozwiązanie:** Ustawiać `pendingRecipeImage` na nowo dodane zdjęcie `data:image/...` (i nie zerować `pendingRecipeImagePath` przedwcześnie bez zachowania nowego zdjęcia).

---

### 🟠 Priorytet P1 — Ważne błędy logiki, dopasowania i danych

- [x] **19. Pojedyncze przenoszenie przyprawy z Zakupów (`📥 Do zapasów`) jest cicho zablokowane**
  - **Pliki:** `js/main.js` (`restock-item`, linie 8783–8799), `index.html` (linia 858).
  - **Objaw:** `#restock-amount` ma `min="0.01" required`. Dla produktów `mode === "status"` kontener jest ukrywany bez usunięcia `required` lub ustawienia `disabled`, więc natywna walidacja HTML5 blokuje zatwierdzenie formularza.
  - **Rozwiązanie:** Wyłączać `required` (lub ustawiać `disabled = isStatus`) dla `#restock-amount` w trybie `status`.

- [x] **20. Przenoszenie przyprawy w jednostce innej niż sztuki (`g`, `ml`, `kg`, `l`) psuje licznik zapasowych torebek**
  - **Pliki:** `js/main.js` (`btn-restock-all-checked`, linie 8674–8683; `#form-restock`, linie 8821–8829).
  - **Objaw:** `const packs = Math.max(1, Math.round(Number(item.amount) || 1))` ignoruje `item.unit` — np. dopisanie `200 g oregano` i rozpakowanie z Zakupów dodaje 199–200 torebek do `pantrySpareCount`.
  - **Rozwiązanie:** Przeliczać `packs` wyłącznie gdy `item.unit` to `"szt."` (lub `"status"`/brak jednostki), w przeciwnym razie przyjąć `1` opakowanie (lub umożliwić wybór liczby opakowań).

- [x] **21. Błędne dopasowywanie polskich produktów (`findMatchingProduct`) i bazy kuchennej (`findMatchingStaple`)**
  - **Pliki:** `js/domain.js` (`findMatchingProduct`, linie 695–732; `findMatchingStaple`, linie 662–681).
  - **Objaw:**
    - `Mleko kokosowe` / `owsiane` / `migdałowe` dopasowują się do `Mleko 3,2%` (cyfry są wycinane, zostaje 1 token `mleko`).
    - `Masło orzechowe` / `klarowane` → `Masło`; `Cukier puder` / `waniliowy` / `trzcinowy` → `Cukier`; `Papryka` → `Papryka słodka` (słoiczek przyprawy); `Śmietana 18%` → `Śmietana 30%`.
    - Przyimki (`z`, `do`) są traktowane jako drugi znaczący token: `Pierś z indyka` → `Pierś z kurczaka`, `Sok z pomarańczy` → `Sok z cytryny`, `Płyn do płukania` → `Płyn do naczyń`, `Proszek do pieczenia` → `Proszek do prania`.
    - `findMatchingStaple` traktuje `Woda kokosowa`, `Olej kokosowy`, `Olej sezamowy`, `Pieprz cayenne` i `Oliwa truflowa` jako bazę kuchenną „zakładam, że mam”.
  - **Rozwiązanie:** Odfiltrować krótkie przyimki (`z`, `do`, `w`, `na`, `i`, `o`, `od`) przy tokenizacji, zachować rozróżnienie procentów (`18%` vs `30%`) i przymiotników modyfikujących (nie łączyć 2-wyrazowych nazw z 1-wyrazowym ogólnym produktem, gdy drugi człon zmienia typ produktu), oraz zaostrzyć dopasowanie w `findMatchingStaple`.

- [x] **22. Błędna kolejność i zbyt szerokie podciągi w `guessCategoryByName` / `CATEGORY_KEYWORDS`**
  - **Pliki:** `js/constants.js` (linie 186–272), `js/domain.js` (linie 746–768).
  - **Objaw:**
    - `Proszek do pieczenia` i `Krem do tortu` → **`Chemia`** (bo `Chemia` sprawdzana jest jako pierwsza i zawiera `"proszek do"`, `"krem do"` — wypadają z przepisów i AI!).
    - `Fasola biała`, `Fasola w puszce`, `Fasolka szparagowa`, `Orzeszki solone`, `Porcja rosołowa` → **`Przyprawy`** (podciąg `"sol"`).
    - `Jogurt waniliowy`, `Serek waniliowy`, `Budyń waniliowy`, `Płatki cynamonowe`, `Bułeczki cynamonowe`, `Kurczak curry` → **`Przyprawy`** (`Przyprawy` sprawdzane przed `Nabiał`/`Sypkie`/`Mięso`).
    - `Woda utleniona` → **`Napoje`**.
  - **Rozwiązanie:** Doprecyzować słowa kluczowe (granice wyrazów dla `"sol"`, `"proszek do prania"` zamiast `"proszek do"`, `"woda utleniona"` w `Apteczka`, przemyśleć kolejność `checkOrder`).

- [x] **23. Błędy parowania i komend głosowych na podglądzie paragonu**
  - **Pliki:** `js/main.js` (linie 12276–12284, 12372–12376, 12444, 12553–12575, 12687–12726, 12829–12848, 12895–12909, 12955–12968, 13179–13204).
  - **Objawy:**
    1. `doesReceiptTextMatchName`: ślepe `includes` po zdjęciu polskich znaków — `"makaron"` zdejmuje `"Mąka"`, `"fasola"` zdejmuje `"Sól"`, a `"odrzuć serek"` odrzuca też `"Ser"`.
    2. `tryApplyLocalReceiptCommand`: spójnik `" i "` nie dzieli klauzul, więc *„kurczaka do zamrażarki i mleko do lodówki”* przenosi **oba produkty do zamrażarki** (z `✅`).
    3. `addedRows` z AI: przy braku/niepasującym `sourceRowId` klonuje `receiptParsedRows[0]`, przenosząc `matchedProductId` zupełnie innego produktu (np. nowy `"Chleb"` dolicza się do `"Mleka"`).
    4. Edycja nazwy wiersza paragonu nie czyści starego `matchedShoppingId` / `crossOffShopping` (kradnie zdjęcie i zdejmuje z zakupów poprzedni produkt); zmiana nazwy na przyprawę nie przełącza trybu wiersza na `status`/`kuchnia`.
    5. Wszystkie wiersze `mode === "status"` są wymuszane do kategorii `"Przyprawy"` i `cab_przyprawy` (także dla Chemii/Apteczki), a wybór `Lodówka`/`Zamrażarka` na wierszu przyprawy jest po zatwierdzeniu ignorowany.
  - **Rozwiązanie:** Dodać dopasowanie po tokenach w `doesReceiptTextMatchName`, poprawnie dzielić klauzule z różnymi lokalizacjami w `tryApplyLocalReceiptCommand`, nie używać `receiptParsedRows[0]` jako fallbacku w `addedRows`, czyścić `matchedShoppingId` przy ręcznej zmianie nazwy i respektować kategorię/dozwolone lokalizacje dla pozycji `status`.

- [x] **24. Zadania AI w tle nadpisują aktualnie otwarty inny przepis**
  - **Pliki:** `js/main.js` (`runAutoPhotoRecipeOcr`, linie 6132–6150; `btn-ai-build-from-voice`, 6421–6435; `btn-ai-read-unified`, 6484–6505; `btn-rec-expand-idea`, 6757–6783; `runRecipeFormAiModify`, 6785–6812).
  - **Objaw:** Po uruchomieniu OCR / głosu / URL w tle i otwarciu edycji innego przepisu `R2`, kończący się request AI nie sprawdza tokenu sesji modala i nadpisuje formularz `R2` (z wciąż ustawionym `#rec-id = R2.id`).
  - **Rozwiązanie:** Przekazywać licznik/token sesji otwarcia modala i przy niezgodności zapisywać wynik w buforze pigułki tła zamiast nadpisywać otwarty formularz.

- [x] **25. Usunięcie szafki `cab_przyprawy` ukrywa wszystkie przyprawy w Widoku 3D Kuchni**
  - **Pliki:** `js/main.js` (`renderPantry`, linie 1991–2014; `btn-delete-shelf`, linie 11485–11530).
  - **Objaw:** Kuchnia pozwala usunąć domyślną szafkę `Przyprawy`, ale filtr `isKitchenSpiceEntry` nadal wycina wszystkie przyprawy z pozostałych szafek — znikają z widoku (mimo że nagłówek dalej liczy je w sumie Kuchni) i brak przycisku przywrócenia.
  - **Rozwiązanie:** Zablokować usuwanie `cab_przyprawy` albo po jej usunięciu wyświetlać przyprawy w zwykłych szafkach / `Inne`.

- [x] **26. Etap 22A: małe rozmrażanie zaokrągla się do `0` i rozmraża całą zamrażarkę**
  - **Pliki:** `js/domain.js` (`transferFrozenToFridge`, linia 2087; `getDefrostReminders`, linie 2223–2226).
  - **Objaw:** Np. `4 g` (`0.004 kg`) przechodzi próg `> 0.0001`, ale `toFixed(2)` zaokrągla `amountToThaw` do `0`. Kliknięcie `🔁 Do Lodówki` wywołuje `transferFrozenToFridge(prod, 0)`, gdzie `0` jest traktowane jak „przenieś cały zapas” (np. `2 kg`).
  - **Rozwiązanie:** Zachować minimalną precyzję (np. `toFixed(3)` i `> 0`) oraz nie traktować jawnego `0` jako całego zapasu.

- [x] **27. Etap 22A: nieaktualne daty ważności po zjedzeniu lub rozmrożeniu gotowego dania**
  - **Pliki:** `js/main.js` (`applyStockAdjustmentWithPreparedCleanup`, linie 13341–13371), `js/domain.js` (`transferFrozenToFridge`, linie 2083–2102).
  - **Objaw:** Zjedzenie ostatniej porcji z Lodówki zostawia termin `+3 dni` dla porcji w Zamrażarce; rozmrożenie ostatniej porcji z Zamrażarki zostawia termin `+60 dni` w Lodówce (a częściowe rozmrożenie nie aktualizuje partii dat).
  - **Rozwiązanie:** Usuwać wpisy `expiryEntries` dla opróżnionej lokalizacji i aktualizować/korygować datę partii przy przenoszeniu z Zamrażarki do Lodówki (np. `min(staraData, dziś + 3 dni)`).

- [x] **28. Powiadomienie potwierdzające akcję `Cofnij` jest natychmiast ukrywane**
  - **Pliki:** `js/main.js` (`#toast-undo` click handler, linie 812–820).
  - **Objaw:** Callback `fn()` wywołuje `showToast("Przywrócono...")`, po czym linia 819 od razu wykonuje `document.getElementById("toast").classList.add("hidden")`, więc użytkowniczka nie widzi potwierdzenia cofnięcia (dotyczy m.in. Etapu 22A).
  - **Rozwiązanie:** Ukrywać toast przed `fn()` lub tylko wtedy, gdy `fn()` nie otworzył nowego komunikatu.

- [x] **29. Wiersze składników w przepisie: `blur` psuje nazwy z liczbą+jednostką i wyciekają stare `carbsPerBase`/`category`**
  - **Pliki:** `js/main.js` (`addIngredientRow`, linie 4308–4325, 4366–4393).
  - **Objawy:** Wybranie z podpowiedzi produktu typu `"Twaróg 250 g"` / `"Woda 1.5 l"` i wyjście z pola wyzwala `parseSingleIngredientInput`, obcinając gramaturę z nazwy i psując ilość/powiązanie. Ponadto podmiana składnika w tym samym wierszu nie czyści `dataset.carbsPerBase`, `dataset.carbsBasis` ani `dataset.category`, więc nowy składnik dziedziczy wartości poprzedniego.
  - **Rozwiązanie:** Pomijać parser na `blur`, jeśli `row.dataset.productId` już odpowiada wpisanej nazwie; przy zmianie tekstu/wyborze nowego produktu czyścić stare pola `dataset`.

- [x] **30. Usunięcie wbudowanej kategorii i ponowne jej dodanie sprawia, że „znika”**
  - **Pliki:** `js/main.js` (linie 9546–9588), `js/domain.js` (`getAllCategories`, linie 37–51).
  - **Objaw:** Usunięcie ustawia `categoryOverrides[key].deleted = true`. Ponowne dodanie tej samej nazwy dopisuje obiekt do `customCategories`, który `getAllCategories()` odfiltrowuje (bo `key` jest w `CATEGORY_ORDER`). Toast informuje o dodaniu, ale kategoria nigdy się nie pojawia.
  - **Rozwiązanie:** Przy ponownym dodaniu istniejącej wbudowanej kategorii usuwać flagę `categoryOverrides[key].deleted` zamiast tworzyć martwy wpis w `customCategories`.

- [x] **31. `btn-cloud-sync-now` zawsze wyświetla „☁️ Zsynchronizowano z chmurą” (nawet offline / przy błędzie)**
  - **Pliki:** `js/main.js` (linie 9920–9923), `cloud.js` (linie 396–437, 440–453).
  - **Objaw:** `pushStateNow()` nie rzuca wyjątku przy braku sieci ani błędzie Supabase, więc przycisk zawsze pokazuje komunikat sukcesu.
  - **Rozwiązanie:** Zwracać wynik/status z `pushStateNow()` i dobierać treść toasta do faktycznego statusu (`synced` / `offline` / `error`).

- [x] **32. Podwójne kliknięcie `Zapisz` przy wysyłaniu zdjęcia do chmury tworzy duplikaty**
  - **Pliki:** `js/main.js` (`#form-product` submit, linie 4855–4970; `persistRecipeFromModal`, linie 7512–7602).
  - **Objaw:** Brak blokady przycisków zapisu podczas `await uploadProductImage(...)` / `uploadRecipeImage(...)` / `copyRecipeImage(...)` pozwala utworzyć dwa identyczne rekordy.
  - **Rozwiązanie:** Blokować przyciski zapisu (oraz `#btn-save-recipe-variant`) flagą in-flight i `disabled` na czas operacji w `try/finally`.

- [x] **33. Wake Lock nie wznawia się po powrocie z tła, a przenoszenie własnej półki do `kuchnia` osieroca produkty**
  - **Pliki:** `js/main.js` (linie 285–315 — Wake Lock; linie 11435–11458 — `#form-shelf` submit).
  - **Objawy:**
    - Przeglądarka zwalnia Wake Lock przy `document.hidden === true`, ale `wakeLockSentinel` nie jest zerowany, więc po powrocie na ekran przepisów lock nie jest ponownie żądany mimo napisu `🔆 Ekran nie gaśnie`.
    - Przeniesienie własnej półki między `shelves` i `kitchenCabinets` zachowuje jej `id`, ale nie aktualizuje `shelfId` / `kitchenCabinetId` / `zoneShelves` produktów ani `zoneSectionOrders`.
  - **Rozwiązanie:** Zerować `wakeLockSentinel = null` przy każdym `release` (nie tylko gdy `!document.hidden`); przy zmianie strefy półki przepisywać referencje w produktach i kolejnościach działów.

---

### 🟡 Priorytet P2 — Usterki UX, parserów, ustawień i spójności

- [x] **34. Błędy skanera kodów kreskowych (`js/scanner.js`)**
  - **Pliki:** `js/scanner.js` (linie 255–266, 549, 556–562, 581–590).
  - **Objaw:** Fallback `📷 Odczytaj z etykiety (AI)` przez wybór pliku gubi zeskanowany `EAN`; kliknięcie `Z etykiety (AI)` przy braku klucza Gemini lub błędzie trwale zatrzymuje skaner na żywo; w trybie seryjnym nowy produkt kategorii `Przyprawy` tworzy się jako `quantity` zamiast `status`.

- [x] **35. Ustawienia otwarte z okna Asystenta AI nie renderują listy sprzętu kuchennego**
  - **Pliki:** `js/main.js` (`#btn-ai-open-settings`, linie 10947–10956; `open-zero-cleanup`, linie 11061–11070).
  - **Objaw:** Pominięte wywołanie `renderEquipmentSettings()` — lista `Mój sprzęt w kuchni` jest pusta/nieaktualna aż do ręcznego otwarcia `#btn-settings`.

- [x] **36. Parser `parseSingleIngredientInput` — polskie znaki przy `\b` i brakujące odmiany jednostek**
  - **Pliki:** `js/utils.js` (linie 446, 458).
  - **Objaw:** `"2 sztukę jajek"` daje nazwę `"Szt.ę jajek"`; brakuje form `plastry`, `łyżeczkę`, `szklanek`, `szklankę`, `opakowania` (np. `"5 szklanek wody"` → `5 szt. "Szklanek wody"`).

- [x] **37. Wyszukiwanie w Spiżarni i Przepisach jest wrażliwe na polskie znaki**
  - **Pliki:** `js/main.js` (linie 1236–1237, 1382, 2975–2979).
  - **Objaw:** Wpisanie `"maka"` nie znajduje `"Mąka"`, a `"rosol"` nie znajduje `"Rosół"` (używa `.toLowerCase()` zamiast `normSimple()`).

- [x] **38. `cook-recipe` usuwa z planu posiłków pierwszy pasujący wpis niezależnie od daty**
  - **Pliki:** `js/main.js` (linia 8029).
  - **Objaw:** Ugotowanie dziś dania zaplanowanego wcześniej także na piątek usuwa piątkowy wpis, zostawiając dzisiejszy (i jego przypomnienie rozmrażania).

- [x] **39. Nieaktualny `activeShoppingListId` i niespójny fallback `listId` na Zakupach**
  - **Pliki:** `js/main.js` (linie 3540 vs 3593, 9750–9792, 9934–9994).
  - **Objaw:** Po `Wyczyść wszystko`, imporcie JSON lub synchronizacji z chmury bez aktywnej listy aplikacja pokazuje pozornie pustą `Ogólną`; dodatkowo `Wyczyść wszystko` nie odświeża `populateCategorySelects()` i `activeCookbookCategory`, a licznik pigułki używa innego domyślnego `listId` niż widok listy.

- [x] **40. Edycja zaplanowanego posiłku resetuje `prepDone` i gubi usuniętego domownika**
  - **Pliki:** `js/main.js` (linie 8994, 9107–9115).
  - **Objaw:** Edycja notatki resetuje wykonane przypomnienie (`prepDone: false`), a usunięty/przemianowany domownik po zapisie po cichu zmienia się na `Cała rodzina`.

- [x] **41. Minutniki kuchenne rozjeżdżają się w tle na telefonie + przycisk Wstecz przy otwartym dialogu**
  - **Pliki:** `js/main.js` (linie 385–407 — minutniki; linie 1047–1050 — `popstate`).
  - **Objaw:** Minutniki zmniejszają `remainingSec -= 1` w `setInterval` zamiast wyliczać `endAt - Date.now()`; przycisk Wstecz z otwartym `askConfirm`/`askPrompt` anuluje dialog i jednocześnie cofa widok pod spodem.

- [x] **42. Drobne usterki formularza produktu i spójności kategorii**
  - **Pliki:** `js/main.js` (linie 4709–4726, 4833–4845, 4870–4878, 4920–4929, 9552–9558, 11788–11868, 11948–11973).
  - **Objawy:** Ręczna edycja `#prod-opened-rem` nie czyści `dataset.selectedFrac`; wyczyszczenie `#prod-shelf` nie usuwa `zoneShelves[loc]` poza Kuchnią; zmiana kategorii ignoruje `productModalManualModeLock`; usunięcie kategorii zostawia martwe wpisy w `state.categoryMemory` i nie przepina `recipes[].ingredients[].category` dla własnych kategorii; zmiana nazwy własnej kategorii nie sprawdza duplikatów ani nie aktualizuje `pantryCategoryOrder` / `shoppingCategoryOrders`.

- [x] **43. Odporność sieciowa i głosowa (`js/gemini.js`, `cloud.js`, `js/voice.js`)**
  - **Pliki:** `js/gemini.js` (linie 57–67), `cloud.js` (linia 708), `js/voice.js` (linie 153–166).
  - **Objawy:** Brak `AbortController` timeoutu przy wywołaniach Gemini (ryzyko wiszącej pigułki `#ai-bg-pill`); zdarzenie `online` w `cloud.js` nie subskrybuje ponownie Realtime, gdy kanał jest w stanie `"closed"` / `"errored"`; błędy `"audio-capture"` / `"service-not-allowed"` w ciągłym dyktowaniu na Zakupach powodują pętlę restartu co `250 ms`.

- [x] **44. Drobne usterki UI, higieny kodu i escapowania HTML**
  - **Pliki:** `js/main.js` (linie 1331 vs 1403, 1373, 1478, 2409, 2930, 3235, 3324, 3672, 6085, 7006–7067, 8796, 8693, 8834, 10595–10636, 10882, 10901–10924, 11093, 11227, 12101–12159).
  - **Objawy:**
    - Niezabezpieczone przed atrybutem/HTML interpolacje w kilku miejscach (`src` obrazów z JSON, `inlineDraft.portions`/`prepTime` z AI, `displayUnit`).
    - Niepoprawna odmiana `"22 posiłków"` / `"22 przepisów"` zamiast `pluralizePl`.
    - Rozbieżność licznika `"kończy się"` między `isProductLow` a `isStatusJarLow` dla przypraw z zapasem.
    - Brak `lostpointercapture` i śledzenia `pointerId` w przeciąganiu `⠿`.
    - Przyciski szybkich akcji w czacie AI tracą stan „gotowe” po kolejnej wiadomości; `#btn-save-full-menu-cal` pomija `normalizeMealSlot`, a `#btn-save-full-menu-shop` pomija tryb `status`; `executeProposedAiAction` ma brak strażnika `prod.stock` i koercję `"" → 0`.
    - Brak strażnika `!prod.stock` w restocku oraz walidacji `item.targetLocation` w pojedynczym modalu restocku.
    - Martwy 62-liniowy blok w `rerollBtn` (linie 7006–7067) oraz nieistniejący `#btn-add-shelf` (linia 1373).

- [x] **45. Niezawodność AI (503 / timeout 55 s przy jadłospisach, pomysłach i OCR ze screenów) oraz etykiety `+ Dodaj tu`**
  - **Pliki:** `js/constants.js`, `js/gemini.js`, `js/main.js`, `index.html`, `styles.css`, `sw.js` (`spizarnia-shell-v52`).
  - **Objaw:** Wycofany `gemini-2.0-flash` w łańcuchu, włączony `thinkingBudget: 1024` w pomysłach i jadłospisach (powodujący timeout `55 s` i `503`), utrata ekranu wgranych screenów po błędzie OCR oraz niejasne przyciski `+ Dodaj tu` w dziale Przepisów i szufladzie Spiżarni.
  - **Rozwiązanie:** Auto-wykrywanie aktualnych modeli Flash z Gemini API (cache 12 h), usunięcie `gemini-2.0-flash`, `thinkingBudget: 0` dla OCR, 4 pomysłów i jadłospisów, timeout `90 s` i odchudzony kontekst dla 7 dni, backoff `1.5 s` przy `503`, przyciski `🔄 Spróbuj ponownie` (OCR bez gubienia zdjęć, Gotowy jadłospis, czat AI), przycisk `🔍 Testuj połączenie i modele` w Ustawieniach oraz zmiana `+ Dodaj tu` na `+ Dodaj przepis` / `+ Dodaj produkt`.

- [x] **46. Audyt Asystenta AI do przepisów: schemat 4 pomysłów w czacie, blokady nakładających się zapytań, `thought` parts, kategorie i praca w tle**
  - **Pliki:** `js/gemini.js`, `js/main.js`, `sw.js` (`spizarnia-shell-v57`).
  - **Objaw:** Czat AI mógł cicho gubić 4 karty pomysłów przy zagnieżdżonym `payload.ideas.ideas`, brakowało blokady równoległych zapytań w czacie i `✨ Co dziś zjeść?` oraz w przeróbce inline, `callGeminiUnified` nie odfiltrowywał części `thought`, test połączenia nie wyłączał `thinkingBudget`, `🔄 Inne 4 pomysły` gubiło filtry kreatora, `buildStoredRecipeFromAiObject` nie walidowało `mealCategory`, tag `keto` pomijał dania z `0 g` węgli netto, a `btn-rec-expand-idea` / `runRecipeFormAiModify` nie pokazywały pigułki pracy w tle.
  - **Rozwiązanie:** Wydzielenie `buildMealIdeasArraySchemaInstructions` i defensywne rozpakowanie `ideas` w `sendAiUserTurn`, strażniki in-flight i blokady przycisków akcji AI, filtrowanie `!p?.thought` i `thinkingBudget: 0` w teście połączenia, zachowanie filtrów kreatora przy `🔄 Inne 4 pomysły`, normalizacja `mealCategory` (`resolveValidRecipeCategory`), warunek `netCarbs >= 0` dla `keto`, obsługa `Enter` w `#inline-rec-ai-input`, pełna blokada przycisków zapisu w `#form-recipe` oraz integracja `startBgAiJob`/`finishBgAiJob` w modalu przepisu.
