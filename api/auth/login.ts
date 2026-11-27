import crypto from 'node:crypto';

const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const CONFIG_PASSWORD_SALT = crypto.randomBytes(16);

const getAdminEmail = (): string =>
  (process.env.ADMIN_EMAIL || 'proviseur@lfjpsaly.org').trim().toLowerCase();

const getSessionSecret = (): string =>
  process.env.SESSION_SECRET || FALLBACK_SESSION_SECRET;

const verifyConfiguredPassword = (password: string): boolean => {
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured) return false;
  const providedDerived = crypto.scryptSync(password, CONFIG_PASSWORD_SALT, 64);
  const expectedDerived = crypto.scryptSync(configured, CONFIG_PASSWORD_SALT, 64);
  return crypto.timingSafeEqual(providedDerived, expectedDerived);
};

const issueAdminToken = (email: string): string => {
  const payload = {
    sub: email,
    role: 'admin',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 8 * 60 * 60,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
};

export default function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }

  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!process.env.ADMIN_PASSWORD) {
    res.status(403).json({
      error: "ADMIN_PASSWORD n'est pas configuré dans les variables d'environnement Vercel.",
    });
    return;
  }

  if (email !== getAdminEmail() || !password || !verifyConfiguredPassword(password)) {
    res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
    return;
  }

  res.status(200).json({
    token: issueAdminToken(email),
    email,
  });
}
