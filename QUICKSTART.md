# My Hub — Vercel Ready

## Deploy
1) Push this folder to GitHub (no secrets committed).
2) Import to Vercel.
3) In Vercel → Project → Settings → Environment Variables, add:
   - SHEET_ID (from your Google Sheet)
   - GOOGLE_SERVICE_ACCOUNT (paste full JSON)
   - (Optional) GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REDIRECT_URI for /api/google-auth
4) Redeploy.

## Sheets setup
- Share your Google Sheet with the service account email as **Editor**:
  `hours-tracker@my-hub-468806.iam.gserviceaccount.com`
- Ensure a tab named **Shifts** exists (A:D).

## Endpoints
- GET /api/sheets_load
- POST /api/sheets_save  body: {"rows":[["ISO-start","ISO-end",breakMinutes,"note"]]}

