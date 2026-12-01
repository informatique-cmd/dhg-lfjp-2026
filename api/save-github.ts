import crypto from 'node:crypto';

const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const REPO_PATTERN = /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/;
const BRANCH_PATTERN = /^[a-zA-Z0-9._/-]+$/;

const getSessionSecret = (): string =>
  process.env.SESSION_SECRET || FALLBACK_SESSION_SECRET;

const verifyBearerToken = (
  authHeader: string | undefined
): { email: string; role: string } | null => {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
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

const isValidDhgStatePayload = (body: unknown): boolean => {
  if (!body || typeof body !== 'object') return false;
  const obj = body as Record<string, unknown>;
  return (
    Array.isArray(obj.disciplines) &&
    Array.isArray(obj.matieres) &&
    Array.isArray(obj.classes) &&
    typeof obj.ventilationData === 'object' &&
    obj.ventilationData !== null &&
    Array.isArray(obj.teachers) &&
    typeof obj.assignments === 'object' &&
    obj.assignments !== null &&
    typeof obj.trmdRemarks === 'object' &&
    obj.trmdRemarks !== null
  );
};

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const session = verifyBearerToken(req.headers?.authorization);
  if (!session) {
    res.status(401).json({
      error:
        'Session administrateur invalide ou expirée. Vérifiez que SESSION_SECRET est bien configuré sur Vercel.',
    });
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

  const token = process.env.GITHUB_TOKEN;
  const repo = (process.env.GITHUB_REPO || 'informatique-cmd/dhg-lfjp-2026').trim();
  const branch = (process.env.GITHUB_BRANCH || 'main').trim();

  if (!token) {
    res.status(200).json({
      ok: true,
      savedToGitHub: false,
      reason: 'unconfigured',
      message:
        'Sauvegardé localement. Ajoutez GITHUB_TOKEN dans les variables serveur pour activer le push automatique vers GitHub et le redéploiement Vercel.',
    });
    return;
  }

  if (!REPO_PATTERN.test(repo) || !BRANCH_PATTERN.test(branch) || branch.includes('..')) {
    res.status(200).json({
      ok: true,
      savedToGitHub: false,
      reason: 'error',
      message: 'Configuration GITHUB_REPO ou GITHUB_BRANCH invalide.',
    });
    return;
  }

  const filePath = 'public/dhg-state.json';
  const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'dhg-lfjp-2026-server',
    'X-GitHub-Api-Version': '2022-11-28',
    'Cache-Control': 'no-cache',
  };

  try {
    let existingSha: string | undefined;
    const getRes = await fetch(
      `${apiUrl}?ref=${encodeURIComponent(branch)}&t=${Date.now()}`,
      {
        method: 'GET',
        headers,
        cache: 'no-store',
      }
    );

    if (getRes.ok) {
      const existingData = (await getRes.json()) as { sha?: string };
      existingSha = existingData.sha;
    } else if (getRes.status !== 404) {
      const getErr = (await getRes.json().catch(() => ({}))) as { message?: string };
      res.status(502).json({
        ok: false,
        savedToGitHub: false,
        reason: 'error',
        message: `Erreur lecture GitHub (HTTP ${getRes.status})${
          getErr?.message ? ` : ${getErr.message}` : ''
        }.`,
      });
      return;
    }

    const updatedAt = new Date().toISOString();
    const contentString = JSON.stringify(
      {
        updatedAt,
        ...body,
      },
      null,
      2
    );

    const putBody: Record<string, string> = {
      message: `chore(dhg): mise a jour des donnees (${updatedAt})`,
      content: Buffer.from(contentString, 'utf8').toString('base64'),
      branch,
    };
    if (existingSha) {
      putBody.sha = existingSha;
    }

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(putBody),
    });

    if (putRes.status !== 200 && putRes.status !== 201) {
      const putErr = (await putRes.json().catch(() => ({}))) as { message?: string };
      res.status(502).json({
        ok: false,
        savedToGitHub: false,
        updatedAt,
        reason: 'error',
        message: `Échec du commit GitHub (HTTP ${putRes.status})${
          putErr?.message ? ` : ${putErr.message}` : '. Vérifiez les droits du GITHUB_TOKEN.'
        }`,
      });
      return;
    }

    const putResult = (await putRes.json()) as { commit?: { sha?: string } };
    res.status(200).json({
      ok: true,
      savedToGitHub: true,
      updatedAt,
      commitSha: putResult.commit?.sha || '',
      message: 'Données enregistrées et poussées sur GitHub — déploiement Vercel déclenché.',
    });
  } catch (err: any) {
    res.status(502).json({
      ok: false,
      savedToGitHub: false,
      reason: 'error',
      message: `Erreur réseau lors de la synchronisation GitHub : ${err?.message || 'inconnue'}.`,
    });
  }
}
