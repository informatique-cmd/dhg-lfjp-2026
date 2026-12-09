const COOKIE_NAME = 'dhg_admin_session';

const isSameOriginOrCustomHeader = (req: any): boolean => {
  const xRequestedWith = req?.headers?.['x-requested-with'];
  if (
    (typeof xRequestedWith === 'string' && xRequestedWith.toLowerCase() === 'xmlhttprequest') ||
    (Array.isArray(xRequestedWith) && xRequestedWith[0]?.toLowerCase() === 'xmlhttprequest')
  ) {
    return true;
  }
  const originHeader = req?.headers?.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  const hostHeader = req?.headers?.['x-forwarded-host'] || req?.headers?.host;
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
};

export default function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  if (!isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'Requête non autorisée.' });
    return;
  }

  const fwdProto = req?.headers?.['x-forwarded-proto'];
  const protoStr = Array.isArray(fwdProto) ? fwdProto[0] : fwdProto;
  const isSecure =
    Boolean(req?.secure) ||
    (typeof protoStr === 'string' && protoStr.split(',')[0].trim() === 'https') ||
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'production';

  const base = `${COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`;
  const cookie = isSecure ? `${base}; Secure; SameSite=None; Partitioned` : `${base}; SameSite=Lax`;
  res.setHeader('Set-Cookie', cookie);
  res.status(200).json({ ok: true });
}
