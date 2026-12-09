import crypto from 'node:crypto';

const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'dhg_admin_session';

const getSessionSecret = (): string =>
  process.env.SESSION_SECRET || FALLBACK_SESSION_SECRET;

const verifyTokenValue = (
  token: string | undefined
): { email: string; role: string } | null => {
  if (!token) return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || parsed.role !== 'admin' || typeof parsed.sub !== 'string') return null;
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { email: parsed.sub, role: parsed.role };
  } catch {
    return null;
  }
};

const parseCookieValue = (cookieHeader: string | undefined, name: string): string | undefined => {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    if (pair.slice(0, eqIdx).trim() === name) {
      const val = pair.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return undefined;
};

export default function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  const authHeader = req.headers?.authorization;
  const bearerToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : undefined;
  const cookieHeader = Array.isArray(req.headers?.cookie)
    ? req.headers.cookie.join('; ')
    : req.headers?.cookie;
  const cookieToken = parseCookieValue(cookieHeader, COOKIE_NAME);

  const session = verifyTokenValue(bearerToken) || verifyTokenValue(cookieToken);
  if (!session) {
    res.status(200).json({ authenticated: false });
    return;
  }

  res.status(200).json({
    authenticated: true,
    email: session.email,
    role: 'proviseur',
  });
}
