import { access, cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';

const clarityId = process.env.PUBLIC_CLARITY_ID?.trim() || '';
if (clarityId && !/^[a-z0-9]{5,30}$/i.test(clarityId)) {
  throw new Error('PUBLIC_CLARITY_ID inválido.');
}
await mkdir('assets', { recursive: true });
await writeFile('assets/site-config.js', `window.SAUDECRM_CONFIG = Object.freeze(${JSON.stringify({ clarityId })});\n`);
try {
  await access('lp-v1/index.html');
  await writeFile('lp-v1/assets/site-config.js', `window.SAUDECRM_CONFIG = Object.freeze(${JSON.stringify({ clarityId })});\n`);
} catch (error) {
  if (/** @type {NodeJS.ErrnoException} */ (error).code !== 'ENOENT') throw error;
}
const html = await readFile('index.html', 'utf8');
for (const match of html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)(?:[?#][^"]*)?"/g)) {
  await access(`.${match[1]}`);
}
// Publicar somente arquivos de conteúdo; fontes server-side, testes e docs ficam fora.
await rm('dist', { recursive: true, force: true });
await mkdir('dist');
const directories = new Set(['assets', 'blog', 'fonts', 'materiais', 'lp-v1']);
for (const entry of await readdir('.', { withFileTypes: true })) {
  if ((entry.isDirectory() && directories.has(entry.name)) ||
      (entry.isFile() && /\.(html|txt|xml|webp|png|jpe?g|svg|ico|mp4)$/.test(entry.name))) {
    await cp(entry.name, `dist/${entry.name}`, { recursive: true });
  }
}
// As páginas atuais compartilham marca e cache. O arquivo /lp-v1 mantém seus próprios ativos.
const editorialPages = (await readdir('dist/blog')).filter(file => file.endsWith('.html'));
const rootPages = (await readdir('dist')).filter(file => file.endsWith('.html') && file !== 'index.html');
for (const page of [...rootPages, ...editorialPages.map(file => `blog/${file}`)]) {
  const file = `dist/${page}`;
  const source = await readFile(file, 'utf8');
  if (!source.includes('/favicon.png') || !source.includes('</head>')) continue;
  const branded = source.replaceAll('/favicon.png', '/favicon.png?v=obsidian')
    .replaceAll('/logo.webp', '/logo.webp?v=obsidian')
    .replace('</head>', '  <link rel="stylesheet" href="/assets/brand/paleta-publica.css?v=obsidian">\n</head>');
  await writeFile(file, page === 'price.html' ? branded.replace('<body>', '<body class="site-price">') : branded);
}

console.log(`Configuração pública gerada. Clarity ${clarityId ? 'configurado' : 'não configurado'}.`);
