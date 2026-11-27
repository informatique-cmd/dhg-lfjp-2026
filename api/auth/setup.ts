import { setupFirstAdminPassword } from '../../server/authCore.ts';

export default function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const email = typeof req.body?.email === 'string' ? req.body.email : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const result = setupFirstAdminPassword(email, password);
  if ('error' in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.status(200).json({ token: result.token, email: result.email });
}
