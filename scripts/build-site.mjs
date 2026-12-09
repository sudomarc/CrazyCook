import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const config = JSON.parse(fs.readFileSync(path.join(root, 'site.config.json'), 'utf8'));

const requiredText = (value, name) => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`site.config.json must define a non-empty ${name}`);
  }
  return value.trim();
};

const name = requiredText(config.name, 'name');
const description = requiredText(config.description, 'description');
const rawUrl = requiredText(config.url, 'url');
if (!/^https:\/\/[^\s]+$/.test(rawUrl)) {
  throw new Error(`Invalid public site URL: ${rawUrl}`);
}

const baseUrl = rawUrl.replace(/\/+$/, '');
const canonicalUrl = `${baseUrl}/`;
const publicPath = new URL(canonicalUrl).pathname;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const copy = (source) => {
  const from = path.join(root, source);
  const to = path.join(dist, source);
  if (!fs.existsSync(from)) throw new Error(`Required build input is missing: ${source}`);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
};

copy('assets');

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const title = `${name} — Démo de site vitrine | Sudomarc`;
const seo = `
    <meta name="description" content="${escapeHtml(description)}">
    <meta name="author" content="Sudomarc">
    <meta name="robots" content="index,follow">
    <meta name="theme-color" content="#211b16">
    <link rel="canonical" href="${canonicalUrl}">
    <meta property="og:type" content="website">
    <meta property="og:locale" content="fr_FR">
    <meta property="og:site_name" content="${escapeHtml(name)}">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${canonicalUrl}">
    <meta property="og:image" content="${baseUrl}/assets/img/og-cover.png">
    <meta property="og:image:alt" content="${escapeHtml(name)} — aperçu du modèle de site vitrine">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(description)}">
    <meta name="twitter:image" content="${baseUrl}/assets/img/og-cover.png">
    <meta name="twitter:image:alt" content="${escapeHtml(name)} — aperçu du modèle de site vitrine">
    <link rel="manifest" href="${baseUrl}/site.webmanifest">
    <link rel="icon" href="${baseUrl}/assets/img/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="${baseUrl}/assets/img/favicon-16.png" type="image/png" sizes="16x16">
    <link rel="icon" href="${baseUrl}/assets/img/favicon-32.png" type="image/png" sizes="32x32">
    <link rel="apple-touch-icon" href="${baseUrl}/assets/img/apple-touch-icon.png" sizes="180x180">
`;

html = html.replace(/\s*<meta name="description"[^>]*>/gi, '');
html = html.replace(/\s*<meta name="author"[^>]*>/gi, '');
html = html.replace(/\s*<meta name="robots"[^>]*>/gi, '');
html = html.replace(/\s*<meta name="theme-color"[^>]*>/gi, '');
html = html.replace(/\s*<link rel="canonical"[^>]*>/gi, '');
html = html.replace(/\s*<meta property="og:[^"]+"[^>]*>/gi, '');
html = html.replace(/\s*<meta name="twitter:[^"]+"[^>]*>/gi, '');
html = html.replace(/\s*<link rel="manifest"[^>]*>/gi, '');
html = html.replace(/\s*<link rel="apple-touch-icon"[^>]*>/gi, '');
html = html.replace(/\s*<link rel="icon"[^>]*>/gi, '');
html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, '');
html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>\n${seo.trim()}`);

const fallbackScript = /<script>\s*\/\/ Définition immédiate des handlers[\s\S]*?<\/script>/m;
if (fallbackScript.test(html)) {
  html = html.replace(fallbackScript, '<script src="assets/js/image-fallback.js" defer></script>');
}
html = html.replace(/\s+on(?:load|error|click|change|submit)="[^"]*"/gi, '');

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name,
  url: canonicalUrl,
  description,
  inLanguage: 'fr-FR',
  image: [`${baseUrl}/assets/img/og-cover.png`],
  creator: {
    '@type': 'Person',
    name: 'Sudomarc',
    sameAs: 'https://github.com/sudomarc',
  },
};
html = html.replace('</head>', `    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>\n</head>`);

if (/TODO_[A-Z0-9_]+/.test(html)) {
  throw new Error('Production HTML still contains an unresolved TODO placeholder');
}
if ((html.match(/<title>/gi) || []).length !== 1) throw new Error('Expected exactly one HTML title');
if ((html.match(/rel="canonical"/gi) || []).length !== 1) throw new Error('Expected exactly one canonical URL');
if ((html.match(/application\/ld\+json/gi) || []).length !== 1) throw new Error('Expected exactly one JSON-LD block');
if (!html.includes('assets/css/refonte.css') || !html.includes('assets/js/enhancements.js')) {
  throw new Error('The responsive redesign assets are not linked from index.html');
}

fs.writeFileSync(path.join(dist, 'index.html'), html);

for (const file of ['404.html', 'robots.txt', 'llms.txt']) copy(file);
fs.writeFileSync(path.join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${canonicalUrl}</loc></url>\n</urlset>\n`);
fs.writeFileSync(path.join(dist, 'robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`);

const manifest = {
  name,
  short_name: name,
  start_url: publicPath,
  scope: publicPath,
  display: 'standalone',
  background_color: '#f6f0e6',
  theme_color: '#211b16',
  lang: 'fr',
};
fs.writeFileSync(path.join(dist, 'site.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#211b16"/><stop offset="1" stop-color="#68402c"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#g)"/>
<circle cx="1070" cy="60" r="310" fill="#d58b47" opacity=".16"/>
<circle cx="1080" cy="580" r="220" fill="#a84f2b" opacity=".18"/>
<path d="M78 112h84" stroke="#d58b47" stroke-width="4"/>
<text x="78" y="290" fill="#f6f0e6" font-family="Georgia,serif" font-size="118" font-weight="600">CrazyCook</text>
<text x="84" y="370" fill="#e9b576" font-family="Arial,sans-serif" font-size="28" letter-spacing="8">DÉMO DE SITE VITRINE</text>
<text x="84" y="515" fill="#f6f0e6" opacity=".68" font-family="Arial,sans-serif" font-size="22">Conception Sudomarc · Carte interactive · Design responsive</text>
</svg>`;
fs.writeFileSync(path.join(dist, 'assets/img/og-cover.svg'), ogSvg);

const pngPlaceholder = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
for (const file of ['favicon-16.png', 'favicon-32.png', 'apple-touch-icon.png', 'og-cover.png']) {
  const destination = path.join(dist, 'assets/img', file);
  if (!fs.existsSync(destination)) fs.writeFileSync(destination, pngPlaceholder);
}

fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log(`Built ${dist} for ${canonicalUrl}`);
