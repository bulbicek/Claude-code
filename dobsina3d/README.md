# Dobšiná v 3D

Prechádzka po 3D modeli Dobšinej v prehliadači (Three.js, bez buildu).

Spustenie: `python3 -m http.server` v tomto priečinku a otvoriť `http://localhost:8000`.

## Čo je skutočné a čo odhad
- **Skutočné:** pôdorysy a poloha 2 437 budov, ulice a názvy, súpisné čísla, potoky, nádrže, železnica, vedenia, lesy a lúky, terén.
- **Odhad:** výšky budov, strechy, farby, okná, dvere, lampy, hroby, jednotlivé stromy. Radnica a kostoly sú zjednodušené.

Spresnenie budovy: v `tools/spracuj.py` (typ `t`, podlažia `f`, strecha `r`), pamiatky v `js/budovy.js`.

## Obnova dát
```
pip install numpy pillow shapely pyarrow certifi
python tools/stiahni_mapu.py surove buildings/building transportation/segment base/water base/land_use base/land base/land_cover base/infrastructure places/place addresses/address
python tools/spracuj.py surove data/mesto.json
```
Číslo vydania Overture (`REL`) treba občas aktualizovať, staré vydania sa mažú.

## Zdroje
© prispievatelia OpenStreetMap (ODbL), Overture Maps, Microsoft ML Buildings (ODbL), OpenAddresses (CC0), EU-DEM © Copernicus cez Terrain Tiles (AWS). `data/mesto.json` je odvodená databáza pod ODbL.
