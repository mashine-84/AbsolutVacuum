# Absolut Vacuum – Hinweise für Claude

Kooperativer Dungeon-Crawler fürs Wohnzimmer, 2–6 Spieler: Fernseher = Karte, Handys = Controller, echtes Glas = Lebensleiste. **Stand: Konzeptphase mit Mock** (`docs/MOCK.md`, Prüfung: `node code-pruefung/partien.js`). Spielregeln und Zahlen: `docs/KONZEPT.md` (vor jeder Änderung am Spiel lesen; ändert sich eine Regel, dort im selben PR nachziehen).

## Zusammenarbeit (wie bei QuizAbend)
- **Alles auf Deutsch**: Oberfläche, Kommentare, Commits, PR-Texte.
- **Jede Änderung als eigener PR.** Der Besitzer merged selbst. Ist ein PR noch offen, weitere Commits dorthin; ist er gemerged, neuen Branch von `origin/main` und neuen PR – nie auf einen gemergten Branch pushen.
- Bei Design-Fragen erst einen Vorschlag zeigen, wenn darum gebeten wird („zeig es mir erst“).
- Der Besitzer arbeitet lieber ohne SSH: Was am Pi passieren muss, soll automatisch laufen. SSH-Befehle nur vorschlagen, wenn es anders nicht geht, dann fertig zum Einfügen.
- Was nicht sofort geht, wird ein **Issue**, nicht nur im Chat erwähnen.
- Neue technische Notizen nach `docs/`; hier stehen nur Regeln, die für jede Änderung gelten.
- Ehrlich berichten, was getestet wurde – was nur am Pi, Fernseher oder Handy prüfbar ist, so benennen.

## Entscheidungen zum Spiel (mit dem Besitzer abgestimmt – nicht ohne Rückfrage ändern)
- **Getränke als Lebenspunkte** sind die Kernmechanik.
- **Kooperativ:** alle gemeinsam gegen **ein** Alien und das kaputte Schiff.
- **Ton:** gruselig, nimmt sich selbst nicht ernst, humorvoll, aber **nie peinlich lustig**. Regeln und Beispiele in `docs/KONZEPT.md` unter „Ton“. Kurz: Das Alien ist nie der Witz; der Humor kommt vom höflichen Bordcomputer; keine Saufsprüche, Memes oder Ausrufezeichen.
- **Namen:** Jede Figur hat einen festen Nachnamen nach einer bekannten Spirituosenmarke, **ganz leicht verfremdet**, nie der echte Markenname (`ROLLEN` in `public/spiel.js`), Spieler wählen nur den Rufnamen. Im Spiel nie kommentieren.
- **Captain ist ein Amt, keine Klasse:** Einer aus dem Trupp hat es zusätzlich zu seiner Klasse. **Der Captain wählt die Mission allein**, die Stimmen der anderen sind nur ein Rat.
- **Ausrüstung ist klassenabhängig** (`public/ausruestung.js`): ohne Malus, mit Malus oder gar nicht. Man findet sie auf dem Schiff, und sie ist an der Figur zu sehen.
- **Die Lobby ist das eigene Bergungsschiff** (`public/basis.js`) und der Fortschritt über mehrere Abende. Er gehört **dem Trupp**, nicht einzelnen Spielern; jeder profitiert über besseren Startloot vor der Mission. **Trinken bringt nie Fortschritt.**
- **Für Erwachsene.** Trinkmenge je Person bleibt gedeckelt, Alkoholfrei und „Abgießen“ gehen jederzeit und ohne Nachteil.

## Technik (geplant)
- Node.js ohne Abhängigkeiten, SSE zu Fernseher und Handys, wie in [QuizAbend](https://github.com/mashine-84/QuizAbend). Bewährte Teile von dort übernehmen statt neu schreiben: Beitritt per QR, Wiederverbinden, `ablage.js`, `fehlerlog.js`, `hue.js`.
- Der Server ist die Wahrheit für den Spielstand. Geheimes (Scanner, Türcodes) geht nur an das jeweilige Handy, nie an alle.
- **Eigener Port 3200:** QuizAbend nutzt 3000, Party 3100.
- **Fernsehbild in 3D wie in [Party](https://github.com/mashine-84/Party):** gleiche Perspektive (schräg von vorn oben, folgt den Figuren) und Modelle aus Blender per Skript (`werkstatt/LIESMICH.md`). **Der Stil ist realistisch und düster wie alter Sci-Fi-Horror, kein Spielzeuglook** (ausdrücklicher Wunsch). Braucht Laptop oder Mini-PC.
- **Raspberry Pi 3B mit 720p** nur mit der gezeichneten Karte (`/tv?flach=1`), sie muss weiter funktionieren: nur `transform` und `opacity` animieren, feste helle Flächen vermeiden (OLED), ein einziger AudioContext.
- **iPhones können im Browser nicht vibrieren:** Jede Rückmeldung braucht auch Bild oder Ton.
- Laufzeitdateien und Zugangsdaten (`hue.json`, `kampagne.json` usw.) nie committen. Das Repo ist öffentlich.
