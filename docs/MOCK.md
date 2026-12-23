# Der Mock: ein Deck zum Ausprobieren

Er soll zeigen, wie sich das Spiel auf Fernseher und Handy anfühlt. Er ist kein fertiges Spiel.

## Starten
1. [Node.js](https://nodejs.org) installieren und dieses Repo herunterladen.
2. `start-windows.bat` (Windows) oder `start-mac.command` (Mac) starten, sonst im Ordner `node server.js`.
3. Am Fernseher `http://localhost:3200/tv` öffnen, einmal auf „Ton einschalten“ klicken.
4. QR-Code mit den Handys im selben WLAN scannen.

Ohne Handys: `http://localhost:3200/demo` zeigt Fernseher und ein Handy auf einer Seite.

**Leistung:** Ist der Rechner zu langsam, senkt das Bild von selbst die Auflösung und lässt dann den Schatten weg. Das Fernsehbild ist 3D und braucht einen Laptop oder Mini-PC. Der Raspberry Pi 3 ist dafür zu schwach, dort (und überall, wo 3D nicht geht) hilft die gezeichnete Karte: `http://localhost:3200/tv?flach=1`.

## Was drin ist
- 1 bis 5 Spieler, Bots füllen auf Wunsch auf drei Marines auf
- Ein Deck, das **jede Partie neu ausgewürfelt** wird (10 bis 12 Räume aus 11 Raumarten, `public/schiff.js`), und **6 Missionen**: drei Karten werden gezogen, der Captain wählt, die anderen stimmen ab
- Techniker, Schütze, Sanitäter, Panzer, Funker. Captain ist ein Amt: Es liegt beim Ersten und lässt sich in der Lobby abgeben
- **Das Bergungsschiff als Lobby:** Bergegut für Missionen, fünf Räume ausbauen, Startloot und eine von je drei Fähigkeiten vor der Mission wählen. Der Stand liegt in `kampagne.json` und übersteht einen Neustart (in der Vorschau merkt ihn sich der Browser)
- **Ausrüstung:** drei Waffen und fünf Geräte liegen auf dem Schiff. Je nach Klasse ohne Malus, mit Malus oder gar nicht tragbar. Zu sehen an der Figur, am Fernseher und am Handy
- Glas am Handy, Leck, Nachschenken, Fass, Hülle, K.o. und Rettung
- Lärm, das Alien, Prost-Angriff, Überladen, die geheime Warnung am Handy
- Drei Defekte: Hüllenriss, Rohrbruch, Stromausfall
- Bordcomputer als Text, Geräusche aus dem Browser

## Was noch fehlt
Späher, Notschott, Feuer, Schwerkraft aus, die Deck-Stufen, mehrere Decks hintereinander, der Endkampf, „Abgießen“, „Nachmessen“, Philips Hue, Wiederaufnahme nach einem Neustart.

Das Alien hat die Werte von Deck 2 (2 Schaden, 2 Räume pro Runde), damit an einem einzigen Deck etwas passiert.

## Aufbau
| Datei | Aufgabe |
| --- | --- |
| `public/spiel.js` | Alle Regeln, ohne Netzwerk und Bildschirm. Zahlen in `WERTE`, Missionen in `MISSIONEN`, Sätze in `SPRUECHE` |
| `public/schiff.js` | Würfelt das Schiff aus |
| `public/basis.js` | Das eigene Schiff: Grundriss, Ausbaustufen, Kosten, Startloot |
| `public/faehigkeiten.js` | Die 15 Fähigkeiten: Texte und Reihenfolge je Klasse |
| `ablage.js` | Speichert `kampagne.json` sicher, aus QuizAbend übernommen (Test: `node code-pruefung/ablage.js`) |
| `public/ausruestung.js` | Tabelle der Gegenstände: Wirkung, Klassen, Symbole |
| `public/tv.js`, `public/handy.js` | Bild und Ton je Gerät, `public/stil.css` für beide |
| `public/karte3d.js` | Das Schiff in 3D: Kamera, Licht, Dunst, Filmlook |
| `public/figur3d.js` | Bewegt Marines und Alien über ihr Skelett |
| `public/three.min.js` | 3D-Bibliothek Three.js, dieselbe wie in Party |
| `werkstatt/` | Baut die Modelle in Blender, siehe [werkstatt/LIESMICH.md](../werkstatt/LIESMICH.md) |
| `server.js` | Verteilt den Stand per SSE, nimmt Befehle an, Port 3200 (`PORT` ändert ihn) |
| `code-pruefung/partien.js` | Spielt 400 Partien ohne Bildschirm durch, jede Mission rund 65 Mal |
