import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  authenticateAdmin,
  buildClearedSessionCookie,
  buildSessionCookie,
  commitDhgStateToGitHub,
  fetchDhgStateFromGitHub,
  getAuthStatus,
  isHttpsRequest,
  isSameOriginOrCustomHeader,
  isValidDhgStatePayload,
  setupFirstAdminPassword,
  verifyAdminRequest,
} from './server/authCore.ts';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/auth/status', (_req, res) => {
    res.json(getAuthStatus());
  });

  app.get('/api/auth/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const session = verifyAdminRequest(req, false);
    if (!session) {
      res.json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      email: session.email,
      role: 'proviseur',
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = setupFirstAdminPassword(email, password);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.setHeader('Set-Cookie', buildSessionCookie(result.token, isHttpsRequest(req)));
    res.json({ token: result.token, email: result.email });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = authenticateAdmin(email, password);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.setHeader('Set-Cookie', buildSessionCookie(result.token, isHttpsRequest(req)));
    res.json({ token: result.token, email: result.email });
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ error: 'Requête non autorisée.' });
      return;
    }
    res.setHeader('Set-Cookie', buildClearedSessionCookie(isHttpsRequest(req)));
    res.json({ ok: true });
  });

  app.get('/api/dhg-state', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const publicDir = path.resolve(process.cwd(), 'public');
    const stateFile = path.resolve(publicDir, 'dhg-state.json');

    let localState: Record<string, unknown> | null = null;
    if (stateFile.startsWith(publicDir + path.sep)) {
      try {
        const raw = await fs.readFile(stateFile, 'utf8');
        localState = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        // Local file may not exist yet
      }
    }

    const ghState = await fetchDhgStateFromGitHub();
    const localTime =
      typeof localState?.updatedAt === 'string' ? Date.parse(localState.updatedAt) || 0 : 0;
    const ghTime =
      typeof ghState?.updatedAt === 'string' ? Date.parse(ghState.updatedAt) || 0 : 0;

    if (ghState && ghTime >= localTime) {
      res.json(ghState);
      return;
    }

    if (localState) {
      res.json(localState);
      return;
    }

    res.status(404).json({ error: 'Aucune donnée publiée trouvée.' });
  });

  app.post('/api/save-github', async (req, res) => {
    const session = verifyAdminRequest(req, true);
    if (!session) {
      res.status(401).json({
        error:
          'Session administrateur expirée ou invalide. Reconnectez-vous en tant que proviseur puis réessayez.',
      });
      return;
    }

    if (!isValidDhgStatePayload(req.body)) {
      res.status(400).json({ error: 'Structure de données DHG invalide.' });
      return;
    }

    const publicDir = path.resolve(process.cwd(), 'public');
    const stateFile = path.resolve(publicDir, 'dhg-state.json');
    if (!stateFile.startsWith(publicDir + path.sep)) {
      res.status(400).json({ error: 'Chemin de sauvegarde invalide.' });
      return;
    }

    const updatedAt = new Date().toISOString();

    try {
      await fs.mkdir(publicDir, { recursive: true });
      await fs.writeFile(
        stateFile,
        JSON.stringify({ updatedAt, ...req.body }, null, 2),
        'utf8'
      );
    } catch {
      // Non-fatal if filesystem is read-only
    }

    const gitHubResult = await commitDhgStateToGitHub(req.body, updatedAt);
    if (!gitHubResult.savedToGitHub && 'reason' in gitHubResult && gitHubResult.reason === 'error') {
      res.status(502).json({ ok: false, ...gitHubResult });
      return;
    }
    res.json({ ok: true, ...gitHubResult });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer();
