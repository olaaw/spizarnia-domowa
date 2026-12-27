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
