export default function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (process.env.ADMIN_PASSWORD) {
    res.status(409).json({ error: 'Le compte administrateur est déjà configuré.' });
    return;
  }

  res.status(403).json({
    error:
      "Sur Vercel, définissez ADMIN_PASSWORD et SESSION_SECRET dans Project Settings → Environment Variables puis redéployez.",
  });
}
