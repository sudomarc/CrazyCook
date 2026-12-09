const { test, expect } = require('@playwright/test');

const REQUIRED_FILES = [
  '/.nojekyll',
  '/404.html',
  '/robots.txt',
  '/sitemap.xml',
  '/llms.txt',
  '/site.webmanifest',
  '/assets/css/refonte.css',
  '/assets/js/enhancements.js',
  '/assets/img/favicon-16.png',
  '/assets/img/favicon-32.png',
  '/assets/img/apple-touch-icon.png',
  '/assets/img/og-cover.png',
];

test('production artifact has no browser or resource errors', async ({ page }) => {
  const errors = [];
  const warnings = [];
  const pageErrors = [];
  const badResponses = [];

  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
    if (message.type() === 'warning') warnings.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`);
  });

  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('#avis')).toHaveCount(0);
  await expect(page.locator('body')).toContainText('Site de démonstration');
  await expect(page.locator('body')).toContainText('Simulation uniquement. Aucune commande ni aucun paiement réel');
  await expect(page.locator('#experience')).toHaveCount(0);
  await expect(page.locator('#faq')).toHaveCount(0);
  await expect(page.locator('#contact')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(/Une vitrine qui travaille chaque détail|Prêt à passer de la démo|Ce bloc montre comment présenter/);
  await expect(page.locator('body')).not.toContainText(/628 069 479|12 Avenue de l'Indépendance|4\.8 ★/);
  await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
  await expect(page.locator('a[href="#avis"]')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(
    /Mamadou S\.|Fatoumata D\.|Alexandre M\.|Témoignages de nos convives|4\.8 ★ · 210 avis/
  );
  const anchors = await page.locator('a[href^="#"]').evaluateAll((items) =>
    items.map((item) => item.getAttribute('href')).filter((href) => href && href !== '#')
  );
  for (const href of anchors) await expect(page.locator(href)).toHaveCount(1);

  const links = await page.locator('a[href]').evaluateAll((items) =>
    items.map((item) => item.getAttribute('href')).filter(Boolean)
  );
  expect(links.some((href) => href.startsWith('TODO_'))).toBe(false);

  const images = await page.locator('img').evaluateAll((items) =>
    items.map((img) => ({ src: img.getAttribute('src'), alt: img.getAttribute('alt') }))
  );
  for (const image of images) {
    expect(image.src, 'image src').toBeTruthy();
    expect(image.alt, `missing alt for ${image.src}`).toBeTruthy();
  }

  await expect(page.locator('body')).not.toContainText(/TODO_[A-Z0-9_]+/);
  await expect(page.locator('[onload], [onerror], [onclick], [onchange], [onsubmit]')).toHaveCount(0);
  await expect(page.locator('title')).toHaveCount(1);
  await expect(page.locator('meta[name="description"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index,follow');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://sudomarc.github.io/CrazyCook/');
  await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://sudomarc.github.io/CrazyCook/assets/img/og-cover.png');
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);

  const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(schema['@type']).toBe('WebSite');
  expect(schema.creator.name).toBe('Sudomarc');
  expect(schema.creator.sameAs).toBe('https://github.com/sudomarc');
  await expect(page.locator('meta[name="author"]')).toHaveAttribute('content', 'Sudomarc');
  expect(schema.url).toBe('https://sudomarc.github.io/CrazyCook/');
  expect(schema.name).toBe('CrazyCook');

  expect(errors).toEqual([]);
  expect(warnings).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(badResponses).toEqual([]);
});

test('production support files and public sitemap are reachable', async ({ request }) => {
  for (const pathname of REQUIRED_FILES) {
    const response = await request.get(pathname);
    expect(response.status(), pathname).toBe(200);
  }

  const sitemapResponse = await request.get('/sitemap.xml');
  const sitemap = await sitemapResponse.text();
  expect(sitemap).toContain('<loc>https://sudomarc.github.io/CrazyCook/</loc>');
  expect((sitemap.match(/<loc>/g) || []).length).toBe(1);

  const robotsResponse = await request.get('/robots.txt');
  const robots = await robotsResponse.text();
  expect(robots).toContain('Sitemap: https://sudomarc.github.io/CrazyCook/sitemap.xml');
});
