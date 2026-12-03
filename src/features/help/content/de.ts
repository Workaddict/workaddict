import type { HelpContent } from './types'

const de: HelpContent = {
  tracking: {
    summary:
      'Starte einen Timer, während du arbeitest, oder trage eine Zeit nachträglich ein. Jeder Eintrag kann ein Projekt, Labels und einen Issue-Link haben.',
    sections: [
      {
        heading: 'Timer',
        blocks: [
          'Gib ein, woran du arbeitest, wähle bei Bedarf Projekt und Labels und klicke auf Starten. Der Timer läuft weiter, wenn du die Seite schließt, und erscheint auf jedem Gerät, auf dem du angemeldet bist.',
          'Mit Stoppen wird die Zeit als Eintrag gespeichert. Solange ein Timer läuft, zeigt die Kopfzeile auf jeder Seite die Zeit und einen Stopp-Button.',
        ],
      },
      {
        heading: 'Manuelle Einträge',
        blocks: [
          'Schalte die Timer-Leiste auf „Manuell“, um eine Zeit nachträglich einzutragen: Datum, Beginn und Ende oder Beginn und Dauer. Ein Eintrag darf über Mitternacht gehen.',
          {
            note: 'Bearbeiter und die Teamleitung können auch für ein anderes Mitglied eintragen.',
          },
        ],
      },
      {
        heading: 'Einträge ändern',
        blocks: [
          'Klicke in der Liste auf Beschreibung, Projekt, Labels oder Zeiten eines Eintrags, um sie direkt dort zu ändern. Enter speichert, Esc verwirft.',
          'Mit „Ich“ und „Alle“ über der Liste wechselst du zwischen deinen Einträgen und denen des ganzen Teams.',
        ],
      },
      {
        heading: 'Timer stoppen, wenn ich die Seite schließe',
        blocks: [
          'In den Einstellungen legst du fest, ob die App beim nächsten Öffnen fragt, den Timer zu dem Zeitpunkt zu stoppen, als du gegangen bist. Bis dahin zeigen andere Geräte ihn weiter als laufend.',
        ],
      },
    ],
    related: ['work-groups', 'issue-links', 'time-zone'],
    keywords: [
      'timer',
      'starten',
      'stoppen',
      'manuell',
      'eintrag',
      'bearbeiten',
      'dauer',
      'über nacht',
      'zeiterfassung',
    ],
  },
  token: {
    summary:
      'Deine Daten liegen in einem privaten GitHub-Repository. Du meldest dich mit GitHub an, und die App liest und schreibt das Repository direkt aus deinem Browser.',
    sections: [
      {
        heading: 'Das Daten-Repository',
        blocks: [
          'Alle Einträge, Projekte, Labels und laufenden Timer sind JSON-Dateien in einem privaten Repository, das du verwaltest, zum Beispiel my-team/time-data.',
          'Jede Änderung ist ein Commit mit lesbarer Nachricht. So ist das Repository auch ein Verlauf, den du ansehen und rückgängig machen kannst.',
          'Jedes Mitglied schreibt nur die eigenen Eintrags- und Timer-Dateien, damit sich niemand gegenseitig überschreibt.',
        ],
      },
      {
        heading: 'Mit GitHub anmelden',
        blocks: [
          'Klicke auf „Mit GitHub anmelden“, erlaube die Workaddict-App auf GitHub und wähle dein Daten-Repository aus der Liste. Du erstellst kein Token.',
          'Die App erreicht nur Repositories, für die ein Owner die Workaddict-App installiert hat und auf die du Zugriff hast. Fehlt dein Repository in der Liste, muss ein Owner die App dafür installieren; die App gibt dir eine fertige Nachricht.',
          {
            note: 'Die Anmeldung läuft nicht ab. Um sie überall zu beenden, widerrufe die Workaddict-App unter GitHub → Settings → Applications. Die Einstellungen in Workaddict verlinken dorthin.',
          },
        ],
      },
      {
        heading: 'Stattdessen ein Token (für Fortgeschrittene)',
        blocks: [
          'Du kannst dich weiterhin mit einem Personal Access Token anmelden: „Stattdessen mit einem Token anmelden“. Ein Token ist wie ein Passwort für einen bestimmten Zweck. Du erstellst es auf GitHub, und die App sendet es nur an api.github.com.',
          'Verwende ein Fine-grained Token, das nur auf das Daten-Repository zugreift, mit der Berechtigung „Contents: Read and write“. Dann kann das Token sonst nichts anfassen.',
          {
            note: 'Behandle das Token wie ein Passwort: nicht weitergeben und nicht auf fremden Computern einfügen.',
          },
        ],
      },
      {
        heading: 'Zum ersten Mal einrichten',
        blocks: [
          'Hat dein Team noch kein Daten-Repository, führt dich der Einrichtungsassistent Schritt für Schritt durch: Organisation, Repository, Installation der Workaddict-App und Einladungen.',
          { link: '/setup', label: 'Einrichtung starten' },
        ],
      },
    ],
    related: ['workspaces', 'roles'],
    keywords: [
      'github',
      'mit github anmelden',
      'github app',
      'installieren',
      'pat',
      'personal access token',
      'repository',
      'anmelden',
      'login',
      'fine-grained',
      'klassisch',
      'einrichten',
      'repo',
    ],
  },
  workspaces: {
    summary:
      'Ein Arbeitsbereich ist ein Daten-Repository, das mit deiner Anmeldung auf diesem Gerät gespeichert ist. Mit mehreren Arbeitsbereichen wechselst du mit einem Klick zwischen Teams.',
    sections: [
      {
        heading: 'Arbeitsbereich speichern',
        blocks: [
          'Melde dich auf der Anmeldeseite an („Anmelden“ oben auf der Startseite). Mit „Auf diesem Gerät angemeldet bleiben“ wird deine Anmeldung verschlüsselt in diesem Browser gespeichert, und die App öffnet deinen Arbeitsbereich beim nächsten Mal ohne Nachfrage.',
          'Ohne diese Option bist du nur in diesem Tab angemeldet und meldest dich beim nächsten Mal neu an.',
          {
            note: 'Wer dasselbe Browserprofil nutzt, kann deine gespeicherten Arbeitsbereiche öffnen. Auf einem gemeinsam genutzten Computer lass „Angemeldet bleiben“ aus oder setze ein Passwort.',
          },
        ],
      },
      {
        heading: 'Optionales Passwort',
        blocks: [
          'Einstellungen → Arbeitsbereiche → „Mit Passwort sperren“ lässt die App bei jedem Besuch nach einem Passwort fragen. Das ist für Computer gedacht, die auch andere nutzen.',
          {
            note: 'Das Passwort lässt sich nicht wiederherstellen. Wenn du es vergisst, setzt du die Arbeitsbereiche auf diesem Gerät zurück und meldest dich neu an. Auf GitHub ändert sich nichts.',
          },
          'An derselben Stelle kannst du das Passwort ändern oder entfernen. „Sperren“ im Avatar-Menü (nur mit Passwort) schließt die Arbeitsbereiche in allen offenen Tabs.',
        ],
      },
      {
        heading: 'Wechseln und hinzufügen',
        blocks: [
          'Der Name des geöffneten Arbeitsbereichs steht in der oberen Leiste. Klicke darauf, um zu wechseln, oder wähle „Arbeitsbereich hinzufügen“.',
          'Jeder Tab hat seinen eigenen Arbeitsbereich, so können zwei Tabs zwei Teams zeigen.',
        ],
      },
      {
        heading: 'Auf ein anderes Gerät umziehen',
        blocks: [
          'Einstellungen → Arbeitsbereiche → „Arbeitsbereiche exportieren“ fragt nach einem Datei-Passwort und lädt eine verschlüsselte Datei herunter. Importiere sie auf dem anderen Gerät mit diesem Datei-Passwort.',
        ],
      },
    ],
    related: ['token'],
    keywords: [
      'profil',
      'tresor',
      'passwort',
      'entsperren',
      'sperren',
      'wechseln',
      'exportieren',
      'importieren',
      'vergessen',
      'arbeitsbereich',
    ],
  },
  roles: {
    summary:
      'Jedes Mitglied hat eine Rolle: Mitarbeiter, Bearbeiter oder Teamleitung. Owner des Daten-Repositorys haben immer die Rolle Teamleitung.',
    sections: [
      {
        heading: 'Was jede Rolle darf',
        blocks: [
          {
            list: [
              'Mitarbeiter: erfasst die eigene Zeit und nutzt vorhandene Projekte und Labels.',
              'Bearbeiter: legt außerdem Projekte und Labels an und ändert sie, sieht „Team jetzt“ und bearbeitet, ergänzt und stoppt Zeiten anderer Mitglieder.',
              'Teamleitung: vergibt außerdem Rollen, legt die Team-Zeitzone fest, importiert aus Clockify und verschiebt oder ordnet Einträge neu zu.',
            ],
          },
          'Ein Mitglied ohne zugewiesene Rolle ist Mitarbeiter.',
        ],
      },
      {
        heading: 'Rollen vergeben',
        blocks: [
          'Owner vergeben Rollen unter Einstellungen → Team & Rollen. Jede Änderung wird als Commit gespeichert, der nennt, wer was geändert hat.',
        ],
      },
      {
        heading: 'Gut zu wissen',
        blocks: [
          {
            note: 'Rollen setzt nur die App durch. Wer Schreibzugriff auf das Repository hat, kann Dateien direkt auf GitHub ändern, aber jede Änderung bleibt im Commit-Verlauf sichtbar.',
          },
        ],
      },
    ],
    related: ['team-now', 'work-groups'],
    keywords: [
      'berechtigung',
      'rechte',
      'owner',
      'admin',
      'teamleitung',
      'bearbeiter',
      'mitarbeiter',
      'team',
    ],
  },
  'work-groups': {
    summary:
      'Projekte sagen, woran du arbeitest, Labels ergänzen Stichworte. Bearbeiter und die Teamleitung verwalten sie auf der Seite Projekte & Labels.',
    sections: [
      {
        heading: 'Projekte',
        blocks: [
          'Jeder Eintrag hat höchstens ein Projekt. Ein Projekt hat einen eindeutigen Namen und eine Farbe.',
          'Archiviere ein Projekt, das du nicht mehr nutzt: Alte Einträge behalten es, für neue wird es nicht mehr angeboten.',
          'Ein Projekt kann mit GitHub-Repositories und einem Project-Board verknüpft werden, damit Issue-Links kurz einzugeben sind.',
        ],
      },
      {
        heading: 'Labels',
        blocks: [
          'Ein Eintrag kann beliebig viele Labels haben, zum Beispiel „Meeting“ oder „Bugfix“. Die Statistik kann nach Label gruppieren.',
        ],
      },
      {
        heading: 'Löschen',
        blocks: [
          'Vor dem Löschen zeigt die App, wie viele Einträge das Projekt oder Label nutzen. Die Einträge bleiben erhalten, nur ohne den Verweis.',
        ],
      },
    ],
    related: ['issue-links', 'roles'],
    keywords: ['projekt', 'label', 'farbe', 'archivieren', 'kategorie', 'tag'],
  },
  'team-now': {
    summary:
      '„Team jetzt“ zeigt Bearbeitern und der Teamleitung, wer gerade erfasst und wie viel alle heute erfasst haben.',
    sections: [
      {
        heading: 'Was du siehst',
        blocks: [
          'Mitglieder mit laufendem Timer stehen oben, mit Beschreibung, Projekt, Labels und Laufzeit. Darunter die anderen mit ihrer Summe für heute und dem Ende ihres letzten Eintrags.',
          'Ein Timer, der länger als 10 Stunden oder seit vor Mitternacht läuft, wird als zu lang laufend markiert.',
        ],
      },
      {
        heading: 'Timer stoppen oder verwerfen',
        blocks: [
          'Stoppen speichert den Timer als Eintrag mit einer Endzeit, die du wählst. Verwerfen entfernt ihn ohne Eintrag. Das Mitglied erfährt, wer seinen Timer gestoppt hat.',
        ],
      },
      {
        heading: 'Block ausblenden',
        blocks: ['Du kannst „Team jetzt“ ausblenden; die Wahl wird in diesem Browser gespeichert.'],
      },
      {
        heading: 'Gut zu wissen',
        blocks: [
          {
            note: 'Nur die App blendet „Team jetzt“ für Mitarbeiter aus. Jedes Mitglied kann laufende Timer im Daten-Repository auf GitHub lesen.',
          },
        ],
      },
    ],
    related: ['roles', 'tracking'],
    keywords: ['live', 'läuft', 'wer', 'heute', 'stoppen', 'verwerfen', 'zu lange'],
  },
  'issue-links': {
    summary:
      'Verbinde einen Eintrag mit dem GitHub-Issue oder Pull Request, zu dem er gehört. Statistik und Exporte zeigen den Link.',
    sections: [
      {
        heading: 'Was du einfügen kannst',
        blocks: [
          {
            list: [
              'owner/repo#42',
              'Den Link eines Issues oder Pull Requests auf GitHub',
              'Den Link einer Karte auf einem GitHub-Projects-Board',
              '#42 oder 42, wenn das Projekt des Eintrags mit einem Repository verknüpft ist',
            ],
          },
          'Die App zeigt den Link als owner/repo#42 und öffnet ihn auf GitHub. Sie liest deine Issues nie über die API.',
        ],
      },
      {
        heading: 'Kurzform #42',
        blocks: [
          'Für #42 nutzt die App das erste verknüpfte Repository des Projekts. Ohne eines nutzt sie das Repository des letzten Issue-Links im Projekt.',
          'Mit name#42 wählst du ein anderes verknüpftes Repository über seinen Namen.',
        ],
      },
      {
        heading: 'Project-Boards',
        blocks: [
          'Ein Projekt kann ein GitHub-Projects-Board verknüpfen. Öffne eine Karte auf dem Board, kopiere die Adresse und füge sie ins Issue-Feld ein.',
        ],
      },
    ],
    related: ['work-groups', 'export'],
    keywords: [
      'issue',
      'pull request',
      'pr',
      'board',
      'karte',
      'github projects',
      'link',
      'repository',
    ],
  },
  'connect-ai': {
    summary:
      'Dein eigener KI-Assistent, etwa Claude Code, kann Projekte anlegen und Einträge für deinen Tag vorschlagen. Beta.',
    sections: [
      {
        heading: 'So funktioniert es',
        blocks: [
          {
            note: 'Noch nicht verfügbar: Das Paket workaddict-mcp ist noch nicht auf npm veröffentlicht. KI-Agenten im Browser gehen schon.',
          },
          'Der Assistent startet den Workaddict-MCP-Server auf deinem Rechner mit einem eigenen Token. Workaddict hat keinen Server und sieht keinen KI-Schlüssel.',
          'Vorgeschlagene Einträge werden erst gespeichert, wenn du sie bestätigst.',
        ],
      },
      {
        heading: 'Einrichten',
        blocks: [
          'Auf der Seite „KI verbinden“ stehen die Befehle für Claude Code und die Konfiguration für andere Assistenten zum Kopieren.',
          { link: '/connect-ai', label: 'KI verbinden öffnen' },
        ],
      },
      {
        heading: 'Datenschutz',
        blocks: [
          'Claude-Code-Verläufe werden nur auf deinem Rechner gelesen. Gespeichert wird nur die Beschreibung, die du bestätigst, und das ganze Team kann sie sehen.',
          'Der Assistent kann Daten lesen und hinzufügen, aber nichts löschen und keine Rollen ändern.',
        ],
      },
    ],
    related: ['browser-ai', 'token', 'tracking'],
    keywords: ['ki', 'ai', 'claude', 'mcp', 'assistent', 'cursor', 'plugin', 'automatisch'],
  },
  'browser-ai': {
    summary:
      'Ein KI-Agent, der deinen Browser steuert, zum Beispiel Claude Code mit Claude in Chrome, kann deine Zeit im offenen Workaddict-Tab eintragen, indem er Funktionen aufruft statt zu klicken. Beta.',
    sections: [
      {
        heading: 'So funktioniert es',
        blocks: [
          'Solange die Einstellung an ist, bietet die offene App Tools auf window.workaddict: Projekte, Labels, Einträge und deinen Timer lesen, Einträge anlegen und deinen Timer starten oder stoppen. Wo der Browser WebMCP unterstützt, werden dieselben Tools auch dort angemeldet.',
          'Der Agent nutzt deine aktuelle Anmeldung. Kein zusätzliches Token, kein MCP-Server, nichts zu installieren.',
        ],
      },
      {
        heading: 'Einschalten',
        blocks: [
          {
            steps: [
              'Einstellungen → KI-Assistenten: „KI-Agenten in diesem Browser Workaddict nutzen lassen“ einschalten.',
              'Auf „Prompt für Claude kopieren“ klicken, in Claude Code einfügen und deine Aufgabe ergänzen, z. B. „trag 9–12 auf Website ein“.',
              'Claude arbeitet in deinem offenen Workaddict-Tab. Neue Einträge erscheinen sofort mit einem Hinweis.',
            ],
          },
          { link: '/settings', label: 'Einstellungen öffnen' },
          'Die Einstellung gilt nur für diesen Browser. Solange sie an ist, zeigt die Kopfzeile „Beta: KI-Tools an“.',
        ],
      },
      {
        heading: 'Grenzen und Sicherheit',
        blocks: [
          'Die Tools können nichts löschen oder archivieren, keinen Timer verwerfen und keine Rollen oder Team-Einstellungen ändern. Überschneidende Einträge werden abgelehnt.',
          'Jede Änderung nennt den Agenten in der Commit-Nachricht, und KI-Einträge werden gekennzeichnet, wenn die Teamleitung das einschaltet.',
          {
            note: 'Solange es an ist, kann jeder KI-Agent und jede Erweiterung mit Zugriff auf diesen Tab deine Daten lesen und in deinem Namen Einträge anlegen. Schalte es aus, wenn du es nicht nutzt, und prüfe, was ein Agent vorschlägt, bevor er speichert.',
          },
          'Im Demo-Modus kannst du es ausprobieren, ohne echte Daten zu berühren.',
        ],
      },
    ],
    related: ['connect-ai', 'tracking'],
    keywords: [
      'ki',
      'ai',
      'claude',
      'chrome',
      'browser',
      'agent',
      'webmcp',
      'erweiterung',
      'automatisch',
    ],
  },
  export: {
    summary: 'Lade die Statistik als Bericht oder Tabelle herunter, oder alle Daten als Sicherung.',
    sections: [
      {
        heading: 'Berichte und Tabellen',
        blocks: [
          'Wähle auf der Statistikseite Zeitraum und Filter und öffne dann „Exportieren“:',
          {
            list: [
              'PDF-Bericht mit Summen, Diagrammen und Eintragsliste',
              'Excel (.xlsx) und OpenDocument (.ods) mit Tabellenblättern für Übersicht, Einträge, Projekte und Mitglieder',
              'CSV mit einer Zeile pro Eintrag',
            ],
          },
          'Exporte enthalten nur, was die aktuellen Filter zeigen.',
        ],
      },
      {
        heading: 'Sicherung',
        blocks: [
          'Einstellungen → Daten → „Sicherung herunterladen“ speichert alle Einträge aller Mitglieder, Projekte und Labels als eine JSON-Datei.',
          'Deine Daten sind außerdem im Daten-Repository und seinem Commit-Verlauf sicher.',
        ],
      },
    ],
    related: ['issue-links', 'clockify-import'],
    keywords: [
      'pdf',
      'excel',
      'xlsx',
      'ods',
      'csv',
      'herunterladen',
      'bericht',
      'sicherung',
      'backup',
      'json',
    ],
  },
  'clockify-import': {
    summary:
      'Die Teamleitung kann Projekte, Labels und Zeiteinträge in einem Schritt aus Clockify übernehmen.',
    sections: [
      {
        heading: 'Bevor du startest',
        blocks: [
          'Du brauchst einen Clockify-API-Schlüssel: Kontomenü (oben rechts) → Preferences → Advanced → Manage API keys → Generate. Der Schlüssel geht nur an Clockify und wird nicht gespeichert.',
          {
            note: 'Der Import ersetzt vorhandene Einträge, Projekte und Labels im Daten-Repository. Die App warnt dich und zeigt, wie viel ersetzt wird.',
          },
        ],
      },
      {
        heading: 'Die Schritte',
        blocks: [
          {
            steps: [
              'Einstellungen → Daten → Clockify-Import starten.',
              'Den Clockify-Workspace wählen.',
              'Jeden Clockify-Benutzer einem GitHub-Login zuordnen, als ehemaliges Mitglied behalten oder überspringen.',
              'Die Vorschau prüfen und bestätigen. Alles wird in einem Commit geschrieben.',
            ],
          },
          'Clockify-Tags werden zu Labels. Kunden, Aufgaben, Abrechenbarkeit und Stundensätze werden nicht übernommen.',
          { link: 'seo:import-from-clockify', label: 'Ausführliche Anleitung: Umzug von Clockify' },
        ],
      },
      {
        heading: 'Danach',
        blocks: [
          'Jemanden falsch zugeordnet? Einstellungen → Daten → „Einträge neu zuordnen“ überträgt alle Einträge eines Mitglieds auf ein anderes.',
        ],
      },
    ],
    related: ['export', 'roles'],
    keywords: ['clockify', 'import', 'umziehen', 'wechseln', 'api-schlüssel', 'übernehmen'],
  },
  'time-zone': {
    summary:
      'Zeiten und Tage werden in einer wirksamen Zeitzone angezeigt, damit das ganze Team dieselben Tage sieht.',
    sections: [
      {
        heading: 'Welche Zone gilt',
        blocks: [
          {
            steps: [
              'Deine Geräte-Einstellung, falls du in den Einstellungen eine gewählt hast',
              'Sonst die Team-Zeitzone, festgelegt von der Teamleitung',
              'Sonst die Zone, die dein Browser meldet',
            ],
          },
          'Die Einstellungen zeigen die wirksame Zone und woher sie kommt.',
        ],
      },
      {
        heading: 'Browser meldet UTC?',
        blocks: [
          'Manche Browser verbergen die echte Zeitzone und melden UTC. Dann wirken Zeiten verschoben. Bitte deine Teamleitung, die Team-Zeitzone festzulegen.',
          'Wurden Zeiten in der falschen Zone gespeichert, kann die Teamleitung sie unter Einstellungen → Daten → „Zeiten verschieben“ korrigieren.',
        ],
      },
    ],
    related: ['tracking'],
    keywords: ['zone', 'utc', 'zeitzone', 'verschieben', 'stunden falsch', 'uhrzeit'],
  },
}

export default de
