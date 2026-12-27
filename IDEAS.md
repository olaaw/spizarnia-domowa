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

---

## 🍳 2. Gotowanie, przepisy, planowanie i „zero marnowania”

- [ ] **5. „Zostały porcje” → prosto do Lodówki lub Zamrażarki (`🍲 Gotowe dania / obiady`)**
  - Po kliknięciu `🍳 Ugotowane` w przepisie opcjonalny przycisk: *„Odłóż resztę jako gotowe danie (np. 2 porcje → Lodówka na 3 dni lub Zamrażarka)”* z zachowaniem makro i węglowodanów netto Keto na porcję.
  - W zakładce `✨ Co dziś zjeść?` aplikacja w pierwszej kolejności przypomina o gotowych porcjach czekających w lodówce lub zamrażarce.

- [ ] **6. Systemowe „Udostępnij do Spiżarni” na telefonie (`Web Share Target` w PWA)**
  - Konfiguracja `share_target` w `manifest.webmanifest` i obsługa w `sw.js`, dzięki czemu przeglądając przepis na Instagramie, Facebooku czy blogu w telefonie, klikasz systemowe **Udostępnij → Spiżarnia Domowa**, a przepis od razu wpada do importera bez kopiowania linków.

- [ ] **7. 🧊 Asystent rozmrażania „na jutro” (Plan posiłków ↔ Zamrażarka)**
  - Gdy w `📅 Planie posiłków` na jutro jest zaplanowane danie, którego składnik (np. mięso lub zamrożony bulion/porcja) leży aktualnie **wyłącznie w Zamrażarce**, aplikacja pokazuje wieczorem czytelne przypomnienie: *„❄️ Wyjmij na jutro z Zamrażarki: Pierś z kurczaka (500 g)”* z przyciskiem `🔁 Przenieś do Lodówki` aktualizującym stan między strefami 3D jednym kliknięciem.

- [ ] **8. 🍲 Gotowanie na 2 dni („Meal Prep”) w Planie posiłków**
  - Przy planowaniu posiłku przełącznik *„Ugotuj od razu na 2 dni (np. Wt + Śr)”*: lista zakupów liczy składniki raz na podwójną porcję na pierwszy dzień, a w drugim dniu w kalendarzu widnieje *„🍲 Odgrzewamy z wczoraj”* (bez dublowania zakupów i bez ponownego gotowania).

- [ ] **9. 🔄 Podmiana pojedynczego braku w przepisie na to, co masz w domu (`Zamień na dziś`)**
  - Przy brakującym składniku w przepisie (np. *Śmietana 18%*) szybki przycisk `🔄 Zamień na dziś`, który podpowiada pasujący zamiennik leżący aktualnie w Lodówce lub Spiżarni (np. *Jogurt grecki — 🔓 Otwarte* albo *Śmietanka 30%*) bez trwałego nadpisywania przepisu — a po kliknięciu `🍳 Ugotowane` odejmuje ze stanu faktycznie użyty zamiennik.

---

## 📦 3. Spiżarnia 3D, szybka aktualizacja i dom (Apteczka / Chemia)

- [ ] **10. 🎤 Głosowa aktualizacja zapasów w kuchni („Zjedzone / Otwarte” jednym zdaniem)**
  - Przycisk `🎤 Szybka zmiana` na ekranie Spiżarni 3D do aktualizowania stanu głosem po posiłku lub sprzątaniu, np. *„zjedliśmy 4 jajka, mleko w lodówce otwarte połowa, skończył się ręcznik papierowy”* — czytelna karta podsumowania zmian do zatwierdzenia 1 kliknięciem (+ szybka opcja dopisania braków na zakupy).

- [ ] **11. 🫙 Szybkie przenoszenie „1 szt. ze Spiżarni → otwarta do Lodówki”**
  - Na kartach produktów trzymanych w zapasie w `📦 Spiżarni` (przetwory, słoiki, mleko UHT, sosy) przycisk 1-klik `🔓 Otwórz 1 szt. do Lodówki`, który automatycznie odejmuje `1 szt.` ze Spiżarni i przenosi ją do `❄️ Lodówki` od razu ze znacznikiem `🔓 Otwarte`.

- [ ] **12. Szybka inwentaryzacja ze zdjęcia półki lub otwartej lodówki (AI Vision)**
  - Zdjęcie otwartej lodówki lub szuflady porównywane przez Gemini Vision z aktualnym stanem danej strefy w aplikacji — czytelna lista różnic do zatwierdzenia jednym kliknięciem (*„Widzę otwartą śmietanę i brokuła, a nie widzę rukoli — zaktualizować?”*).

- [ ] **13. 💊 Lekki tryb dla `Apteczki` i `Chemii` (notatka dawkowania + dłuższy alert ważności)**
  - Dla kategorii niekulinarnych (`Apteczka`, `Chemia`): dłuższe wyprzedzenie ostrzeżenia `⏰ Krótki termin` dla leków (np. 30 dni zamiast kilku dni jak dla żywności) z sekcją przeterminowanych leków do oddania do apteki oraz widoczna na karcie krótka notatka użytkowa (np. *„po otwarciu ważne 6 mies.”*, *„dawkowanie / zastosowanie”*).

---

## ⚙️ 4. Wygoda na telefonie i porządek pod maską

- [ ] **14. 📲 Skróty po przytrzymaniu ikonki aplikacji na telefonie (`PWA App Shortcuts`)**
  - Konfiguracja `shortcuts` w `manifest.webmanifest`, dzięki której dłuższe przytrzymanie ikonki **Spiżarnia Domowa** na ekranie głównym Androida rozwija szybkie wejścia: `🛒 Lista zakupów`, `🧾 Skanuj paragon`, `✨ Co dziś zjeść?` oraz `🎤 Dopisz głosem`.

- [ ] **15. Klucz Gemini powiązany z kontem domowym w chmurze**
  - Bezpieczne przechowywanie lub proxy przez Supabase Edge Function, aby po zalogowaniu na telefonie czy drugim komputerze funkcje AI działały od razu bez ręcznego przeklejania klucza API w `localStorage` na każdym urządzeniu.

- [ ] **16. Podział `js/main.js` na moduły widoków + lekkie testy automatyczne**
  - Wydzielenie widoków zakładek (`pantry-view.js`, `recipes-view.js`, `shopping-view.js`) z dużego pliku `js/main.js` oraz zestaw szybkich testów regresyjnych dla przeliczników jednostek, otwartych opakowań, dopasowania nazw i planu posiłków w `js/domain.js` i `js/utils.js`.
