# Spiżarnia Domowa — Dokumentacja projektu

Aplikacja webowa (PWA) do domowego zarządzania zapasami, przepisami, planem posiłków i listą zakupów (komputer + docelowo telefon w sklepie).

## Wersja online (telefon + chmura)
- **Adres aplikacji (PWA):** https://olaaw.github.io/spizarnia-domowa/
- **Instalacja na Androidzie:** otwórz adres w Chrome → menu `⋮` → **Zainstaluj aplikację** / **Dodaj do ekranu głównego**.
- **Synchronizacja w chmurze:** kliknij `☁️ Chmura` w prawym górnym rogu, załóż jedno wspólne konto domowe (e-mail + hasło) i zaloguj się na komputerze oraz telefonach domowników. Dane zapisują się w prywatnej bazie **Supabase** (`dvbynvdipszkgctoxsjn`, RLS per użytkownik), a zrzuty ekranu przepisów w prywatnym Storage (`recipe-images`).

## Lokalizacja plików
`C:\Users\olaw2\.gemini\antigravity\scratch\spizarnia-domowa`
- `index.html` — struktura aplikacji (3 zakładki + modale, w tym logowanie do chmury)
- `styles.css` — elegancki tryb ciemny (mobile-first + desktop)
- `cloud.js` — integracja z Supabase Auth, Realtime sync i Storage (`recipe-images`)
- `js/` (`main.js`, `constants.js`, `utils.js`, `domain.js`, `gemini.js`, `voice.js`, `scanner.js`, `scene3d.js`) + `app.js` (kompatybilny loader dla starszego cache PWA) — modularna logika aplikacji w natywnych modułach ES (bez zależności Node/npm; cache w `localStorage` pod `spizarnia_domowa_v1`, klucz Gemini API osobno pod `spizarnia_gemini_key`)
- `sw.js` + `manifest.webmanifest` + `icons/` — pełna obsługa PWA (instalacja na ekranie głównym + szybki start offline)

## Uruchomienie lokalne
Uruchom lokalny serwer HTTP (wymagany dla modułów ES i Service Workera PWA):
```powershell
python -m http.server 8090 --directory "C:\Users\olaw2\.gemini\antigravity\scratch\spizarnia-domowa"
```
i wejdź na `http://localhost:8090`.

## Kluczowe założenia użytkowniczki
- **Czytelny podział na miejsca:** zamiast samej sumy aplikacja pokazuje dokładnie ile i gdzie leży (np. `1 szt. w Lodówce, 3 szt. w Spiżarni`). 4 lokalizacje: `Lodówka`, `Kuchnia`, `Spiżarnia`, `Zamrażarka`.
- **Konkretne miary bez „szklanek”:** tylko `g`, `kg`, `ml`, `l`, `szt.` + opcjonalny przelicznik opakowania (`1 szt. = np. 1000 ml`), z podglądem otwartego opakowania (`0.5 szt. (~500 ml)`).
- **Brak ważenia przypraw:** tryb statusu (`🟢 Mam` / `🟡 Kończy się` / `🔴 Brak`) dla przypraw i drobiazgów.
- **Kategorie Spiżarni z flagą „do przepisów” + własne kategorie:** domyślne `Warzywa`, `Owoce`, `Pieczywo`, `Wędliny`, `Nabiał`, `Mięso i ryby`, `Mrożonki` (z domyślną lokalizacją `Zamrażarka`), `Sypkie`, `Przetwory`, `Przyprawy`, `Napoje`, `Słodycze`, `Apteczka`, `Chemia`, `Inne` + własne kategorie użytkownika z wyborem, czy wliczają się do przepisów i AI. Filtr u góry Spiżarni: `📦 Wszystko / 🍳 Jedzenie / 🧴 Dom i Apteczka`.
- **Otwarte opakowania (`🔓 Otwarte`), wizualny regał półek/szuflad, interaktywny `🧊 Widok 3D`, zdjęcia produktów i Skaner PRO:** szybkie oznaczanie zaczętego opakowania (`¾`, `½`, `¼` lub dokładna ilość w `g`/`ml`), przełącznik `📂 Kategorie / 🗄️ Półki i szuflady / 🧊 Widok 3D` (interaktywna ilustracja 3D kuchni i spiżarni `icons/kitchen-3d.jpg` z podświetlanymi strefami Lodówki, Zamrażarki, Szafki kuchennej i Regału spiżarni, subtelną głębią 3D i płynnym zbliżeniem — w 100% offline), bezpośrednie przeciąganie kolejności za kropeczki `⠿` w dowolnym momencie w Spiżarni i na Zakupach (osobna kolejność działów dla każdego sklepu!), zdjęcia produktów zapisywane w prywatnym Supabase Storage oraz ulepszony skaner kodów EAN (wyższa rozdzielczość + ciągły autofocus + latarka `🔦` + zapasowy dekoder ZXing JS + rozpoznawanie produktów już obecnych w Spiżarni po EAN z szybkim `+1 szt.` + odczyt etykiety przez AI `📷 Z etykiety (AI)` + `🔁 Tryb seryjny` po powrocie z zakupów).
- **Wiele list zakupowych, głosowe „dopisz”, Historia/Archiwum zakupów i pełny powrót do Spiżarni:** tryb ciągłego dyktowania głosowego (`🎤`) dodający pozycje po słowie **„dopisz”** (z rozpoznawaniem ilości/jednostek, aż do „stop”/„koniec”), zdjęcia i edycja pozycji, przenoszenie WSZYSTKICH kupionych produktów do Spiżarni (również dodanych ręcznie/głosowo) oraz zwijana **Historia / Archiwum zakupów** (automatyczna retencja 30 dni / maks. 100 wpisów, szybkie `+ Dodaj` i `🧹 Wyczyść`).
- **Import przepisów (1–5 zdjęć + linki URL + cały wklejany tekst np. z FB/IG), samodzielne składniki i zwijane sekcje:** zwarty przełącznik importu (`🌐 Z linku` / `📷 Ze zdjęć` / `📋 Wklej tekst`), wyodrębnianie pełnego przepisu z dowolnego posta przez AI lub szybki lokalny import składników, inteligentne wiersze składników z wyszukiwarką kulinarną ze Spiżarni (bez Chemii/Apteczki), wpisywaniem nowych składników i przeliczaniem „łyżek/szklanek → g/ml” w locie. Nowe składniki z przepisów **nie tworzą pustych kart `0` w Spiżarni** (trafiają do Spiżarni dopiero po zakupie).
- **Przepisy PRO — Tryb gotowania, minutniki, makro, Ulubione i warianty:** gwiazdka `⭐ Ulubione` z filtrem, sortowanie listy (`Najmniej braków`, `Ulubione`, `Najszybsze`, `Dawno niegotowane`, `A–Z`), licznik i data ostatniego gotowania, lekki pasek makro na porcję (`🔥 kcal · B · T · 🥑 W netto` szacowany przez AI bez dokładania pól w formularzu Produktu), klikalny link do źródła URL, przełącznik `🔆 Nie wygaszaj ekranu` (Wake Lock), odhaczanie składników i kroków `1. 2. 3.` podczas gotowania, wykrywane z tekstu **aktywne minutniki kuchenne (`⏱️ X min`)** z sygnałem dźwiękowym, priorytetowe rozliczanie `🔓 Otwartych opakowań` przy kliknięciu `🍳 Ugotowane` oraz zapis przeróbek AI jako **nowy wariant (`📑`)** lub nadpisanie oryginału.
- **Baza kuchenna (`🧂`), Reguły kuchni dla AI (`📜`), rozgraniczenie Keto vs. Wszystko i Analityk AI 2.0:** edytowalna lista składników bazowych (sól, pieprz, woda, olej, oliwa) nieblokująca przepisów ani AI, edytowalne **Reguły kuchni i tworzenia przepisów** w Ustawieniach (sprzęt typu Airfryer/piekarnik, alergie/czego nie lubicie, styl krok po kroku `1. 2. 3.` — automatycznie przestrzegane przez AI oraz widoczne w formularzu przepisu), przełącznik „Dla kogo?” (`🥑 Tylko Keto` / `🍽️ Wszystko` / `🤝 Wspólny obiad` / domownicy), automatyczny retry + fallback między modelami Gemini (`2.5 Flash` → `2.5 Flash Lite` → `2.0 Flash`) przy błędzie `503` oraz panel **„✨ Dostosuj przepis”** z szybkimi przyciskami pomocniczymi i własną modyfikacją.
- **Rodzina z wiekiem, porcje i Keto (bez dzieci):** domownicy w Ustawieniach (`⚙️`) mają wiek i przełącznik diety (`🥑 Keto`, dzieci poniżej 18 lat są domyślnie bez keto). W przepisach pasek „Dopasuj porcje dla” przelicza porcje z uwzględnieniem wieku dzieci, a przepisy `🥑 Keto` pokazują sekcję `👶 Dodatek dla dzieci` (zapisywalne pole, natychmiastowe podpowiedzi węglowodanowe ze spiżarni oraz propozycje Gemini AI).
- **Kalkulator węglowodanów dla `🥑 Keto`:** opcjonalne pole węglowodanów w produktach (na `100 g`, `100 ml` lub `1 szt.`), automatyczne przeliczanie węglowodanów na porcję i cały przepis (skalowane z liczbą porcji `−`/`+`), wskaźniki przy składnikach oraz automatyczne szacowanie przez Gemini AI (przy odczycie zrzutu i przyciskiem `✨ Oszacuj brakujące (AI)`).
- **Planowanie i zero marnowania:**
  - `📅 Kalendarz obiadów` (widok tygodnia Pon–Ndz w zakładce `Przepisy` z przełączaniem tygodni): dodawanie własnych luźnych pomysłów na obiad (`💡`, z opcją `📖 Zrób przepis`), zapisanych przepisów (`📖`) oraz podpowiedzi AI na dany dzień, łączne sumowanie braków z całego tygodnia do Zakupów oraz przypomnienia do kuchni (np. `🧊 Wyjąć z zamrażarki`) widoczne też na górze Spiżarni.
  - Przeliczanie porcji (`−` / `+`) i przycisk `Cofnij` po kliknięciu `🍳 Ugotowane` oraz po przenoszeniu zakupów do zapasów.
  - Wiele dat ważności dla tego samego produktu (z opcjonalną notatką i lokalizacją partii) + filtr `⏰ Krótki termin` + `🎲 Co dziś ugotować?` (priorytet dla najbliższego terminu) + `🍳 Przepisy (N)` na kartach produktów.
  - Zbiorcze `📥 Dodaj wszystkie kupione do domu` w sekcji `✅ Kupione` (z inteligentną domyślną lokalizacją wg kategorii produktu).
- **Konwersacyjny Asystent AI (`✨ AI` w nagłówku — czat z pamięcią, głos `🎤` i zatwierdzane akcje):** rozmowa z pamięcią kontekstu (dopytania typu „zamień kurczaka na indyka”, „przelicz na 4 porcje”), pigułki filtrów przed wymyśleniem przepisu (pora posiłku, czas, sprzęt np. Airfryer, otwarte/krótkoterminowe składniki z domu), na karcie propozycji AI od razu live-status ze Spiżarnią (`✅ Masz / 🛒 Brakuje`) oraz makro i węglowodany Keto, wstawianie wygenerowanego planu obiadów 1 klikiem prosto do `📅 Kalendarza obiadów` (oraz rozwijanie dnia w pełny przepis), dyktowanie głosowe `🎤` do czatu oraz bezpieczne akcje w aplikacji (dopisywanie do konkretnej listy zakupów, przerabianie zapisanych przepisów, aktualizacja stanu/otwartego opakowania w Spiżarni) wykonywane zawsze po kliknięciu `✅ Zatwierdź`, plus bezpieczne czyszczenie starych pustych kart `0` w Ustawieniach.
- **Wygląd:** elegancki tryb ciemny (`#0f1311`, akcent `#52b788`), widok kart oraz szybka lista/spis.

## Kolejne planowane kroki i pomysły
1. **Wspólny dom (osobne konta domowników):** opcjonalne dołączanie drugiego konta (np. męża z własnym e-mailem i hasłem) do wspólnej spiżarni przez kod zaproszenia w Supabase.
2. **Dalszy podział warstwy renderowania UI z `app.js`** (widoki zakładek i modali) oraz lekkie testy automatyczne dla `js/domain.js` i `js/utils.js`.
