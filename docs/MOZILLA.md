# Wiki Modern bei Mozilla veröffentlichen

**Upload-Datei** · [wiki_modern-1.2.0.zip](../dist/wiki_modern-1.2.0.zip) (unsigniert). Verwende genau diese Datei aus `dist/`. Das GitHub-Archiv „Download ZIP“ enthält das gesamte Projekt und ist für die Einreichung ungeeignet.

1. Melde dich im [Mozilla Developer Hub](https://addons.mozilla.org/de/developers/) mit deinem Mozilla-Konto an. Wähle **Neues Add-on einreichen** und akzeptiere bei der ersten Einreichung die Entwicklervereinbarung.
2. Wähle **Auf dieser Website** (*On this site*) für einen öffentlichen Eintrag auf addons.mozilla.org. Mit *On your own* bekommst du eine Signatur für die eigene Verteilung ohne Store-Eintrag.
3. Lade die ZIP hoch, prüfe die Meldungen und wähle **Firefox für Desktop**. Bei der Frage nach zusätzlichem Quellcode kannst du für diese Version **Nein** wählen. Die ZIP enthält bereits lesbares JavaScript, CSS, HTML, SVG und das Manifest. Es gibt keine Minifizierung oder Kompilierung. Siehe [Mozillas Vorgaben zum Quellcode](https://extensionworkshop.com/documentation/publish/source-code-submission/).
4. Trage **Wiki Modern** als Namen ein und wähle die **MIT-Lizenz**. Ergänze Beschreibung, Kategorie und einen öffentlich erreichbaren Supportkontakt. Das private Repository ist für Store-Besucher nicht zugänglich. Prüfe für Screenshots die [Bildnachweise](screenshots/README.md).
5. Prüfe die Datenschutzangaben. Diese Version speichert Einstellungen lokal und verwendet keine Telemetrie. Das Manifest deklariert `required: ["none"]`. Die Suche öffnet Wikipedia, vergrößerte Bilder kommen von Wikipedia oder Wikimedia.
6. Klicke auf **Version einreichen**. Mozilla übernimmt die Signierung im [Veröffentlichungsprozess](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/). Prüfe den Status und mögliche Rückfragen im Developer Hub und per E-Mail. Ein erfolgreicher lokaler Test garantiert keine Freigabe.

**Vorschlag für die Kurzbeschreibung**

> Lies Wikipedia mit zentriertem Text, gut erkennbaren Links, Bildzoom und fünf Farbvarianten. Passe Schrift und Textbreite an deinen Bildschirm an.

Für Updates die Add-on-ID `wiki-modern@local.extension` beibehalten, die Version in Manifest und npm-Projekt erhöhen, neu testen und bauen. Lade die neue ZIP im vorhandenen Eintrag als **Neue Version** hoch.
