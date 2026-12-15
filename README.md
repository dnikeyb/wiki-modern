# Wiki Modern

Wiki Modern stellt Wikipedia-Artikel in Firefox ab Version 142 als zentrierte Leseseite dar. Das Inhaltsverzeichnis markiert den aktuellen Abschnitt. In schmalen Fenstern und im Fokusmodus erreichst du es über das Listensymbol in der Kopfzeile.

**[Version 1.2.0 als ZIP](dist/wiki_modern-1.2.0.zip)** · [Bei Mozilla veröffentlichen](docs/MOZILLA.md) · [Testbericht](docs/TESTBERICHT.md)

![Sonnensystem in der hellen Ansicht von Wiki Modern](docs/screenshots/desktop-light.png)

## Ausprobieren

1. Lade die ZIP über den Link oben herunter. Öffne in Firefox `about:debugging#/runtime/this-firefox`.
2. Klicke auf **Temporäres Add-on laden** und wähle die ZIP oder die lokale Datei [extension/manifest.json](extension/manifest.json).
3. Öffne einen [Wikipedia-Artikel](https://de.wikipedia.org/wiki/Sonnensystem). Lade schon geöffnete Artikel einmal neu.

Die unsignierte Testinstallation bleibt bis zum nächsten Firefox-Neustart aktiv.

## Lesen und anpassen

- **Darstellung** oder **Alt + Umschalt + M** öffnet die Leseeinstellungen. Dort findest du Schrift, Größe, Spaltenbreite und Fokusmodus. Die Spalte bleibt auch mit sichtbarer Seitenleiste zentriert.
- **Deutlich** unterstreicht Links und hebt sie farblich hervor. **Dezent** behält den bisherigen Stil bei.
- **Dunkel** verwendet neutrale Grautöne. **Wald** behält den grünen Dunkelmodus samt gespeicherter Auswahl bei. Daneben gibt es **Hell**, **Sepia** und **System**.
- Klicke auf ein verlinktes Artikelbild und dann auf ein Detail zum Vergrößern. **Esc** schließt die Ansicht. Über **Dateiseite & Lizenz** gelangst du zur Quelle. Kleine Symbole und anklickbare Bildkarten behalten ihre Funktion.
- Über **… → Originalansicht** wechselst du für die aktuelle Seite zurück. Der Schalter im Firefox-Menü der Erweiterung deaktiviert Wiki Modern für alle Artikel.

[Vorschau in Dunkel](docs/screenshots/desktop-dark.png) · [Wald](docs/screenshots/desktop-forest.png) · [Schmales Fenster](docs/screenshots/mobile.png) · [Einstellungen](docs/screenshots/desktop-settings.png) · [Bildansicht](docs/screenshots/image-viewer.png)

## Datenschutz und Kompatibilität

Wiki Modern speichert Einstellungen lokal in Firefox. Es gibt keine Analyse- oder Werbedienste. Suchanfragen gehen an Wikipedia und die Bildansicht lädt verfügbare Bildvarianten von Wikimedia oder Wikipedia. Der Lesefortschritt wird auf der geöffneten Seite berechnet.

Die Erweiterung läuft in Artikelansichten mit Vector 2022, Vector, Monobook und Minerva. Bearbeitungsseiten, Versionsvergleiche und Diskussionen behalten die Wikipedia-Oberfläche. Die Bedienoberfläche ist auf deutschsprachigen Artikeln Deutsch, sonst Englisch. Wikipedia-Vorlagen können eigene Farben oder feste Breiten vorgeben.

## Entwicklung

Benötigt werden Node.js und npm. Der Ordner [extension](extension/) enthält alle ausgelieferten Dateien. Für die Entwicklung sind keine Zugangsdaten erforderlich.

```sh
npm ci
npx playwright install firefox
npm test
npm run lint
npm run build
```

`npm start` lädt den Quellordner in einem temporären Firefox-Profil. Der Build verpackt die Dateien unverändert in `dist/`. Für die Prüfung mit installiertem Firefox nach dem Build `npm run test:firefox` ausführen. Dafür werden Internetzugriff und [geckodriver](https://github.com/mozilla/geckodriver/releases) benötigt. Den Pfad über `GECKODRIVER_PATH` setzen, bei Bedarf auch `FIREFOX_BINARY`. Der Test aktualisiert Bericht und Screenshots unter `docs/`.

Der Code steht unter der [MIT-Lizenz](LICENSE). Für [Wikipedia-Inhalte und Bilder](docs/screenshots/README.md) gelten die jeweiligen Lizenzen. Wiki Modern ist ein unabhängiges Projekt.
