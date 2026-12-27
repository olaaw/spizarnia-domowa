# Spiżarnia Domowa — Bank pomysłów i mapa dalszego rozwoju

Ten plik przechowuje uzgodnioną listę pomysłów produktowych i technicznych na kolejne etapy rozwoju aplikacji.
Po wdrożeniu danego pomysłu zmień `[ ]` na `[x]`.

> **Jak wracać do tej listy w nowych rozmowach?**
> Wpisz np.:
> - `/spizarnia pokaż pomysły`
> - `/spizarnia zróbmy kolejny pomysł /grill-me` (np. *gotowe porcje po ugotowaniu*, *Udostępnij z telefonu*, *Wspólny dom*)

---

## 🛒 1. Zakupy i rozpakowywanie

- [x] **1. Skanowanie paragonu po zakupach (`🧾 Skanuj paragon` — AI Vision + mikrofon `🎤`)** *(zrealizowane w Etapie 21)*
  - Odczyt 1–5 zdjęć papierowego paragonu lub screenów e-paragonu (Moja Biedronka, Lidl Plus), praca AI w tle, pomijanie cen/reklamówek/kaucji, dopasowanie do produktów i jednostek ze Spiżarni (`1 szt. = X g/ml`), hybrydowy mikrofon `🎤` na podglądzie (np. *„odrzuć 7days, kurczaka do zamrażarki”*), zdejmowanie kupionych pozycji ze wszystkich list zakupów i pełne `Cofnij`.

- [ ] **2. Wspólny dom i bezkolizyjne zakupy na 2 telefony**
  - Osobne konta domowników łączone kodem zaproszenia w Supabase **+** inteligentne scalanie zmian (`merge` na poziomie pojedynczych pozycji zakupów i produktów w `cloud.js`, zamiast nadpisywania całego obiektu `state` metodą *last-write-wins*), żeby dwie osoby chodzące jednocześnie po różnych alejkach w sklepie widziały odhaczenia na żywo bez gubienia zmian.

- [ ] **3. „Stała baza zakupowa” i Szablony koszyka**
  - Szybkie podpowiadanie produktów regularnie wracających w Historii zakupów oraz własne gotowe zestawy (np. *Tygodniowa baza*, *Grill*, *Wyjazd*) dopisywane na listę 1 kliknięciem.

---

## 🍳 2. Gotowanie, przepisy i „zero marnowania”

- [ ] **4. „Zostały porcje” → prosto do Lodówki lub Zamrażarki (`🍲 Gotowe dania / obiady`)**
  - Po kliknięciu `🍳 Ugotowane` w przepisie opcjonalny przycisk: *„Odłóż resztę jako gotowe danie (np. 2 porcje → Lodówka na 3 dni lub Zamrażarka)”* z zachowaniem makro i węglowodanów netto Keto na porcję.
  - W zakładce `✨ Co dziś zjeść?` aplikacja w pierwszej kolejności przypomina o gotowych porcjach czekających w lodówce lub zamrażarce.

- [ ] **5. Systemowe „Udostępnij do Spiżarni” na telefonie (`Web Share Target` w PWA)**
  - Konfiguracja `share_target` w `manifest.webmanifest` i obsługa w `sw.js`, dzięki czemu przeglądając przepis na Instagramie, Facebooku czy blogu w telefonie, klikasz systemowe **Udostępnij → Spiżarnia Domowa**, a przepis od razu wpada do importera bez kopiowania linków.

- [ ] **6. Szybka inwentaryzacja ze zdjęcia półki lub otwartej lodówki (AI Vision)**
  - Zdjęcie otwartej lodówki lub szuflady porównywane przez Gemini Vision z aktualnym stanem danej strefy w aplikacji — czytelna lista różnic do zatwierdzenia jednym kliknięciem (*„Widzę otwartą śmietanę i brokuła, a nie widzę rukoli — zaktualizować?”*).

---

## ⚙️ 3. Wygoda i porządek pod maską

- [ ] **7. Klucz Gemini powiązany z kontem domowym w chmurze**
  - Bezpieczne przechowywanie lub proxy przez Supabase Edge Function, aby po zalogowaniu na telefonie czy drugim komputerze funkcje AI działały od razu bez ręcznego przeklejania klucza API w `localStorage` na każdym urządzeniu.

- [ ] **8. Podział `js/main.js` na moduły widoków + lekkie testy automatyczne**
  - Wydzielenie widoków zakładek (`pantry-view.js`, `recipes-view.js`, `shopping-view.js`) z dużego pliku `js/main.js` oraz zestaw szybkich testów regresyjnych dla przeliczników jednostek, otwartych opakowań, dopasowania nazw i planu posiłków w `js/domain.js` i `js/utils.js`.
