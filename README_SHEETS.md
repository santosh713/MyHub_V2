# Hours Tracker → Google Sheets (Vercel)

## Deploy steps
1. **Share your Google Sheet** (tab `Shifts`) with your service account email as *Editor*.
2. In **Vercel → Project → Settings → Environment Variables**, add:

   - `SHEET_ID` = your Google Sheet ID

   - `GOOGLE_SERVICE_ACCOUNT` = full JSON (single line). Replace `\n` with real newlines or keep as `\n`.

3. Push this project to a Git repo and import into Vercel. Vercel will install `googleapis` and deploy.

4. On the Hours Tracker page, use **Save to Sheets** to upload all shifts to your sheet.

5. **Load from Sheets** fetches a read-only snapshot (check the console).

## Local dev
```
npm install
vercel dev
```
