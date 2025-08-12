import { google } from 'googleapis';
export const config = { runtime: 'nodejs20.x' };

export default async function handler(req, res) {
  const { code } = req.query;
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );

  if (!code) {
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: ['https://www.googleapis.com/auth/drive.file'],
    });
    res.redirect(authUrl);
  } else {
    const { tokens } = await oauth2Client.getToken(code);
    res.status(200).json(tokens);
  }
}

