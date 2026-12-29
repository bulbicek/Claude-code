# Riť versus paneláky – zálohy

Slovenská idle hra na sídlisku zo 70. rokov (WebGL / Three.js, bez obrázkových textúr).

## Obsah
- `zdroj/rit-versus-panelaky.html` – aktuálny zdroj (verzia 2.7). Na mieste `<!--THREEJS-->` sa pri zostavení vkladá Three.js r128.
- `build/index-web.html` – hotová, samostatná webová verzia (Three.js vložená, dá sa otvoriť priamo v prehliadači).
- `build/build.py`, `build/prefix.html`, `build/three.min.js`, `build/three-post.js` (bloom) – zostavenie webovej verzie.
- `apk/` – Android APK 2.7 (versionCode 30) a stabilná 1.2. Podpísané kľúčom `kluc/rit-release.jks` (alias `rit`, návod v `kluc/README.md`).
- `zalohy/` – staršie verzie a medzistavy:
  - `rit-2.6.html` – pred pukmi hokejistov
  - `rit-2.5.html` – pred výbojmi elektrikárov a malými Riťami
  - `rit-2.4.html` – posledná verzia s mapou 20×20 a oblým rozhraním
  - `rit-2.3.html` – posledná verzia s plochou oblohou
  - `rit-2.2.1.html` – posledná verzia so starými mapami
  - `rit-2.1.2.html` – posledná verzia pred novým balansom
  - `rit-1.9.html`, `rit-1.8.html`
  - `rit-1.7.3.html` – posledná verzia pred prestížou
  - `rit-1.7.html` – režim „iba hra“, realistické oblaky
  - `rit-1.6-mapa20.html` – mapa 20×20
  - `rit-1.5.2.html` – Riť podľa nákresu, bez tváre
  - `rit-1.5.1.html` – Riť podľa nákresu, krv pri smrti
  - `rit-1.5-webgl.html` – prvá WebGL verzia
  - `pred-*.html` – stavy tesne pred väčšími zmenami
  - `rit-versus-panelaky-1.2-stabilna.html`, `rit-textury-v1.html`

## Verzie
- **2.7** – hokejisti strieľajú puky: nápriah, švih, puk kĺže po zemi a odráža sa od panelákov aj nepriateľov; zblízka stále udrú hokejkou.
- **2.6** – elektrikári útočia elektrickým výbojom od ruky k nepriateľovi (bez osvetlenia sveta), Prdíci sú malé Rite, menšie logo na mobile.
- **2.5** – mapa 30×30: hlavná cesta, dve priečne, šesť okrskov; nové štvorcové logo (`logo/`), nové rozhranie s ostrými hranami (betón, smalt, hliník, displeje). Bony a nepriatelia prichádzajú bližšie k ľuďom, tempo ostalo. APK sa zostavuje cez `build/android/mkapk.py`.
- **2.4** – nové 3D mraky, ktoré stoja v priestore okolo sídliska a pod ním (pri prechádzke nad hlavou); slnko, mesiac a hviezdy majú pevné smery podľa tieňov; obloha sleduje otáčanie, náklon aj pohľad hrdinu bez sekania.
- **2.3** – realistické sídliská: dve križujúce sa cesty, vnútroblok, rady panelákov, občianske centrum s námestím a park; chodníky ku každému vchodu, priechody, parkoviská, ihriská, lampy a stromoradia podľa pravidiel; rovný terén; autá si na križovatke dávajú prednosť; Riť obchádza paneláky. `testy/mapy.js` kontroluje mapy.
- **2.2.1** – výpadok prúdu prichádza len v noci, cez deň už nestmavne.
- **2.2** – nový balans od päťročnice VI (plán ×8,2, zdravie nepriateľov ×3, útok ×2,72, skúsenosti ×2,55), silnejšie náradie a bunda, skok hodnoty bonu každých 5 úrovní, viac vyznamenaní, oprava prenosu príjmu cez rekonštrukciu. Obyvatelia sa levelom nezväčšujú. Zaoblené postavy a autá, okrúhle mince, tiene oblakov, opravená čierna tráva. Kresliacich volaní 405 → 101. `testy/balans.js` je simulátor ekonomiky.
- **2.1.2** – prierez ostrova už nie je čierny: vrstvy pôdy, ílu a kameňa, jemne presvetlené aj v tieni.
- **2.1.1** – tráva o 30 % menšia, obyvatelia a hrdina o 24 % menší, autá jazdia len po ceste (zaparkované stoja len na asfalte a chodníkoch).
- **2.1** – tiene prispôsobené výrezu kamery (ostrejšie), efekt miniatúry (tilt-shift), vlniaca sa tráva, tmavšie päty fasád, blikajúce televízory v oknách, vrstvy zeme na okrajoch ostrova. Len vo vysokej kvalite.
- **2.0.1** – obloha už nezčernie pri blesku ani pri prechádzke; žiara okien v noci o polovicu slabšia.
- **2.0** – nová grafika: filmové farby (ACES), bloom v noci, lesklé a odrážajúce okná, svetelné kruhy pod lampami, tiene pri pätách budov, zrnitý terén a strechy, mapy dažďa na fasádach, opar v diaľke; zdieľané textúry (menej pamäte). Bloom a lesk len vo vysokej kvalite.
- **1.9.5** – paneláky rastú postupne: I. 3–4 poschodia až VI. 8 poschodí, vežiaky až od päťročnice VII.
- **1.9.4** – svetlá lámp, áut, bonov a svetlušiek v noci už nesvietia cez budovy.
- **1.9.3** – Riť má kolíziu celým svojím obrysom, už nevchádza do panelákov.
- **1.9.2** – nové logo (SVG v štýle plagátu), karta Nová hra v Kronike, o 60 % menej hviezd na strechách, 3D vtáky.
- **1.9.1** – kompaktné rozhranie: menšie oznámenia, tabule, ovládanie a panel; ťuknutím na otvorenú záložku sa panel zbalí.
- **1.9** – Riť s fázami (pri 50 % a 25 % zúri: smradľavé oblaky, dupanie, Prdíkovia); náhodné udalosti (banány, výpadok prúdu, brigáda, búrka, prémie, invázia); susedia sedia na lavičkách, klepú koberce, hrajú sa, venčia psov; mozaiky na štítoch a občianske budovy (potraviny, škola, kino…); filmová kamera v režime iba hra; prechádzka z pohľadu hrdinu.
- **1.8** – Generálna rekonštrukcia (prestíž): od päťročnice VI zbúraš sídlisko a dostaneš vyznamenania ★ (+10 % bony, +2 % sila a zdravie navždy, viac susedov na štart). Plán rastie ×10 namiesto ×16 za päťročnicu. Riť rastie +2 % za päťročnicu a +5 % za rekonštrukciu, nepriatelia +1 %; každých 10 päťročníc jubileum s ohňostrojom, hviezdami na strechách a farebným rámom tabule. Hrdina nosí odznaky za rekonštrukcie.
- **1.7.3** – pruh života Riti je vždy pod informačnými tabuľami.
- **1.7.2** – hra siaha až po horný okraj (pod stavový riadok), bez sivých pásov.
- **1.7.1** – v režime „iba hra“ sa skryje aj horná a spodná lišta telefónu.
- **1.7** – tlačidlo s okom skryje všetko okrem hry (UI, čísla, texty, popupy); nové kopovité oblaky.
- **1.6** – mapa 20×20, viac panelákov.
- **1.5.x** – WebGL 3D svet, tiene, svietiace okná, jazdiace autá; Riť podľa nákresu, výbuch na guličky a krv; voľby hrdinu podľa fotky.
- **1.4** – 3D nepriatelia (2D canvas).
- **1.3** – 3D postavičky.
- **1.2** – stabilná verzia s paličkovými postavičkami.
- `build/android/` – smali zdroj Android aplikácie (MainActivity, Bridge), manifest a apktool.yml.
