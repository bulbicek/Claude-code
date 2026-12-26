# Sunny with a Chance of Jackpots

Online automat 5×3 v štúdiu televíznej predpovede počasia. Beží priamo v prehliadači, bez externých knižníc. Hrá sa **len o virtuálne kredity**.

![Ukážka](docs/screenshot.jpg)
![Čakanie na tretí radar](docs/tease.jpg)

## Spustenie

**Najjednoduchšie:** `dist/sunny-jackpots.html` je celá hra v jednom súbore (asi 2 MB). Funguje bez servera aj bez internetu, stačí ju otvoriť v prehliadači. Po zmene zdrojov ju obnoví `node tools/build.mjs`.

Pri vývoji sa `index.html` načítava cez ES moduly, preto potrebuje jednoduchý webový server:

```
cd sunny-jackpots && python3 -m http.server 8000
```

## Pravidlá v skratke

- 5 valcov, 3 riadky, 20 pevných línií, výplata zľava doprava
- **Slnko** je wild a zároveň najlepšie platený symbol
- **Dopplerov radar** je len na valcoch 1, 3 a 5; tri radary otvoria hru o jackpot. Keď padnú prvé dva, piaty valec sa zväčší a dlho dobieha
- Výhru hry o jackpot oznámi pop-up, ktorý hráč odklikne; scéna sa potom zmení na fialovú búrkovú noc
- V hre o jackpot sa odkrýva 12 búrkových buniek, vyhrávajú tri rovnaké. Úroveň sa žrebuje pri spustení hry, výber buniek ju nemení (uvádzajú to aj pravidlá v hre)

| Jackpot | Násobok stávky | Priemerne raz za |
|---|---|---|
| Grand | 10 000× | 445 972 točení |
| Major | 1 000× | 44 597 točení |
| Minor | 100× | 1 487 točení |
| Mini | 25× | 204 točení |

Teoretická návratnosť je 95,7 % (základná hra 72,2 %, jackpoty 23,5 %). Overenie: `node tools/rtp.mjs`.

## Cheaty na testovanie

Menu → Cheats (Cheaty) roztočí valce rovno na vybranú výhru, jackpot alebo symbol. Overenie: `node tools/cheats.mjs`. Pred ostrou prevádzkou treba záložku aj parameter `cheat` v `engine.js` odstrániť.

## Súbory

- `js/engine.js` – matematika: pásy, výplaty, línie, jackpoty, náhodný generátor
- `js/scene.js`, `js/gl.js` – WebGL scéna: štúdio, valce, počasie, animácia moderátorky
- `js/main.js` – priebeh hry a rozhranie, `js/i18n.js` – texty SK/EN, `js/audio.js` – syntetizované zvuky
- `assets/` – grafika pripravená z dodaného mockupu, mapa je z Natural Earth, písmo Fira Sans (OFL)

## Pred ostrou prevádzkou

Výsledky a kredit teraz počíta prehliadač, takže sa dajú zmanipulovať. Hra o skutočné peniaze vyžaduje licenciu, výpočet výsledkov na serveri a certifikovaný generátor aj matematiku.
