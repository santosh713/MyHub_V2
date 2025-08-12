# Multi-Feature Site (Vercel-ready, static)

## Structure
- `index.html`, `style.css`, `script.js` — global files at project root
- `features/hours-tracker.html` — Hours Tracker page (Hours Tracker)
- `styles/hours-tracker.css` — Hours Tracker stylesheet
- `scripts/hours-tracker.js` — Hours Tracker script
- `sw.js` — service worker for offline use

## Google Drive Sync (optional)
Edit `script.js` and set `window.APP_SCRIPT_URL` to your Apps Script web app URL.

## Deploy
Upload these files to a Git repo and import into Vercel as a static site.
