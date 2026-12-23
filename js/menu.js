/**
 * Smart Link & QR Menu Generator — Customer-Facing Menu Controller
 * Brand: A Biz Code Lab
 * File: js/menu.js
 */

(function () {
  'use strict';

  const U = SLQR_UTILS;
  const L = SLQR_LANG;
  const C = SLQR_CURRENCY;

  const state = {
    isPublished: true,
    settings: {},
    categories: [],
    products: [],
    translations: [],
    tables: [],
    activeLang: 'en',
    activeCategoryId: 'all',
    searchQuery: '',
    selectedVariants: {} // productId -> variantId
  };

  const root = document.getElementById('menuApp');

  function tr(entityType, entityId, field, fallback) {
    return L.resolveEntityText(state.translations, entityType, entityId, field, state.activeLang, fallback);
  }

  function applyThemeAndDirection() {
    const s = state.settings || {};
    L.applyDirection(state.activeLang);

    const docEl = document.documentElement;
    if (s.primaryColor) docEl.style.setProperty('--menu-primary', s.primaryColor);
    if (s.secondaryColor) docEl.style.setProperty('--menu-secondary', s.secondaryColor);
    if (s.backgroundColor) docEl.style.setProperty('--menu-bg', s.backgroundColor);
    if (s.borderRadius) docEl.style.setProperty('--menu-radius', String(s.borderRadius) + 'px');

    document.body.className = 'menu-body ' +
      'theme-' + (s.theme || 'modern-minimal') + ' ' +
      'card-' + (s.cardStyle || 'bordered') + ' ' +
      'header-' + (s.headerStyle || 'clean') + ' ' +
      'font-' + (s.fontFamily || 'system');

    document.title = (s.businessName || 'Digital Menu') + ' — Smart QR Menu';
  }

  function getSelectedVariant(product) {
    if (!product.variants || !product.variants.length) return null;
    const chosenId = state.selectedVariants[product.productId];
    if (chosenId) {
      const match = product.variants.find(function (v) { return v.variantId === chosenId; });
      if (match) return match;
    }
    const def = product.variants.find(function (v) { return v.isDefault; }) || product.variants[0];
    state.selectedVariants[product.productId] = def.variantId;
    return def;
  }

  function getDisplayPrices(product) {
    const variant = getSelectedVariant(product);
    if (variant) {
      return {
        current: Number(variant.price) + Number(variant.additionalCharge || 0),
        original: null
      };
    }
    const hasDisc = product.discountedPrice !== null && product.discountedPrice !== undefined && product.discountedPrice !== '';
    return {
      current: hasDisc ? Number(product.discountedPrice) : Number(product.basePrice),
      original: hasDisc ? (product.originalPrice || product.basePrice) : null
    };
  }

  function matchesSearch(product, catName) {
    const q = state.searchQuery.trim().toLowerCase();
    if (!q) return true;
    const name = tr('product', product.productId, 'name', product.name).toLowerCase();
    const desc = tr('product', product.productId, 'description', product.description || '').toLowerCase();
    const sku = String(product.sku || '').toLowerCase();
    return name.includes(q) || desc.includes(q) || catName.toLowerCase().includes(q) || sku.includes(q);
  }

  function render() {
    applyThemeAndDirection();
    const s = state.settings || {};
    const lang = state.activeLang;

    const demoBanner = SLQR_API.isDemo() && !SLQR_CONFIG.PREVIEW_MODE
      ? '<div class="demo-ribbon" style="justify-content:center;">' +
          '<span><strong>' + U.escapeHtml(L.t(lang, 'demoBadge')) + ':</strong> Sample menu ("The Cozy Cafe"). Configure Google Sheets in <code>js/config.js</code> or <a href="admin.html" style="text-decoration:underline;font-weight:700;">Admin Dashboard</a>.</span>' +
        '</div>'
      : '';

    if (!state.isPublished && !SLQR_CONFIG.PREVIEW_MODE) {
      root.innerHTML = demoBanner +
        '<div class="empty-state" style="min-height:70vh;justify-content:center;">' +
          '<div class="empty-state-icon">' + SLQR_ICONS.svg('store') + '</div>' +
          '<h2>' + U.escapeHtml(s.businessName || 'Digital Menu') + '</h2>' +
          '<p>' + U.escapeHtml(L.t(lang, 'menuNotPublished')) + '</p>' +
        '</div>';
      return;
    }

    const availLangs = Array.isArray(s.availableLanguages) && s.availableLanguages.length ? s.availableLanguages : ['en'];
    const langSelect = availLangs.length > 1
      ? '<select id="langSwitcher" class="select" style="width:auto;padding:6px 10px;font-size:0.8rem;" aria-label="Language">' +
          availLangs.map(function (code) {
            const m = L.getMeta(code);
            return '<option value="' + code + '"' + (code === lang ? ' selected' : '') + '>' + U.escapeHtml(m.nativeName) + '</option>';
          }).join('') +
        '</select>'
      : '';

    const bizName = tr('business', 'main', 'name', s.businessName || 'The Cozy Cafe');
    const bizDesc = tr('business', 'main', 'description', s.businessDescription || '');
    const waLink = s.whatsapp ? U.safeWhatsAppLink(s.whatsapp, 'Hello ' + (s.businessName || '') + '! I have a question about your menu.') : '';
    const tableNum = SLQR_CONFIG.TABLE_PARAM;

    const logoHtml = s.logoUrl && SLQR_VALIDATE.isValidUrl(s.logoUrl)
      ? '<img src="' + U.escapeAttr(s.logoUrl) + '" alt="' + U.escapeAttr(bizName) + '" />'
      : SLQR_ICONS.svg(s.logoIcon || 'coffee');

    const visibleCats = state.categories.filter(function (c) { return c.isEnabled !== false && c.isVisible !== false; });

    const catPillsHtml =
      '<button type="button" class="cat-pill ' + (state.activeCategoryId === 'all' ? 'active' : '') + '" data-cat="all">' +
        U.escapeHtml(L.t(lang, 'allCategories')) +
      '</button>' +
      visibleCats.map(function (c) {
        const cname = tr('category', c.categoryId, 'name', c.name);
        return '<button type="button" class="cat-pill ' + (state.activeCategoryId === c.categoryId ? 'active' : '') + '" data-cat="' + U.escapeAttr(c.categoryId) + '">' +
          (s.showCategoryIcons !== false ? SLQR_ICONS.svg(c.icon || 'tag') : '') +
          '<span>' + U.escapeHtml(cname) + '</span>' +
        '</button>';
      }).join('');

    const sidebarCatsHtml =
      '<button type="button" class="sidebar-cat-btn ' + (state.activeCategoryId === 'all' ? 'active' : '') + '" data-cat="all">' +
        SLQR_ICONS.svg('grid') + '<span>' + U.escapeHtml(L.t(lang, 'allCategories')) + '</span>' +
        '<span class="sidebar-cat-count">' + state.products.length + '</span>' +
      '</button>' +
      visibleCats.map(function (c) {
        const cname = tr('category', c.categoryId, 'name', c.name);
        const cnt = state.products.filter(function (p) { return p.categoryId === c.categoryId && p.status !== 'inactive'; }).length;
        return '<button type="button" class="sidebar-cat-btn ' + (state.activeCategoryId === c.categoryId ? 'active' : '') + '" data-cat="' + U.escapeAttr(c.categoryId) + '">' +
          (s.showCategoryIcons !== false ? SLQR_ICONS.svg(c.icon || 'tag') : '') +
          '<span class="truncate">' + U.escapeHtml(cname) + '</span>' +
          '<span class="sidebar-cat-count">' + cnt + '</span>' +
        '</button>';
      }).join('');

    let sectionsHtml = '';
    let totalMatched = 0;

    visibleCats.forEach(function (c) {
      if (state.activeCategoryId !== 'all' && state.activeCategoryId !== c.categoryId && !state.searchQuery.trim()) return;
      const cname = tr('category', c.categoryId, 'name', c.name);
      const cdesc = tr('category', c.categoryId, 'description', c.description || '');
      const items = state.products.filter(function (p) {
        return p.categoryId === c.categoryId && p.status !== 'inactive' && matchesSearch(p, cname);
      });
      if (!items.length) return;
      totalMatched += items.length;

      const cardsHtml = items.map(function (p) {
        const pname = tr('product', p.productId, 'name', p.name);
        const pdesc = tr('product', p.productId, 'description', p.description || '');
        const prices = getDisplayPrices(p);
        const activeVar = getSelectedVariant(p);
        const soldOut = p.isAvailable === false;
        const canOrder = s.enableOrdering !== false && !s.isTemporarilyClosed && !soldOut;

        const variantsHtml = (p.variants && p.variants.length)
          ? '<div class="item-variants-row">' + p.variants.map(function (v) {
              const sel = activeVar && activeVar.variantId === v.variantId;
              return '<button type="button" class="variant-chip ' + (sel ? 'selected' : '') + '" data-pid="' + U.escapeAttr(p.productId) + '" data-vid="' + U.escapeAttr(v.variantId) + '">' +
                U.escapeHtml(v.name) + (s.showPrices !== false ? ' • ' + U.escapeHtml(C.format(Number(v.price) + Number(v.additionalCharge || 0), s)) : '') +
              '</button>';
            }).join('') + '</div>'
          : '';

        const badges = [];
        if (soldOut) badges.push('<span class="badge badge-danger">' + U.escapeHtml(L.t(lang, 'soldOut')) + '</span>');
        if (p.isPopular && s.showSpecialOffers !== false) badges.push('<span class="badge badge-warning">' + SLQR_ICONS.svg('flame') + U.escapeHtml(L.t(lang, 'popular')) + '</span>');
        if (p.isRecommended) badges.push('<span class="badge badge-primary">' + SLQR_ICONS.svg('star') + U.escapeHtml(L.t(lang, 'recommended')) + '</span>');
        if (p.isNew) badges.push('<span class="badge badge-info">' + U.escapeHtml(L.t(lang, 'newBadge')) + '</span>');
        if (p.dietary) badges.push('<span class="badge badge-neutral">' + U.escapeHtml(p.dietary) + '</span>');
        if (p.prepTime) badges.push('<span class="badge badge-neutral">' + SLQR_ICONS.svg('clock') + U.escapeHtml(p.prepTime) + '</span>');

        return '<article class="menu-item-card ' + (soldOut ? 'sold-out' : '') + '">' +
          '<div class="item-top">' +
            (s.showProductIcons !== false ? '<div class="item-visual">' + SLQR_ICONS.svg(p.icon || 'utensils') + '</div>' : '') +
            '<div class="item-info">' +
              '<div class="item-title-row"><h3 class="item-name">' + U.escapeHtml(pname) + '</h3></div>' +
              (pdesc ? '<p class="item-desc">' + U.escapeHtml(pdesc) + '</p>' : '') +
              (badges.length ? '<div class="item-badges">' + badges.join('') + '</div>' : '') +
            '</div>' +
          '</div>' +
          variantsHtml +
          '<div class="item-footer">' +
            (s.showPrices !== false ?
              '<div class="price-group">' +
                '<span class="price-current">' + U.escapeHtml(C.format(prices.current, s)) + '</span>' +
                (prices.original ? '<span class="price-original">' + U.escapeHtml(C.format(prices.original, s)) + '</span>' : '') +
              '</div>' : '<div></div>') +
            (s.enableOrdering !== false ?
              '<button type="button" class="btn-menu-primary" data-add="' + U.escapeAttr(p.productId) + '"' + (canOrder ? '' : ' disabled') + '>' +
                SLQR_ICONS.svg(soldOut ? 'x' : 'plus') +
                '<span>' + U.escapeHtml(soldOut ? L.t(lang, 'soldOut') : L.t(lang, 'addToCart')) + '</span>' +
              '</button>' : '') +
          '</div>' +
        '</article>';
      }).join('');

      sectionsHtml +=
        '<section class="menu-section" id="cat-' + U.escapeAttr(c.categoryId) + '">' +
          '<div class="menu-section-header">' +
            (s.showCategoryIcons !== false ? '<div class="menu-section-icon">' + SLQR_ICONS.svg(c.icon || 'tag') + '</div>' : '') +
            '<div><h2>' + U.escapeHtml(cname) + '</h2>' + (cdesc ? '<p>' + U.escapeHtml(cdesc) + '</p>' : '') + '</div>' +
          '</div>' +
          '<div class="menu-items-grid">' + cardsHtml + '</div>' +
        '</section>';
    });

    if (!totalMatched) {
      sectionsHtml =
        '<div class="empty-state card">' +
          '<div class="empty-state-icon">' + SLQR_ICONS.svg('search') + '</div>' +
          '<h4>' + U.escapeHtml(L.t(lang, 'emptySearchTitle')) + '</h4>' +
          '<p>' + U.escapeHtml(L.t(lang, 'emptySearchDesc')) + '</p>' +
        '</div>';
    }

    const cartCount = SLQR_CART.count();
    const cartTotals = SLQR_CART.calculateTotals(s, tableNum ? 'dine_in' : 'takeaway');

    root.innerHTML =
      demoBanner +
      (s.showAnnouncement && s.announcementBanner && s.showSpecialOffers !== false
        ? '<div class="menu-announcement">' + SLQR_ICONS.svg('sparkles') + '<span>' + U.escapeHtml(s.announcementBanner) + '</span></div>' : '') +
      (s.isTemporarilyClosed
        ? '<div class="menu-closure-banner">' + SLQR_ICONS.svg('alert-triangle') + '<span>' + U.escapeHtml(s.closureMessage || L.t(lang, 'menuClosedBanner')) + '</span></div>' : '') +
      (s.holidayNotice
        ? '<div class="alert alert-warning" style="border-radius:0;justify-content:center;">' + SLQR_ICONS.svg('info') + '<span>' + U.escapeHtml(s.holidayNotice) + '</span></div>' : '') +

      '<header class="menu-header">' +
        '<div class="menu-header-inner">' +
          '<div class="menu-header-top">' +
            '<div class="menu-brand-group">' +
              '<div class="menu-logo">' + logoHtml + '</div>' +
              '<div>' +
                '<div class="menu-biz-name">' + U.escapeHtml(bizName) + '</div>' +
                (s.menuTitle ? '<div class="menu-biz-subtitle">' + U.escapeHtml(s.menuTitle) + '</div>' : '') +
              '</div>' +
            '</div>' +
            '<div class="menu-header-controls">' +
              (tableNum ? '<span class="menu-meta-chip table-pill">' + SLQR_ICONS.svg('qr-code') + U.escapeHtml(L.t(lang, 'tableLabel')) + ' ' + U.escapeHtml(tableNum) + '</span>' : '') +
              '<span class="menu-meta-chip">' + U.escapeHtml(s.currency || 'USD') + '</span>' +
              langSelect +
            '</div>' +
          '</div>' +
          (bizDesc ? '<p class="menu-desc">' + U.escapeHtml(bizDesc) + '</p>' : '') +
          '<div class="menu-meta-row">' +
            (s.showOpeningHours !== false && s.openingHours ? '<span class="menu-meta-chip">' + SLQR_ICONS.svg('clock') + U.escapeHtml(s.openingHours) + '</span>' : '') +
            (s.showContactInfo !== false && s.address ? '<span class="menu-meta-chip">' + SLQR_ICONS.svg('map-pin') + U.escapeHtml(s.address) + '</span>' : '') +
          '</div>' +
          '<div class="menu-header-actions">' +
            (s.enableOrderLookup !== false ? '<button type="button" class="btn btn-secondary btn-sm" id="openLookupBtn">' + SLQR_ICONS.svg('search') + '<span>' + U.escapeHtml(L.t(lang, 'trackOrder')) + '</span></button>' : '') +
            (s.showContactInfo !== false && s.phone ? '<a class="btn btn-secondary btn-sm" href="tel:' + U.escapeAttr(s.phone.replace(/[^\d+]/g, '')) + '">' + SLQR_ICONS.svg('phone') + '<span>' + U.escapeHtml(L.t(lang, 'callBusiness')) + '</span></a>' : '') +
            (s.showContactInfo !== false && waLink ? '<a class="btn btn-soft btn-sm" href="' + U.escapeAttr(waLink) + '" target="_blank" rel="noopener">' + SLQR_ICONS.svg('message-circle') + '<span>' + U.escapeHtml(L.t(lang, 'whatsappContact')) + '</span></a>' : '') +
          '</div>' +
        '</div>' +
      '</header>' +

      '<div class="menu-sticky-bar">' +
        '<div class="menu-sticky-inner">' +
          '<div class="menu-search-row">' +
            '<div class="input-with-icon flex-1">' +
              '<span class="input-icon">' + SLQR_ICONS.svg('search') + '</span>' +
              '<input id="menuSearchInput" class="input" type="search" value="' + U.escapeAttr(state.searchQuery) + '" placeholder="' + U.escapeAttr(L.t(lang, 'searchMenu')) + '" />' +
            '</div>' +
          '</div>' +
          '<div class="cat-pills-bar" role="tablist" aria-label="' + U.escapeAttr(L.t(lang, 'categories')) + '">' + catPillsHtml + '</div>' +
        '</div>' +
      '</div>' +

      '<main class="menu-layout">' +
        '<aside class="menu-sidebar" aria-label="' + U.escapeAttr(L.t(lang, 'categories')) + '">' +
          '<div class="menu-sidebar-title">' + U.escapeHtml(L.t(lang, 'categories')) + '</div>' +
          sidebarCatsHtml +
        '</aside>' +
        '<div>' + sectionsHtml + '</div>' +
      '</main>' +

      '<footer class="menu-footer">' +
        '<div>' + U.escapeHtml(s.footerText || ('Powered by ' + SLQR_CONFIG.BRAND_NAME)) + '</div>' +
      '</footer>' +

      (cartCount > 0 && s.enableOrdering !== false ?
        '<button type="button" class="sticky-cart-bar" id="openCartBtn">' +
          '<div class="flex items-center gap-3">' +
            '<span class="sticky-cart-count">' + cartCount + '</span>' +
            '<span class="font-bold">' + U.escapeHtml(L.t(lang, 'viewCart')) + '</span>' +
          '</div>' +
          '<span class="font-bold tabular">' + U.escapeHtml(C.format(cartTotals.subtotal, s)) + '</span>' +
        '</button>' : '');

    bindEvents();
  }

  function bindEvents() {
    const langSel = document.getElementById('langSwitcher');
    if (langSel) {
      langSel.addEventListener('change', function (e) {
        state.activeLang = e.target.value;
        try { localStorage.setItem('slqr_customer_lang', state.activeLang); } catch (err) {}
        render();
      });
    }

    const searchInput = document.getElementById('menuSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', U.debounce(function (e) {
        const pos = e.target.selectionStart;
        state.searchQuery = e.target.value;
        render();
        const fresh = document.getElementById('menuSearchInput');
        if (fresh) { fresh.focus(); try { fresh.setSelectionRange(pos, pos); } catch (err) {} }
      }, 150));
    }

    root.querySelectorAll('[data-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const catId = btn.getAttribute('data-cat');
        state.activeCategoryId = catId;
        state.searchQuery = '';
        render();
        if (catId !== 'all') {
          const sec = document.getElementById('cat-' + catId);
          if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });

    root.querySelectorAll('.variant-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.selectedVariants[chip.getAttribute('data-pid')] = chip.getAttribute('data-vid');
        render();
      });
    });

    root.querySelectorAll('[data-add]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const pid = btn.getAttribute('data-add');
        const product = state.products.find(function (p) { return p.productId === pid; });
        if (!product || product.isAvailable === false) return;
        const variant = getSelectedVariant(product);
        const pname = tr('product', product.productId, 'name', product.name);
        SLQR_CART.addItem(Object.assign({}, product, { name: pname }), variant);
        U.toast(pname + (variant ? ' (' + variant.name + ')' : '') + ' added', 'success');
        render();
      });
    });

    const cartBtn = document.getElementById('openCartBtn');
    if (cartBtn) cartBtn.addEventListener('click', openCartDrawer);

    const lookupBtn = document.getElementById('openLookupBtn');
    if (lookupBtn) lookupBtn.addEventListener('click', function () {
      SLQR_CHECKOUT.openOrderLookupModal(state.settings, state.activeLang);
    });
  }

  function openCartDrawer() {
    const s = state.settings;
    const lang = state.activeLang;
    const backdrop = document.createElement('div');
    backdrop.className = 'drawer-backdrop';

    const close = function () { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); };

    function renderDrawer() {
      const cart = SLQR_CART.get();
      const totals = SLQR_CART.calculateTotals(s, SLQR_CONFIG.TABLE_PARAM ? 'dine_in' : 'takeaway');

      const linesHtml = cart.items.length
        ? cart.items.map(function (it) {
            return '<div class="cart-line">' +
              '<div class="flex justify-between items-start gap-2">' +
                '<div class="flex-1">' +
                  '<div class="font-bold text-sm">' + U.escapeHtml(it.productName) + '</div>' +
                  (it.variantName ? '<div class="text-xs text-muted">' + U.escapeHtml(it.variantName) + '</div>' : '') +
                  '<div class="text-xs font-semibold mt-1 tabular">' + U.escapeHtml(C.format(it.unitPrice * it.quantity, s)) + '</div>' +
                '</div>' +
                '<div class="qty-stepper">' +
                  '<button type="button" data-dec="' + U.escapeAttr(it.key) + '" aria-label="Decrease">−</button>' +
                  '<span>' + it.quantity + '</span>' +
                  '<button type="button" data-inc="' + U.escapeAttr(it.key) + '" aria-label="Increase">+</button>' +
                '</div>' +
              '</div>' +
              '<div class="flex gap-2 items-center">' +
                '<input class="input" style="padding:6px 9px;font-size:0.78rem;" data-note="' + U.escapeAttr(it.key) + '" value="' + U.escapeAttr(it.itemNotes || '') + '" placeholder="' + U.escapeAttr(L.t(lang, 'itemNotePlaceholder')) + '" />' +
                '<button type="button" class="btn btn-ghost btn-icon btn-sm text-danger" data-rem="' + U.escapeAttr(it.key) + '" aria-label="' + U.escapeAttr(L.t(lang, 'remove')) + '">' + SLQR_ICONS.svg('trash-2') + '</button>' +
              '</div>' +
            '</div>';
          }).join('')
        : '<div class="empty-state"><div class="empty-state-icon">' + SLQR_ICONS.svg('shopping-cart') + '</div><h4>' + U.escapeHtml(L.t(lang, 'emptyCart')) + '</h4><p>' + U.escapeHtml(L.t(lang, 'emptyCartDesc')) + '</p></div>';

      backdrop.innerHTML =
        '<div class="drawer-panel" role="dialog" aria-modal="true">' +
          '<div class="drawer-header">' +
            '<h3>' + U.escapeHtml(L.t(lang, 'yourOrder')) + ' (' + SLQR_CART.count() + ')</h3>' +
            '<div class="flex gap-1">' +
              (cart.items.length ? '<button type="button" class="btn btn-ghost btn-sm text-danger" id="clearCartBtn">' + U.escapeHtml(L.t(lang, 'clearCart')) + '</button>' : '') +
              '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-close aria-label="Close">' + SLQR_ICONS.svg('x') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="drawer-body">' +
            linesHtml +
            (cart.items.length ? '<div class="form-group mt-2"><label class="form-label" for="drawerGeneralNotes">' + U.escapeHtml(L.t(lang, 'generalNotes')) + '</label>' +
              '<textarea id="drawerGeneralNotes" class="textarea" rows="2">' + U.escapeHtml(cart.generalNotes || '') + '</textarea></div>' : '') +
          '</div>' +
          (cart.items.length ?
            '<div class="drawer-footer">' +
              '<div class="totals-list">' +
                '<div class="totals-row"><span>' + U.escapeHtml(L.t(lang, 'subtotal')) + '</span><span class="tabular">' + U.escapeHtml(C.format(totals.subtotal, s)) + '</span></div>' +
                (totals.tax > 0 ? '<div class="totals-row"><span>' + U.escapeHtml(L.t(lang, 'tax')) + ' (' + totals.taxRate + '%)</span><span class="tabular">' + U.escapeHtml(C.format(totals.tax, s)) + '</span></div>' : '') +
                (totals.serviceCharge > 0 ? '<div class="totals-row"><span>' + U.escapeHtml(L.t(lang, 'serviceCharge')) + '</span><span class="tabular">' + U.escapeHtml(C.format(totals.serviceCharge, s)) + '</span></div>' : '') +
                '<div class="totals-row grand"><span>' + U.escapeHtml(L.t(lang, 'total')) + '</span><span class="tabular">' + U.escapeHtml(C.format(totals.grandTotal, s)) + '</span></div>' +
              '</div>' +
              '<button type="button" class="btn btn-primary btn-lg w-full" id="goCheckoutBtn">' + U.escapeHtml(L.t(lang, 'proceedCheckout')) + SLQR_ICONS.svg('arrow-right') + '</button>' +
            '</div>' : '') +
        '</div>';

      backdrop.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
      backdrop.querySelectorAll('[data-inc]').forEach(function (b) {
        b.addEventListener('click', function () { SLQR_CART.updateQuantity(b.getAttribute('data-inc'), 1); renderDrawer(); render(); });
      });
      backdrop.querySelectorAll('[data-dec]').forEach(function (b) {
        b.addEventListener('click', function () { SLQR_CART.updateQuantity(b.getAttribute('data-dec'), -1); renderDrawer(); render(); });
      });
      backdrop.querySelectorAll('[data-rem]').forEach(function (b) {
        b.addEventListener('click', function () { SLQR_CART.removeItem(b.getAttribute('data-rem')); renderDrawer(); render(); });
      });
      backdrop.querySelectorAll('[data-note]').forEach(function (inp) {
        inp.addEventListener('input', function () { SLQR_CART.updateItemNote(inp.getAttribute('data-note'), inp.value); });
      });
      const gNotes = backdrop.querySelector('#drawerGeneralNotes');
      if (gNotes) gNotes.addEventListener('input', function () { SLQR_CART.setGeneralNotes(gNotes.value); });

      const clearBtn = backdrop.querySelector('#clearCartBtn');
      if (clearBtn) clearBtn.addEventListener('click', function () { SLQR_CART.clear(); renderDrawer(); render(); });

      const checkoutBtn = backdrop.querySelector('#goCheckoutBtn');
      if (checkoutBtn) checkoutBtn.addEventListener('click', function () {
        close();
        SLQR_CHECKOUT.openCheckoutModal({
          settings: state.settings,
          lang: state.activeLang,
          onOrderPlaced: function () { render(); }
        });
      });
    }

    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });
    renderDrawer();
    document.body.appendChild(backdrop);
  }

  async function init() {
    root.innerHTML = '<div class="loading-overlay" style="min-height:70vh;"><div class="spinner"></div><span>Loading menu...</span></div>';
    try {
      const data = await SLQR_API.getPublishedMenu(SLQR_CONFIG.PREVIEW_MODE);
      state.isPublished = data.isPublished !== false;
      state.settings = data.settings || {};
      state.categories = data.categories || [];
      state.products = data.products || [];
      state.translations = data.translations || [];
      state.tables = data.tables || [];

      let savedLang = '';
      try { savedLang = localStorage.getItem('slqr_customer_lang') || ''; } catch (e) {}
      const avail = Array.isArray(state.settings.availableLanguages) ? state.settings.availableLanguages : ['en'];
      state.activeLang = avail.includes(savedLang) ? savedLang : (state.settings.defaultLanguage || 'en');
      render();
    } catch (err) {
      root.innerHTML =
        '<div class="empty-state" style="min-height:70vh;justify-content:center;">' +
          '<div class="empty-state-icon" style="color:var(--danger);">' + SLQR_ICONS.svg('wifi-off') + '</div>' +
          '<h3>Could not load menu</h3>' +
          '<p>' + U.escapeHtml(err.message || 'Please check your internet connection.') + '</p>' +
          '<button type="button" class="btn btn-primary mt-2" id="retryMenuBtn">' + SLQR_ICONS.svg('refresh-cw') + '<span>Retry</span></button>' +
        '</div>';
      document.getElementById('retryMenuBtn').addEventListener('click', init);
    }

    // Live preview updates pushed from Admin Dashboard iframe parent
    window.addEventListener('message', function (event) {
      if (!event.data || event.data.type !== 'SLQR_PREVIEW_UPDATE') return;
      const d = event.data.payload || {};
      state.isPublished = true;
      if (d.settings) state.settings = d.settings;
      if (d.categories) state.categories = d.categories;
      if (d.products) state.products = d.products;
      if (d.translations) state.translations = d.translations;
      if (d.language) state.activeLang = d.language;
      render();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
