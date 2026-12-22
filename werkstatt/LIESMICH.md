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
- Räume und Türen in `raeume.py` müssen zu `RAEUME` und `KANTEN` in `public/spiel.js` passen.
- Rückwände, die jemanden im Raum dahinter verdecken würden, schneidet `public/karte3d.js` ab.
- Neue Rolle: Eintrag in `ROLLEN` (`figuren.py`), Waffe `w_<rolle>` in `raeume.py`, Farbe `SPUR` in `karte3d.js`.
