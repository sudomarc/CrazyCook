const { test, expect } = require('@playwright/test');

// Twenty representative viewport profiles spanning compact phones, large phones,
// small tablets, wide tablets and desktop/laptop layouts.
// This is a responsive coverage matrix, not a market-share ranking of device models.
const VIEWPORTS = [
  { name: 'compact-320', width: 320, height: 640 },
  { name: 'compact-360', width: 360, height: 740 },
  { name: 'phone-375x667', width: 375, height: 667 },
  { name: 'phone-375x812', width: 375, height: 812 },
  { name: 'phone-390x844', width: 390, height: 844 },
  { name: 'phone-393x873', width: 393, height: 873 },
  { name: 'phone-402x874', width: 402, height: 874 },
  { name: 'phone-414x896', width: 414, height: 896 },
  { name: 'phone-430x932', width: 430, height: 932 },
  { name: 'large-phone-480', width: 480, height: 854 },
  { name: 'small-tablet-600', width: 600, height: 960 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'tablet-800', width: 800, height: 1280 },
  { name: 'tablet-820', width: 820, height: 1180 },
  { name: 'tablet-834', width: 834, height: 1194 },
  { name: 'tablet-912', width: 912, height: 1368 },
  { name: 'small-laptop-1024', width: 1024, height: 768 },
  { name: 'laptop-1280', width: 1280, height: 800 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'wide-desktop-1920', width: 1920, height: 1080 },
];

test('no horizontal overflow at twenty representative screen sizes', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.waitForTimeout(40);
    const metrics = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      header: document.querySelector('.site-header')?.getBoundingClientRect().right ?? 0,
      hero: document.querySelector('.hero')?.getBoundingClientRect().right ?? 0,
    }));
    expect(metrics.document, viewport.name).toBeLessThanOrEqual(metrics.viewport);
    expect(metrics.body, viewport.name).toBeLessThanOrEqual(metrics.viewport);
    expect(metrics.header, viewport.name).toBeLessThanOrEqual(metrics.viewport + 1);
    expect(metrics.hero, viewport.name).toBeLessThanOrEqual(metrics.viewport + 1);
  }
});

test('responsive navigation control matches the mobile and desktop breakpoints', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#nav-toggle')).toBeVisible();
  await expect(page.locator('#primary-navigation')).not.toBeVisible();

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('#nav-toggle')).toBeHidden();
  await expect(page.locator('#primary-navigation')).toBeVisible();
});
