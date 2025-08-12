import { google } from 'googleapis';
export const config = { runtime: 'nodejs20.x' };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method not allowed');
  try {
    const { shifts = [] } = req.body || {};
    if (!Array.isArray(shifts)) return res.status(400).json({ error: 'Invalid shifts payload' });

    const serviceJSON = process.env.GOOGLE_SERVICE_ACCOUNT;
    const sheetId = process.env.SHEET_ID;
    if (!serviceJSON || !sheetId) return res.status(500).json({ error: 'Missing env vars' });

    const creds = JSON.parse(serviceJSON);
    const auth = new google.auth.JWT(
      creds.client_email,
      null,
      (creds.private_key || '').replace(/\\n/g, '\n'),
      ['https://www.googleapis.com/auth/spreadsheets']
    );
    const sheets = google.sheets({ version: 'v4', auth });

    // Prepare header + rows
    const header = [['Date','Start','End','Break(min)','Duration(min)','Note','Id']];
    const rows = shifts.map((s) => {
      const toLocal = (x) => x ? new Date(x) : null;
      const start = toLocal(s.start);
      const end = toLocal(s.end);
      const breaksMin = (s.breaks || []).reduce((acc, b) => {
        const bs = toLocal(b.start), be = toLocal(b.end);
        return acc + (bs && be ? (be - bs) / 60000 : 0);
      }, 0);
      const durationMin = (() => {
        if (!start) return 0;
        const effectiveEnd = end || new Date();
        const totalMs = effectiveEnd - start;
        return Math.max(0, Math.round(totalMs/60000 - breaksMin));
      })();
      const fmtTime = (d) => d ? d.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : '';
      const fmtDate = (d) => d ? d.toLocaleDateString() : '';
      return [
        fmtDate(start),
        fmtTime(start),
        fmtTime(end),
        Math.round(breaksMin).toString(),
        Math.round(durationMin).toString(),
        s.note || '',
        s.id || ''
      ];
    });

    // Ensure Shifts tab exists; clear then write
    await sheets.spreadsheets.values.clear({ spreadsheetId: sheetId, range: 'Shifts!A:Z' });
    await sheets.spreadsheets.values.update({
      spreadsheetId: sheetId,
      range: 'Shifts!A1:G1',
      valueInputOption: 'RAW',
      requestBody: { values: header }
    });
    if (rows.length) {
      await sheets.spreadsheets.values.append({
        spreadsheetId: sheetId,
        range: 'Shifts!A2',
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: { values: rows }
      });
    }

    res.status(200).json({ ok: true, count: rows.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Sheets save failed' });
  }
}
