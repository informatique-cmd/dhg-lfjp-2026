import {
  commitDhgStateToGitHub,
  isValidDhgStatePayload,
  verifyBearerToken,
} from '../server/authCore.ts';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const session = verifyBearerToken(req.headers?.authorization);
  if (!session) {
    res.status(401).json({ error: 'Authentification administrateur requise.' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }

  if (!isValidDhgStatePayload(body)) {
    res.status(400).json({ error: 'Structure de données DHG invalide.' });
    return;
  }

  const gitHubResult = await commitDhgStateToGitHub(body);
  res.status(200).json({ ok: true, ...gitHubResult });
}
