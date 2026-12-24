# Hmkáč

Zapisovač hudobných nápadov: nahrá hmkanie, spev alebo pískanie, prepíše ho na tóny a uloží ako MIDI.
Všetko beží priamo v telefóne, bez internetu a bez odosielania zvuku.

## Čo vie

- nahrávanie (najviac 15 minút na jeden nápad), v Android aplikácii aj so zamknutým telefónom
- prepis na noty s odhadom tempa a tóniny; celkové rozladenie spevu sa vyrovná samo
- úprava tónov: posun o poltón, rozdelenie, spojenie, vymazanie, krok späť
- zarovnanie rytmu, posunutie falošných tónov do tóniny, posun o oktávy (pôvodný prepis sa pritom nestráca)
- export MIDI (jeden nápad alebo všetky naraz), pôvodnej nahrávky (WAV) aj názvov tónov ako textu

Prepis je jednohlasný: zachytí melódiu, nie akordy ani rytmus z beatboxu.

## Ako je to postavené

| Súbor | Úloha |
| --- | --- |
| `js/pitch.js` | výška tónu v čase (YIN cez FFT, vyhladenie Viterbiho algoritmom) |
| `js/transcribe.js` | rozdelenie na noty, tónina, tempo, zarovnanie |
| `js/midi.js` | zápis MIDI a WAV |
| `js/platform.js` | nahrávanie a súbory: Android (`window.HM`) alebo prehliadač |
| `js/app.js`, `js/player.js`, `js/names.js` | rozhranie, prehrávanie, názvy tónov |

Android aplikácia je v `../hmkac-android`.

## Spustenie a testy

```bash
cd hmkac
python3 -m http.server 8000   # http://localhost:8000 (mikrofón funguje len na localhost alebo HTTPS)
npm test                      # prepis známych melódií: rozladenie, vibrato, šum, pískanie…
```

Písmo Familjen Grotesk: licencia OFL, `fonts/LICENSE`.
