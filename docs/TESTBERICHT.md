# Testbericht für Wiki Modern 1.2.0

| Prüfung | Ergebnis |
| --- | --- |
| Logik und Einstellungen mit Node.js | 6 von 6 bestanden |
| Bedienung und Layout in Playwright mit Firefox | 40 von 40 bestanden |
| Lokaler Mozilla-Validator `web-ext lint` | 0 Fehler, 0 Warnungen, 0 Hinweise |
| Gepackte Erweiterung in Firefox 162.0 für Desktop | 11 von 11 Prüfungen bestanden |

## Was wurde geprüft?

Die lokalen Tests verwenden reproduzierbare Beispielartikel. Sie prüfen unter anderem Linkkontrast und Unterstreichung, die gespeicherte grüne Farbwahl, zentrierte Spalten mit und ohne Fokusmodus, Tastaturbedienung, schmale und niedrige Fenster, die Bildansicht, Fehler beim Speichern und die Rückkehr zur Originalansicht.

Der [Firefox-Test](../scripts/firefox-smoke.cjs) installiert die [ZIP](../dist/wiki_modern-1.2.0.zip) vorübergehend in einem neuen Profil. Auf echten Artikeln prüft er die Position der Lesespalte, erreichbare Navigation und horizontale Überläufe. Er kontrolliert außerdem, ob die Einstellungen einen Neuladevorgang überstehen und sich ein geladenes Bild vergrößern lässt.

- [Deutsch mit Vector 2022](screenshots/desktop-light.png), klassischem Vector, Monobook und [Minerva](screenshots/minerva.png)
- [Englisch mit Infobox](screenshots/english.png) und [Arabisch mit Schreibrichtung von rechts nach links](screenshots/rtl.png)
- [Schmales Desktopfenster](screenshots/mobile.png) mit 500 Pixeln Breite. Kleinere Ansichten wurden in Playwright geprüft.

Der [maschinelle Bericht](firefox-smoke-report.json) enthält die getesteten URLs und Messwerte. Die [Anleitung im README](../README.md#entwicklung) beschreibt die Wiederholung der Tests. Nicht geprüft wurden Firefox für Android, jede einzelne Wikipedia-Vorlage und die Freigabe durch Mozilla.
