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
- `app.js` — główna logika aplikacji (cache w `localStorage` pod `spizarnia_domowa_v1`, klucz Gemini API osobno pod `spizarnia_gemini_key`)
- `sw.js` + `manifest.webmanifest` + `icons/` — pełna obsługa PWA (instalacja na ekranie głównym + szybki start offline)

## Uruchomienie lokalne
1. Otwórz bezpośrednio `index.html` w przeglądarce **lub**
2. Uruchom lokalny serwer:
   ```powershell
   python -m http.server 8090 --directory "C:\Users\olaw2\.gemini\antigravity\scratch\spizarnia-domowa"
   ```
   i wejdź na `http://localhost:8090`.

## Kluczowe założenia użytkowniczki
- **Czytelny podział na miejsca:** zamiast samej sumy aplikacja pokazuje dokładnie ile i gdzie leży (np. `1 szt. w Lodówce, 3 szt. w Spiżarni`). 4 lokalizacje: `Lodówka`, `Kuchnia`, `Spiżarnia`, `Zamrażarka`.
- **Konkretne miary bez „szklanek”:** tylko `g`, `kg`, `ml`, `l`, `szt.` + opcjonalny przelicznik opakowania (`1 szt. = np. 1000 ml`), z podglądem otwartego opakowania (`0.5 szt. (~500 ml)`).
- **Brak ważenia przypraw:** tryb statusu (`🟢 Mam` / `🟡 Kończy się` / `🔴 Brak`) dla przypraw i drobiazgów.
- **Grupowanie po kategoriach sklepowych:** zarówno *Spiżarnia i Kuchnia*, jak i *Lista zakupów* są pogrupowane działami (`Warzywa i owoce`, `Nabiał`, `Mięso i ryby`, `Sypkie`, `Przetwory`, `Przyprawy`, `Napoje`, `Inne`).
- **Bez ręcznego przepisywania przepisów:** zrzuty ekranu (w tym `Ctrl+V`) + automatyczny odczyt przez Gemini Vision API (przelicza szklanki/łyżki na `g`/`ml`/`szt.`) + szybki importer z wklejonego tekstu. Bez linków URL.
- **Rodzina i diety:** członkowie rodziny w Ustawieniach (`⚙️`), tagi przepisów (`⚡ Szybkie`, `🍲 Czasochłonne`, `🥑 Keto`, `🍰 Na słodko`), filtrowanie po osobie i po „✅ Mam wszystko”.
- **Kalkulator węglowodanów dla `🥑 Keto`:** opcjonalne pole węglowodanów w produktach (na `100 g`, `100 ml` lub `1 szt.`), automatyczne przeliczanie węglowodanów na porcję i cały przepis (skalowane z liczbą porcji `−`/`+`), wskaźniki przy składnikach oraz automatyczne szacowanie przez Gemini AI (przy odczycie zrzutu i przyciskiem `✨ Oszacuj brakujące (AI)`).
- **Planowanie i zero marnowania:**
  - `📅 Plan posiłków` z sumowaniem łącznych braków na zakupy oraz przypomnieniami do kuchni (np. `🧊 Wyjąć z zamrażarki`) widocznymi też na górze Spiżarni.
  - Przeliczanie porcji (`−` / `+`) i przycisk `Cofnij` po kliknięciu `🍳 Ugotowane` oraz po przenoszeniu zakupów do zapasów.
  - Opcjonalna data ważności (`Ważne do`) + filtr `⏰ Krótki termin` + `🎲 Co dziś ugotować?` (priorytet dla krótkiego terminu) + `🍳 Przepisy (N)` na kartach produktów.
  - Zbiorcze `📥 Dodaj wszystkie kupione do domu` w sekcji `✅ Kupione` (z inteligentną domyślną lokalizacją wg kategorii produktu).
- **Wygląd:** elegancki tryb ciemny (`#0f1311`, akcent `#52b788`), widok kart oraz szybka lista/spis.

## Kolejne planowane kroki
1. Przetestowanie lokalnie na prawdziwych produktach, przepisach i odczycie ze zrzutów ekranu (Gemini API) + ewentualne drobne korekty po teście.
2. Migracja z `localStorage` do **Supabase** (baza w chmurze) + darmowy hosting (np. Netlify / Vercel / GitHub Pages), aby aplikacja działała na telefonie w sklepie z synchronizacją dla domowników (na razie odłożone na później).
