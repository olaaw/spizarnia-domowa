// Wbudowany „Skill Szefa Kuchni” — moduł wiedzy kulinarnej, kreatywności i kontroli jakości przepisów AI

export const CHEF_SKILL_SURPRISE_PROMPT =
  "TRYB „✨ ZASKOCZ MNIE / POMYSŁOWE” (MAKSYMALNA KREATYWNOŚĆ): " +
  "Zaproponuj oryginalne, nowoczesne dania inspirowane kuchniami świata (azjatycka/wok, śródziemnomorska, włoska, meksykańska, bliskowschodnia, nowoczesny comfort food) " +
  "z wyrazistym sosem, glazurą lub marynatą oraz chrupiącym wykończeniem (prażone orzechy/pestki/sezam, zapieczony ser, świeże zioła, cytrusowy lub korzenny akcent). " +
  "ZERO nudnych, sztampowych dań!";

export function buildChefSkillInstructions({ mode = "ideas", surprise = false, isKeto = false } = {}) {
  const antiBoring = isKeto
    ? `
SKILL SZEFA KUCHNI KETO (OBOWIĄZKOWY STANDARD JAKOŚCI I POMYSŁOWOŚCI):
1. ZAKAZ BANALNYCH, LENIWYCH DAŃ ORAZ WYSOKOWĘGLOWODANOWYCH PUŁAPEK:
   - NIGDY nie proponuj nudnych schematów typu „zwykła jajecznica”, „suchy kurczak z brokułem” ani ZAKAZANYCH w Keto dań (ZERO owsianki, płatków owsianych, ryżu, kasz, ziemniaków, zwykłego makaronu, zwykłego mleka, miodu, cukru, gruszek i bananów!).
   - Zamiast tego twórz apetyczne dania szefa kuchni w 100% Keto: np. „Kurczak w kremowym sosie czosnkowo-parmezanowym ze szpinakiem i suszonymi pomidorami”, „Azjatycki kurczak z woka z imbirem, sezamem i chrupiącym brokułem na ryżu z kalafiora”, „Puszyste keto naleśniki migdałowe z kremem mascarpone i malinami” albo „Szakszuka z fetą, oliwą ziołową i świeżymi keto bułeczkami twarogowo-migdałowymi”.
2. REGUŁA 4 WARSTW SMAKU W KETO (każde danie musi mieć charakter i <= 10–12 g W netto/porcję):
   - Baza Keto (mięso / ryby / jajka / sery / niskowęglowodanowe warzywa / wypieki z mąki migdałowej lub kokosowej),
   - Wyrazisty sos, emulsja lub marynata BEZ cukru i miodu (np. czosnkowo-śmietanowa z parmezanem i cytryną, sojowo-imbirowa z olejem sezamowym, kokosowe curry z limonką, ziołowe masło czosnkowe, sos serowo-śmietanowy),
   - Kontrast tekstury / chrupkość Keto (np. prażone orzechy pekan/włoskie/migdały, pestki dyni, sezam, chrupiący boczek lub zapieczona skórka z parmezanu/mozzarelli),
   - Wykończenie smaku (kwasowość z cytryny/limonki/octu winnego, świeże lub suszone zioła z Przyprawnika, szczypta chili lub erytrytol + wanilia/cynamon w daniach słodkich).
3. RÓŻNORODNOŚĆ KUCHNI ŚWIATA I KETO-WYPIEKÓW:
   - Świadomie przeplataj kuchnie świata w wydaniu Keto (azjatycka z woka na kalafiorze/cukinii, włoska/śródziemnomorska z serami i oliwą, meksykańska keto miska/wrap serowy, bliskowschodnia, nowoczesna kuchnia domowa) oraz domowe keto-wypieki (chlebki, bułeczki, naleśniki, gofry, placuszki z mąki migdałowej/kokosowej i erytrytolu).
   - Przy kilku propozycjach (4 pomysły lub wielodniowy jadłospis) KAŻDE danie musi należeć do innego stylu kuchni i mieć inną bazę smakową.`
    : `
SKILL SZEFA KUCHNI (OBOWIĄZKOWY STANDARD JAKOŚCI I POMYSŁOWOŚCI):
1. ZAKAZ BANALNYCH, LENIWYCH DAŃ:
   - NIGDY nie proponuj oklepanych, bezbarwnych pomysłów typu „kurczak z warzywami na patelnię”, „zwykła owsianka z jabłkiem”, „jogurt z owocem”, „zwykłe spaghetti bolognese”, „zwykła jajecznica” ani „kanapka z szynką”, chyba że użytkowniczka wyraźnie o to poprosiła.
   - Jeśli w domu jest kurczak i warzywa — zrób z tego np. „Kurczak w glazurze miodowo-czosnkowej z sezamem i chrupiącymi warzywami z woka”, „Śródziemnomorski kurczak zapiekany z pomidorkami, fetą i oliwą ziołową” albo „Kremowy kurczak cytrynowo-parmezanowy z tymiankiem”.
2. REGUŁA 4 WARSTW SMAKU (każde danie musi mieć charakter):
   - Baza (białko / warzywa / zboże z domu),
   - Wyrazisty sos, glazura, marynata lub emulsja (np. sojowo-imbirowa, czosnkowo-śmietanowa z parmezanem i cytryną, pomidorowa z wędzoną papryką i kminem, musztardowo-miodowa, ziołowe masło czosnkowe),
   - Kontrast tekstury / chrupkość (np. prażone orzechy, pestki, sezam, chrupiąca skórka serowa, grzanki, karmelizowana cebula lub chrupiący świeży dodatek),
   - Wykończenie smaku (kwasowość z cytryny/octu, świeże lub suszone zioła z Przyprawnika, szczypta chili lub kontrast słodko-słony).
3. RÓŻNORODNOŚĆ KUCHNI ŚWIATA:
   - Świadomie sięgaj po różne kuchnie w domowym, prostym wykonaniu: azjatycką/wok, włoską, śródziemnomorską, meksykańską (Tex-Mex), bliskowschodnią oraz nowoczesną kuchnię polską z twistem.
   - Przy kilku propozycjach (4 pomysły lub wielodniowy jadłospis) KAŻDE danie musi należeć do innego stylu kuchni i mieć inną bazę smakową (bez powtarzania tego samego schematu).`;

  const stepsQualityGate = `
4. KONTROLA JAKOŚCI KROKÓW PRZYGOTOWANIA (ZERO KUCHENNYCH ABSURDÓW):
   - Podawaj wyłącznie realistyczne czasy i techniki: NIGDY nie pisz absurdów typu „rozpuść 15 g masła przez 2 min na średnim ogniu” (masło się spali!) — pisz po prostu „rozpuść 15 g masła na patelni”.
   - Czasy w minutach („przez X min”) wpisuj TYLKO przy prawdziwym smażeniu, pieczeniu, gotowaniu, duszeniu lub marynowaniu — nie generuj sztucznych minutników do rozpuszczania masła czy mieszania składników.
   - 100% SPÓJNOŚCI SKŁADNIKÓW Z KROKAMI: każda ilość podana w krokach musi dokładnie sumować się do listy składników (np. jeśli w składnikach jest 150 ml śmietanki, a w kroku 2 dodajesz 50 ml, to w kolejnym kroku napisz wprost „ubij pozostałe 100 ml śmietanki” — dzięki temu przeliczanie porcji w aplikacji zadziała bezbłędnie!).
   - Opisuj konkretne sygnały kuchenne („aż sos zgęstnieje”, „aż cebula się zeszkli”, „na złoty kolor”) i daj w „chefTip” prawdziwy, praktyczny trik szefa kuchni podbijający smak tego dania.`;

  const surpriseBlock = surprise
    ? `\n5. ${CHEF_SKILL_SURPRISE_PROMPT}`
    : "";

  if (mode === "recipe") {
    return `${antiBoring}${stepsQualityGate}${surpriseBlock}`;
  }
  if (mode === "menu") {
    const menuInspo = isKeto
      ? `\n   - W jadłospisie KETO zadbaj, by śniadania, obiady i kolacje były urozmaicone i w 100% ketogeniczne (np. keto placuszki lub naleśniki z mąki migdałowej/kokosowej z erytrytolem, mascarpone i malinami; świeże keto bułeczki lub chlebek migdałowy z pastą jajeczną/łososiem; szakszuka z fetą; aromatyczne curry kokosowe na ryżu z kalafiora; makaron z cukinii w kremowym sosie; sałatki z grillowanym halloumi/boczkiem i prażonymi orzechami — ZERO owsianki, zwykłego mleka, ryżu, kasz, ziemniaków, zwykłego chleba i słodkich owoców!).`
      : `\n   - W jadłospisie zadbaj, by śniadania, obiady i kolacje były naprawdę inspirujące (np. pieczona owsianka z karmelizowaną gruszką i prażonymi pekanami zamiast zwykłej owsianki; chrupiące quesadillas / miski bowl / aromatyczne curry / śródziemnomorskie zapiekanki zamiast oklepanych schematów).`;
    return `${antiBoring}${menuInspo}${surpriseBlock}`;
  }
  return `${antiBoring}${surpriseBlock}`;
}
