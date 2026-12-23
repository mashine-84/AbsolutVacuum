# Modell-Werkstatt

Alle 3D-Modelle und das Raumlicht entstehen in Blender per Skript. Es gibt keine Dateien aus fremden Quellen.

```
pip install bpy scikit-image scipy pillow
python3 werkstatt/figuren.py                 # Marines und Alien, rund 50 Sekunden je Figur; einzeln: figuren.py panzer
python3 werkstatt/raeume.py --schnell bar    # ein Raum mit grobem Licht, rund 12 Sekunden, zum Ausprobieren
python3 werkstatt/raeume.py                  # alles in voller Qualität, 2 bis 3 Minuten je Raum
```

| Datei | Inhalt |
| --- | --- |
| `figuren.py` | Marines, Überlebender und Alien: Formen, Farben, Schmutz, Gelenke |
| `figurenbau.py` | Das Werkzeug dahinter, aus `mashine-84/Party`: Formen verschmelzen, Netz, Texturen, Skelett |
| `moebel.py` | Bausteine (Kiste, Rohr, freie Form) und die Einrichtung je Raum |
| `raeume.py` | Raumhülle, Leuchten, Metalle, Waffen, Dach; berechnet das Licht mit Cycles |

## Stil (vom Besitzer gewünscht, 22.12.2026)
- **Realistisch und düster**, die Stimmung alter Sci-Fi-Horrorfilme. Der erste Entwurf mit Spielzeugfiguren wurde abgelehnt.
- **Aus Party kommt nur die Perspektive:** schräg von vorn oben, folgt den Figuren.
- **Schiff:** ein Arbeitsschiff, keine saubere Zukunft. Blanke Kanten, Rost, Laufspuren, Rohre, Kabel, nasser Boden, einzelne Leuchtröhren. Jeder Raum hat eine eigene Lichtfarbe.
- **Marines:** echte Proportionen, geschlossener Helm, kein Gesicht. Rollenfarbe nur auf Schulter, Brust und Helmstreifen. Der leuchtende Tank auf dem Rücken zeigt den Stand des Glases.
- **Alien:** ein eigener Entwurf, keine Kopie aus einem Film. Ausgezehrter Jäger auf vier zu langen Gliedern, keine Augen, ein Ringmaul wie ein Neunauge. Der Sack auf dem Rücken füllt sich mit dem, was es euch wegtrinkt.
- **Farben:** Bernstein ist Flüssigkeit und Anzeige, Rot ist Gefahr. Sonst fast keine Farbe.

## Gut zu wissen
- **Räume sind ein Baukasten.** `public/schiff.js` würfelt das Schiff aus, `karte3d.js` stellt jede Raumart beliebig oft auf, auch gespiegelt. Jeder Raum hat rechts, links und vorn eine Öffnung, in die ein Durchgang (`gang_x`, `gang_z`) oder ein Schott (`schott_e`, `schott_s`, `schott_n`) kommt.
- Eine Tür in der Rückwand gibt es nur bei Arten in `HINTEN` (`raeume.py`), dort muss die Mitte der Rückwand frei bleiben. Die Liste muss zu `hinten` in `ARTEN` (`public/schiff.js`) passen.
- Neue Raumart: Einrichtung in `moebel.py`, Name und Licht in `raeume.py`, Eintrag in `ARTEN`, Farbe `LICHT` in `karte3d.js`, Zeichnung `MOEBEL` in `tv.js`.
- Rückwände, die jemanden im Raum dahinter verdecken würden, schneidet `public/karte3d.js` ab.
- Neue Rolle: Eintrag in `ROLLEN` (`figuren.py`), Waffe `w_<rolle>` in `raeume.py`, Farbe `SPUR` in `karte3d.js`.
- Neuer Gegenstand: Modell `w_…` (Waffe) oder `g_…` (Gerät) in `raeume.py` unter `KLEIN`, `python3 werkstatt/raeume.py klein`, Eintrag und Symbol in `public/ausruestung.js`, bei Geräten der Platz am Körper in `TRAGEN` (`karte3d.js`).
