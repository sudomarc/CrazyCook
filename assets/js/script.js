/**
 * CrazyCook — Système de commande interactif & Panier
 * Moteur du panier et interactions du site.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Éléments du DOM
    const header = document.querySelector('.site-header');
    const revealItems = document.querySelectorAll('.reveal');
    const cartToggle = document.getElementById('header-cart-toggle');
    const cartDrawer = document.getElementById('cart-drawer');
    const cartOverlay = document.getElementById('cart-overlay');
    const drawerClose = document.getElementById('drawer-close');
    const cartValidateButton = document.getElementById('cart-validate');
    const cartBody = document.getElementById('cart-drawer-body');
    const cartTotalPrice = document.getElementById('cart-total-price');
    const cartCountBadge = document.getElementById('header-cart-count');
    const mobileCartToggle = document.getElementById('mobile-cart-toggle');
    const mobileCartCountBadge = document.getElementById('mobile-cart-count');
    const stickyMobileCta = document.getElementById('sticky-mobile-cta');
    const themeToggle = document.getElementById('theme-toggle');
    const footerCartToggle = document.getElementById('footer-cart-toggle');
        const cartLiveStatus = document.getElementById('cart-live-status');
    const backToTopButton = document.getElementById('back-to-top');

    // Les effets de défilement ne doivent jamais bloquer le panier ou la carte.
    const createIntersectionObserver = (callback, options) => {
        if (typeof window.IntersectionObserver !== 'function') return null;
        try {
            return new window.IntersectionObserver(callback, options);
        } catch (error) {
            console.warn('IntersectionObserver indisponible : animations désactivées.', error);
            return null;
        }
    };
    const observeSafely = (observer, target) => {
        if (!observer || !target) return false;
        try {
            observer.observe(target);
            return true;
        } catch (error) {
            console.warn('Observation de défilement impossible : animation ignorée.', error);
            return false;
        }
    };

    // Annonce vocale pour les lecteurs d'écran lors des modifications du panier
    const announceCartAction = (message) => {
        if (cartLiveStatus) {
            cartLiveStatus.textContent = '';
            setTimeout(() => {
                cartLiveStatus.textContent = message;
            }, 50);
        }
    };

    // Mise à jour dynamique des attributs d'accessibilité (aria-label & title) des boutons de panier
    const updateCartToggleLabels = () => {
        const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
        const isOpen = cartDrawer?.classList.contains('is-open');

        let label = '';
        let title = '';

        if (isOpen) {
            label = 'Fermer le panier';
            title = 'Fermer le panier (Échap)';
        } else {
            const countText = itemCount === 0 ? 'vide' : `${itemCount} article${itemCount > 1 ? 's' : ''}`;
            label = `Ouvrir le panier (${countText}) — Touche C`;
            title = `Ouvrir le panier (${countText}) [C]`;
        }

        [cartToggle, mobileCartToggle, footerCartToggle].forEach((btn) => {
            if (btn) {
                btn.setAttribute('aria-label', label);
                btn.setAttribute('title', title);
            }
        });
    };

    // Mise à jour dynamique des badges et attributs ARIA sur les cartes de plats du menu
    const updateDishBadges = () => {
        document.querySelectorAll('.add-to-cart').forEach((button) => {
            const name = button.dataset.name;
            if (!name) return;
            const item = cart.find((i) => i.name === name);
            const count = item ? item.quantity : 0;
            const card = button.closest('.dish-card');
            if (!card) return;

            let badge = card.querySelector('.dish-cart-count');
            if (count > 0) {
                if (!badge) {
                    badge = document.createElement('span');
                    badge.className = 'order-pill dish-cart-count';
                    badge.style.marginRight = '0.5rem';
                    badge.style.marginTop = '0';
                    const actions = card.querySelector('.dish-actions') || card;
                    actions.insertBefore(badge, button);
                }
                badge.textContent = `${count} dans le panier`;
                badge.hidden = false;
                button.setAttribute('aria-label', `Ajouter ${name} au panier (${count} dans le panier)`);
                button.setAttribute('title', `Ajouter ${name} au panier (${count} dans le panier)`);
            } else {
                if (badge) {
                    badge.hidden = true;
                }
                button.setAttribute('aria-label', `Ajouter ${name} au panier`);
                button.setAttribute('title', `Ajouter ${name} au panier`);
            }
        });
    };

    // Gestion de l'état simple (Panier & Étape de commande)
    let cart = [];
    let previousCart = null; // Sauvegarde temporaire pour annuler l'action "Vider le panier"
    let currentStep = 'cart'; // 'cart' | 'delivery' | 'payment' | 'processing' | 'confirmation'
    let paymentMethod = null; // 'orange_money' | 'cod'
    let transactionRef = null; // Référence simulée générée après paiement Orange Money
    const stepperElement = document.getElementById('checkout-stepper');
    let deliveryInfo = {
        name: '',
        phone: '',
        address: '',
        note: ''
    };
    let previouslyFocusedElement = null; // Élément qui avait le focus avant l'ouverture du panier

    // Gestion du défilement pour l'effet de transparence du header et la barre de CTA mobile
    const toggleHeader = () => {
        if (header) {
            header.classList.toggle('scrolled', window.scrollY > 24);
        }

        // Affichage de la barre mobile collante après avoir scrollé au-delà du hero section (min-height de 100vh)
        if (stickyMobileCta) {
            const heroHeight = document.querySelector('.hero')?.offsetHeight || window.innerHeight;
            stickyMobileCta.classList.toggle('is-visible', window.scrollY > heroHeight - 100);
        }

        // Affichage du bouton de retour en haut
        if (backToTopButton) {
            backToTopButton.hidden = window.scrollY <= 400;
        }
    };

    backToTopButton?.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        const mainContent = document.getElementById('main-content');
        if (mainContent) {
            mainContent.focus({ preventScroll: true });
        }
        announceCartAction('Retour en haut de la page.');
    });

    // Mise à jour de l'état visuel du stepper de checkout
    const updateStepper = () => {
        if (!stepperElement) return;

        // On cache le stepper si le panier est vide ou si on est en confirmation/chargement
        if (cart.length === 0 || currentStep === 'processing' || currentStep === 'confirmation') {
            stepperElement.hidden = true;
            return;
        }

        stepperElement.hidden = false;

        const steps = ['cart', 'delivery', 'payment'];
        const currentIdx = steps.indexOf(currentStep === 'orange_money_form' ? 'payment' : currentStep);

        const stepItems = stepperElement.querySelectorAll('.step-item');
        const stepLines = stepperElement.querySelectorAll('.step-line');

        stepItems.forEach((item, idx) => {
            const stepName = item.dataset.step;
            item.classList.remove('active', 'completed');
            item.removeAttribute('aria-current');

            if (idx < currentIdx) {
                item.classList.add('completed');
                item.setAttribute('role', 'button');
                item.setAttribute('tabindex', '0');
                const labelText = item.querySelector('.step-label')?.textContent || stepName;
                item.setAttribute('aria-label', `Retourner à l'étape ${labelText}`);
            } else if (idx === currentIdx) {
                item.classList.add('active');
                item.setAttribute('aria-current', 'step');
                item.removeAttribute('role');
                item.removeAttribute('tabindex');
                item.removeAttribute('aria-label');
            } else {
                item.removeAttribute('role');
                item.removeAttribute('tabindex');
                item.removeAttribute('aria-label');
            }
        });

        stepLines.forEach((line, idx) => {
            line.classList.remove('active', 'completed');
            if (idx < currentIdx) {
                line.classList.add('completed');
            } else if (idx === currentIdx) {
                line.classList.add('active');
            }
        });
    };

    // Formatage des prix en GNF (ex: 16 000 GNF)
    const formatPrice = (value) => `${value.toLocaleString('fr-FR')} GNF`;

    // SÉCURITÉ : échappe le HTML avant d'injecter des données saisies par
    // l'utilisateur (nom, téléphone, adresse, note) dans innerHTML.
    // Sans ça, un input du type "><img src=x onerror=alert(1)> exécute du JS (XSS).
    const escapeHtml = (str) => String(str ?? '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[ch]));

    // Calcul du sous-total du panier
    const getSubtotal = () => cart.reduce((total, item) => total + item.quantity * item.price, 0);

    // Destination WhatsApp conservée depuis l'ancienne intégration CrazyCook.
    // Le site ouvre un message prérempli ; l'utilisateur doit lui-même l'envoyer.
    const WHATSAPP_PHONE = document.body.dataset.whatsappPhone?.replace(/\D/g, '') || '224628069479';
    const buildWhatsAppOrderUrl = () => {
        if (!/^\d{8,15}$/.test(WHATSAPP_PHONE)) return '';

        const deliveryFee = 2000;
        const paymentLabel = paymentMethod === 'orange_money'
            ? 'Orange Money (simulation uniquement' + (transactionRef ? ', référence ' + transactionRef : '') + ' — aucun paiement réalisé)'
            : 'Espèces à la livraison (simulation uniquement)';
        const items = cart.map((item) =>
            '• ' + item.quantity + ' × ' + item.name + ' — ' + formatPrice(item.price * item.quantity)
        );
        const message = [
            'Bonjour CrazyCook,',
            '',
            'Je souhaite transmettre cette demande :',
            '',
            ...items,
            '',
            'Sous-total : ' + formatPrice(getSubtotal()),
            'Frais de livraison indicatifs : ' + formatPrice(deliveryFee),
            'Total indicatif : ' + formatPrice(getSubtotal() + deliveryFee),
            '',
            'Option choisie : ' + paymentLabel,
            '',
            'Informations de contact :',
            'Nom : ' + deliveryInfo.name,
            'Téléphone : ' + deliveryInfo.phone,
            'Adresse : ' + deliveryInfo.address,
            ...(deliveryInfo.note ? ['Note : ' + deliveryInfo.note] : []),
            '',
            'Message préparé depuis le site CrazyCook. Aucune commande ni aucun paiement ne sont confirmés par le site. Merci de confirmer la disponibilité et les modalités.'
        ].join('\n');
        return 'https://wa.me/' + WHATSAPP_PHONE + '?text=' + encodeURIComponent(message);
    };

    // Déclenchement de l'animation CSS (bump/pulse) sur le badge du panier
    const bumpBadge = () => {
        if (cartCountBadge) {
            cartCountBadge.classList.remove('bump');
            // Force un reflow pour relancer l'animation CSS
            void cartCountBadge.offsetWidth;
            cartCountBadge.classList.add('bump');
        }
        if (mobileCartCountBadge) {
            mobileCartCountBadge.classList.remove('bump');
            // Force un reflow pour relancer l'animation CSS
            void mobileCartCountBadge.offsetWidth;
            mobileCartCountBadge.classList.add('bump');
        }
    };

    /* ---------- THEMES: gestion du thème sombre (persist + respect prefers-color-scheme) ---------- */
    const THEME_KEY = 'crazycook:theme';
    const applyTheme = (theme) => {
        const themeIcon = document.getElementById('theme-icon');
        if (theme === 'dark') {
            document.documentElement.setAttribute('data-theme', 'dark');
            themeToggle?.setAttribute('aria-pressed', 'true');
            themeToggle?.setAttribute('aria-label', 'Basculer le thème clair — Touche T');
            themeToggle?.setAttribute('title', 'Basculer le thème clair [T]');
            if (themeIcon) {
                themeIcon.setAttribute('d', 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z');
                themeIcon.setAttribute('fill', 'currentColor');
            }
            announceCartAction('Thème sombre activé.');
        } else {
            document.documentElement.removeAttribute('data-theme');
            themeToggle?.setAttribute('aria-pressed', 'false');
            themeToggle?.setAttribute('aria-label', 'Basculer le thème sombre — Touche T');
            themeToggle?.setAttribute('title', 'Basculer le thème sombre [T]');
            if (themeIcon) {
                themeIcon.setAttribute('d', 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 6a6 6 0 100 12 6 6 0 000-12z');
                themeIcon.setAttribute('fill', 'none');
            }
            announceCartAction('Thème clair activé.');
        }
        try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignore */ }
    };

    // Initial theme au chargement
    (function initTheme() {
        try {
            const saved = localStorage.getItem(THEME_KEY);
            if (saved) { applyTheme(saved); return; }
        } catch (e) {}
        const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        applyTheme(prefersDark ? 'dark' : 'light');
    }());

    themeToggle?.addEventListener('click', () => {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

        // Ajouter la classe de rotation de l'icône de thème
        themeToggle.classList.add('theme-toggle-rotated');
        setTimeout(() => {
            themeToggle.classList.remove('theme-toggle-rotated');
        }, 450);

        applyTheme(isDark ? 'light' : 'dark');
    });

    /* ---------- Image skeleton helper (appelé depuis l'attribut onload/onerror des images) ---------- */
    // Note : imageLoaded et imageFailed sont définis de manière globale et en ligne dans index.html
    // pour éviter toute condition de course (race condition) avec le chargement des images.
    // Utilisation d'un IntersectionObserver pour ne lancer le timeout de sécurité que lorsque l'image commence à s'approcher de la zone visible (lazy loading).
    const imageFallbackObserver = createIntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                const imgEl = entry.target;
                setTimeout(() => {
                    if (!imgEl.classList.contains('loaded') && typeof window.imageFailed === 'function') {
                        window.imageFailed(imgEl);
                    }
                }, 3500);
                obs.unobserve(imgEl);
            }
        });
    }, { rootMargin: '200px 0px' });

    document.querySelectorAll('.skeleton-img').forEach((imgEl) => {
        observeSafely(imageFallbackObserver, imgEl);
    });

    /* ---------- Micro-feedback +1 lors de l'ajout au panier ---------- */
    const showAddFeedback = (button) => {
        if (!(button instanceof HTMLElement)) return;
        const rect = button.getBoundingClientRect();
        const el = document.createElement('span');
        el.className = 'add-feedback';
        el.textContent = '+1';
        // Positionnement fixe pour éviter overflow/positioning complexe
        el.style.left = `${rect.left + rect.width / 2}px`;
        el.style.top = `${rect.top - 6}px`;
        el.style.transform = 'translate(-50%, 0)';
        el.style.position = 'fixed';
        document.body.appendChild(el);
        // Vibrate si supporté
        try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) {}
        // Retirer après animation
        setTimeout(() => { el.remove(); }, 700);
    };

    // Rendu dynamique du tiroir panier selon l'étape actuelle
    const renderCart = (focusInfo = null) => {
        if (!cartBody) return;

        // Synchroniser le stepper et les labels des boutons du panier
        updateStepper();
        updateCartToggleLabels();
        updateDishBadges();

        // Mise à jour du badge dans le header
        const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
        if (cartCountBadge) {
            cartCountBadge.textContent = itemCount;
        }
        if (mobileCartCountBadge) {
            mobileCartCountBadge.textContent = itemCount;
        }

        // Si le panier est vide
        if (cart.length === 0) {
            cartBody.innerHTML = `
                <div class="empty-state-container">
                    <p class="empty-state-text">Ajoutez un plat pour commencer.</p>
                    ${previousCart && previousCart.length > 0 ? `
                        <button type="button" class="button button-light" id="undo-clear-cart-btn" aria-label="Restaurer les articles annulés du panier" title="Restaurer les articles annulés">Restaurer le panier ↩</button>
                    ` : ''}
                    <button type="button" class="button button-dark" id="empty-cart-cta" aria-label="Fermer le panier et parcourir la carte du menu" title="Fermer le panier et parcourir le menu">Découvrir le menu</button>
                </div>
            `;
            if (cartTotalPrice) cartTotalPrice.textContent = '0 GNF';
            if (cartValidateButton) {
                cartValidateButton.textContent = 'Continuer';
                cartValidateButton.hidden = true; // Cacher le bouton si vide sans style inline
            }

            if (focusInfo) {
                const undoBtn = document.getElementById('undo-clear-cart-btn');
                const emptyCta = document.getElementById('empty-cart-cta');
                setTimeout(() => (undoBtn || emptyCta || drawerClose)?.focus(), 50);
            }
            return;
        }

        // Afficher le bouton de validation s'il y a des articles
        if (cartValidateButton) {
            cartValidateButton.hidden = false;
        }

        // ÉTAPE 1 : Affichage du panier classique
        if (currentStep === 'cart') {
            cartBody.innerHTML = `
                ${cart.length >= 2 ? `
                    <div class="cart-items-header">
                        <span class="cart-items-count">${itemCount} article${itemCount > 1 ? 's' : ''}</span>
                        <button type="button" class="cart-clear-all" id="clear-cart-btn" aria-label="Vider tous les articles du panier" title="Vider tous les articles du panier">Vider le panier</button>
                    </div>
                ` : ''}
                <div class="cart-items">
                    ${cart.map((item) => `
                        <article class="cart-item-card">
                            <div class="cart-item-card__top">
                                <div>
                                    <strong>${item.name}</strong>
                                    <p>${formatPrice(item.price)} / unité</p>
                                </div>
                                <button type="button" class="cart-remove" data-remove="${item.name}" aria-label="Supprimer ${item.name} du panier">Supprimer</button>
                            </div>
                            <div class="cart-item-card__meta">
                                <div class="cart-stepper">
                                    <button type="button" data-change="-" data-name="${item.name}" aria-label="${item.quantity === 1 ? `Retirer ${item.name} du panier` : `Diminuer la quantité de ${item.name}`}" title="${item.quantity === 1 ? 'Retirer du panier' : 'Diminuer la quantité'}">−</button>
                                    <span aria-live="polite" aria-label="Quantité de ${item.name} : ${item.quantity}">${item.quantity}</span>
                                    <button type="button" data-change="+" data-name="${item.name}" aria-label="Augmenter la quantité de ${item.name}" title="Augmenter la quantité">+</button>
                                </div>
                                <strong>${formatPrice(item.quantity * item.price)}</strong>
                            </div>
                        </article>
                    `).join('')}
                </div>
            `;
            if (cartTotalPrice) cartTotalPrice.textContent = formatPrice(getSubtotal());
            if (cartValidateButton) {
                cartValidateButton.textContent = 'Continuer';
                cartValidateButton.setAttribute('aria-label', `Continuer (${formatPrice(getSubtotal())})`);
                cartValidateButton.setAttribute('title', `Continuer (Total : ${formatPrice(getSubtotal())})`);
            }

            if (focusInfo) {
                let targetEl = null;
                if (focusInfo.action === 'change') {
                    targetEl = cartBody.querySelector(`button[data-name="${focusInfo.name}"][data-change="${focusInfo.type}"]`);
                }
                if (!targetEl) {
                    targetEl = cartBody.querySelector(`.cart-remove[data-remove="${focusInfo.name}"]`) ||
                               cartBody.querySelector('.cart-remove') ||
                               cartBody.querySelector('.cart-stepper button');
                }
                if (targetEl) {
                    targetEl.focus();
                }
            }
            return;
        }

        // ÉTAPE 2 : Saisie des informations de livraison
        if (currentStep === 'delivery') {
            const noteLength = (deliveryInfo.note || '').length;
            cartBody.innerHTML = `
                <div class="cart-form-container">
                    <h4 class="cart-step-title">Coordonnées</h4>
                    <form class="cart-form" id="delivery-form">
                        <label for="delivery-name">
                            <span>Nom <span class="required" aria-hidden="true">*</span></span>
                            <input id="delivery-name" type="text" name="name" value="${escapeHtml(deliveryInfo.name)}" placeholder="Votre nom" autocomplete="off" required>
                        </label>
                        <label for="delivery-phone">
                            <span>Téléphone <span class="required" aria-hidden="true">*</span></span>
                            <input id="delivery-phone" type="tel" name="phone" value="${escapeHtml(deliveryInfo.phone)}" placeholder="Numéro de test" autocomplete="off" inputmode="tel" required>
                        </label>
                        <label for="delivery-address">
                            <span>Adresse <span class="required" aria-hidden="true">*</span></span>
                            <input id="delivery-address" type="text" name="address" value="${escapeHtml(deliveryInfo.address)}" placeholder="Adresse de test" autocomplete="off" required>
                        </label>
                        <label for="delivery-note">
                            <span>Note</span>
                            <textarea id="delivery-note" name="note" placeholder="Précisions (facultatif)" maxlength="150" aria-describedby="delivery-note-counter">${escapeHtml(deliveryInfo.note)}</textarea>
                            <span id="delivery-note-counter" class="contact-counter ${noteLength >= 130 ? 'warning' : ''}" aria-live="polite">${noteLength} / 150</span>
                        </label>
                        <div class="cart-actions cart-actions--delivery">
                            <button type="button" class="button button-light cart-back-btn cart-back-btn--cart" id="back-to-cart" aria-label="Retour au panier" title="Retourner au panier">Retour</button>
                        </div>
                    </form>
                </div>
            `;
            if (cartTotalPrice) cartTotalPrice.textContent = formatPrice(getSubtotal());
            if (cartValidateButton) {
                cartValidateButton.textContent = 'Continuer';
                cartValidateButton.setAttribute('aria-label', 'Continuer la simulation (Ctrl+Entrée)');
                cartValidateButton.setAttribute('title', 'Continuer la simulation [Ctrl+Entrée]');
                cartValidateButton.hidden = false;
            }
            setTimeout(() => document.getElementById('delivery-name')?.focus(), 0);
            return;
        }

        // ÉTAPE 3 : Choix du mode de paiement
        if (currentStep === 'payment') {
            cartBody.innerHTML = `
                <div class="payment-step">
                    <h4 class="cart-step-title">Options de paiement</h4>
                    <div class="payment-options" role="radiogroup" aria-label="Options de paiement de démonstration">
                        <button type="button" class="payment-option" data-payment="orange_money" aria-label="Tester Orange Money" title="Simulation Orange Money">
                            <span class="payment-option__badge payment-option__badge--om" aria-hidden="true">OM</span>
                            <span class="payment-option__label">
                                <strong>Orange Money</strong>
                                <small>Simulation</small>
                            </span>
                        </button>
                        <button type="button" class="payment-option" data-payment="cod" aria-label="Tester le paiement en espèces" title="Simulation espèces">
                            <span class="payment-option__badge" aria-hidden="true">💵</span>
                            <span class="payment-option__label">
                                <strong>Espèces</strong>
                                <small>Simulation</small>
                            </span>
                        </button>
                    </div>
                    <button type="button" class="button button-light cart-back-btn cart-back-btn--delivery" id="back-to-delivery" aria-label="Retourner à l'étape des informations de livraison" title="Retourner aux informations de livraison">Retour</button>
                </div>
            `;
            if (cartTotalPrice) cartTotalPrice.textContent = formatPrice(getSubtotal());
            if (cartValidateButton) {
                cartValidateButton.hidden = true;
            }
            setTimeout(() => cartBody.querySelector('.payment-option')?.focus(), 0);
            return;
        }

        // ÉTAPE 3bis : Simulation du paiement Orange Money
        if (currentStep === 'orange_money_form') {
            cartBody.innerHTML = `
                <div class="om-simulation">
                    <p class="om-disclaimer"><!-- SIMULATION — pas de vrai paiement, prototype de démonstration --> Simulation uniquement.</p>
                    <h4 class="cart-step-title">Orange Money</h4>
                    <p class="cart-amount-info">Montant fictif : <strong>${formatPrice(getSubtotal() + 2000)}</strong></p>
                    <form class="cart-form" id="om-form">
                        <label for="om-phone">
                            <span>Numéro Orange Money <span class="required" aria-hidden="true">*</span></span>
                            <input id="om-phone" type="tel" name="omPhone" value="${escapeHtml(deliveryInfo.phone)}" placeholder="Ex: 628 06 94 79" autocomplete="tel" inputmode="tel" required>
                        </label>
                    </form>
                    <button type="button" class="button button-light cart-back-btn cart-back-btn--payment" id="back-to-payment" aria-label="Retour au choix du mode de paiement" title="Retourner aux modes de paiement">Retour</button>
                </div>
            `;
            if (cartValidateButton) {
                cartValidateButton.textContent = 'Continuer';
                cartValidateButton.setAttribute('aria-label', 'Continuer Orange Money (Ctrl+Entrée)');
                cartValidateButton.setAttribute('title', 'Continuer Orange Money [Ctrl+Entrée]');
                cartValidateButton.hidden = false;
            }
            setTimeout(() => document.getElementById('om-phone')?.focus(), 0);
            return;
        }

        // ÉTAPE 3ter : Chargement (simulation de traitement du paiement)
        if (currentStep === 'processing') {
            cartBody.innerHTML = `
                <div class="om-processing">
                    <div class="om-spinner" aria-hidden="true"></div>
                    <p>Simulation en cours…</p>
                </div>
            `;
            if (cartValidateButton) {
                cartValidateButton.hidden = true;
            }
            return;
        }

        // ÉTAPE 4 : Récapitulatif
        if (currentStep === 'confirmation') {
            const deliveryFee = 2000;
            const totalWithDelivery = getSubtotal() + deliveryFee;
            const paymentLabel = paymentMethod === 'orange_money' ? 'Orange Money (simulation)' : 'Espèces (simulation)';

            cartBody.innerHTML = `
                <div class="cart-confirmation">
                    <h4 class="cart-confirmation-title">
                        Récapitulatif
                    </h4>
                    ${paymentMethod === 'orange_money' ? `
                        <p class="cart-ref-text">
                            Référence de simulation : <strong id="cart-ref-code">${transactionRef}</strong>
                            <button type="button" id="copy-ref-btn" class="copy-btn" aria-label="Copier la référence de simulation" title="Copier la référence de simulation">
                                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                </svg>
                                <span class="copy-btn-text">Copier</span>
                            </button>
                        </p>
                    ` : ''}
                    <p class="cart-congrats-text">Votre récapitulatif est prêt. Vous pouvez l’ouvrir dans WhatsApp et envoyer le message après vérification.</p>
                    <p><strong>Nom :</strong> ${escapeHtml(deliveryInfo.name)}</p>
                    <p><strong>Téléphone :</strong> ${escapeHtml(deliveryInfo.phone)}</p>
                    <p><strong>Adresse de test :</strong> ${escapeHtml(deliveryInfo.address)}</p>
                    <p><strong>Option :</strong> ${paymentLabel}</p>
                    <div class="cart-summary cart-summary--confirmation">
                        <div class="cart-summary__row"><span>Sous-total</span><strong>${formatPrice(getSubtotal())}</strong></div>
                        <div class="cart-summary__row"><span>Frais fictifs</span><strong>${formatPrice(deliveryFee)}</strong></div>
                        <div class="cart-summary__row"><span>Total fictif</span><strong>${formatPrice(totalWithDelivery)}</strong></div>
                    </div>
                    <div class="cart-confirmation-actions">
                        <a class="button button-dark full" id="open-whatsapp-btn" href="${buildWhatsAppOrderUrl()}" target="_blank" rel="noopener noreferrer" aria-label="Ouvrir le récapitulatif dans WhatsApp" title="Ouvrir le récapitulatif dans WhatsApp">Continuer sur WhatsApp <span aria-hidden="true">↗</span></a>
                        <button type="button" class="button button-light full" id="copy-demo-summary" aria-label="Copier le récapitulatif" title="Copier le récapitulatif">Copier le récapitulatif</button>
                        <button type="button" class="button button-light full" id="restart-order" aria-label="Recommencer" title="Recommencer">Recommencer</button>
                    </div>
                </div>
            `;
            if (cartTotalPrice) cartTotalPrice.textContent = formatPrice(totalWithDelivery);
            if (cartValidateButton) {
                cartValidateButton.hidden = true; // Cacher le bouton principal car on a les boutons de confirmation
            }
            setTimeout(() => document.getElementById('copy-demo-summary')?.focus(), 0);
        }
    };

    // Navigation au clic ou clavier sur les étapes complétées du stepper
    const handleStepperStepClick = (targetItem) => {
        if (!targetItem || !targetItem.classList.contains('completed')) return;
        const targetStep = targetItem.dataset.step;
        if (targetStep === 'cart' || targetStep === 'delivery' || targetStep === 'payment') {
            currentStep = targetStep;
            const labelText = targetItem.querySelector('.step-label')?.textContent || targetStep;
            announceCartAction(`Retour à l'étape ${labelText}.`);
            renderCart();
        }
    };

    stepperElement?.addEventListener('click', (e) => {
        const stepItem = e.target.closest('.step-item.completed');
        if (stepItem) {
            handleStepperStepClick(stepItem);
        }
    });

    stepperElement?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            const stepItem = e.target.closest('.step-item.completed');
            if (stepItem) {
                e.preventDefault();
                handleStepperStepClick(stepItem);
            }
        }
    });

    // Ouvrir le tiroir panier
    const openCart = () => {
        if (!cartDrawer) return;
        // Sauvegarder l'élément actif pour pouvoir lui restituer le focus à la fermeture
        previouslyFocusedElement = document.activeElement;

        cartDrawer.classList.add('is-open');
        cartDrawer.setAttribute('aria-hidden', 'false');
        cartOverlay?.classList.add('is-visible');
        cartToggle?.setAttribute('aria-expanded', 'true');
        mobileCartToggle?.setAttribute('aria-expanded', 'true');
        updateCartToggleLabels();

        // Ajouter la classe de blocage du défilement
        document.body.classList.add('cart-open');
        updateCartToggleLabels();

        // Mettre le focus sur le bouton de fermeture pour une navigation au clavier fluide
        setTimeout(() => {
            if (drawerClose) {
                drawerClose.focus();
            }
        }, 50);
    };

    // Fermer le tiroir panier
    const closeCart = () => {
        if (!cartDrawer) return;
        cartDrawer.classList.remove('is-open');
        cartDrawer.setAttribute('aria-hidden', 'true');
        cartOverlay?.classList.remove('is-visible');
        cartToggle?.setAttribute('aria-expanded', 'false');
        mobileCartToggle?.setAttribute('aria-expanded', 'false');
        updateCartToggleLabels();

        // Retirer la classe de blocage du défilement
        document.body.classList.remove('cart-open');
        updateCartToggleLabels();

        // Restituer le focus à l'élément précédemment actif
        if (previouslyFocusedElement && typeof previouslyFocusedElement.focus === 'function') {
            previouslyFocusedElement.focus();
        }
    };

    // Ajouter un élément au panier
    const addToCart = (name, price) => {
        previousCart = null; // Réinitialiser l'historique d'annulation si nouvel ajout
        const existingItem = cart.find((item) => item.name === name);
        if (existingItem) {
            existingItem.quantity += 1;
        } else {
            cart.push({ name, price, quantity: 1 });
        }
        announceCartAction(`${name} ajouté au panier.`);
        bumpBadge();
        renderCart();
    };

    // Mettre à jour les quantités d'un plat
    const updateQuantity = (name, delta) => {
        cart = cart
            .map((item) => item.name === name ? { ...item, quantity: item.quantity + delta } : item)
            .filter((item) => item.quantity > 0);
        const currentItem = cart.find(item => item.name === name);
        if (currentItem) {
            announceCartAction(`Quantité de ${name} : ${currentItem.quantity}`);
        } else {
            announceCartAction(`${name} retiré du panier.`);
        }
        renderCart({ action: 'change', name, type: delta > 0 ? '+' : '-' });
    };

    // Supprimer un plat du panier
    const removeItem = (name) => {
        cart = cart.filter((item) => item.name !== name);
        announceCartAction(`${name} retiré du panier.`);
        renderCart({ action: 'remove', name });
    };

    // Gérer l'étape suivante dans le processus de commande
    const validateOrder = () => {
        if (!cart.length) return;

        if (currentStep === 'cart') {
            currentStep = 'delivery';
            renderCart();
            return;
        }

        if (currentStep === 'delivery') {
            const form = document.getElementById('delivery-form');
            if (!form) return;

            // Déclencher et vérifier la validation HTML5 native
            if (!form.reportValidity()) {
                return;
            }

            const data = new FormData(form);
            deliveryInfo = Object.fromEntries(data.entries());

            currentStep = 'payment';
            renderCart();
            return;
        }

        if (currentStep === 'orange_money_form') {
            const form = document.getElementById('om-form');
            if (!form || !form.reportValidity()) return;

            // SIMULATION — pas de vrai paiement, prototype de démonstration
            currentStep = 'processing';
            renderCart();

            setTimeout(() => {
                transactionRef = `DEMO-${Math.floor(100000 + Math.random() * 900000)}`;
                currentStep = 'confirmation';
                renderCart();
            }, 1800);
        }
    };

    // Réinitialisation complète du panier pour une nouvelle commande
    const restartOrder = () => {
        cart = [];
        currentStep = 'cart';
        paymentMethod = null;
        transactionRef = null;
        deliveryInfo = { name: '', phone: '', address: '', note: '' };
        renderCart();
        closeCart();
    };

    // Initialisation
    toggleHeader();
    window.addEventListener('scroll', toggleHeader, { passive: true });

    // Le contenu reste visible par défaut. Les animations ne sont activées
    // qu'après l'initialisation ET l'observation de tous les éléments.
    const revealObserver = createIntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.15 });

    const allRevealItemsObserved = revealObserver &&
        Array.from(revealItems).every((item) => observeSafely(revealObserver, item));

    if (allRevealItemsObserved) {
        document.documentElement.classList.add('has-reveal-observer');
    } else {
        revealItems.forEach((item) => item.classList.add('is-visible'));
    }

    // Synchronisation dynamique des liens de navigation principale avec les sections visibles
    const sectionIds = ['histoire', 'menu', 'galerie'];
    const sectionsToObserve = sectionIds
        .map(id => document.getElementById(id))
        .filter(el => el !== null);

    const navLinks = document.querySelectorAll('.main-nav a[href]');

    const syncNavObserver = createIntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = entry.target.getAttribute('id');
            const matchingLink = Array.from(navLinks).find((link) => link.getAttribute('href') === `#${id}`);
            if (!matchingLink) return;
            navLinks.forEach((link) => {
                if (link === matchingLink) {
                    link.classList.add('active');
                    link.setAttribute('aria-current', 'page');
                } else {
                    link.classList.remove('active');
                    link.removeAttribute('aria-current');
                }
            });
        });
    }, {
        root: null,
        rootMargin: '-40% 0px -55% 0px',
        threshold: 0
    });
    if (syncNavObserver) {
        sectionsToObserve.forEach((section) => observeSafely(syncNavObserver, section));
    }

    const heroSection = document.querySelector('.hero');
    const heroObserver = createIntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            navLinks.forEach((link) => {
                const hrefAttr = link.getAttribute('href');
                if (hrefAttr === 'index.html' || hrefAttr === '#') {
                    link.classList.add('active');
                    link.setAttribute('aria-current', 'page');
                } else {
                    link.classList.remove('active');
                    link.removeAttribute('aria-current');
                }
            });
        });
    }, {
        root: null,
        rootMargin: '-10% 0px -80% 0px',
        threshold: 0
    });
    observeSafely(heroObserver, heroSection);

    // Attribution des écouteurs sur les boutons "Ajouter au panier"
    document.querySelectorAll('.add-to-cart').forEach((button) => {
        button.addEventListener('click', (ev) => {
            // micro-feedback visuel + vibration
            showAddFeedback(button);
            addToCart(button.dataset.name, Number(button.dataset.price));

            // Feedback visuel temporaire sur le bouton
            if (!button.dataset.originalText) {
                button.dataset.originalText = button.textContent;
            }
            button.textContent = 'Ajouté ! ✓';
            button.classList.add('is-added');

            if (button._addedTimeout) {
                clearTimeout(button._addedTimeout);
            }
            button._addedTimeout = setTimeout(() => {
                button.textContent = button.dataset.originalText;
                button.classList.remove('is-added');
            }, 1200);
        });
    });

    // Clics sur l'icône de panier du Header
    cartToggle?.addEventListener('click', () => {
        const isOpen = cartDrawer?.classList.contains('is-open');
        if (isOpen) {
            closeCart();
        } else {
            openCart();
        }
    });

    // Clics sur l'icône de panier de la barre collante mobile
    mobileCartToggle?.addEventListener('click', () => {
        const isOpen = cartDrawer?.classList.contains('is-open');
        if (isOpen) {
            closeCart();
        } else {
            openCart();
        }
    });

    // Clics sur le lien panier du footer
    footerCartToggle?.addEventListener('click', (e) => {
        e.preventDefault();
        const isOpen = cartDrawer?.classList.contains('is-open');
        if (isOpen) {
            closeCart();
        } else {
            openCart();
        }
    });

    drawerClose?.addEventListener('click', closeCart);
    cartOverlay?.addEventListener('click', closeCart);

    // Gérer la fermeture du panier avec la touche Échap / Escape & focus trap pour l'accessibilité au clavier
    // Ainsi que l'ouverture rapide du panier via la touche 'C' et le basculement de thème via 'T'
    document.addEventListener('keydown', (e) => {
        const isOpen = cartDrawer?.classList.contains('is-open');

        if (!isOpen) {
            const activeElement = document.activeElement;
            const tagName = activeElement?.tagName.toLowerCase();
            const isInput = tagName === 'input' || tagName === 'textarea' || tagName === 'select' || activeElement?.isContentEditable;

            if (!isInput) {
                if (e.key === 'c' || e.key === 'C') {
                    e.preventDefault();
                    openCart();
                    return;
                }
                if (e.key === 't' || e.key === 'T') {
                    e.preventDefault();
                    themeToggle?.click();
                    return;
                }
            }
        }

        if (!isOpen) return;

        if (e.key === 'Escape' || e.key === 'Esc') {
            closeCart();
            return;
        }

        if (e.key === 'Tab') {
            // Liste de tous les éléments focalisables à l'intérieur du tiroir panier
            const focusableElements = cartDrawer.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
            if (focusableElements.length === 0) return;

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            if (e.shiftKey) { // Shift + Tab
                if (document.activeElement === firstElement) {
                    lastElement.focus();
                    e.preventDefault();
                }
            } else { // Tab simple
                if (document.activeElement === lastElement) {
                    firstElement.focus();
                    e.preventDefault();
                }
            }
        }
    });

    // Écoute des touches du clavier pour la navigation entre options de paiement et les raccourcis
    cartBody?.addEventListener('keydown', (event) => {
        const target = event.target;
        if (target instanceof HTMLElement && target.closest('.payment-option')) {
            const currentOption = target.closest('.payment-option');
            const options = Array.from(cartBody.querySelectorAll('.payment-option'));
            const idx = options.indexOf(currentOption);
            if (idx !== -1) {
                let nextIdx = idx;
                if (event.key === 'ArrowDown' || event.key === 'ArrowRight') nextIdx = (idx + 1) % options.length;
                else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') nextIdx = (idx - 1 + options.length) % options.length;
                else if (event.key === 'Home') nextIdx = 0;
                else if (event.key === 'End') nextIdx = options.length - 1;
                if (nextIdx !== idx) {
                    event.preventDefault();
                    options[nextIdx].focus();
                }
            }
        }

        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            const target = event.target;
            if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
                const form = target.form;
                if (form) {
                    event.preventDefault();
                    if (typeof form.requestSubmit === 'function') {
                        form.requestSubmit();
                    } else {
                        validateOrder();
                    }
                }
            }
        }
    });

    // Écoute des événements à l'intérieur du corps du panier (Boutons + / - / Supprimer / Retour / Restaurer)
    cartBody?.addEventListener('click', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;

        if (target.id === 'clear-cart-btn' || target.closest('#clear-cart-btn')) {
            previousCart = [...cart];
            cart = [];
            announceCartAction('Le panier a été vidé. Vous pouvez le restaurer.');
            renderCart({ action: 'clear' });
            return;
        }

        if (target.id === 'undo-clear-cart-btn' || target.closest('#undo-clear-cart-btn')) {
            if (previousCart && previousCart.length > 0) {
                cart = [...previousCart];
                previousCart = null;
                announceCartAction('Le panier a été restauré.');
                bumpBadge();
                renderCart({ action: 'restore' });
            }
            return;
        }

        if (target.matches('[data-remove]')) {
            removeItem(target.dataset.remove);
            return;
        }

        if (target.matches('[data-change]')) {
            updateQuantity(target.dataset.name, target.dataset.change === '+' ? 1 : -1);
            return;
        }

        if (target.id === 'back-to-cart') {
            currentStep = 'cart';
            renderCart();
            return;
        }

        if (target.id === 'back-to-delivery') {
            currentStep = 'delivery';
            renderCart();
            return;
        }

        if (target.id === 'back-to-payment') {
            currentStep = 'payment';
            renderCart();
            return;
        }

        if (target.closest('[data-payment]')) {
            const choice = target.closest('[data-payment]').dataset.payment;
            paymentMethod = choice;

            if (choice === 'orange_money') {
                currentStep = 'orange_money_form';
                renderCart();
            } else {
                // Paiement à la livraison : pas de simulation nécessaire, on confirme directement
                currentStep = 'confirmation';
                renderCart();
            }
            return;
        }

        if (target.id === 'copy-ref-btn' || target.closest('#copy-ref-btn')) {
            const copyBtn = target.closest('#copy-ref-btn') || target;
            const refEl = document.getElementById('cart-ref-code');
            if (copyBtn && refEl) {
                const textToCopy = refEl.textContent.trim();
                const doCopy = async () => {
                    try {
                        if (navigator.clipboard && navigator.clipboard.writeText) {
                            try {
                                await navigator.clipboard.writeText(textToCopy);
                            } catch (e) {
                                const textarea = document.createElement('textarea');
                                textarea.value = textToCopy;
                                textarea.style.position = 'fixed';
                                textarea.style.opacity = '0';
                                document.body.appendChild(textarea);
                                textarea.select();
                                document.execCommand('copy');
                                textarea.remove();
                            }
                        } else {
                            const textarea = document.createElement('textarea');
                            textarea.value = textToCopy;
                            textarea.style.position = 'fixed';
                            textarea.style.opacity = '0';
                            document.body.appendChild(textarea);
                            textarea.select();
                            document.execCommand('copy');
                            textarea.remove();
                        }
                        const textSpan = copyBtn.querySelector('.copy-btn-text');
                        copyBtn.classList.add('copied');
                        if (textSpan) textSpan.textContent = 'Copié ! ✓';
                        announceCartAction('Référence de simulation copiée dans le presse-papier.');
                        setTimeout(() => {
                            copyBtn.classList.remove('copied');
                            if (textSpan) textSpan.textContent = 'Copier';
                        }, 2000);
                    } catch (e) { /* fallback silencieux */ }
                };
                doCopy();
            }
            return;
        }

        if (target.id === 'copy-demo-summary' || target.closest('#copy-demo-summary')) {
            const summary = [
                'Récapitulatif CrazyCook',
                ...cart.map((item) => `${item.quantity} × ${item.name} — ${formatPrice(item.price * item.quantity)}`),
                `Total fictif : ${formatPrice(getSubtotal() + 2000)}`,
                'Simulation uniquement. Aucune commande ni aucun paiement réel.'
            ].join(String.fromCharCode(10));
            const copySummary = async () => {
                try {
                    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(summary);
                    else {
                        const textarea = document.createElement('textarea');
                        textarea.value = summary;
                        textarea.style.position = 'fixed';
                        textarea.style.opacity = '0';
                        document.body.appendChild(textarea);
                        textarea.select();
                        document.execCommand('copy');
                        textarea.remove();
                    }
                    announceCartAction('Récapitulatif copié.');
                } catch (_) {
                    announceCartAction('Copie impossible dans ce navigateur.');
                }
            };
            copySummary();
            return;
        }

        if (target.id === 'restart-order') {
            restartOrder();
            return;
        }

        if (target.id === 'empty-cart-cta' || target.closest('#empty-cart-cta')) {
            closeCart();
            const menuSection = document.getElementById('menu');
            if (menuSection) {
                if (!menuSection.hasAttribute('tabindex')) {
                    menuSection.setAttribute('tabindex', '-1');
                }
                menuSection.scrollIntoView({ behavior: 'smooth' });
                setTimeout(() => {
                    menuSection.focus({ preventScroll: true });
                    const headingText = menuSection.querySelector('h2, h3, .eyebrow')?.textContent?.trim() || 'Menu';
                    announceCartAction(`Navigation vers la section : ${headingText}`);
                }, 100);
            }
            return;
        }
    });

    // Auto-préservation en temps réel des données saisies dans le formulaire de livraison
    cartBody?.addEventListener('input', (event) => {
        const target = event.target;
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
            if (target.form && target.form.id === 'delivery-form' && target.name in deliveryInfo) {
                deliveryInfo[target.name] = target.value;
                if (target.id === 'delivery-note') {
                    const counter = document.getElementById('delivery-note-counter');
                    if (counter) {
                        const len = target.value.length;
                        counter.textContent = `${len} / 150`;
                        if (len >= 130) {
                            counter.classList.add('warning');
                        } else {
                            counter.classList.remove('warning');
                        }
                    }
                }
            }
        }
    });

    // Gestion de la soumission du formulaire de livraison
    cartBody?.addEventListener('submit', (event) => {
        if (event.target instanceof HTMLFormElement && (event.target.id === 'delivery-form' || event.target.id === 'om-form')) {
            event.preventDefault();
            validateOrder();
        }
    });

    // Écouteur sur le bouton de pied de page du tiroir
    cartValidateButton?.addEventListener('click', () => {
        if (currentStep === 'confirmation') {
            restartOrder();
            return;
        }
        validateOrder();
    });

    // Menu category filter tabs (WAI-ARIA)
    const filterBtns = Array.from(document.querySelectorAll('.menu-filter-btn'));
    const catBlocks = document.querySelectorAll('.category-block[data-category]');
    const setCategoryFilter = (targetBtn) => {
        if (!targetBtn) return;
        const cat = targetBtn.dataset.category;
        filterBtns.forEach(btn => {
            const active = btn === targetBtn;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active);
            btn.setAttribute('tabindex', active ? '0' : '-1');
        });
        catBlocks.forEach(b => { b.hidden = cat !== 'all' && b.dataset.category !== cat; });
        announceCartAction(`Filtre du menu : ${cat === 'all' ? 'Toutes les catégories' : cat}.`);
    };
    filterBtns.forEach((btn, idx) => {
        btn.addEventListener('click', () => setCategoryFilter(btn));
        btn.addEventListener('keydown', (e) => {
            let next = idx;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % filterBtns.length;
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + filterBtns.length) % filterBtns.length;
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = filterBtns.length - 1;
            if (next !== idx) { e.preventDefault(); filterBtns[next].focus(); setCategoryFilter(filterBtns[next]); }
        });
    });

    // Premier rendu du panier au chargement
    renderCart();

    // Synchronisation dynamique de la navigation active au scroll avec attributs d'accessibilité (aria-current)
    const setupScrollSync = () => {
        const navLinks = document.querySelectorAll('.main-nav a[href]');
        const sections = [
            { el: document.querySelector('.hero'), linkHref: 'index.html' },
            { el: document.getElementById('histoire'), linkHref: '#histoire' },
            { el: document.getElementById('menu'), linkHref: '#menu' },
            { el: document.getElementById('galerie'), linkHref: '#galerie' },
        ];

        const observerOptions = {
            root: null,
            rootMargin: '-30% 0px -60% 0px',
            threshold: 0
        };

        const scrollObserver = createIntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    const sectionMap = sections.find(s => s.el === entry.target);
                    if (!sectionMap) return;

                    navLinks.forEach((link) => {
                        const href = link.getAttribute('href');
                        if (href === sectionMap.linkHref) {
                            link.classList.add('active');
                            link.setAttribute('aria-current', 'page');
                        } else {
                            link.classList.remove('active');
                            link.removeAttribute('aria-current');
                        }
                    });
                }
            });
        }, observerOptions);

        if (scrollObserver) {
            sections.forEach((sec) => {
                if (sec.el) observeSafely(scrollObserver, sec.el);
            });
        }
    };

    setupScrollSync();

    // Smooth anchor navigation focus management & screen reader announcements
    document.querySelectorAll('a[href^="#"]:not([href="#"])').forEach((anchorLink) => {
        anchorLink.addEventListener('click', (e) => {
            const targetId = anchorLink.getAttribute('href').substring(1);
            if (!targetId) return;
            const targetEl = document.getElementById(targetId);
            if (!targetEl) return;

            if (!targetEl.hasAttribute('tabindex')) {
                targetEl.setAttribute('tabindex', '-1');
            }

            const category = anchorLink.dataset.category;
            if (category) {
                const targetBtn = filterBtns.find((btn) => btn.dataset.category === category);
                if (targetBtn) {
                    setCategoryFilter(targetBtn);
                }
            }

            setTimeout(() => {
                targetEl.focus({ preventScroll: true });
                const headingText = targetEl.querySelector('h2, h3, .eyebrow')?.textContent?.trim() || targetId;
                announceCartAction(`Navigation vers la section : ${headingText}`);
            }, 100);
        });
    });
});
