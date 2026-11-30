# End-to-end check in demo mode (task 6.1)

2026-11-30, production build (`npm run build`, `vite preview`, so the CSP was active), Chrome, Claude Code with Claude in Chrome. UI language: German.

| Step | Result |
| --- | --- |
| Open the demo, setting not touched | `window.workaddict` is `undefined` |
| Settings → KI-Assistenten → turn on "KI-Agenten in diesem Browser Workaddict nutzen lassen" (one click in the UI) | The header shows "Beta: KI-Tools an", "Prompt für Claude kopieren" appears, the notice "KI-Agenten in diesem Browser können Workaddict jetzt nutzen" shows, and `window.workaddict` is an object |
| From here on the agent only calls `window.workaddict` through the JavaScript tool, with no clicks | |
| `describe()`, `whoami`, `list_projects`, `get_timer` | 8 tools, version `1-beta`, role leader, zone Europe/Vienna, 3 demo projects, no timer |
| `add_entries` 06:00–07:30 on Website | Saved. Notice: "Claude in Chrome hat 1 Eintrag angelegt". The entry shows in the list without a reload |
| `add_entries` 06:30–07:00 (overlapping) | Nothing saved, 1 conflict. Notice: "… nichts wurde gespeichert" |
| `add_entries` with `entries: []` | Rejected with "arguments.entries needs at least 1 item(s)" |
| `start_timer` "Review" on Website | Timer runs in the timer bar and header. Notice: "Claude in Chrome hat deinen Timer gestartet" |
| `stop_timer` | Saved as an entry and shown in the list. The header timer is gone |
| Hidden discovery note | Present while the setting is on |
| Console | No CSP violations (only Chrome extension messaging noise) |

Not covered here: commit messages in a real data repository (task 6.2). In tests, `(via <client>)` is asserted against the memory store (`src/storage/aiMarking.test.ts`, `src/ai/dispatch.test.ts`).
