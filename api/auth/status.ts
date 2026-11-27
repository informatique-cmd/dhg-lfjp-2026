export default function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const adminEmail = (process.env.ADMIN_EMAIL || 'proviseur@lfjpsaly.org').trim().toLowerCase();
  const configured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0);
  const githubConfigured = Boolean(
    process.env.GITHUB_TOKEN && (process.env.GITHUB_REPO || 'informatique-cmd/dhg-lfjp-2026')
  );

  res.status(200).json({
    configured,
    hasClaimedPassword: false,
    adminEmail,
    githubConfigured,
  });
}
