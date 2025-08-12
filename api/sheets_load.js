import { google } from 'googleapis';
export const config = { runtime: 'nodejs20.x' };

export default async function handler(req, res) {
  try {
    const serviceJSON = process.env.GOOGLE_SERVICE_ACCOUNT;
    const sheetId = process.env.SHEET_ID;
    if (!serviceJSON || !sheetId) return res.status(500).json({ error: 'Missing env vars' });

    const creds = JSON.parse(serviceJSON);
    const auth = new google.auth.JWT(
      creds.client_email,
      null,
      (creds.private_key || '').replace(/\\n/g, '\n'),
      ['https://www.googleapis.com/auth/spreadsheets.readonly']
    );
    const sheets = google.sheets({ version: 'v4', auth });

    const resp = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: 'Shifts!A1:G100000'
    });

    const values = resp.data.values || [];
    const header = values[0] || [];
    const rows = values.slice(1);
    const idx = (name) => header.indexOf(name);

    const out = rows.map(r => ({
      date: r[idx('Date')] || '',
      startText: r[idx('Start')] || '',
      endText: r[idx('End')] || '',
      breakMin: Number(r[idx('Break(min)')] || 0),
      durationMin: Number(r[idx('Duration(min)')] || 0),
      note: r[idx('Note')] || '',
      id: r[idx('Id')] || ''
    }));

    res.status(200).json({ rows: out });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Sheets load failed' });
  }
}
