const REPO_PATTERN = /^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/;
const BRANCH_PATTERN = /^[a-zA-Z0-9._/-]+$/;

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  const token = process.env.GITHUB_TOKEN;
  const repo = (process.env.GITHUB_REPO || 'informatique-cmd/dhg-lfjp-2026').trim();
  const branch = (process.env.GITHUB_BRANCH || 'main').trim();

  if (!token || !REPO_PATTERN.test(repo) || !BRANCH_PATTERN.test(branch) || branch.includes('..')) {
    res.status(404).json({ error: 'État distant non configuré.' });
    return;
  }

  const filePath = 'public/dhg-state.json';
  const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(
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
    });

    if (!ghRes.ok) {
      res.status(ghRes.status === 404 ? 404 : 502).json({
        error: `Impossible de lire l'état depuis GitHub (HTTP ${ghRes.status}).`,
      });
      return;
    }

    const fileData = (await ghRes.json()) as { content?: string; encoding?: string };
    if (!fileData?.content) {
      res.status(404).json({ error: 'Fichier état vide.' });
      return;
    }

    const decoded = Buffer.from(fileData.content.replace(/\n/g, ''), 'base64').toString('utf8');
    const parsed = JSON.parse(decoded);
    res.status(200).json(parsed);
  } catch {
    res.status(502).json({ error: 'Erreur lors de la récupération des données publiées.' });
  }
}
