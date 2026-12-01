import crypto from 'node:crypto';

const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const CONFIG_PASSWORD_SALT = crypto.randomBytes(16);

let claimedAdminHash: string | null = null;

export const getAdminEmail = (): string => {
  return (process.env.ADMIN_EMAIL || 'proviseur@lfjpsaly.org').trim().toLowerCase();
};

export const isAdminPasswordConfigured = (): boolean => {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0);
};

export const hasClaimedAdminPassword = (): boolean => {
  return claimedAdminHash !== null;
};

const getSessionSecret = (): string => {
  return process.env.SESSION_SECRET || FALLBACK_SESSION_SECRET;
};

const hashPasswordWithSalt = (password: string, salt?: Buffer): string => {
  const actualSalt = salt || crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, actualSalt, 64);
  return `${actualSalt.toString('hex')}:${derived.toString('hex')}`;
};

const verifyScryptHash = (password: string, storedHash: string): boolean => {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [saltHex, keyHex] = parts;
  if (!saltHex || !keyHex) return false;
  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, expected.length);
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
};

const verifyConfiguredPassword = (password: string): boolean => {
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured) return false;
  const providedDerived = crypto.scryptSync(password, CONFIG_PASSWORD_SALT, 64);
  const expectedDerived = crypto.scryptSync(configured, CONFIG_PASSWORD_SALT, 64);
  return crypto.timingSafeEqual(providedDerived, expectedDerived);
};

export const issueAdminToken = (email: string): string => {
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

export const verifyBearerToken = (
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

export const getAuthStatus = () => {
  return {
    configured: isAdminPasswordConfigured(),
    hasClaimedPassword: hasClaimedAdminPassword(),
    adminEmail: getAdminEmail(),
    githubConfigured: Boolean(process.env.GITHUB_TOKEN && (process.env.GITHUB_REPO || 'informatique-cmd/dhg-lfjp-2026')),
  };
};

export const setupFirstAdminPassword = (
  email: string,
  password: string
): { ok: true; token: string; email: string } | { ok: false; status: number; error: string } => {
  if (isAdminPasswordConfigured() || hasClaimedAdminPassword()) {
    return { ok: false, status: 409, error: 'Le compte administrateur est déjà configuré.' };
  }
  const normalizedEmail = (email || '').trim().toLowerCase();
  if (normalizedEmail !== getAdminEmail()) {
    return {
      ok: false,
      status: 400,
      error: `Utilisez l'adresse administrateur autorisée (${getAdminEmail()}).`,
    };
  }
  if (typeof password !== 'string' || password.length < 6) {
    return {
      ok: false,
      status: 400,
      error: 'Le mot de passe doit contenir au moins 6 caractères.',
    };
  }
  claimedAdminHash = hashPasswordWithSalt(password);
  return {
    ok: true,
    token: issueAdminToken(normalizedEmail),
    email: normalizedEmail,
  };
};

export const authenticateAdmin = (
  email: string,
  password: string
): { ok: true; token: string; email: string } | { ok: false; status: number; error: string } => {
  const normalizedEmail = (email || '').trim().toLowerCase();
  if (normalizedEmail !== getAdminEmail()) {
    return { ok: false, status: 401, error: 'Email ou mot de passe incorrect.' };
  }
  if (typeof password !== 'string' || password.length === 0) {
    return { ok: false, status: 401, error: 'Email ou mot de passe incorrect.' };
  }

  if (isAdminPasswordConfigured()) {
    if (!verifyConfiguredPassword(password)) {
      return { ok: false, status: 401, error: 'Email ou mot de passe incorrect.' };
    }
    return { ok: true, token: issueAdminToken(normalizedEmail), email: normalizedEmail };
  }

  if (claimedAdminHash) {
    if (!verifyScryptHash(password, claimedAdminHash)) {
      return { ok: false, status: 401, error: 'Email ou mot de passe incorrect.' };
    }
    return { ok: true, token: issueAdminToken(normalizedEmail), email: normalizedEmail };
  }

  return {
    ok: false,
    status: 403,
    error: "Aucun mot de passe administrateur n'est encore configuré.",
  };
};

const REPO_PATTERN = /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/;
const BRANCH_PATTERN = /^[a-zA-Z0-9._/-]+$/;

export interface DhgStatePayload {
  disciplines: unknown[];
  matieres: unknown[];
  classes: unknown[];
  ventilationData: Record<string, unknown>;
  teachers: unknown[];
  assignments: Record<string, unknown>;
  trmdRemarks: Record<string, unknown>;
}

export const isValidDhgStatePayload = (body: unknown): body is DhgStatePayload => {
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

export const commitDhgStateToGitHub = async (
  payload: DhgStatePayload,
  updatedAt: string = new Date().toISOString()
): Promise<
  | { savedToGitHub: true; updatedAt: string; commitSha: string; message: string }
  | { savedToGitHub: false; updatedAt: string; reason: 'unconfigured' | 'error'; message: string }
> => {
  const token = process.env.GITHUB_TOKEN;
  const repo = (process.env.GITHUB_REPO || 'informatique-cmd/dhg-lfjp-2026').trim();
  const branch = (process.env.GITHUB_BRANCH || 'main').trim();

  if (!token) {
    return {
      savedToGitHub: false,
      updatedAt,
      reason: 'unconfigured',
      message:
        'Sauvegardé localement. Ajoutez GITHUB_TOKEN dans les variables serveur pour activer le push automatique vers GitHub et le redéploiement Vercel.',
    };
  }

  if (!REPO_PATTERN.test(repo) || !BRANCH_PATTERN.test(branch) || branch.includes('..')) {
    return {
      savedToGitHub: false,
      updatedAt,
      reason: 'error',
      message: 'Configuration GITHUB_REPO ou GITHUB_BRANCH invalide.',
    };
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
      return {
        savedToGitHub: false,
        updatedAt,
        reason: 'error',
        message: `Erreur lecture GitHub (HTTP ${getRes.status})${
          getErr?.message ? ` : ${getErr.message}` : ''
        }.`,
      };
    }

    const contentString = JSON.stringify(
      {
        updatedAt,
        ...payload,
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
      return {
        savedToGitHub: false,
        updatedAt,
        reason: 'error',
        message: `Échec du commit GitHub (HTTP ${putRes.status})${
          putErr?.message ? ` : ${putErr.message}` : '. Vérifiez les droits du GITHUB_TOKEN.'
        }`,
      };
    }

    const putResult = (await putRes.json()) as { commit?: { sha?: string } };
    return {
      savedToGitHub: true,
      updatedAt,
      commitSha: putResult.commit?.sha || '',
      message: 'Données enregistrées et poussées sur GitHub — déploiement Vercel déclenché.',
    };
  } catch (err: any) {
    return {
      savedToGitHub: false,
      updatedAt,
      reason: 'error',
      message: `Erreur réseau lors de la synchronisation GitHub : ${err?.message || 'inconnue'}.`,
    };
  }
};

export const fetchDhgStateFromGitHub = async (): Promise<Record<string, unknown> | null> => {
  const token = process.env.GITHUB_TOKEN;
  const repo = (process.env.GITHUB_REPO || 'informatique-cmd/dhg-lfjp-2026').trim();
  const branch = (process.env.GITHUB_BRANCH || 'main').trim();

  if (!token || !REPO_PATTERN.test(repo) || !BRANCH_PATTERN.test(branch) || branch.includes('..')) {
    return null;
  }

  const apiUrl = `https://api.github.com/repos/${repo}/contents/public/dhg-state.json?ref=${encodeURIComponent(
    branch
  )}&t=${Date.now()}`;
  try {
    const ghRes = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'dhg-lfjp-2026-server',
        'X-GitHub-Api-Version': '2022-11-28',
        'Cache-Control': 'no-cache',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!ghRes.ok) return null;
    const data = (await ghRes.json()) as { content?: string };
    if (!data?.content) return null;
    const decoded = Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8');
    return JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    return null;
  }
};
