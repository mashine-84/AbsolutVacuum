# Der Mock: ein Deck zum Ausprobieren

Er soll zeigen, wie sich das Spiel auf Fernseher und Handy anfühlt. Er ist kein fertiges Spiel.

## Starten
1. [Node.js](https://nodejs.org) installieren und dieses Repo herunterladen.
2. `start-windows.bat` (Windows) oder `start-mac.command` (Mac) starten, sonst im Ordner `node server.js`.
3. Am Fernseher `http://localhost:3100/tv` öffnen, einmal auf „Ton einschalten“ klicken.
4. QR-Code mit den Handys im selben WLAN scannen.

Ohne Handys: `http://localhost:3100/demo` zeigt Fernseher und ein Handy auf einer Seite.

## Was drin ist
- 1 bis 4 Spieler, Bots füllen auf Wunsch auf drei Marines auf
- Ein festes Deck mit 11 Räumen. Auftrag: Kern aus der Kernkammer holen und zum Aufzug bringen
- Glas am Handy, Leck, Nachschenken, Fass, Hülle, K.o. und Rettung
- Lärm, das Alien, Prost-Angriff, Überladen, die geheime Warnung am Handy
- Drei Defekte: Hüllenriss, Rohrbruch, Stromausfall
- Bordcomputer als Text, Geräusche aus dem Browser

## Was noch fehlt
Captain und Späher, Fähigkeiten, Ausrüstung, Feuer, Schwerkraft aus, zufällige Decks, die Deck-Stufen, der Endkampf, „Abgießen“, „Nachmessen“, Philips Hue, Wiederaufnahme nach einem Neustart.

Das Alien hat die Werte von Deck 2 (2 Schaden, 2 Räume pro Runde), damit an einem einzigen Deck etwas passiert.

## Aufbau
| Datei | Aufgabe |
| --- | --- |
| `public/spiel.js` | Alle Regeln, ohne Netzwerk und Bildschirm. Zahlen in `WERTE`, Sätze in `SPRUECHE` |
| `public/tv.js`, `public/handy.js` | Bild und Ton je Gerät, `public/stil.css` für beide |
| `server.js` | Verteilt den Stand per SSE, nimmt Befehle an, Port 3100 (`PORT` ändert ihn) |
| `code-pruefung/partien.js` | Spielt 400 Partien ohne Bildschirm durch |
