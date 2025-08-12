import { google } from 'googleapis';
export const config = { runtime: 'nodejs20.x' };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method not allowed');
  
  const { accessToken, shiftData } = req.body;

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({ access_token: accessToken });

  const drive = google.drive({ version: 'v3', auth: oauth2Client });
  const fileMetadata = { name: 'hours-tracker-data.json' };
  const media = {
    mimeType: 'application/json',
    body: JSON.stringify(shiftData),
  };

  const file = await drive.files.create({
    resource: fileMetadata,
    media,
    fields: 'id',
  });

  res.status(200).json({ fileId: file.data.id });
}

