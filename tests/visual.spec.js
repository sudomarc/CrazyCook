const { test, expect } = require('@playwright/test');

test('homepage is focused on the restaurant, menu and gallery', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  await expect(page.locator('h1')).toHaveText(/Une cuisine généreuse/);
  await expect(page.locator('#histoire')).toHaveCount(1);
  await expect(page.locator('#menu')).toHaveCount(1);
  await expect(page.locator('#galerie')).toHaveCount(1);
  await expect(page.locator('#experience')).toHaveCount(0);
  await expect(page.locator('#faq')).toHaveCount(0);
  await expect(page.locator('#contact')).toHaveCount(0);
  await expect(page.locator('.demo-banner')).toHaveText('Site de démonstration');
  await expect(page.locator('.footer-copyright a')).toHaveAttribute('href', 'https://github.com/sudomarc');
  await expect(page.locator('body')).not.toContainText(/Une vitrine qui travaille chaque détail|Prêt à passer de la démo|Ce bloc montre comment présenter|Une expérience, pas seulement une carte/);

  const anchors = await page.locator('a[href^="#"]').evaluateAll((items) =>
    items.map((item) => item.getAttribute('href')).filter((href) => href && href !== '#')
  );
  for (const href of anchors) await expect(page.locator(href)).toHaveCount(1);
});

test('primary content remains visible when JavaScript is disabled', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.hero-content')).toBeVisible();
    await expect(page.locator('#histoire')).toBeVisible();
    await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('#galerie')).toBeVisible();
  } finally {
    await context.close();
  }
});

test('primary content remains visible when IntersectionObserver is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'IntersectionObserver', {
      configurable: true,
      value: undefined,
    });
  });
  await page.goto('/');
  await expect(page.locator('.hero-content')).toBeVisible();
  await expect(page.locator('#histoire .histoire-content')).toBeVisible();
  await expect(page.locator('#menu .section-intro')).toBeVisible();
  await expect(page.locator('#galerie')).toBeVisible();
});

test('menu and cart remain interactive if IntersectionObserver initialization fails', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'IntersectionObserver', {
      configurable: true,
      value: class {
        constructor() {
          throw new Error('IntersectionObserver constructor failed');
        }
      },
    });
  });

  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('.add-to-cart').first().click();
  await expect(page.locator('#header-cart-count')).toHaveText('1');

  await page.locator('#header-cart-toggle').click();
  await expect(page.locator('#cart-drawer')).toHaveClass(/is-open/);
  await expect(page.locator('#cart-drawer-body')).toContainText('Soupe de haricot noir');

  await page.locator('#drawer-close').click();
  await page.locator('.menu-filter-btn[data-category="Entrées"]').click();
  await expect(page.locator('.category-block:visible')).toHaveCount(1);
  await expect(page.locator('.category-block:visible')).toHaveText(/Entrées/);
});

test('all menu and gallery images load with useful alternative text', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('#galerie').scrollIntoViewIfNeeded();

  const images = await page.locator('img:not(#lightbox-image)').evaluateAll((items) =>
    items.map((img) => ({ src: img.currentSrc || img.src, alt: img.alt, width: img.naturalWidth }))
  );
  for (const image of images) {
    expect(image.src).toBeTruthy();
    expect(image.alt.trim()).not.toBe('');
    expect(image.width, image.src).toBeGreaterThan(0);
  }
});

test('menu search, categories and favorites work together', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  const search = page.locator('#menu-search');
  await search.fill('pavlova');
  await expect(page.locator('.dish-card:visible')).toHaveCount(1);
  await expect(page.locator('.dish-card:visible')).toContainText('Pavlova à la mangue');

  await search.fill('');
  await page.locator('.menu-filter-btn[data-category="Entrées"]').click();
  await expect(page.locator('.category-block:visible')).toHaveCount(1);
  await expect(page.locator('.category-block:visible')).toContainText('Entrées');

  await page.locator('.menu-filter-btn[data-category="all"]').click();
  const favorite = page.locator('[data-favorite="Pavlova à la mangue"]');
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#favorites-toggle').click();
  await expect(page.locator('.dish-card:visible')).toHaveCount(1);
  await expect(page.locator('.dish-card:visible')).toContainText('Pavlova à la mangue');
});

test('gallery image opens in a lightbox and closes cleanly', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  await page.locator('.gallery-expand').first().click();
  await expect(page.locator('#gallery-lightbox')).toBeVisible();
  await expect(page.locator('#lightbox-image')).toHaveAttribute('src', /gallery-/);
  await expect(page.locator('#lightbox-image')).not.toHaveAttribute('alt', '');
  await page.locator('#lightbox-close').click();
  await expect(page.locator('#gallery-lightbox')).not.toBeVisible();
});

test('cart can add, update and clear selected dishes', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  await page.locator('.add-to-cart').first().click();
  await expect(page.locator('#header-cart-count')).toHaveText('1');
  await page.locator('#header-cart-toggle').click();
  await expect(page.locator('#cart-drawer')).toHaveClass(/is-open/);
  await expect(page.locator('#cart-drawer-body')).toContainText('Soupe de haricot noir');

  await page.locator('.cart-stepper button[data-change="+"]').click();
  await expect(page.locator('#header-cart-count')).toHaveText('2');
  await page.locator('#clear-cart-btn').click();
  await expect(page.locator('.empty-state-container')).toBeVisible();
});

test('cash option ends in a local summary and prepares a WhatsApp draft', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();
  await page.locator('#cart-validate').click();

  await page.locator('input[name="name"]').fill('Demo User');
  await page.locator('input[name="phone"]').fill('000000000');
  await page.locator('input[name="address"]').fill('Adresse fictive');
  await page.locator('#cart-validate').click();
  await page.locator('[data-payment="cod"]').click();

  await expect(page.locator('.cart-confirmation h4')).toHaveText('Récapitulatif');
  await expect(page.locator('.cart-demo-note')).toContainText('Aucune commande ni aucun paiement réel');
  await expect(page.locator('#copy-demo-summary')).toBeVisible();
  const whatsappLink = page.locator('#open-whatsapp-btn');
  await expect(whatsappLink).toBeVisible();
  await expect(whatsappLink).toHaveAttribute('href', /^https:\/\/wa\.me\/224628069479\?text=/);
  await expect(whatsappLink).toHaveAttribute('target', '_blank');
  await expect(whatsappLink).toHaveAttribute('rel', /noopener/);
  const whatsappUrl = new URL(await whatsappLink.getAttribute('href'));
  expect(whatsappUrl.searchParams.get('text')).toContain('Soupe de haricot noir');
  expect(whatsappUrl.searchParams.get('text')).toContain('Nom : Demo User');
  expect(whatsappUrl.searchParams.get('text')).toContain('Adresse : Adresse fictive');
  expect(whatsappUrl.searchParams.get('text')).toContain('Aucune commande ni aucun paiement ne sont confirmés');
});

test('Orange Money option produces only a DEMO reference', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();
  await page.locator('#cart-validate').click();

  await page.locator('input[name="name"]').fill('Demo User');
  await page.locator('input[name="phone"]').fill('000000000');
  await page.locator('input[name="address"]').fill('Adresse fictive');
  await page.locator('#cart-validate').click();
  await page.locator('[data-payment="orange_money"]').click();
  await page.locator('input[name="omPhone"]').fill('000000000');
  await page.locator('#cart-validate').click();

  await expect(page.locator('.cart-confirmation h4')).toHaveText('Récapitulatif', { timeout: 5000 });
  await expect(page.locator('#cart-ref-code')).toHaveText(/^DEMO-/);
  await expect(page.locator('#copy-ref-btn')).toBeVisible();
  await expect(page.locator('#copy-demo-summary')).toBeVisible();
  const whatsappUrl = new URL(await page.locator('#open-whatsapp-btn').getAttribute('href'));
  expect(whatsappUrl.searchParams.get('text')).toContain('Orange Money (simulation uniquement');
  expect(whatsappUrl.searchParams.get('text')).toContain('DEMO-');
});

test('mobile navigation opens, closes on Escape and follows real section links', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });

  const toggle = page.locator('#nav-toggle');
  const nav = page.locator('#primary-navigation');
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(nav).toHaveClass(/is-open/);
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await toggle.click();
  await nav.locator('a[href="#menu"]').click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#menu')).toBeFocused();
});

test('footer category links open the matching menu filter', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('.site-footer').scrollIntoViewIfNeeded();
  await page.locator('.footer-column a[data-category="Desserts"]').click();

  await expect(page.locator('.menu-filter-btn[data-category="Desserts"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.category-block:visible')).toHaveCount(1);
  await expect(page.locator('.category-block:visible')).toContainText('Desserts');
});
