/* Progressive enhancements: mobile navigation, menu discovery, favorites, lightbox and scroll progress. */
(() => {
  'use strict';
  const ready = (callback) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', callback, { once: true });
    else callback();
  };

  ready(() => {
    const navToggle = document.getElementById('nav-toggle');
    const nav = document.getElementById('primary-navigation');
    const closeNav = () => {
      if (!navToggle || !nav) return;
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.setAttribute('aria-label', 'Ouvrir la navigation');
      nav.classList.remove('is-open');
      document.body.classList.remove('nav-open');
    };
    const openNav = () => {
      if (!navToggle || !nav) return;
      navToggle.setAttribute('aria-expanded', 'true');
      navToggle.setAttribute('aria-label', 'Fermer la navigation');
      nav.classList.add('is-open');
      document.body.classList.add('nav-open');
      nav.querySelector('a[href]')?.focus();
    };
    navToggle?.addEventListener('click', () => {
      navToggle.getAttribute('aria-expanded') === 'true' ? closeNav() : openNav();
    });
    nav?.querySelectorAll('a[href]').forEach((link) => link.addEventListener('click', closeNav));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeNav();
    });
    document.addEventListener('click', (event) => {
      if (!nav?.classList.contains('is-open')) return;
      if (nav.contains(event.target) || navToggle?.contains(event.target)) return;
      closeNav();
    });

    const search = document.getElementById('menu-search');
    const filters = Array.from(document.querySelectorAll('.menu-filter-btn'));
    const categoryBlocks = Array.from(document.querySelectorAll('.category-block[data-category]'));
    const favoriteFilter = document.getElementById('favorites-toggle');
    const resultLive = document.getElementById('menu-results');
    const favoritesKey = 'crazycook:favorites';
    const normalize = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    let favorites = new Set();
    try {
      const saved = JSON.parse(localStorage.getItem(favoritesKey) || '[]');
      if (Array.isArray(saved)) favorites = new Set(saved.filter((item) => typeof item === 'string'));
    } catch (_) { /* Storage can be unavailable in private browsing. */ }

    const syncFavoriteButtons = () => {
      document.querySelectorAll('[data-favorite]').forEach((button) => {
        const active = favorites.has(button.dataset.favorite);
        button.classList.toggle('is-favorite', active);
        button.setAttribute('aria-pressed', String(active));
        button.textContent = active ? '♥' : '♡';
        button.title = active ? 'Retirer des favoris' : 'Ajouter aux favoris';
      });
    };
    const applyMenuFilters = () => {
      const selected = filters.find((button) => button.getAttribute('aria-selected') === 'true')?.dataset.category || 'all';
      const query = normalize(search?.value || '');
      const favoritesOnly = favoriteFilter?.getAttribute('aria-pressed') === 'true';
      let visibleCount = 0;
      categoryBlocks.forEach((block) => {
        let categoryVisible = false;
        block.querySelectorAll('.dish-card').forEach((card) => {
          const name = card.querySelector('.dish-head h4')?.textContent || '';
          const matchesSearch = !query || normalize(card.textContent).includes(query);
          const matchesFavorite = !favoritesOnly || favorites.has(name);
          const visible = (selected === 'all' || selected === block.dataset.category) && matchesSearch && matchesFavorite;
          card.hidden = !visible;
          if (visible) { categoryVisible = true; visibleCount += 1; }
        });
        block.hidden = !categoryVisible;
      });
      let empty = document.getElementById('menu-empty-state');
      if (!empty) {
        empty = document.createElement('p');
        empty.id = 'menu-empty-state';
        empty.className = 'menu-empty';
        empty.textContent = 'Aucun plat ne correspond à ces critères. Modifiez votre recherche ou vos filtres.';
        document.querySelector('.menu-categories')?.after(empty);
      }
      if (empty) empty.hidden = visibleCount > 0;
      if (resultLive) resultLive.textContent = visibleCount + (visibleCount > 1 ? ' plats affichés.' : ' plat affiché.');
    };
    search?.addEventListener('input', applyMenuFilters);
    favoriteFilter?.addEventListener('click', () => {
      const active = favoriteFilter.getAttribute('aria-pressed') !== 'true';
      favoriteFilter.setAttribute('aria-pressed', String(active));
      favoriteFilter.querySelector('span')?.replaceChildren(document.createTextNode(active ? 'Favoris uniquement' : 'Mes favoris'));
      applyMenuFilters();
    });
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-favorite]');
      if (!button) return;
      const name = button.dataset.favorite;
      favorites.has(name) ? favorites.delete(name) : favorites.add(name);
      try { localStorage.setItem(favoritesKey, JSON.stringify(Array.from(favorites))); } catch (_) { /* Non-persistent fallback. */ }
      syncFavoriteButtons();
      applyMenuFilters();
    });
    filters.forEach((button) => button.addEventListener('click', () => {
      window.setTimeout(applyMenuFilters, 0);
    }));
    syncFavoriteButtons();
    applyMenuFilters();

    const dialog = document.getElementById('gallery-lightbox');
    const image = document.getElementById('lightbox-image');
    const caption = document.getElementById('lightbox-caption');
    const closeButton = document.getElementById('lightbox-close');
    let lastTrigger = null;
    const closeLightbox = () => {
      if (dialog?.open) dialog.close();
      image?.removeAttribute('src');
      if (lastTrigger?.isConnected) lastTrigger.focus();
    };
    document.querySelectorAll('[data-gallery-src]').forEach((button) => {
      button.addEventListener('click', () => {
        if (!dialog || typeof dialog.showModal !== 'function' || !image || !caption) return;
        lastTrigger = button;
        image.src = button.dataset.gallerySrc;
        image.alt = button.dataset.galleryAlt || '';
        caption.textContent = button.dataset.galleryAlt || '';
        dialog.showModal();
        closeButton?.focus();
      });
    });
    closeButton?.addEventListener('click', closeLightbox);
    dialog?.addEventListener('click', (event) => {
      if (event.target === dialog) closeLightbox();
    });
    dialog?.addEventListener('close', () => {
      image?.removeAttribute('src');
      if (lastTrigger?.isConnected) lastTrigger.focus();
    });

    const progress = document.querySelector('#scroll-progress span');
    let ticking = false;
    const updateProgress = () => {
      if (!progress) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progress.style.transform = 'scaleX(' + ratio + ')';
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(updateProgress);
    }, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
  });
})();
