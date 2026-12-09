const { test, expect } = require('@playwright/test');

test('homepage images load without external placeholders', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('#galerie').scrollIntoViewIfNeeded();

  const images = await page.locator('img').evaluateAll((items) =>
    items.map((img) => ({ src: img.currentSrc || img.src, alt: img.alt, width: img.naturalWidth }))
  );

  for (const image of images) {
    expect(image.src).not.toContain('unsplash.com');
    expect(image.alt).toBeTruthy();
    expect(image.width).toBeGreaterThan(0);
  }
});

test('end-to-end order placement flow', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  const addToCartButton = page.locator('.add-to-cart').first();
  await expect(addToCartButton).toBeVisible();
  await addToCartButton.click();
  await expect(page.locator('#header-cart-count')).toHaveText('1');

  await page.locator('#header-cart-toggle').click();
  await page.locator('#cart-validate').click();

  await page.locator('input[name="name"]').fill('Demo User');
  await page.locator('input[name="phone"]').fill('000000000');
  await page.locator('input[name="address"]').fill('Adresse fictive');
  await page.locator('#cart-validate').click();

  await page.locator('[data-payment="orange_money"]').click();
  await page.locator('input[name="omPhone"]').fill('000000000');
  await page.locator('#cart-validate').click();

  await expect(page.locator('.cart-confirmation h4')).toContainText('Simulation terminée', { timeout: 5000 });

  const whatsappBtn = page.locator('#copy-demo-summary');
  await expect(whatsappBtn).toBeVisible();
  await expect(whatsappBtn).toBeFocused();
  await expect(whatsappBtn).toHaveAttribute('aria-label', 'Copier le récapitulatif de démonstration');
  await expect(whatsappBtn).toHaveAttribute('title', 'Copier le récapitulatif de démonstration');
});

test('delivery form fields are preserved in real time when stepping back and forth', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  const addToCartButton = page.locator('.add-to-cart').first();
  await addToCartButton.click();

  await page.locator('#header-cart-toggle').click();
  await page.locator('#cart-validate').click();

  await page.locator('input[name="name"]').fill('Mamadou Diallo');
  await page.locator('input[name="phone"]').fill('000000000');
  await page.locator('input[name="address"]').fill('Kaloum, Conakry');

  // Step back to cart without submitting the form
  await page.locator('#back-to-cart').click();
  await expect(page.locator('.cart-items')).toBeVisible();

  // Return to delivery step
  await page.locator('#cart-validate').click();

  // Verify typed inputs are preserved
  await expect(page.locator('input[name="name"]')).toHaveValue('Mamadou Diallo');
  await expect(page.locator('input[name="phone"]')).toHaveValue('000000000');
  await expect(page.locator('input[name="address"]')).toHaveValue('Kaloum, Conakry');
});

test('FAQ accordion triggers support WAI-ARIA keyboard navigation', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  const firstTrigger = page.locator('.faq-trigger').first();
  await firstTrigger.focus();
  await expect(firstTrigger).toBeFocused();

  // Press ArrowDown to move focus to second trigger
  await page.keyboard.press('ArrowDown');
  const secondTrigger = page.locator('.faq-trigger').nth(1);
  await expect(secondTrigger).toBeFocused();

  // Press End to move focus to last trigger
  await page.keyboard.press('End');
  const lastTrigger = page.locator('.faq-trigger').last();
  await expect(lastTrigger).toBeFocused();

  // Press ArrowUp to move focus to third trigger
  await page.keyboard.press('ArrowUp');
  const thirdTrigger = page.locator('.faq-trigger').nth(2);
  await expect(thirdTrigger).toBeFocused();

  // Press Home to move focus back to first trigger
  await page.keyboard.press('Home');
  await expect(firstTrigger).toBeFocused();
});

test('back-to-top button scrolls page, transfers focus to main content, and announces action', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Scroll down to make back-to-top button visible
  await page.evaluate(() => window.scrollTo(0, 1000));
  const backToTopBtn = page.locator('#back-to-top');
  await expect(backToTopBtn).toBeVisible();

  // Click back to top button
  await backToTopBtn.click();

  // Verify focus was transferred to #main-content
  const mainContent = page.locator('#main-content');
  await expect(mainContent).toBeFocused();

  // Verify screen reader live status announcement
  const liveStatus = page.locator('#cart-live-status');
  await expect(liveStatus).toHaveText('Retour en haut de la page.');
});

test('reorder banner reloads items, opens cart drawer, and announces action', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('crazycook:lastOrder', JSON.stringify({
      items: [{ name: 'Soupe de haricot noir', price: 8000, quantity: 2 }],
      savedAt: Date.now()
    }));
  });
  await page.reload({ waitUntil: 'networkidle' });

  const reorderBanner = page.locator('#reorder-banner');
  await expect(reorderBanner).toBeVisible();

  await page.locator('#reorder-button').click();

  // Verify cart drawer is opened
  const cartDrawer = page.locator('#cart-drawer');
  await expect(cartDrawer).toHaveClass(/is-open/);

  // Verify badge count updated
  await expect(page.locator('#header-cart-count')).toHaveText('2');

  // Verify live status announcement
  const liveStatus = page.locator('#cart-live-status');
  await expect(liveStatus).toHaveText('Dernière commande ajoutée à votre panier.');
});

test('clear cart button clears all items, announces action, and focuses empty cart cta', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Add 2 different items to cart
  const addToCartButtons = page.locator('.add-to-cart');
  await addToCartButtons.nth(0).click();
  await addToCartButtons.nth(1).click();

  // Open cart drawer
  await page.locator('#header-cart-toggle').click();

  // Verify "Vider le panier" button is visible
  const clearCartBtn = page.locator('#clear-cart-btn');
  await expect(clearCartBtn).toBeVisible();

  // Click "Vider le panier" button
  await clearCartBtn.click();

  // Verify cart is now empty
  await expect(page.locator('.empty-state-text')).toBeVisible();

  // Verify header badge count reset to 0
  await expect(page.locator('#header-cart-count')).toHaveText('0');

  // Verify live status announcement
  const liveStatus = page.locator('#cart-live-status');
  await expect(liveStatus).toHaveText('Le panier a été vidé. Vous pouvez le restaurer.');

  // Verify "Restaurer le panier" button is visible and focused
  const undoBtn = page.locator('#undo-clear-cart-btn');
  await expect(undoBtn).toBeVisible();
  await expect(undoBtn).toBeFocused();

  // Verify empty CTA is also visible
  const emptyCta = page.locator('#empty-cart-cta');
  await expect(emptyCta).toBeVisible();

  // Click "Restaurer le panier"
  await undoBtn.click();

  // Verify cart items are restored
  await expect(page.locator('.cart-items')).toBeVisible();
  await expect(page.locator('#header-cart-count')).toHaveText('2');
  await expect(liveStatus).toHaveText('Le panier a été restauré.');
});

test('completed checkout stepper items are accessible and support click/keyboard step navigation', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Add item and open cart
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();

  // Advance to step 2 (Livraison)
  await page.locator('#cart-validate').click();
  await expect(page.locator('#delivery-form')).toBeVisible();

  // Verify step 1 (Panier) is completed, interactive, and has proper ARIA attributes
  const step1 = page.locator('.step-item[data-step="cart"]');
  await expect(step1).toHaveClass(/completed/);
  await expect(step1).toHaveAttribute('role', 'button');
  await expect(step1).toHaveAttribute('tabindex', '0');
  await expect(step1).toHaveAttribute('aria-label', "Retourner à l'étape Panier");

  // Click step 1 to navigate back
  await step1.click();
  await expect(page.locator('.cart-items')).toBeVisible();
  await expect(page.locator('#cart-live-status')).toHaveText("Retour à l'étape Panier.");

  // Advance to step 2 again
  await page.locator('#cart-validate').click();
  await expect(page.locator('#delivery-form')).toBeVisible();

  // Navigate back using keyboard (focus + Enter)
  await step1.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.cart-items')).toBeVisible();
});

test('menu category filter tabs filter categories and support WAI-ARIA arrow key navigation', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  const allFilter = page.locator('.menu-filter-btn[data-category="all"]');
  const entreesFilter = page.locator('.menu-filter-btn[data-category="Entrées"]');
  const platsFilter = page.locator('.menu-filter-btn[data-category="Plats"]');
  const dessertsFilter = page.locator('.menu-filter-btn[data-category="Desserts"]');

  await expect(allFilter).toHaveAttribute('aria-selected', 'true');

  // Click 'Entrées' filter
  await entreesFilter.click();
  await expect(entreesFilter).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.category-block[data-category="Entrées"]')).toBeVisible();
  await expect(page.locator('.category-block[data-category="Plats"]')).toBeHidden();
  await expect(page.locator('.category-block[data-category="Desserts"]')).toBeHidden();
  await expect(page.locator('#cart-live-status')).toHaveText('Filtre du menu : Entrées.');

  // Keyboard navigation: focus 'Entrées' and press ArrowRight to move to 'Plats'
  await entreesFilter.focus();
  await page.keyboard.press('ArrowRight');
  await expect(platsFilter).toBeFocused();
  await expect(platsFilter).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.category-block[data-category="Plats"]')).toBeVisible();
  await expect(page.locator('.category-block[data-category="Entrées"]')).toBeHidden();

  // Press Home to return to 'Tous'
  await page.keyboard.press('Home');
  await expect(allFilter).toBeFocused();
  await expect(allFilter).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.category-block[data-category="Entrées"]')).toBeVisible();
  await expect(page.locator('.category-block[data-category="Plats"]')).toBeVisible();
  await expect(page.locator('.category-block[data-category="Desserts"]')).toBeVisible();
});

test('delivery estimate banner and note character counter update dynamically', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Add item to cart and navigate to delivery step
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();
  await page.locator('#cart-validate').click();

  // Verify delivery estimate banner is visible
  const estimateBanner = page.locator('.delivery-estimate-banner');
  await expect(estimateBanner).toBeVisible();
  await expect(estimateBanner).toContainText('Aucune livraison n’est demandée dans cette démonstration.');

  // Verify note character counter
  const noteTextarea = page.locator('#delivery-note');
  const noteCounter = page.locator('#delivery-note-counter');
  await expect(noteCounter).toHaveText('0 / 150');

  // Fill in note and check counter update
  await noteTextarea.fill('Sans piment s\'il vous plaît');
  await expect(noteCounter).toHaveText('27 / 150');
  await expect(noteCounter).not.toHaveClass(/warning/);

  // Fill text long enough to trigger warning (>130 chars)
  const longNote = 'A'.repeat(135);
  await noteTextarea.fill(longNote);
  await expect(noteCounter).toHaveText('135 / 150');
  await expect(noteCounter).toHaveClass(/warning/);
});

test('cart stepper buttons update aria-label and title dynamically based on item quantity', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Add 1 item and open cart
  const addToCartButton = page.locator('.add-to-cart').first();
  await addToCartButton.click();
  await page.locator('#header-cart-toggle').click();

  const minusBtn = page.locator('.cart-stepper button[data-change="-"]');
  const plusBtn = page.locator('.cart-stepper button[data-change="+"]');

  // At quantity 1: minus button should indicate removal
  await expect(minusBtn).toHaveAttribute('aria-label', /Retirer .* du panier/);
  await expect(minusBtn).toHaveAttribute('title', 'Retirer du panier');
  await expect(plusBtn).toHaveAttribute('title', 'Augmenter la quantité');

  // Increment quantity to 2
  await plusBtn.click();

  // At quantity 2: minus button should indicate decrease
  await expect(minusBtn).toHaveAttribute('aria-label', /Diminuer la quantité de .*/);
  await expect(minusBtn).toHaveAttribute('title', 'Diminuer la quantité');
});

test('contact section clearly identifies the form as a local demonstration', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('#contact').scrollIntoViewIfNeeded();

  await expect(page.locator('.form-demo-notice')).toContainText('Formulaire de test');
  await expect(page.locator('.form-demo-notice')).toContainText('Rien n’est envoyé ni sauvegardé');
  await expect(page.locator('#copy-phone-btn')).toHaveCount(0);
});

test('menu action buttons update title tooltips dynamically on cart interaction', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  const firstAddBtn = page.locator('.add-to-cart').first();
  await expect(firstAddBtn).toHaveAttribute('title', 'Ajouter Soupe de haricot noir au panier');

  // Click to add item to cart
  await firstAddBtn.click();

  // Title attribute should update with in-cart count
  await expect(firstAddBtn).toHaveAttribute('title', 'Ajouter Soupe de haricot noir au panier (1 dans le panier)');

  // The footer exposes the project attribution, not unverified restaurant profiles.
  await expect(page.locator('.footer-credit a')).toHaveAttribute('href', 'https://github.com/sudomarc');
  await expect(page.locator('.footer-socials')).toHaveCount(0);
});

test('Ctrl+Enter shortcut submits contact and checkout delivery forms', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // 1. Contact form submission via Ctrl+Enter
  await page.locator('#contact').scrollIntoViewIfNeeded();
  await page.locator('#contact-nom').fill('Aissatou Bah');
  await page.locator('#contact-telephone').fill('000000000');
  const contactTextarea = page.locator('#contact-message');
  await contactTextarea.fill('Bonjour, quelle est votre offre traiteur ?');
  await contactTextarea.focus();

  // Press Control+Enter to submit
  await page.keyboard.press('Control+Enter');

  // Verify success message panel is displayed
  await expect(page.locator('.contact-success-panel')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('.contact-success-panel h4')).toContainText('Aissatou Bah');

  // 2. Checkout delivery form submission via Ctrl+Enter
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();
  await page.locator('#cart-validate').click(); // Navigate to delivery step

  await page.locator('input[name="name"]').fill('Mamadou Diallo');
  await page.locator('input[name="phone"]').fill('000000000');
  await page.locator('input[name="address"]').fill('Kaloum, Conakry');
  const deliveryNote = page.locator('#delivery-note');
  await deliveryNote.fill('Piment à part SVP');
  await deliveryNote.focus();

  // Press Control+Enter in checkout form
  await page.keyboard.press('Control+Enter');

  // Verify transition to payment step
  await expect(page.locator('.payment-step')).toBeVisible();
});

test('cart drawer close button and checkout action button present descriptive ARIA labels and tooltip shortcut hints', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Add item and open cart
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();

  // Verify drawer close button title attribute
  const drawerCloseBtn = page.locator('#drawer-close');
  await expect(drawerCloseBtn).toHaveAttribute('title', 'Fermer le panier (Échap)');

  // Verify step 1 cart-validate button title and aria-label attributes
  const validateBtn = page.locator('#cart-validate');
  await expect(validateBtn).toHaveAttribute('aria-label', /Valider ma commande \(\d[\d\s]* GNF\)/);
  await expect(validateBtn).toHaveAttribute('title', /Valider ma commande \(Total : \d[\d\s]* GNF\)/);

  // Advance to delivery step
  await validateBtn.click();
  await expect(validateBtn).toHaveAttribute('aria-label', 'Choisir le mode de paiement (Ctrl+Entrée)');
  await expect(validateBtn).toHaveAttribute('title', 'Choisir le mode de paiement [Ctrl+Entrée]');
});

test('telephone input fields specify inputmode="tel" for optimized mobile keyboard layout', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // 1. Contact telephone input
  const contactPhone = page.locator('#contact-telephone');
  await expect(contactPhone).toHaveAttribute('inputmode', 'tel');

  // 2. Checkout delivery telephone input
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();
  await page.locator('#cart-validate').click(); // Navigate to delivery step
  const deliveryPhone = page.locator('#delivery-phone');
  await expect(deliveryPhone).toHaveAttribute('inputmode', 'tel');

  // 3. Orange Money telephone input
  await page.locator('input[name="name"]').fill('Demo User');
  await page.locator('input[name="phone"]').fill('000000000');
  await page.locator('input[name="address"]').fill('Kaloum, Conakry');
  await page.locator('#cart-validate').click(); // Navigate to payment step
  await page.locator('[data-payment="orange_money"]').click(); // Open Orange Money form
  const omPhone = page.locator('#om-phone');
  await expect(omPhone).toHaveAttribute('inputmode', 'tel');
});

test('payment options present descriptive ARIA attributes and support arrow key navigation', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Add item to cart and navigate to payment step
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();
  await page.locator('#cart-validate').click(); // Delivery step
  await page.locator('input[name="name"]').fill('Demo User');
  await page.locator('input[name="phone"]').fill('000000000');
  await page.locator('input[name="address"]').fill('Kaloum, Conakry');
  await page.locator('#cart-validate').click(); // Payment step

  const omOption = page.locator('[data-payment="orange_money"]');
  const codOption = page.locator('[data-payment="cod"]');
  const backBtn = page.locator('#back-to-delivery');

  // Verify ARIA labels and tooltips
  await expect(omOption).toHaveAttribute('aria-label', 'Tester l’option Orange Money');
  await expect(omOption).toHaveAttribute('title', 'Simuler l’option Orange Money');
  await expect(codOption).toHaveAttribute('aria-label', 'Tester l’option paiement à la livraison');
  await expect(codOption).toHaveAttribute('title', 'Simuler le paiement à la livraison');
  await expect(backBtn).toHaveAttribute('aria-label', "Retourner à l'étape des informations de livraison");

  // Verify initial focus is on first option
  await expect(omOption).toBeFocused();

  // Press ArrowDown to navigate to COD option
  await page.keyboard.press('ArrowDown');
  await expect(codOption).toBeFocused();

  // Press ArrowUp to navigate back to Orange Money
  await page.keyboard.press('ArrowUp');
  await expect(omOption).toBeFocused();
});

test('in-page anchor links transfer focus to target section and announce section title via live status', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Click hero CTA link "Voir le menu" (#menu)
  const menuCtaLink = page.locator('.hero-actions a[href="#menu"]');
  await menuCtaLink.click();

  const menuSection = page.locator('#menu');
  await expect(menuSection).toBeFocused();

  const liveStatus = page.locator('#cart-live-status');
  await expect(liveStatus).toHaveText(/Navigation vers la section : .*/);
});

test('footer exposes only the verified project attribution and no placeholder social profiles', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('.site-footer').scrollIntoViewIfNeeded();

  await expect(page.locator('.footer-credit a')).toHaveAttribute('href', 'https://github.com/sudomarc');
  await expect(page.locator('.footer-socials')).toHaveCount(0);
});

test('Orange Money order confirmation presents copy transaction reference button with live status feedback', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/', { waitUntil: 'networkidle' });

  // Add item to cart and navigate to checkout
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();
  await page.locator('#cart-validate').click();

  // Fill delivery details
  await page.locator('input[name="name"]').fill('Mamadou Diallo');
  await page.locator('input[name="phone"]').fill('000000000');
  await page.locator('input[name="address"]').fill('Kaloum, Conakry');
  await page.locator('#cart-validate').click();

  // Select Orange Money payment option
  await page.locator('[data-payment="orange_money"]').click();
  await page.locator('input[name="omPhone"]').fill('000000000');
  await page.locator('#cart-validate').click();

  // Wait for order confirmation
  await expect(page.locator('.cart-confirmation h4')).toContainText('Simulation terminée', { timeout: 5000 });

  // Verify copy transaction reference button is present with proper ARIA attributes
  const copyRefBtn = page.locator('#copy-ref-btn');
  await expect(copyRefBtn).toBeVisible();
  await expect(copyRefBtn).toHaveAttribute('aria-label', 'Copier la référence de démonstration');
  await expect(copyRefBtn).toHaveAttribute('title', 'Copier la référence de démonstration');

  // Click copy button and verify state and screen reader announcement
  await copyRefBtn.click();
  await expect(copyRefBtn).toHaveClass(/copied/);
  await expect(copyRefBtn.locator('.copy-btn-text')).toHaveText('Copié ! ✓');

  const liveStatus = page.locator('#cart-live-status');
  await expect(liveStatus).toHaveText('Référence de démonstration copiée dans le presse-papier.');
});

test('contact form submission sets aria-busy, displays loading spinner, announces live status, and transfers focus on submit and reset', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  await page.locator('#contact').scrollIntoViewIfNeeded();
  await page.locator('#contact-nom').fill('Fanta Camara');
  await page.locator('#contact-telephone').fill('+224 621 11 22 33');
  await page.locator('#contact-message').fill('Bonjour, acceptez-vous les réservations de groupe ?');

  const contactForm = page.locator('#restaurant-contact-form');
  const submitBtn = page.locator('#contact-submit');

  // Submit form
  await submitBtn.click();

  // Verify aria-busy and spinner during submission
  await expect(contactForm).toHaveAttribute('aria-busy', 'true');
  await expect(submitBtn).toContainText('Vérification en cours…');

  const liveStatus = page.locator('#cart-live-status');
  await expect(liveStatus).toHaveText('Test du formulaire en cours… Aucun message ne sera envoyé.');

  // Wait for success panel
  const successPanel = page.locator('.contact-success-panel');
  await expect(successPanel).toBeVisible({ timeout: 5000 });
  await expect(successPanel.locator('h4')).toContainText('Fanta Camara');

  // Verify focus transferred to reset button
  const resetBtn = page.locator('#contact-reset');
  await expect(resetBtn).toBeFocused();
  await expect(liveStatus).toHaveText('Formulaire testé : aucun message n’a été envoyé.');

  // Click reset button
  await resetBtn.click();

  // Verify form is restored and focus returns to name input
  const nameInput = page.locator('#contact-nom');
  await expect(nameInput).toBeVisible();
  await expect(nameInput).toBeFocused();
  await expect(liveStatus).toHaveText('Formulaire réinitialisé.');
});

test('footer category links navigate to menu and automatically select category tab', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Scroll to footer
  await page.locator('.site-footer').scrollIntoViewIfNeeded();

  // Click "Entrées" link in footer "Notre Carte" column
  const entreesFooterLink = page.locator('.footer-column a[data-category="Entrées"]');
  await expect(entreesFooterLink).toBeVisible();
  await entreesFooterLink.click();

  // Verify focus transferred to #menu
  const menuSection = page.locator('#menu');
  await expect(menuSection).toBeFocused();

  // Verify 'Entrées' category filter tab is automatically selected
  const entreesFilter = page.locator('.menu-filter-btn[data-category="Entrées"]');
  await expect(entreesFilter).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.category-block[data-category="Entrées"]')).toBeVisible();
  await expect(page.locator('.category-block[data-category="Plats"]')).toBeHidden();

  // Verify live status announcement
  const liveStatus = page.locator('#cart-live-status');
  await expect(liveStatus).toHaveText('Filtre du menu : Entrées.');
});

test('checkout back navigation buttons present descriptive ARIA labels and title tooltips', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Add item and open cart drawer
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();

  // Navigate to Delivery step
  await page.locator('#cart-validate').click();
  const backToCartBtn = page.locator('#back-to-cart');
  await expect(backToCartBtn).toHaveAttribute('aria-label', 'Retour au panier de commande');
  await expect(backToCartBtn).toHaveAttribute('title', 'Retourner au panier');

  // Fill delivery info and navigate to Payment step
  await page.locator('input[name="name"]').fill('Demo User');
  await page.locator('input[name="phone"]').fill('000000000');
  await page.locator('input[name="address"]').fill('Kaloum, Conakry');
  await page.locator('#cart-validate').click();

  // Select Orange Money option to navigate to simulation step
  await page.locator('[data-payment="orange_money"]').click();
  const backToPaymentBtn = page.locator('#back-to-payment');
  await expect(backToPaymentBtn).toHaveAttribute('aria-label', 'Retour au choix du mode de paiement');
  await expect(backToPaymentBtn).toHaveAttribute('title', 'Retourner aux modes de paiement');
});

test('empty cart CTA closes drawer, transfers focus to menu section, and announces section navigation', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  // Open cart drawer while cart is empty
  await page.locator('#header-cart-toggle').click();

  const emptyCta = page.locator('#empty-cart-cta');
  await expect(emptyCta).toBeVisible();
  await expect(emptyCta).toHaveAttribute('aria-label', 'Fermer le panier et parcourir la carte du menu');
  await expect(emptyCta).toHaveAttribute('title', 'Fermer le panier et parcourir le menu');

  // Click empty cart CTA
  await emptyCta.click();

  // Verify cart drawer is closed
  const cartDrawer = page.locator('#cart-drawer');
  await expect(cartDrawer).not.toHaveClass(/is-open/);

  // Verify menu section received focus
  const menuSection = page.locator('#menu');
  await expect(menuSection).toBeFocused();

  // Verify live region announcement
  const liveStatus = page.locator('#cart-live-status');
  await expect(liveStatus).toHaveText(/Navigation vers la section : .*/);
});

test('menu search, favorites and gallery lightbox are interactive', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });

  const search = page.locator('#menu-search');
  await search.fill('pavlova');
  await expect(page.locator('.dish-card:visible')).toHaveCount(1);
  await expect(page.locator('.dish-card:visible')).toContainText('Pavlova à la mangue');

  await search.fill('');
  const favorite = page.locator('[data-favorite="Pavlova à la mangue"]');
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#favorites-toggle').click();
  await expect(page.locator('.dish-card:visible')).toHaveCount(1);
  await expect(page.locator('.dish-card:visible')).toContainText('Pavlova à la mangue');

  await page.locator('#favorites-toggle').click();
  await page.locator('.gallery-expand').first().click();
  await expect(page.locator('#gallery-lightbox')).toBeVisible();
  await page.locator('#lightbox-close').click();
  await expect(page.locator('#gallery-lightbox')).not.toBeVisible();
});

test('mobile navigation opens, closes on anchor selection, and supports Escape', async ({ page }) => {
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
});

test('demo purchase flow never exposes live payment or messaging claims', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('.add-to-cart').first().click();
  await page.locator('#header-cart-toggle').click();
  await page.locator('#cart-validate').click();
  await page.locator('input[name="name"]').fill('Demo User');
  await page.locator('input[name="phone"]').fill('000000000');
  await page.locator('input[name="address"]').fill('Adresse fictive');
  await page.locator('#cart-validate').click();
  await page.locator('[data-payment="cod"]').click();

  await expect(page.locator('.cart-confirmation h4')).toHaveText('Simulation terminée');
  await expect(page.locator('.cart-confirmation')).toContainText('Aucune commande n’a été envoyée');
  await expect(page.locator('#copy-demo-summary')).toBeVisible();
  await expect(page.locator('#open-whatsapp-btn')).toHaveCount(0);
  await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
});
