# Spiżarnia Domowa — Bank pomysłów i mapa dalszego rozwoju

Ten plik przechowuje uzgodnioną listę pomysłów produktowych i technicznych na kolejne etapy rozwoju aplikacji.
Po wdrożeniu danego pomysłu zmień `[ ]` na `[x]`.

> **Jak wracać do tej listy w nowych rozmowach?**
> Wpisz np.:
> - `/spizarnia pokaż pomysły`
> - `/spizarnia zróbmy pomysł nr ... /grill-me` (np. *gotowe porcje po ugotowaniu*, *tryb w sklepie*, *asystent rozmrażania*, *Wspólny dom*)

---

## 🛒 1. Zakupy i rozpakowywanie

- [x] **1. Skanowanie paragonu po zakupach (`🧾 Skanuj paragon` — AI Vision + mikrofon `🎤`)** *(zrealizowane w Etapie 21)*
  - Odczyt 1–5 zdjęć papierowego paragonu lub screenów e-paragonu (Moja Biedronka, Lidl Plus), praca AI w tle, pomijanie cen/reklamówek/kaucji, dopasowanie do produktów i jednostek ze Spiżarni (`1 szt. = X g/ml`), hybrydowy mikrofon `🎤` na podglądzie (np. *„odrzuć 7days, kurczaka do zamrażarki”*), zdejmowanie kupionych pozycji ze wszystkich list zakupów i pełne `Cofnij`.

- [ ] **2. Wspólny dom i bezkolizyjne zakupy na 2 telefony**
  - Osobne konta domowników łączone kodem zaproszenia w Supabase **+** inteligentne scalanie zmian (`merge` na poziomie pojedynczych pozycji zakupów i produktów w `cloud.js`, zamiast nadpisywania całego obiektu `state` metodą *last-write-wins*), żeby dwie osoby chodzące jednocześnie po różnych alejkach w sklepie widziały odhaczenia na żywo bez gubienia zmian.

- [ ] **3. „Stała baza zakupowa” i Szablony koszyka**
  - Szybkie podpowiadanie produktów regularnie wracających w Historii zakupów oraz własne gotowe zestawy (np. *Tygodniowa baza*, *Grill*, *Wyjazd*) dopisywane na listę 1 kliknięciem.

- [ ] **4. 🛍️ Tryb „W sklepie jedną ręką” na telefonie**
  - Przełącznik `🛍️ W sklepie` w zakładce `🛒 Zakupy`: blokada wygaszania ekranu telefonu (`Wake Lock` — bez ciągłego odblokowywania ekranu między alejkami), powiększone wiersze do wygodnego odhaczania kciukiem (ukryte zbędne przyciski edycji), pasek postępu koszyka (`Kupiono X z Y`) oraz automatyczne podsunięcie przycisku rozłożenia zakupów lub skanu paragonu po odhaczeniu ostatniej pozycji.

- [ ] **17. 📲 Jedno kliknięcie „Wyślij listę na WhatsApp / SMS”**
  - Przycisk eksportujący aktywną listę zakupów jako czysty, czytelny tekst pogrupowany działami (z dokładnymi miarami i opcjonalnymi dopiskami typu *„śmietana 18% — nie 30%”*), gotowy do wklejenia na WhatsApp/Signal/SMS dla osoby, która akurat jedzie obok sklepu — bez wymagania konta po drugiej stronie.

- [ ] **18. 📉 Cichy rytm zużycia (bez zapisywania cen i bez ręcznego wpisywania)**
  - Na podstawie samej Historii zakupów i historii gotowania aplikacja uczy się rytmu znikania regularnych produktów (np. *„jajka kupujesz średnio co 6 dni, ostatnie były 5 dni temu”*) i delikatnie podpowiada je przed wyjściem do sklepu — krok dalej niż statyczne szablony koszyka z pomysłu #3.

---

## 🍳 2. Gotowanie, przepisy, planowanie i „zero marnowania”

- [x] **5. „Zostały porcje” → prosto do Lodówki lub Zamrażarki (`🍲 Gotowe dania / obiady`)** *(zrealizowane w Etapie 22A)*
  - Po kliknięciu `🍳 Ugotowane` w przepisie opcjonalne okienko odkładania reszty jako gotowego dania (`−`/`+` porcji → `❄️ Lodówka` na 3 dni w dziale `🍲 Gotowe dania` lub `🧊 Zamrażarka` na 60 dni w dziale `🥟 Gotowe i mrożonki`, z zachowaniem makro i węglowodanów netto Keto na porcję oraz przyciskiem `↩ Cofnij ugotowanie`), priorytetowa sekcja `🍲 Masz już ugotowane porcje w domu!` na górze `✨ Co dziś zjeść?` oraz automatyczne usuwanie pustej karty po zjedzeniu ostatniej porcji (z opcją `Cofnij`).

- [ ] **6. Systemowe „Udostępnij do Spiżarni” na telefonie (`Web Share Target` w PWA)**
  - Konfiguracja `share_target` w `manifest.webmanifest` i obsługa w `sw.js`, dzięki czemu przeglądając przepis na Instagramie, Facebooku czy blogu w telefonie, klikasz systemowe **Udostępnij → Spiżarnia Domowa**, a przepis od razu wpada do importera bez kopiowania linków.

- [x] **7. 🧊 Asystent rozmrażania „na jutro” (Plan posiłków ↔ Zamrażarka)** *(zrealizowane w Etapie 22A)*
  - Gdy w `📅 Planie posiłków` na jutro (lub jeszcze na dziś) jest zaplanowane danie, którego składnik lub gotowa porcja leży aktualnie w Zamrażarce, aplikacja pokazuje u góry `📦 Spiżarni 3D` oraz nad `📅 Planem posiłków` czytelne przypomnienie `❄️ Wyjmij z Zamrażarki: ...` z przyciskiem 1-klik `🔁 Do Lodówki` oraz `✓ Pomiń` (z pełnym `Cofnij`).

- [ ] **8. 🍲 Gotowanie na 2 dni („Meal Prep”) w Planie posiłków**
  - Przy planowaniu posiłku przełącznik *„Ugotuj od razu na 2 dni (np. Wt + Śr)”*: lista zakupów liczy składniki raz na podwójną porcję na pierwszy dzień, a w drugim dniu w kalendarzu widnieje *„🍲 Odgrzewamy z wczoraj”* (bez dublowania zakupów i bez ponownego gotowania).

- [ ] **9. 🔄 Podmiana pojedynczego braku w przepisie na to, co masz w domu (`Zamień na dziś`)**
  - Przy brakującym składniku w przepisie (np. *Śmietana 18%*) szybki przycisk `🔄 Zamień na dziś`, który podpowiada pasujący zamiennik leżący aktualnie w Lodówce lub Spiżarni (np. *Jogurt grecki — 🔓 Otwarte* albo *Śmietanka 30%*) bez trwałego nadpisywania przepisu — a po kliknięciu `🍳 Ugotowane` odejmuje ze stanu faktycznie użyty zamiennik.

- [ ] **19. 👍 Ocena po gotowaniu i „pamięć smaku” domu (`Hit / OK / Nie róbmy więcej`)**
  - Po kliknięciu `🍳 Ugotowane` jedno opcjonalne tapnięcie oceny oraz krótka notatka (np. *„dodać mniej czosnku”*, *„dzieci zjadły bez sosu”*). AI nie proponuje ponownie niewypałów, faworyzuje sprawdzone hity, a notatka wyświetla się przy kolejnym gotowaniu po miesiącach.

- [ ] **20. 🧳 Tryb „Wyjazd / czyszczenie lodówki”**
  - Wybór daty wyjazdu (np. *„wyjeżdżamy w piątek”*), po którym aplikacja układa mini-plan na najbliższe dni z produktów `🔓 Otwartych` i tych, których termin minie przed powrotem — a dla reszty podpowiada zamrożenie gotowych porcji (na bazie Etapu 22A).

- [ ] **21. 🌿 Polska sezonowość w `✨ Co dziś zjeść?` i u Analityka AI**
  - Lekka statyczna tabela polskich sezonów w `js/constants.js` (bez zewnętrznych API: np. czerwiec → truskawki/bób/szparagi, jesień → dynia/grzyby/brukselka, zima → kiszonki/korzeniowe), która subtelnie kieruje propozycje AI w stronę tego, co aktualnie najsmaczniejsze i najtańsze.

- [ ] **22. 🎉 Tryb „Goście / większa impreza”**
  - Tymczasowe przeliczenie wybranego dania lub menu na większą liczbę osób (z zachowaniem podziału: baza `🥑 Keto` + dodatki dla reszty) oraz wygenerowanie oddzielnej, jednorazowej listy zakupów, która nie zaśmieca stałych nawyków w Spiżarni.

---

## 📦 3. Spiżarnia 3D, szybka aktualizacja i dom (Apteczka / Chemia)

- [ ] **10. 🎤 Głosowa aktualizacja zapasów w kuchni („Zjedzone / Otwarte” jednym zdaniem)**
  - Przycisk `🎤 Szybka zmiana` na ekranie Spiżarni 3D do aktualizowania stanu głosem po posiłku lub sprzątaniu, np. *„zjedliśmy 4 jajka, mleko w lodówce otwarte połowa, skończył się ręcznik papierowy”* — czytelna karta podsumowania zmian do zatwierdzenia 1 kliknięciem (+ szybka opcja dopisania braków na zakupy).

- [x] **11. 🫙 Szybkie przenoszenie „1 szt. ze Spiżarni → otwarta do Lodówki”** *(zrealizowane w Etapie 22A)*
  - Na kartach produktów kulinarnych trzymanych w zapasie w `📦 Spiżarni` (słoiki, przetwory, mleko UHT, sosy — także w widoku zwartym i w lupce `🔍`) przycisk 1-klik `🫙 Otwórz 1 szt. do Lodówki`, który automatycznie odejmuje `1 szt.` (lub `1 op.`) ze Spiżarni i przenosi ją do `❄️ Lodówki` od razu ze znacznikiem `🔓 Otwarte` (z opcją `Cofnij`).

- [ ] **12. Szybka inwentaryzacja ze zdjęcia półki lub otwartej lodówki (AI Vision)**
  - Zdjęcie otwartej lodówki lub szuflady porównywane przez Gemini Vision z aktualnym stanem danej strefy w aplikacji — czytelna lista różnic do zatwierdzenia jednym kliknięciem (*„Widzę otwartą śmietanę i brokuła, a nie widzę rukoli — zaktualizować?”*).

- [x] **13. 💊 Dedydkowane strefy 3D `🧺 Łazienka` (pralka) i `💊 Apteczka` (szafka nad lodówką) z 30-dniowym alertem leków** *(zrealizowane w Etapie 24)*
  - Dwie nowe pełnoprawne lokalizacje na głównym Widoku 3D (`🧺 Łazienka` na wbudowanej pralce obok piekarnika oraz `💊 Apteczka` na szafce nad lodówką) otwierające czystą płaską listę bez szufladek; w Łazience szybkie prowadzenie stanu na sztuki bez pola dat ważności, w Apteczce daty ważności z notatką partii i 30-dniowym wyprzedzeniem ostrzeżenia `⏰ Krótki termin` + inteligentne rozdzielanie chemii łazienkowej, kuchennej i leków na Zakupach i Paragonie `🧾`.

- [ ] **23. 🧹 Łączenie duplikatów w `Porządku w Spiżarni`**
  - Mały detektor podobnych nazw (np. *„Śmietanka 30%”* vs *„Śmietana kremówka 30%”*), które naturalnie pojawiają się po miesiącach skanowania paragonów, kodów EAN i dyktowania — pozwala scalić dwie karty w jedną z zsumowaniem zapasów, zachowaniem kodu EAN, zdjęcia, partii dat ważności oraz przepięciem referencji w przepisach.

---

## ⚙️ 4. Wygoda na telefonie i porządek pod maską

- [ ] **14. 📲 Skróty po przytrzymaniu ikonki aplikacji na telefonie (`PWA App Shortcuts`)**
  - Konfiguracja `shortcuts` w `manifest.webmanifest`, dzięki której dłuższe przytrzymanie ikonki **Spiżarnia Domowa** na ekranie głównym Androida rozwija szybkie wejścia: `🛒 Lista zakupów`, `🧾 Skanuj paragon`, `✨ Co dziś zjeść?` oraz `🎤 Dopisz głosem`.

- [ ] **15. Klucz Gemini powiązany z kontem domowym w chmurze**
  - Bezpieczne przechowywanie lub proxy przez Supabase Edge Function, aby po zalogowaniu na telefonie czy drugim komputerze funkcje AI działały od razu bez ręcznego przeklejania klucza API w `localStorage` na każdym urządzeniu.

- [ ] **16. Podział `js/main.js` na moduły widoków + lekkie testy automatyczne**
  - Wydzielenie widoków zakładek (`pantry-view.js`, `recipes-view.js`, `shopping-view.js`) z dużego pliku `js/main.js` oraz zestaw szybkich testów regresyjnych dla przeliczników jednostek, otwartych opakowań, dopasowania nazw i planu posiłków w `js/domain.js` i `js/utils.js`.
