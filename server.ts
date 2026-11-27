import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  authenticateAdmin,
  commitDhgStateToGitHub,
  getAuthStatus,
  isValidDhgStatePayload,
  setupFirstAdminPassword,
  verifyBearerToken,
} from './server/authCore.ts';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/auth/status', (_req, res) => {
    res.json(getAuthStatus());
  });

  app.post('/api/auth/setup', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = setupFirstAdminPassword(email, password);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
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
    res.json({ token: result.token, email: result.email });
  });

  app.post('/api/save-github', async (req, res) => {
    const session = verifyBearerToken(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Authentification administrateur requise.' });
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

    try {
      await fs.mkdir(publicDir, { recursive: true });
      await fs.writeFile(
        stateFile,
        JSON.stringify({ updatedAt: new Date().toISOString(), ...req.body }, null, 2),
        'utf8'
      );
    } catch {
      // Non-fatal if filesystem is read-only
    }

    const gitHubResult = await commitDhgStateToGitHub(req.body);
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
