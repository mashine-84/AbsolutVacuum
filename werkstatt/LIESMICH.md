# Modell-Werkstatt

Alle 3D-Modelle entstehen in Blender per Skript. Perspektive und Werkzeug stammen aus Party, die Figuren sind eigene.

- `marines.py`: die Marines mit Skelett (Techniker, Schütze, Sanitäter, Panzer), rund 20 Sekunden je Figur → `public/modelle/<rolle>.fig`
- `objekte.py`: Alien, Räume, Einrichtung, Defekte, rund 5 Sekunden → `public/modelle/objekte.bin`
- `figurenbau.py`: das Werkzeug dahinter, aus `mashine-84/Party`

```
pip install bpy scikit-image scipy pillow
python3 werkstatt/marines.py            # alle, oder nur einzelne: marines.py panzer
python3 werkstatt/objekte.py --blend    # legt zusätzlich werkstatt/objekte.blend an, zum Ansehen in Blender
```

## Stil
- Marines: Vinyl-Spielzeug wie in Party, offenes Visier mit Gesicht, eine Farbe je Rolle, Werkzeug in der Hand. Der Tank auf dem Rücken zeigt den echten Stand des Glases (setzt `karte3d.js` ein).
- Neue Rolle: Eintrag in `ROLLEN`, Ausrüstung am Ende von `marine()`. Maße nicht ändern, `public/modelle.js` verlässt sich darauf.
- Das Alien ist kein Spielzeug: dunkel, nass, Fühler statt Augen, ein Rüssel. Der Sack auf dem Rücken füllt sich mit dem, was es euch wegtrinkt. Ein eigener Entwurf, keine Anleihen bei Filmen.
- Räume: Puppenhaus ohne Dach, Mitte vorn bleibt frei für die Marines. Unentdeckte Räume tragen ein Dach.
- Bernstein nur für Flüssigkeit und Anzeigen, Rot nur für Gefahr und Schalter.
