# Weltenwürfel

Ein Browser-Spiel nach dem Prinzip von Vampire Survivors, mit Würfeln wie in Baldur's Gate 3 und Wert-Bereichen wie in Path of Exile. Es läuft am PC und auf dem Handy, ohne Installation.

**Spielen:** https://weltenwuerfel.syntherra.app

## So funktioniert es

- Ein Riesenwürfel würfelt die Welten, durch die du kämpfst. Sind alle Seiten belegt, ist er der Endboss (W4 bis W20).
- Jede Welt gibt ihm einen Angriff. Doppelte Welten machen den Angriff stärker und erhöhen einen Wert.
- Beim Stufenaufstieg wählst du eine von drei Karten und würfelst mit dem W20, ob ihr Wert besser oder schlechter wird.
- Behaltene Würfel schmieden deinen W20 um, vom Knochenwürfel bis zum Schicksalswürfel.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/` | Spielcode, ein Thema pro Datei. Welten, Gegner und alle Zahlen zum Einstellen stehen in `10-core.js` |
| `worker/` | Cloudflare Worker: liefert das Spiel aus und führt die Rangliste (D1-Datenbank) |
| `release/` | Fertig gebaute Version, die der Worker abholt und per Prüfsumme vergleicht |
| `build.py` | Baut `dist/index.html`, mit `python3 build.py cf` auch die Version für den Server |

## Fremde Inhalte

Bodentexturen: [Poly Haven](https://polyhaven.com) (CC0). 3D-Bibliothek: [three.js](https://threejs.org) (MIT). Schriften: Grenze Gotisch und Alegreya Sans (SIL Open Font License).
