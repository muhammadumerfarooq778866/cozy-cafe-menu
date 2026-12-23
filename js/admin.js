/**
 * Smart Link & QR Menu Generator — Admin Dashboard Controller
 * Brand: A Biz Code Lab
 * File: js/admin.js
 */

(function () {
  'use strict';

  const U = SLQR_UTILS;
  const C = SLQR_CURRENCY;
  const L = SLQR_LANG;
  const I = SLQR_ICONS;

  const state = {
    view: 'overview',
    user: null,
    settings: {},
    categories: [],
    products: [],
    translations: [],
    tables: [],
    orders: [],
    activityLogs: [],
    syncedAt: '',
    online: true,
    // Filters
    globalSearch: '',
    prodSearch: '',
    prodCategory: 'all',
    prodStatus: 'all',
    prodSort: 'order',
    selectedProdIds: new Set(),
    ordSearch: '',
    ordStatus: 'all',
    ordType: 'all',
    ordTable: '',
    ordDate: '',
    // Customize / preview
    previewDevice: 'mobile',
    previewLang: 'en',
    // Translations
    trLang: 'ur',
    // QR Studio
    qrTab: 'custom',
    qrOpts: Object.assign({}, SLQR_QR_STUDIO.DEFAULTS, { url: SLQR_CONFIG.getPublicMenuUrl() }),
    // Polling
    pollTimer: null,
    knownOrderIds: new Set()
  };

  const appRoot = document.getElementById('adminApp');

  function getCategoryName(catId) {
    const c = state.categories.find(function (x) { return x.categoryId === catId; });
    return c ? c.name : 'Uncategorized';
  }

  function startOrderPolling() {
    if (state.pollTimer) clearInterval(state.pollTimer);
    const sec = Math.max(15, Number(state.settings.adminPollIntervalSec) || 45);
    state.pollTimer = setInterval(async function () {
      if (!state.user) return;
      try {
        const freshOrders = await SLQR_API.adminAction('getOrders', {});
        const newOnes = freshOrders.filter(function (o) { return !state.knownOrderIds.has(o.orderId); });
        if (newOnes.length > 0) {
          newOnes.forEach(function (o) { state.knownOrderIds.add(o.orderId); });
          state.orders = freshOrders;
          if (state.settings.orderSoundEnabled) U.playNotificationChime();
          U.toast(newOnes.length + ' new order(s) received!', 'success');
          if (state.view === 'overview' || state.view === 'orders') renderView();
          updateNavBadges();
        }
      } catch (e) {}
    }, sec * 1000);
  }

  async function bootstrapData(showSpinner) {
    if (showSpinner) {
      appRoot.innerHTML = '<div class="loading-overlay" style="min-height:100vh;"><div class="spinner"></div><span>Loading dashboard...</span></div>';
    }
    const data = await SLQR_API.adminAction('getAdminBootstrap', {});
    state.user = data.user;
    state.settings = data.settings || {};
    state.categories = data.categories || [];
    state.products = data.products || [];
    state.translations = data.translations || [];
    state.tables = data.tables || [];
    state.orders = data.orders || [];
    state.activityLogs = data.activityLogs || [];
    state.syncedAt = data.syncedAt || new Date().toISOString();
    state.online = true;
    state.previewLang = state.settings.defaultLanguage || 'en';
    state.knownOrderIds = new Set(state.orders.map(function (o) { return o.orderId; }));
    if (!state.qrOpts.businessName) state.qrOpts.businessName = state.settings.businessName || '';
    if (!state.qrOpts.url || state.qrOpts.url === 'https://example.com/menu.html') {
      state.qrOpts.url = state.settings.publicMenuUrl || SLQR_CONFIG.getPublicMenuUrl();
    }
    renderShell();
    startOrderPolling();
  }

  /* ==================== LOGIN SCREEN ==================== */

  function renderLoginScreen(errorMsg) {
    appRoot.innerHTML =
      '<div class="login-screen">' +
        '<div class="login-card">' +
          '<div class="flex items-center gap-3 mb-4">' +
            '<div class="brand-logo-box">' + I.svg('qr-code') + '</div>' +
            '<div><h2>Smart Link &amp; QR Menu</h2><div class="text-xs text-muted">Admin Dashboard • ' + U.escapeHtml(SLQR_CONFIG.BRAND_NAME) + '</div></div>' +
          '</div>' +
          (errorMsg ? '<div class="alert alert-danger mb-3">' + I.svg('alert-circle') + '<span>' + U.escapeHtml(errorMsg) + '</span></div>' : '') +
          '<form id="adminLoginForm" class="flex-col gap-3">' +
            '<div class="form-group">' +
              '<label class="form-label" for="loginUser">Username or Email</label>' +
              '<input id="loginUser" class="input" type="text" required autocomplete="username" placeholder="admin" />' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="loginPass">Password</label>' +
              '<input id="loginPass" class="input" type="password" required autocomplete="current-password" />' +
            '</div>' +
            '<button type="submit" class="btn btn-primary btn-lg w-full mt-2" id="loginSubmitBtn">' + I.svg('lock') + '<span>Sign In</span></button>' +
          '</form>' +
          '<div class="flex justify-between items-center mt-4 text-xs text-muted">' +
            '<a href="menu.html" style="text-decoration:underline;">View Public Menu</a>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="loginWizardBtn">Setup Wizard</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('loginWizardBtn').addEventListener('click', openSetupWizard);
    document.getElementById('adminLoginForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = document.getElementById('loginSubmitBtn');
      btn.disabled = true;
      btn.textContent = 'Signing in...';
      try {
        await SLQR_API.adminLogin(
          document.getElementById('loginUser').value.trim(),
          document.getElementById('loginPass').value
        );
        await bootstrapData(true);
      } catch (err) {
        renderLoginScreen(err.message || 'Sign-in failed.');
      }
    });
  }

  /* ==================== SHELL ==================== */

  function pendingOrderCount() {
    return state.orders.filter(function (o) { return ['new', 'confirmed', 'preparing', 'ready'].includes(o.orderStatus); }).length;
  }

  function updateNavBadges() {
    const b = document.getElementById('ordersNavBadge');
    const cnt = pendingOrderCount();
    if (b) {
      b.textContent = cnt;
      b.classList.toggle('hidden', cnt === 0);
    }
  }

  function renderShell() {
    const navGroups = [
      { label: 'Main', items: [
        { id: 'overview', icon: 'layout-dashboard', label: 'Dashboard' },
        { id: 'orders', icon: 'clipboard-list', label: 'Orders', badge: pendingOrderCount() }
      ]},
      { label: 'Menu Builder', items: [
        { id: 'categories', icon: 'layers', label: 'Categories' },
        { id: 'products', icon: 'utensils', label: 'Menu Items' },
        { id: 'customize', icon: 'palette', label: 'Customize & Preview' }
      ]},
      { label: 'Growth & Tools', items: [
        { id: 'qr', icon: 'qr-code', label: 'QR Studio' },
        { id: 'languages', icon: 'globe', label: 'Languages' },
        { id: 'currency', icon: 'dollar-sign', label: 'Currency' },
        { id: 'settings', icon: 'settings', label: 'Settings & Help' }
      ]}
    ];

    const navHtml = navGroups.map(function (g) {
      return '<div class="nav-group-label">' + g.label + '</div>' +
        g.items.map(function (it) {
          return '<button type="button" class="nav-item ' + (state.view === it.id ? 'active' : '') + '" data-nav="' + it.id + '">' +
            I.svg(it.icon) + '<span>' + it.label + '</span>' +
            (it.id === 'orders' ? '<span id="ordersNavBadge" class="nav-badge ' + (it.badge > 0 ? '' : 'hidden') + '">' + it.badge + '</span>' : '') +
          '</button>';
        }).join('');
    }).join('');

    const isPub = state.settings.isPublished !== false;

    appRoot.innerHTML =
      '<div class="admin-shell" id="adminShell">' +
        '<div class="sidebar-backdrop" id="sidebarBackdrop"></div>' +
        '<aside class="admin-sidebar" aria-label="Admin Navigation">' +
          '<div class="sidebar-brand">' +
            '<div class="brand-logo-box">' + I.svg('qr-code') + '</div>' +
            '<div class="sidebar-brand-text"><strong>' + U.escapeHtml(state.settings.businessName || 'Smart QR Menu') + '</strong><span>A Biz Code Lab</span></div>' +
          '</div>' +
          '<nav class="sidebar-nav">' + navHtml + '</nav>' +
          '<div class="sidebar-footer">' +
            '<div class="footer-full flex-col gap-2">' +
              '<a class="btn btn-soft btn-sm w-full" href="menu.html" target="_blank" rel="noopener">' + I.svg('external-link') + '<span>Open Public Menu</span></a>' +
              '<button type="button" class="btn btn-ghost btn-sm w-full" style="color:#cbd5e1;" id="logoutBtn">' + I.svg('log-out') + '<span>Sign Out</span></button>' +
            '</div>' +
          '</div>' +
        '</aside>' +
        '<div class="admin-main">' +
          '<header class="admin-topbar">' +
            '<div class="topbar-left">' +
              '<button type="button" class="btn btn-ghost btn-icon" id="toggleSidebarBtn" aria-label="Toggle Menu">' + I.svg('menu') + '</button>' +
              '<div class="input-with-icon topbar-search">' +
                '<span class="input-icon">' + I.svg('search') + '</span>' +
                '<input id="globalSearchInput" class="input" type="search" value="' + U.escapeAttr(state.globalSearch) + '" placeholder="Search menu items..." />' +
              '</div>' +
            '</div>' +
            '<div class="topbar-right">' +
              '<span class="badge ' + (isPub ? 'badge-success' : 'badge-warning') + '" id="pubStatusPill">' +
                (isPub ? 'Published v' + (state.settings.publishedVersion || 1) : 'Draft / Unpublished') +
              '</span>' +
              '<button type="button" class="btn btn-primary btn-sm" id="publishTopBtn">' + I.svg('rocket') + '<span>Publish</span></button>' +
              '<button type="button" class="btn btn-ghost btn-icon btn-sm" id="syncBtn" title="Refresh from database">' + I.svg('refresh-cw') + '</button>' +
            '</div>' +
          '</header>' +
          (SLQR_API.isDemo() ?
            '<div class="demo-ribbon">' +
              '<span><strong>Interactive Demo Mode:</strong> Sample data ("The Cozy Cafe") is saved locally in this browser. Connect Google Sheets to go live.</span>' +
              '<div class="flex gap-2">' +
                '<button type="button" class="btn btn-secondary btn-sm" id="openWizardBannerBtn">Connect Google Sheets</button>' +
              '</div>' +
            '</div>' : '') +
          '<main class="admin-content" id="adminViewContent"></main>' +
        '</div>' +
      '</div>';

    // Bind shell events
    document.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.view = btn.getAttribute('data-nav');
        document.getElementById('adminShell').classList.remove('mobile-nav-open');
        document.querySelectorAll('[data-nav]').forEach(function (x) { x.classList.toggle('active', x === btn); });
        renderView();
      });
    });

    document.getElementById('toggleSidebarBtn').addEventListener('click', function () {
      const shell = document.getElementById('adminShell');
      if (window.innerWidth <= 900) shell.classList.toggle('mobile-nav-open');
      else shell.classList.toggle('sidebar-collapsed');
    });
    document.getElementById('sidebarBackdrop').addEventListener('click', function () {
      document.getElementById('adminShell').classList.remove('mobile-nav-open');
    });

    const gSearch = document.getElementById('globalSearchInput');
    gSearch.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        state.prodSearch = gSearch.value.trim();
        state.view = 'products';
        document.querySelectorAll('[data-nav]').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-nav') === 'products'); });
        renderView();
      }
    });

    document.getElementById('publishTopBtn').addEventListener('click', publishMenuAction);
    document.getElementById('syncBtn').addEventListener('click', async function () {
      try {
        await bootstrapData(false);
        U.toast('Synced with database.', 'success');
      } catch (err) {
        U.toast(err.message, 'error');
      }
    });
    document.getElementById('logoutBtn').addEventListener('click', async function () {
      await SLQR_API.adminLogout();
      if (state.pollTimer) clearInterval(state.pollTimer);
      if (SLQR_API.isDemo()) {
        U.toast('Demo mode has no login lock. Connect Google Sheets for password auth.', 'info');
      } else {
        state.user = null;
        renderLoginScreen();
      }
    });
    const wizBanner = document.getElementById('openWizardBannerBtn');
    if (wizBanner) wizBanner.addEventListener('click', openSetupWizard);

    renderView();
  }

  async function publishMenuAction() {
    try {
      const res = await SLQR_API.adminAction('publishMenu', {});
      state.settings.isPublished = true;
      state.settings.publishedVersion = res.version || (Number(state.settings.publishedVersion || 0) + 1);
      state.settings.publishedAt = res.publishedAt || new Date().toISOString();
      const pill = document.getElementById('pubStatusPill');
      if (pill) {
        pill.className = 'badge badge-success';
        pill.textContent = 'Published v' + state.settings.publishedVersion;
      }
      U.toast('Menu published live!', 'success');
      if (state.view === 'overview' || state.view === 'customize') renderView();
    } catch (err) {
      U.toast(err.message, 'error');
    }
  }

  function switchView(viewId) {
    state.view = viewId;
    document.querySelectorAll('[data-nav]').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-nav') === viewId); });
    renderView();
  }

  function renderView() {
    const host = document.getElementById('adminViewContent');
    if (!host) return;
    switch (state.view) {
      case 'overview': renderOverview(host); break;
      case 'categories': renderCategories(host); break;
      case 'products': renderProducts(host); break;
      case 'orders': renderOrders(host); break;
      case 'customize': renderCustomize(host); break;
      case 'qr': renderQrStudio(host); break;
      case 'languages': renderLanguages(host); break;
      case 'currency': renderCurrency(host); break;
      case 'settings': renderSettings(host); break;
      default: renderOverview(host);
    }
  }

  /* ==================== 1. OVERVIEW DASHBOARD ==================== */

  function renderOverview(host) {
    const totalItems = state.products.length;
    const activeItems = state.products.filter(function (p) { return p.status === 'active'; }).length;
    const inactiveItems = totalItems - activeItems;
    const totalCats = state.categories.length;

    const todaysOrders = state.orders.filter(function (o) { return U.isToday(o.createdAt); });
    const pendingOrders = state.orders.filter(function (o) { return ['new', 'confirmed', 'preparing', 'ready'].includes(o.orderStatus); });
    const completedOrders = state.orders.filter(function (o) { return o.orderStatus === 'completed'; });
    const todaySales = todaysOrders
      .filter(function (o) { return o.orderStatus !== 'cancelled'; })
      .reduce(function (sum, o) { return sum + (Number(o.grandTotal) || 0); }, 0);

    // Popular items calculated from real orders + popular flag
    const countMap = {};
    state.orders.forEach(function (o) {
      if (o.orderStatus === 'cancelled') return;
      (o.items || []).forEach(function (it) {
        countMap[it.productName] = (countMap[it.productName] || 0) + (Number(it.quantity) || 1);
      });
    });
    const popularTop = Object.keys(countMap)
      .map(function (name) { return { name: name, qty: countMap[name] }; })
      .sort(function (a, b) { return b.qty - a.qty; })
      .slice(0, 5);

    const recentProds = state.products.slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    }).slice(0, 5);

    const recentOrders = state.orders.slice(0, 6);

    host.innerHTML =
      '<div class="page-header">' +
        '<div><h1>Dashboard Overview</h1><p>Real-time summary of your menu, orders, and business activity.</p></div>' +
        '<div class="text-xs text-muted">Last synced: ' + U.escapeHtml(U.formatDateTime(state.syncedAt)) + '</div>' +
      '</div>' +

      '<div class="quick-actions">' +
        '<button class="btn btn-primary" data-qa="add-item">' + I.svg('plus') + '<span>Add New Item</span></button>' +
        '<button class="btn btn-secondary" data-qa="add-cat">' + I.svg('layers') + '<span>Add Category</span></button>' +
        '<button class="btn btn-secondary" data-qa="qr">' + I.svg('qr-code') + '<span>Generate QR Code</span></button>' +
        '<a class="btn btn-secondary" href="menu.html" target="_blank" rel="noopener">' + I.svg('eye') + '<span>Preview Menu</span></a>' +
        '<button class="btn btn-secondary" data-qa="orders">' + I.svg('clipboard-list') + '<span>View Orders</span></button>' +
        '<button class="btn btn-secondary" data-qa="customize">' + I.svg('palette') + '<span>Customize Menu</span></button>' +
      '</div>' +

      '<div class="kpi-grid">' +
        kpiCard('Total Menu Items', totalItems, activeItems + ' active • ' + inactiveItems + ' inactive', 'utensils', '#f0fdfa', '#0f766e') +
        kpiCard('Categories', totalCats, state.tables.length + ' tables configured', 'layers', '#eff6ff', '#2563eb') +
        kpiCard("Today's Orders", todaysOrders.length, pendingOrders.length + ' pending • ' + completedOrders.length + ' completed', 'shopping-bag', '#fffbeb', '#d97706') +
        kpiCard("Today's Sales", C.format(todaySales, state.settings), 'Excludes cancelled orders', 'trending-up', '#ecfdf5', '#059669') +
      '</div>' +

      '<div class="dashboard-split">' +
        '<div class="flex-col gap-5">' +
          '<div class="card">' +
            '<div class="card-header"><h3>Recently Received Orders</h3><button class="btn btn-ghost btn-sm" data-qa="orders">View all</button></div>' +
            (recentOrders.length ?
              '<div class="table-wrap"><table class="data-table"><thead><tr><th>Reference</th><th>Customer</th><th>Type</th><th>Status</th><th>Total</th></tr></thead><tbody>' +
              recentOrders.map(function (o) {
                return '<tr><td class="font-semibold" style="font-family:var(--font-mono);">' + U.escapeHtml(o.orderReference) + '</td>' +
                  '<td>' + U.escapeHtml(o.customerName) + '</td>' +
                  '<td>' + U.escapeHtml(SLQR_ORDERS.orderTypeText(o.orderType)) + (o.tableNumber ? ' #' + U.escapeHtml(o.tableNumber) : '') + '</td>' +
                  '<td><span class="badge ' + SLQR_ORDERS.statusBadgeClass(o.orderStatus) + '">' + U.escapeHtml(o.orderStatus) + '</span></td>' +
                  '<td class="tabular font-semibold">' + U.escapeHtml(C.format(o.grandTotal, state.settings)) + '</td></tr>';
              }).join('') +
              '</tbody></table></div>'
              : '<div class="empty-state"><p>No orders received yet.</p></div>') +
          '</div>' +

          '<div class="card">' +
            '<div class="card-header"><h3>Recently Added Products</h3><button class="btn btn-ghost btn-sm" data-qa="products">Manage items</button></div>' +
            '<div class="table-wrap"><table class="data-table"><thead><tr><th>Item</th><th>Category</th><th>Price</th><th>Status</th></tr></thead><tbody>' +
              recentProds.map(function (p) {
                return '<tr><td><div class="flex items-center gap-2"><div class="item-icon-box" style="width:32px;height:32px;">' + I.svg(p.icon || 'utensils') + '</div><strong>' + U.escapeHtml(p.name) + '</strong></div></td>' +
                  '<td>' + U.escapeHtml(getCategoryName(p.categoryId)) + '</td>' +
                  '<td class="tabular">' + U.escapeHtml(C.format(p.discountedPrice !== null && p.discountedPrice !== undefined ? p.discountedPrice : p.basePrice, state.settings)) + '</td>' +
                  '<td><span class="badge ' + (p.isAvailable === false ? 'badge-danger' : (p.status === 'active' ? 'badge-success' : 'badge-neutral')) + '">' +
                    (p.isAvailable === false ? 'Sold Out' : p.status) + '</span></td></tr>';
              }).join('') +
            '</tbody></table></div>' +
          '</div>' +
        '</div>' +

        '<div class="flex-col gap-5">' +
          '<div class="card"><div class="card-header"><h3>Most Popular Items</h3></div><div class="card-body">' +
            (popularTop.length ?
              popularTop.map(function (item) {
                return '<div class="flex justify-between items-center py-2" style="padding:8px 0;border-bottom:1px solid var(--border);">' +
                  '<span class="font-medium text-sm">' + U.escapeHtml(item.name) + '</span>' +
                  '<span class="badge badge-primary">' + item.qty + ' sold</span></div>';
              }).join('')
              : '<p class="text-sm text-muted">Order data will populate your top sellers automatically.</p>') +
          '</div></div>' +

          '<div class="card"><div class="card-header"><h3>Recent Activity</h3></div><div class="card-body flex-col gap-3">' +
            (state.activityLogs.slice(0, 6).map(function (log) {
              return '<div class="text-sm"><div class="font-medium">' + U.escapeHtml(log.summary || log.action) + '</div>' +
                '<div class="text-xs text-muted">' + U.escapeHtml(log.actor) + ' • ' + U.escapeHtml(U.formatDateTime(log.createdAt)) + '</div></div>';
            }).join('') || '<p class="text-sm text-muted">No activity recorded yet.</p>') +
          '</div></div>' +
        '</div>' +
      '</div>';

    host.querySelectorAll('[data-qa]').forEach(function (b) {
      b.addEventListener('click', function () {
        const qa = b.getAttribute('data-qa');
        if (qa === 'add-item') openProductModal(null);
        else if (qa === 'add-cat') openCategoryModal(null);
        else switchView(qa);
      });
    });
  }

  function kpiCard(label, value, sub, icon, bg, color) {
    return '<div class="kpi-card">' +
      '<div><div class="kpi-label">' + U.escapeHtml(label) + '</div>' +
      '<div class="kpi-value">' + U.escapeHtml(String(value)) + '</div>' +
      '<div class="kpi-sub">' + U.escapeHtml(sub) + '</div></div>' +
      '<div class="kpi-icon" style="background:' + bg + ';color:' + color + ';">' + I.svg(icon) + '</div>' +
    '</div>';
  }

  /* ==================== 2. CATEGORIES ==================== */

  function renderCategories(host) {
    const sorted = state.categories.slice().sort(function (a, b) { return (a.displayOrder || 0) - (b.displayOrder || 0); });
    host.innerHTML =
      '<div class="page-header">' +
        '<div><h1>Categories</h1><p>Organize your menu items, reorder sections, and control visibility.</p></div>' +
        '<button class="btn btn-primary" id="addCatBtn">' + I.svg('plus') + '<span>New Category</span></button>' +
      '</div>' +
      '<div class="card">' +
        (sorted.length ?
          '<div class="table-wrap"><table class="data-table">' +
            '<thead><tr><th>Order</th><th>Category</th><th>Items</th><th>Status</th><th>Visible</th><th>Actions</th></tr></thead>' +
            '<tbody>' +
            sorted.map(function (c, idx) {
              const cnt = state.products.filter(function (p) { return p.categoryId === c.categoryId; }).length;
              return '<tr>' +
                '<td><div class="flex gap-1">' +
                  '<button class="btn btn-ghost btn-icon btn-sm" data-move="up" data-id="' + c.categoryId + '"' + (idx === 0 ? ' disabled' : '') + ' title="Move Up">' + I.svg('arrow-up') + '</button>' +
                  '<button class="btn btn-ghost btn-icon btn-sm" data-move="down" data-id="' + c.categoryId + '"' + (idx === sorted.length - 1 ? ' disabled' : '') + ' title="Move Down">' + I.svg('arrow-down') + '</button>' +
                '</div></td>' +
                '<td><div class="flex items-center gap-3"><div class="item-icon-box">' + I.svg(c.icon || 'tag') + '</div>' +
                  '<div><strong>' + U.escapeHtml(c.name) + '</strong>' + (c.description ? '<div class="text-xs text-muted">' + U.escapeHtml(c.description) + '</div>' : '') + '</div></div></td>' +
                '<td><span class="badge badge-neutral">' + cnt + ' items</span></td>' +
                '<td><span class="badge ' + (c.isEnabled ? 'badge-success' : 'badge-neutral') + '">' + (c.isEnabled ? 'Enabled' : 'Disabled') + '</span></td>' +
                '<td><span class="badge ' + (c.isVisible ? 'badge-info' : 'badge-warning') + '">' + (c.isVisible ? 'Visible' : 'Hidden') + '</span></td>' +
                '<td><div class="flex gap-1">' +
                  '<button class="btn btn-ghost btn-icon btn-sm" data-edit="' + c.categoryId + '" title="Edit">' + I.svg('edit') + '</button>' +
                  '<button class="btn btn-ghost btn-icon btn-sm text-danger" data-del="' + c.categoryId + '" title="Delete">' + I.svg('trash-2') + '</button>' +
                '</div></td></tr>';
            }).join('') +
            '</tbody></table></div>'
          : '<div class="empty-state"><div class="empty-state-icon">' + I.svg('layers') + '</div><h4>No categories yet</h4><p>Create your first category such as Coffee, Starters, Haircuts, or Repairs.</p></div>') +
      '</div>';

    document.getElementById('addCatBtn').addEventListener('click', function () { openCategoryModal(null); });
    host.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        openCategoryModal(state.categories.find(function (c) { return c.categoryId === b.getAttribute('data-edit'); }));
      });
    });
    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const cat = state.categories.find(function (c) { return c.categoryId === b.getAttribute('data-del'); });
        if (!cat) return;
        const ok = await U.confirmDialog({ title: 'Delete Category', message: 'Delete "' + cat.name + '"? Categories with assigned items cannot be deleted.', danger: true, confirmText: 'Delete' });
        if (!ok) return;
        try {
          await SLQR_API.adminAction('deleteCategory', { categoryId: cat.categoryId });
          state.categories = state.categories.filter(function (c) { return c.categoryId !== cat.categoryId; });
          U.toast('Category deleted.', 'success');
          renderCategories(host);
        } catch (err) {
          U.toast(err.message, 'error');
        }
      });
    });
    host.querySelectorAll('[data-move]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const dir = b.getAttribute('data-move');
        const id = b.getAttribute('data-id');
        const arr = state.categories.slice().sort(function (a, b2) { return a.displayOrder - b2.displayOrder; });
        const i = arr.findIndex(function (c) { return c.categoryId === id; });
        const swap = dir === 'up' ? i - 1 : i + 1;
        if (i < 0 || swap < 0 || swap >= arr.length) return;
        const tmp = arr[i]; arr[i] = arr[swap]; arr[swap] = tmp;
        try {
          const orderedIds = arr.map(function (c) { return c.categoryId; });
          const updated = await SLQR_API.adminAction('reorderCategories', { orderedIds: orderedIds });
          state.categories = updated;
          renderCategories(host);
          U.toast('Category order updated.', 'success');
        } catch (err) { U.toast(err.message, 'error'); }
      });
    });
  }

  function openCategoryModal(existing) {
    const isEdit = Boolean(existing);
    let selectedIcon = (existing && existing.icon) || 'tag';
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const close = function () { backdrop.remove(); };

    backdrop.innerHTML =
      '<div class="modal">' +
        '<div class="modal-header"><h3>' + (isEdit ? 'Edit Category' : 'Add New Category') + '</h3>' +
          '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-close>' + I.svg('x') + '</button></div>' +
        '<form id="catForm" class="modal-body flex-col gap-4">' +
          '<div class="form-group"><label class="form-label" for="catName">Category Name <span class="req">*</span></label>' +
            '<input id="catName" class="input" required value="' + U.escapeAttr(isEdit ? existing.name : '') + '" placeholder="e.g., Beverages, Haircuts, Desserts" /></div>' +
          '<div class="form-group"><label class="form-label" for="catDesc">Description</label>' +
            '<textarea id="catDesc" class="textarea" rows="2">' + U.escapeHtml(isEdit ? existing.description : '') + '</textarea></div>' +
          '<div class="form-group"><label class="form-label">Icon</label>' +
            '<div class="icon-picker-grid" id="catIconPicker">' +
              I.PICKER_ICONS.map(function (ic) {
                return '<button type="button" class="icon-pick-btn ' + (ic === selectedIcon ? 'selected' : '') + '" data-ic="' + ic + '" title="' + ic + '">' + I.svg(ic) + '</button>';
              }).join('') +
            '</div></div>' +
          '<div class="form-grid">' +
            '<label class="switch-row"><span class="text-sm font-medium">Enabled</span><span class="switch"><input id="catEnabled" type="checkbox"' + (!isEdit || existing.isEnabled ? ' checked' : '') + '/><span class="switch-slider"></span></span></label>' +
            '<label class="switch-row"><span class="text-sm font-medium">Visible to Customers</span><span class="switch"><input id="catVisible" type="checkbox"' + (!isEdit || existing.isVisible ? ' checked' : '') + '/><span class="switch-slider"></span></span></label>' +
          '</div>' +
        '</form>' +
        '<div class="modal-footer">' +
          '<button type="button" class="btn btn-secondary" data-close>Cancel</button>' +
          '<button type="submit" form="catForm" class="btn btn-primary">' + (isEdit ? 'Save Changes' : 'Create Category') + '</button>' +
        '</div>' +
      '</div>';

    backdrop.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
    backdrop.querySelectorAll('[data-ic]').forEach(function (b) {
      b.addEventListener('click', function () {
        selectedIcon = b.getAttribute('data-ic');
        backdrop.querySelectorAll('[data-ic]').forEach(function (x) { x.classList.toggle('selected', x === b); });
      });
    });
    backdrop.querySelector('#catForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      const payload = {
        name: backdrop.querySelector('#catName').value.trim(),
        description: backdrop.querySelector('#catDesc').value.trim(),
        icon: selectedIcon,
        isEnabled: backdrop.querySelector('#catEnabled').checked,
        isVisible: backdrop.querySelector('#catVisible').checked
      };
      try {
        if (isEdit) {
          payload.categoryId = existing.categoryId;
          const upd = await SLQR_API.adminAction('updateCategory', payload);
          const idx = state.categories.findIndex(function (c) { return c.categoryId === existing.categoryId; });
          if (idx !== -1) state.categories[idx] = upd;
          U.toast('Category updated.', 'success');
        } else {
          const created = await SLQR_API.adminAction('createCategory', payload);
          state.categories.push(created);
          U.toast('Category created.', 'success');
        }
        close();
        renderView();
      } catch (err) { U.toast(err.message, 'error'); }
    });
    document.body.appendChild(backdrop);
  }

  /* ==================== 3. MENU ITEMS ==================== */

  function renderProducts(host) {
    let list = state.products.slice();
    if (state.prodSearch) {
      const q = state.prodSearch.toLowerCase();
      list = list.filter(function (p) {
        return p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) || getCategoryName(p.categoryId).toLowerCase().includes(q);
      });
    }
    if (state.prodCategory !== 'all') list = list.filter(function (p) { return p.categoryId === state.prodCategory; });
    if (state.prodStatus === 'active') list = list.filter(function (p) { return p.status === 'active'; });
    if (state.prodStatus === 'inactive') list = list.filter(function (p) { return p.status !== 'active'; });
    if (state.prodStatus === 'sold_out') list = list.filter(function (p) { return p.isAvailable === false; });

    list.sort(function (a, b) {
      if (state.prodSort === 'name') return a.name.localeCompare(b.name);
      if (state.prodSort === 'price_asc') return Number(a.basePrice) - Number(b.basePrice);
      if (state.prodSort === 'price_desc') return Number(b.basePrice) - Number(a.basePrice);
      if (state.prodSort === 'category') return getCategoryName(a.categoryId).localeCompare(getCategoryName(b.categoryId));
      if (state.prodSort === 'date') return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
      return (a.displayOrder || 0) - (b.displayOrder || 0);
    });

    const selectedCount = state.selectedProdIds.size;

    host.innerHTML =
      '<div class="page-header">' +
        '<div><h1>Menu Items &amp; Price List</h1><p>' + state.products.length + ' total items across ' + state.categories.length + ' categories.</p></div>' +
        '<div class="flex gap-2 flex-wrap">' +
          '<button class="btn btn-secondary" id="importCsvBtn">' + I.svg('upload') + '<span>Import CSV</span></button>' +
          '<button class="btn btn-secondary" id="exportCsvBtn">' + I.svg('download') + '<span>Export CSV</span></button>' +
          '<button class="btn btn-primary" id="addProdBtn">' + I.svg('plus') + '<span>Add Item</span></button>' +
        '</div>' +
      '</div>' +

      '<div class="filter-bar">' +
        '<div class="input-with-icon" style="flex:1;min-width:200px;"><span class="input-icon">' + I.svg('search') + '</span>' +
          '<input id="prodSearchInp" class="input" type="search" value="' + U.escapeAttr(state.prodSearch) + '" placeholder="Search name, description, SKU..." /></div>' +
        '<select id="prodCatFilter" class="select" style="width:auto;min-width:160px;">' +
          '<option value="all">All Categories</option>' +
          state.categories.map(function (c) {
            return '<option value="' + c.categoryId + '"' + (state.prodCategory === c.categoryId ? ' selected' : '') + '>' + U.escapeHtml(c.name) + '</option>';
          }).join('') +
        '</select>' +
        '<select id="prodStatusFilter" class="select" style="width:auto;">' +
          '<option value="all"' + (state.prodStatus === 'all' ? ' selected' : '') + '>All Statuses</option>' +
          '<option value="active"' + (state.prodStatus === 'active' ? ' selected' : '') + '>Active</option>' +
          '<option value="inactive"' + (state.prodStatus === 'inactive' ? ' selected' : '') + '>Inactive</option>' +
          '<option value="sold_out"' + (state.prodStatus === 'sold_out' ? ' selected' : '') + '>Sold Out</option>' +
        '</select>' +
        '<select id="prodSortSel" class="select" style="width:auto;">' +
          '<option value="order"' + (state.prodSort === 'order' ? ' selected' : '') + '>Display Order</option>' +
          '<option value="name"' + (state.prodSort === 'name' ? ' selected' : '') + '>Name (A–Z)</option>' +
          '<option value="price_asc"' + (state.prodSort === 'price_asc' ? ' selected' : '') + '>Price: Low–High</option>' +
          '<option value="price_desc"' + (state.prodSort === 'price_desc' ? ' selected' : '') + '>Price: High–Low</option>' +
          '<option value="category"' + (state.prodSort === 'category' ? ' selected' : '') + '>Category</option>' +
          '<option value="date"' + (state.prodSort === 'date' ? ' selected' : '') + '>Recently Updated</option>' +
        '</select>' +
      '</div>' +

      (selectedCount > 0 ?
        '<div class="bulk-bar">' +
          '<strong>' + selectedCount + ' selected</strong>' +
          '<div class="flex gap-2 flex-wrap">' +
            '<button class="btn btn-sm btn-secondary" data-bulk="activate">Activate</button>' +
            '<button class="btn btn-sm btn-secondary" data-bulk="deactivate">Deactivate</button>' +
            '<button class="btn btn-sm btn-secondary" data-bulk="sold_out">Mark Sold Out</button>' +
            '<button class="btn btn-sm btn-secondary" data-bulk="available">Mark Available</button>' +
            '<button class="btn btn-sm btn-secondary" data-bulk="assign_category">Move Category</button>' +
            '<button class="btn btn-sm btn-secondary" data-bulk="adjust_price_percent">Price %</button>' +
            '<button class="btn btn-sm btn-secondary" data-bulk="duplicate">Duplicate</button>' +
            '<button class="btn btn-sm btn-danger" data-bulk="delete">Delete</button>' +
          '</div>' +
        '</div>' : '') +

      '<div class="card">' +
        (list.length ?
          '<div class="table-wrap"><table class="data-table">' +
            '<thead><tr><th style="width:36px;"><input type="checkbox" id="selAllProds" aria-label="Select all" /></th>' +
            '<th>Item</th><th>Category</th><th>Price</th><th>Variants</th><th>Availability</th><th>Actions</th></tr></thead>' +
            '<tbody>' +
            list.map(function (p) {
              const checked = state.selectedProdIds.has(p.productId);
              const priceStr = C.format(p.basePrice, state.settings);
              const discStr = (p.discountedPrice !== null && p.discountedPrice !== undefined) ? C.format(p.discountedPrice, state.settings) : '';
              return '<tr>' +
                '<td><input type="checkbox" data-sel="' + p.productId + '"' + (checked ? ' checked' : '') + ' /></td>' +
                '<td><div class="flex items-center gap-3"><div class="item-icon-box">' + I.svg(p.icon || 'utensils') + '</div>' +
                  '<div><strong>' + U.escapeHtml(p.name) + '</strong>' +
                    '<div class="flex gap-1 mt-1 flex-wrap">' +
                      (p.sku ? '<span class="badge badge-neutral">' + U.escapeHtml(p.sku) + '</span>' : '') +
                      (p.isPopular ? '<span class="badge badge-warning">Popular</span>' : '') +
                      (p.isNew ? '<span class="badge badge-info">New</span>' : '') +
                      (p.status === 'inactive' ? '<span class="badge badge-neutral">Hidden</span>' : '') +
                    '</div></div></div></td>' +
                '<td>' + U.escapeHtml(getCategoryName(p.categoryId)) + '</td>' +
                '<td class="tabular">' + (discStr ? '<strong>' + U.escapeHtml(discStr) + '</strong> <span class="text-xs text-muted" style="text-decoration:line-through;">' + U.escapeHtml(priceStr) + '</span>' : '<strong>' + U.escapeHtml(priceStr) + '</strong>') + '</td>' +
                '<td>' + ((p.variants && p.variants.length) ? '<span class="badge badge-primary">' + p.variants.length + ' sizes</span>' : '<span class="text-xs text-muted">—</span>') + '</td>' +
                '<td><button class="btn btn-sm ' + (p.isAvailable === false ? 'btn-danger-soft' : 'btn-soft') + '" data-toggle-avail="' + p.productId + '">' +
                  (p.isAvailable === false ? 'Sold Out' : 'Available') + '</button></td>' +
                '<td><div class="flex gap-1">' +
                  '<button class="btn btn-ghost btn-icon btn-sm" data-edit="' + p.productId + '" title="Edit">' + I.svg('edit') + '</button>' +
                  '<button class="btn btn-ghost btn-icon btn-sm" data-dup="' + p.productId + '" title="Duplicate">' + I.svg('copy') + '</button>' +
                  '<button class="btn btn-ghost btn-icon btn-sm text-danger" data-del="' + p.productId + '" title="Delete">' + I.svg('trash-2') + '</button>' +
                '</div></td></tr>';
            }).join('') +
            '</tbody></table></div>'
          : '<div class="empty-state"><div class="empty-state-icon">' + I.svg('utensils') + '</div><h4>No matching items</h4><p>Add a new item or clear your search filters.</p></div>') +
      '</div>' +
      '<input type="file" id="csvFileInput" accept=".csv,text/csv" class="hidden" />';

    document.getElementById('addProdBtn').addEventListener('click', function () { openProductModal(null); });
    document.getElementById('exportCsvBtn').addEventListener('click', function () {
      const csv = U.toCsv(['sku', 'name', 'category', 'description', 'icon', 'basePrice', 'discountedPrice', 'prepTime', 'dietary', 'status', 'isAvailable', 'isPopular', 'isNew'],
        state.products.map(function (p) { return Object.assign({}, p, { category: getCategoryName(p.categoryId) }); }));
      U.downloadFile(csv, 'menu-items-export.csv', 'text/csv;charset=utf-8');
      U.toast('Exported CSV.', 'success');
    });
    document.getElementById('importCsvBtn').addEventListener('click', function () { document.getElementById('csvFileInput').click(); });
    document.getElementById('csvFileInput').addEventListener('change', async function (e) {
      const file = e.target.files[0];
      if (!file) return;
      const text = await file.text();
      const rows = U.parseCsv(text);
      if (!rows.length) { U.toast('No valid rows found in CSV.', 'warning'); return; }
      try {
        const res = await SLQR_API.adminAction('importProducts', { items: rows });
        U.toast('Imported ' + res.imported + ' item(s)!', 'success');
        await bootstrapData(false);
      } catch (err) { U.toast(err.message, 'error'); }
    });

    const si = document.getElementById('prodSearchInp');
    si.addEventListener('input', U.debounce(function () { state.prodSearch = si.value; renderProducts(host); }, 180));
    document.getElementById('prodCatFilter').addEventListener('change', function (e) { state.prodCategory = e.target.value; renderProducts(host); });
    document.getElementById('prodStatusFilter').addEventListener('change', function (e) { state.prodStatus = e.target.value; renderProducts(host); });
    document.getElementById('prodSortSel').addEventListener('change', function (e) { state.prodSort = e.target.value; renderProducts(host); });

    const selAll = document.getElementById('selAllProds');
    if (selAll) {
      selAll.addEventListener('change', function () {
        if (selAll.checked) list.forEach(function (p) { state.selectedProdIds.add(p.productId); });
        else state.selectedProdIds.clear();
        renderProducts(host);
      });
    }
    host.querySelectorAll('[data-sel]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        const id = cb.getAttribute('data-sel');
        if (cb.checked) state.selectedProdIds.add(id);
        else state.selectedProdIds.delete(id);
        renderProducts(host);
      });
    });

    host.querySelectorAll('[data-bulk]').forEach(function (b) {
      b.addEventListener('click', function () { handleBulkAction(b.getAttribute('data-bulk')); });
    });

    host.querySelectorAll('[data-toggle-avail]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const p = state.products.find(function (x) { return x.productId === b.getAttribute('data-toggle-avail'); });
        if (!p) return;
        try {
          const next = await SLQR_API.adminAction('updateProduct', { productId: p.productId, isAvailable: p.isAvailable === false });
          Object.assign(p, next);
          renderProducts(host);
          U.toast(p.name + (p.isAvailable ? ' marked available.' : ' marked sold out.'), 'success');
        } catch (err) { U.toast(err.message, 'error'); }
      });
    });

    host.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        openProductModal(state.products.find(function (x) { return x.productId === b.getAttribute('data-edit'); }));
      });
    });
    host.querySelectorAll('[data-dup]').forEach(function (b) {
      b.addEventListener('click', async function () {
        try {
          await SLQR_API.adminAction('bulkProducts', { bulkAction: 'duplicate', productIds: [b.getAttribute('data-dup')] });
          await bootstrapData(false);
          U.toast('Item duplicated.', 'success');
        } catch (err) { U.toast(err.message, 'error'); }
      });
    });
    host.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const p = state.products.find(function (x) { return x.productId === b.getAttribute('data-del'); });
        if (!p) return;
        const ok = await U.confirmDialog({ title: 'Delete Item', message: 'Permanently delete "' + p.name + '"?', danger: true, confirmText: 'Delete' });
        if (!ok) return;
        try {
          await SLQR_API.adminAction('deleteProduct', { productId: p.productId });
          state.products = state.products.filter(function (x) { return x.productId !== p.productId; });
          state.selectedProdIds.delete(p.productId);
          renderProducts(host);
          U.toast('Item deleted.', 'success');
        } catch (err) { U.toast(err.message, 'error'); }
      });
    });
  }

  async function handleBulkAction(action) {
    const ids = Array.from(state.selectedProdIds);
    if (!ids.length) return;
    const payload = { bulkAction: action, productIds: ids };

    if (action === 'delete') {
      const ok = await U.confirmDialog({ title: 'Bulk Delete', message: 'Delete ' + ids.length + ' selected item(s)? This cannot be undone.', danger: true, confirmText: 'Delete All' });
      if (!ok) return;
    } else if (action === 'assign_category') {
      const name = prompt('Enter target category name:\n' + state.categories.map(function (c) { return c.name; }).join(', '));
      if (!name) return;
      const cat = state.categories.find(function (c) { return c.name.toLowerCase() === name.trim().toLowerCase(); });
      if (!cat) { U.toast('Category not found.', 'error'); return; }
      payload.categoryId = cat.categoryId;
    } else if (action === 'adjust_price_percent') {
      const pct = prompt('Adjust selected prices by percentage (e.g., 10 for +10%, -5 for -5%):', '10');
      if (pct === null) return;
      payload.percent = Number(pct);
      if (isNaN(payload.percent)) { U.toast('Invalid percentage.', 'error'); return; }
    }

    try {
      const res = await SLQR_API.adminAction('bulkProducts', payload);
      state.selectedProdIds.clear();
      await bootstrapData(false);
      U.toast('Updated ' + (res.affected || ids.length) + ' item(s).', 'success');
    } catch (err) { U.toast(err.message, 'error'); }
  }

  function openProductModal(existing) {
    if (!state.categories.length) {
      U.toast('Please create at least one category first.', 'warning');
      switchView('categories');
      return;
    }
    const isEdit = Boolean(existing);
    let selectedIcon = (existing && existing.icon) || 'utensils';
    let variants = isEdit && Array.isArray(existing.variants) ? JSON.parse(JSON.stringify(existing.variants)) : [];

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const close = function () { backdrop.remove(); };

    function renderVariantRows() {
      const box = backdrop.querySelector('#variantsList');
      if (!box) return;
      if (!variants.length) {
        box.innerHTML = '<div class="text-xs text-muted">No sizes/variants added. The standard price will be used.</div>';
        return;
      }
      box.innerHTML = variants.map(function (v, idx) {
        return '<div class="flex gap-2 items-center" style="margin-bottom:6px;">' +
          '<input class="input" data-vname="' + idx + '" value="' + U.escapeAttr(v.name || '') + '" placeholder="Size (e.g., Small, Large)" />' +
          '<input class="input" style="max-width:110px;" type="number" step="0.01" min="0" data-vprice="' + idx + '" value="' + U.escapeAttr(v.price) + '" placeholder="Price" />' +
          '<input class="input" style="max-width:100px;" type="number" step="0.01" min="0" data-vadd="' + idx + '" value="' + U.escapeAttr(v.additionalCharge || 0) + '" placeholder="+Extra" title="Optional additional charge" />' +
          '<button type="button" class="btn btn-ghost btn-icon btn-sm text-danger" data-vrem="' + idx + '">' + I.svg('trash-2') + '</button>' +
        '</div>';
      }).join('');
      box.querySelectorAll('[data-vname]').forEach(function (el) { el.addEventListener('input', function () { variants[el.getAttribute('data-vname')].name = el.value; }); });
      box.querySelectorAll('[data-vprice]').forEach(function (el) { el.addEventListener('input', function () { variants[el.getAttribute('data-vprice')].price = el.value; }); });
      box.querySelectorAll('[data-vadd]').forEach(function (el) { el.addEventListener('input', function () { variants[el.getAttribute('data-vadd')].additionalCharge = el.value; }); });
      box.querySelectorAll('[data-vrem]').forEach(function (el) {
        el.addEventListener('click', function () { variants.splice(Number(el.getAttribute('data-vrem')), 1); renderVariantRows(); });
      });
    }

    backdrop.innerHTML =
      '<div class="modal modal-lg">' +
        '<div class="modal-header"><h3>' + (isEdit ? 'Edit Menu Item' : 'Add New Menu Item') + '</h3>' +
          '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-close>' + I.svg('x') + '</button></div>' +
        '<form id="prodForm" class="modal-body flex-col gap-4">' +
          '<div class="form-grid">' +
            '<div class="form-group"><label class="form-label" for="pName">Item Name <span class="req">*</span></label>' +
              '<input id="pName" class="input" required value="' + U.escapeAttr(isEdit ? existing.name : '') + '" /></div>' +
            '<div class="form-group"><label class="form-label" for="pCat">Category <span class="req">*</span></label>' +
              '<select id="pCat" class="select">' + state.categories.map(function (c) {
                return '<option value="' + c.categoryId + '"' + (isEdit && existing.categoryId === c.categoryId ? ' selected' : '') + '>' + U.escapeHtml(c.name) + '</option>';
              }).join('') + '</select></div>' +
            '<div class="form-group form-span-full"><label class="form-label" for="pDesc">Description (optional)</label>' +
              '<textarea id="pDesc" class="textarea" rows="2">' + U.escapeHtml(isEdit ? existing.description : '') + '</textarea></div>' +
            '<div class="form-group"><label class="form-label" for="pBase">Standard Price <span class="req">*</span></label>' +
              '<input id="pBase" class="input" type="number" step="0.01" min="0" required value="' + U.escapeAttr(isEdit ? existing.basePrice : '') + '" /></div>' +
            '<div class="form-group"><label class="form-label" for="pDisc">Discounted Price (optional)</label>' +
              '<input id="pDisc" class="input" type="number" step="0.01" min="0" value="' + U.escapeAttr(isEdit && existing.discountedPrice !== null ? existing.discountedPrice : '') + '" /></div>' +
            '<div class="form-group"><label class="form-label" for="pSku">Item Code / SKU</label>' +
              '<input id="pSku" class="input" value="' + U.escapeAttr(isEdit ? existing.sku : '') + '" placeholder="e.g., COF-01" /></div>' +
            '<div class="form-group"><label class="form-label" for="pPrep">Preparation Time</label>' +
              '<input id="pPrep" class="input" value="' + U.escapeAttr(isEdit ? existing.prepTime : '') + '" placeholder="e.g., 5 min" /></div>' +
            '<div class="form-group form-span-full"><label class="form-label" for="pDiet">Dietary / Service Info</label>' +
              '<input id="pDiet" class="input" value="' + U.escapeAttr(isEdit ? existing.dietary : '') + '" placeholder="e.g., Vegan, Gluten-Free, Spicy, Men/Women" /></div>' +
          '</div>' +

          '<div class="form-group"><label class="form-label">Icon</label>' +
            '<div class="icon-picker-grid">' +
              I.PICKER_ICONS.map(function (ic) {
                return '<button type="button" class="icon-pick-btn ' + (ic === selectedIcon ? 'selected' : '') + '" data-ic="' + ic + '">' + I.svg(ic) + '</button>';
              }).join('') +
            '</div></div>' +

          '<div class="card" style="background:var(--bg);"><div class="card-body">' +
            '<div class="flex justify-between items-center mb-2"><label class="form-label">Sizes &amp; Variants (optional)</label>' +
              '<button type="button" class="btn btn-soft btn-sm" id="addVariantBtn">' + I.svg('plus') + '<span>Add Size / Variant</span></button></div>' +
            '<div id="variantsList"></div>' +
          '</div></div>' +

          '<div class="form-grid-3">' +
            '<label class="switch-row"><span class="text-sm">Active</span><span class="switch"><input id="pActive" type="checkbox"' + (!isEdit || existing.status === 'active' ? ' checked' : '') + '/><span class="switch-slider"></span></span></label>' +
            '<label class="switch-row"><span class="text-sm">Available (In Stock)</span><span class="switch"><input id="pAvail" type="checkbox"' + (!isEdit || existing.isAvailable !== false ? ' checked' : '') + '/><span class="switch-slider"></span></span></label>' +
            '<label class="switch-row"><span class="text-sm">Popular</span><span class="switch"><input id="pPop" type="checkbox"' + (isEdit && existing.isPopular ? ' checked' : '') + '/><span class="switch-slider"></span></span></label>' +
            '<label class="switch-row"><span class="text-sm">Recommended</span><span class="switch"><input id="pRec" type="checkbox"' + (isEdit && existing.isRecommended ? ' checked' : '') + '/><span class="switch-slider"></span></span></label>' +
            '<label class="switch-row"><span class="text-sm">New Badge</span><span class="switch"><input id="pNew" type="checkbox"' + (isEdit && existing.isNew ? ' checked' : '') + '/><span class="switch-slider"></span></span></label>' +
            '<label class="switch-row"><span class="text-sm">Featured</span><span class="switch"><input id="pFeat" type="checkbox"' + (isEdit && existing.isFeatured ? ' checked' : '') + '/><span class="switch-slider"></span></span></label>' +
          '</div>' +
        '</form>' +
        '<div class="modal-footer">' +
          '<button type="button" class="btn btn-secondary" data-close>Cancel</button>' +
          '<button type="submit" form="prodForm" class="btn btn-primary">' + (isEdit ? 'Save Changes' : 'Create Item') + '</button>' +
        '</div>' +
      '</div>';

    backdrop.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
    backdrop.querySelectorAll('[data-ic]').forEach(function (b) {
      b.addEventListener('click', function () {
        selectedIcon = b.getAttribute('data-ic');
        backdrop.querySelectorAll('[data-ic]').forEach(function (x) { x.classList.toggle('selected', x === b); });
      });
    });
    backdrop.querySelector('#addVariantBtn').addEventListener('click', function () {
      variants.push({ name: '', price: backdrop.querySelector('#pBase').value || 0, additionalCharge: 0, isDefault: variants.length === 0 });
      renderVariantRows();
    });
    renderVariantRows();

    backdrop.querySelector('#prodForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      const base = Number(backdrop.querySelector('#pBase').value);
      const discRaw = backdrop.querySelector('#pDisc').value;
      const payload = {
        name: backdrop.querySelector('#pName').value.trim(),
        categoryId: backdrop.querySelector('#pCat').value,
        description: backdrop.querySelector('#pDesc').value.trim(),
        icon: selectedIcon,
        basePrice: base,
        discountedPrice: discRaw === '' ? '' : Number(discRaw),
        originalPrice: discRaw === '' ? '' : base,
        sku: backdrop.querySelector('#pSku').value.trim(),
        prepTime: backdrop.querySelector('#pPrep').value.trim(),
        dietary: backdrop.querySelector('#pDiet').value.trim(),
        status: backdrop.querySelector('#pActive').checked ? 'active' : 'inactive',
        isAvailable: backdrop.querySelector('#pAvail').checked,
        isPopular: backdrop.querySelector('#pPop').checked,
        isRecommended: backdrop.querySelector('#pRec').checked,
        isNew: backdrop.querySelector('#pNew').checked,
        isFeatured: backdrop.querySelector('#pFeat').checked,
        variants: variants.filter(function (v) { return String(v.name || '').trim() !== ''; })
      };

      try {
        if (isEdit) {
          payload.productId = existing.productId;
          const upd = await SLQR_API.adminAction('updateProduct', payload);
          const idx = state.products.findIndex(function (x) { return x.productId === existing.productId; });
          if (idx !== -1) state.products[idx] = upd;
          U.toast('Item updated.', 'success');
        } else {
          const created = await SLQR_API.adminAction('createProduct', payload);
          state.products.push(created);
          U.toast('Item created.', 'success');
        }
        close();
        renderView();
      } catch (err) { U.toast(err.message, 'error'); }
    });
    document.body.appendChild(backdrop);
  }

  /* ==================== 4. ORDERS MANAGEMENT ==================== */

  function renderOrders(host) {
    let list = state.orders.slice();
    if (state.ordSearch) {
      const q = state.ordSearch.toLowerCase();
      list = list.filter(function (o) {
        return o.orderReference.toLowerCase().includes(q) || (o.customerName || '').toLowerCase().includes(q) || (o.customerPhone || '').includes(q);
      });
    }
    if (state.ordStatus !== 'all') list = list.filter(function (o) { return o.orderStatus === state.ordStatus; });
    if (state.ordType !== 'all') list = list.filter(function (o) { return o.orderType === state.ordType; });
    if (state.ordTable) list = list.filter(function (o) { return String(o.tableNumber || '') === state.ordTable.trim(); });
    if (state.ordDate) list = list.filter(function (o) { return U.formatDateOnly(o.createdAt) === state.ordDate; });

    host.innerHTML =
      '<div class="page-header">' +
        '<div><h1>Order Management</h1><p>' + list.length + ' order(s) matching current filters.</p></div>' +
        '<div class="flex gap-2 flex-wrap">' +
          '<button class="btn btn-secondary btn-sm" id="soundToggleBtn">' + I.svg('bell') + '<span>Sound: ' + (state.settings.orderSoundEnabled ? 'ON' : 'OFF') + '</span></button>' +
          '<button class="btn btn-secondary btn-sm" id="refreshOrdersBtn">' + I.svg('refresh-cw') + '<span>Refresh</span></button>' +
          '<button class="btn btn-primary btn-sm" id="exportOrdersBtn">' + I.svg('download') + '<span>Export CSV</span></button>' +
        '</div>' +
      '</div>' +

      '<div class="filter-bar">' +
        '<input id="ordSearchInp" class="input" style="max-width:240px;" type="search" value="' + U.escapeAttr(state.ordSearch) + '" placeholder="Ref, name, or phone..." />' +
        '<select id="ordStatusSel" class="select" style="width:auto;">' +
          '<option value="all">All Statuses</option>' +
          SLQR_ORDERS.STATUSES.map(function (st) {
            return '<option value="' + st + '"' + (state.ordStatus === st ? ' selected' : '') + '>' + st.toUpperCase() + '</option>';
          }).join('') +
        '</select>' +
        '<select id="ordTypeSel" class="select" style="width:auto;">' +
          '<option value="all">All Types</option>' +
          '<option value="dine_in"' + (state.ordType === 'dine_in' ? ' selected' : '') + '>Dine-in</option>' +
          '<option value="takeaway"' + (state.ordType === 'takeaway' ? ' selected' : '') + '>Takeaway</option>' +
          '<option value="delivery"' + (state.ordType === 'delivery' ? ' selected' : '') + '>Delivery</option>' +
        '</select>' +
        '<input id="ordTableInp" class="input" style="width:110px;" value="' + U.escapeAttr(state.ordTable) + '" placeholder="Table #" />' +
        '<input id="ordDateInp" class="input" style="width:auto;" type="date" value="' + U.escapeAttr(state.ordDate) + '" />' +
      '</div>' +

      (list.length ?
        '<div class="card desktop-orders-table"><div class="table-wrap"><table class="data-table">' +
          '<thead><tr><th>Reference</th><th>Date</th><th>Customer</th><th>Type</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody>' +
          list.map(function (o) {
            return '<tr>' +
              '<td style="font-family:var(--font-mono);font-weight:700;">' + U.escapeHtml(o.orderReference) + '</td>' +
              '<td class="text-xs text-muted">' + U.escapeHtml(U.formatDateTime(o.createdAt)) + '</td>' +
              '<td><strong>' + U.escapeHtml(o.customerName) + '</strong><div class="text-xs text-muted">' + U.escapeHtml(o.customerPhone) + '</div></td>' +
              '<td>' + U.escapeHtml(SLQR_ORDERS.orderTypeText(o.orderType)) + (o.tableNumber ? ' <span class="badge badge-primary">#' + U.escapeHtml(o.tableNumber) + '</span>' : '') + '</td>' +
              '<td class="tabular font-semibold">' + U.escapeHtml(C.format(o.grandTotal, state.settings)) + '</td>' +
              '<td><span class="badge ' + SLQR_ORDERS.statusBadgeClass(o.orderStatus) + '">' + U.escapeHtml(o.orderStatus) + '</span></td>' +
              '<td><div class="flex gap-1">' +
                '<button class="btn btn-soft btn-sm" data-view-ord="' + o.orderId + '">Details</button>' +
                '<button class="btn btn-ghost btn-icon btn-sm" data-print-ord="' + o.orderId + '" title="Print receipt">' + I.svg('printer') + '</button>' +
              '</div></td></tr>';
          }).join('') +
        '</tbody></table></div></div>' +

        '<div class="mobile-order-cards">' +
          list.map(function (o) {
            return '<div class="mobile-order-card">' +
              '<div class="flex justify-between items-center"><strong style="font-family:var(--font-mono);">' + U.escapeHtml(o.orderReference) + '</strong>' +
                '<span class="badge ' + SLQR_ORDERS.statusBadgeClass(o.orderStatus) + '">' + U.escapeHtml(o.orderStatus) + '</span></div>' +
              '<div class="text-sm">' + U.escapeHtml(o.customerName) + ' • ' + U.escapeHtml(SLQR_ORDERS.orderTypeText(o.orderType)) + (o.tableNumber ? ' #' + U.escapeHtml(o.tableNumber) : '') + '</div>' +
              '<div class="flex justify-between items-center">' +
                '<strong class="tabular">' + U.escapeHtml(C.format(o.grandTotal, state.settings)) + '</strong>' +
                '<button class="btn btn-soft btn-sm" data-view-ord="' + o.orderId + '">Manage</button>' +
              '</div></div>';
          }).join('') +
        '</div>'
        : '<div class="card"><div class="empty-state"><div class="empty-state-icon">' + I.svg('clipboard-list') + '</div><h4>No orders found</h4><p>Customer orders submitted from your QR menu will appear here.</p></div></div>');

    document.getElementById('soundToggleBtn').addEventListener('click', function () {
      state.settings.orderSoundEnabled = !state.settings.orderSoundEnabled;
      if (state.settings.orderSoundEnabled) U.playNotificationChime();
      renderOrders(host);
    });
    document.getElementById('refreshOrdersBtn').addEventListener('click', async function () {
      try {
        state.orders = await SLQR_API.adminAction('getOrders', {});
        renderOrders(host);
        updateNavBadges();
        U.toast('Orders refreshed.', 'success');
      } catch (err) { U.toast(err.message, 'error'); }
    });
    document.getElementById('exportOrdersBtn').addEventListener('click', function () {
      SLQR_ORDERS.exportCsv(list);
      U.toast('Orders exported to CSV.', 'success');
    });

    const os = document.getElementById('ordSearchInp');
    os.addEventListener('input', U.debounce(function () { state.ordSearch = os.value; renderOrders(host); }, 180));
    document.getElementById('ordStatusSel').addEventListener('change', function (e) { state.ordStatus = e.target.value; renderOrders(host); });
    document.getElementById('ordTypeSel').addEventListener('change', function (e) { state.ordType = e.target.value; renderOrders(host); });
    document.getElementById('ordTableInp').addEventListener('input', U.debounce(function (e) { state.ordTable = e.target.value; renderOrders(host); }, 180));
    document.getElementById('ordDateInp').addEventListener('change', function (e) { state.ordDate = e.target.value; renderOrders(host); });

    host.querySelectorAll('[data-view-ord]').forEach(function (b) {
      b.addEventListener('click', function () {
        const ord = state.orders.find(function (x) { return x.orderId === b.getAttribute('data-view-ord'); });
        if (!ord) return;
        SLQR_ORDERS.openOrderDetailModal(ord, state.settings, async function (orderId, upd) {
          try {
            const saved = await SLQR_API.adminAction('updateOrderStatus', Object.assign({ orderId: orderId }, upd));
            Object.assign(ord, saved);
            updateNavBadges();
            renderOrders(host);
            U.toast('Order updated.', 'success');
          } catch (err) { U.toast(err.message, 'error'); }
        });
      });
    });
    host.querySelectorAll('[data-print-ord]').forEach(function (b) {
      b.addEventListener('click', function () {
        const ord = state.orders.find(function (x) { return x.orderId === b.getAttribute('data-print-ord'); });
        if (ord) SLQR_ORDERS.printReceipt(ord, state.settings);
      });
    });
  }

  /* ==================== 5. CUSTOMIZE & LIVE PREVIEW ==================== */

  function pushLivePreview() {
    const iframe = document.getElementById('livePreviewIframe');
    if (!iframe || !iframe.contentWindow) return;
    iframe.contentWindow.postMessage({
      type: 'SLQR_PREVIEW_UPDATE',
      payload: {
        settings: state.settings,
        categories: state.categories,
        products: state.products,
        translations: state.translations,
        language: state.previewLang
      }
    }, '*');
  }

  function renderCustomize(host) {
    const s = state.settings;
    const chk = function (key, label) {
      return '<label class="switch-row"><span class="text-sm">' + label + '</span><span class="switch"><input type="checkbox" data-set="' + key + '"' + (s[key] !== false && s[key] ? ' checked' : '') + '/><span class="switch-slider"></span></span></label>';
    };

    host.innerHTML =
      '<div class="page-header">' +
        '<div><h1>Customize &amp; Live Preview</h1><p>Edit branding, themes, charges, and preview changes instantly before publishing.</p></div>' +
        '<div class="flex gap-2 flex-wrap">' +
          '<button class="btn btn-secondary" id="saveDraftBtn">Save Draft</button>' +
          '<button class="btn btn-primary" id="publishCustomizeBtn">' + I.svg('rocket') + '<span>Publish Live</span></button>' +
          (s.isPublished ? '<button class="btn btn-danger-soft" id="unpublishBtn">Unpublish</button>' : '') +
        '</div>' +
      '</div>' +

      '<div class="customize-split">' +
        '<div class="flex-col gap-4">' +
          '<div class="card"><div class="card-header"><h3>Business Profile &amp; Contact</h3></div><div class="card-body form-grid">' +
            '<div class="form-group"><label class="form-label">Business Name</label><input class="input" data-set="businessName" value="' + U.escapeAttr(s.businessName || '') + '" /></div>' +
            '<div class="form-group"><label class="form-label">Menu Title / Tagline</label><input class="input" data-set="menuTitle" value="' + U.escapeAttr(s.menuTitle || '') + '" /></div>' +
            '<div class="form-group form-span-full"><label class="form-label">Business Description</label><textarea class="textarea" rows="2" data-set="businessDescription">' + U.escapeHtml(s.businessDescription || '') + '</textarea></div>' +
            '<div class="form-group"><label class="form-label">Logo URL (optional)</label><input class="input" data-set="logoUrl" value="' + U.escapeAttr(s.logoUrl || '') + '" placeholder="https://..." /></div>' +
            '<div class="form-group"><label class="form-label">Phone Number</label><input class="input" data-set="phone" value="' + U.escapeAttr(s.phone || '') + '" /></div>' +
            '<div class="form-group"><label class="form-label">WhatsApp Number (digits only)</label><input class="input" data-set="whatsapp" value="' + U.escapeAttr(s.whatsapp || '') + '" placeholder="15552345678" /></div>' +
            '<div class="form-group"><label class="form-label">Address</label><input class="input" data-set="address" value="' + U.escapeAttr(s.address || '') + '" /></div>' +
            '<div class="form-group form-span-full"><label class="form-label">Opening Hours</label><input class="input" data-set="openingHours" value="' + U.escapeAttr(s.openingHours || '') + '" /></div>' +
            '<div class="form-group form-span-full"><label class="form-label">Announcement Banner</label><input class="input" data-set="announcementBanner" value="' + U.escapeAttr(s.announcementBanner || '') + '" /></div>' +
            '<div class="form-group form-span-full"><label class="form-label">Holiday Closure Notice</label><input class="input" data-set="holidayNotice" value="' + U.escapeAttr(s.holidayNotice || '') + '" /></div>' +
            '<div class="form-group form-span-full"><label class="form-label">Footer Text</label><input class="input" data-set="footerText" value="' + U.escapeAttr(s.footerText || '') + '" /></div>' +
          '</div></div>' +

          '<div class="card"><div class="card-header"><h3>Theme &amp; Visual Style</h3></div><div class="card-body form-grid">' +
            '<div class="form-group"><label class="form-label">Predefined Theme</label>' +
              '<select class="select" data-set="theme">' +
                '<option value="modern-minimal"' + (s.theme === 'modern-minimal' ? ' selected' : '') + '>Modern Minimal</option>' +
                '<option value="elegant-restaurant"' + (s.theme === 'elegant-restaurant' ? ' selected' : '') + '>Elegant Restaurant</option>' +
                '<option value="professional-business"' + (s.theme === 'professional-business' ? ' selected' : '') + '>Professional Business</option>' +
              '</select></div>' +
            '<div class="form-group"><label class="form-label">Font Style</label>' +
              '<select class="select" data-set="fontFamily">' +
                '<option value="system"' + (s.fontFamily === 'system' ? ' selected' : '') + '>Modern Sans</option>' +
                '<option value="clean"' + (s.fontFamily === 'clean' ? ' selected' : '') + '>Clean System</option>' +
                '<option value="serif"' + (s.fontFamily === 'serif' ? ' selected' : '') + '>Classic Serif</option>' +
                '<option value="mono"' + (s.fontFamily === 'mono' ? ' selected' : '') + '>Monospace</option>' +
              '</select></div>' +
            '<div class="form-group"><label class="form-label">Primary Color</label><div class="color-input-wrap"><input type="color" data-set="primaryColor" value="' + U.escapeAttr(s.primaryColor || '#0f766e') + '" /><input class="input" data-set="primaryColor" value="' + U.escapeAttr(s.primaryColor || '#0f766e') + '" /></div></div>' +
            '<div class="form-group"><label class="form-label">Secondary Color</label><div class="color-input-wrap"><input type="color" data-set="secondaryColor" value="' + U.escapeAttr(s.secondaryColor || '#1e293b') + '" /><input class="input" data-set="secondaryColor" value="' + U.escapeAttr(s.secondaryColor || '#1e293b') + '" /></div></div>' +
            '<div class="form-group"><label class="form-label">Background Color</label><div class="color-input-wrap"><input type="color" data-set="backgroundColor" value="' + U.escapeAttr(s.backgroundColor || '#f8fafc') + '" /><input class="input" data-set="backgroundColor" value="' + U.escapeAttr(s.backgroundColor || '#f8fafc') + '" /></div></div>' +
            '<div class="form-group"><label class="form-label">Border Radius (px)</label><input class="input" type="number" min="0" max="28" data-set="borderRadius" value="' + U.escapeAttr(s.borderRadius || '14') + '" /></div>' +
            '<div class="form-group"><label class="form-label">Card Style</label><select class="select" data-set="cardStyle"><option value="bordered"' + (s.cardStyle === 'bordered' ? ' selected' : '') + '>Bordered</option><option value="elevated"' + (s.cardStyle === 'elevated' ? ' selected' : '') + '>Elevated Shadow</option><option value="flat"' + (s.cardStyle === 'flat' ? ' selected' : '') + '>Flat List</option></select></div>' +
            '<div class="form-group"><label class="form-label">Header Style</label><select class="select" data-set="headerStyle"><option value="clean"' + (s.headerStyle === 'clean' ? ' selected' : '') + '>Clean White</option><option value="bold"' + (s.headerStyle === 'bold' ? ' selected' : '') + '>Bold Dark</option><option value="centered"' + (s.headerStyle === 'centered' ? ' selected' : '') + '>Centered</option></select></div>' +
          '</div></div>' +

          '<div class="card"><div class="card-header"><h3>Display, Ordering &amp; Charges</h3></div><div class="card-body flex-col gap-3">' +
            '<div class="form-grid">' +
              chk('showPrices', 'Show Prices') + chk('showCategoryIcons', 'Show Category Icons') +
              chk('showProductIcons', 'Show Product Icons') + chk('showContactInfo', 'Show Contact Info') +
              chk('showOpeningHours', 'Show Opening Hours') + chk('showSpecialOffers', 'Show Offers & Popular') +
              chk('showAnnouncement', 'Show Announcement Bar') + chk('isTemporarilyClosed', 'Temporarily Close Menu') +
              chk('enableOrdering', 'Enable Customer Ordering') + chk('enableOrderLookup', 'Enable Order Status Lookup') +
              chk('enableDineIn', 'Allow Dine-in') + chk('enableTakeaway', 'Allow Takeaway') +
              chk('enableDelivery', 'Allow Delivery') +
            '</div>' +
            '<div class="form-grid mt-2">' +
              '<div class="form-group"><label class="form-label">Tax Rate (%)</label><input class="input" type="number" step="0.1" min="0" max="100" data-set="taxRate" value="' + U.escapeAttr(s.taxRate || 0) + '" /></div>' +
              '<div class="form-group"><label class="form-label">Service Charge (%)</label><input class="input" type="number" step="0.1" min="0" max="100" data-set="serviceChargeRate" value="' + U.escapeAttr(s.serviceChargeRate || 0) + '" /></div>' +
              '<div class="form-group"><label class="form-label">Delivery Fee</label><input class="input" type="number" step="0.01" min="0" data-set="deliveryCharge" value="' + U.escapeAttr(s.deliveryCharge || 0) + '" /></div>' +
              '<div class="form-group"><label class="form-label">Minimum Order Amount</label><input class="input" type="number" step="0.01" min="0" data-set="minimumOrderAmount" value="' + U.escapeAttr(s.minimumOrderAmount || 0) + '" /></div>' +
              '<div class="form-group form-span-full"><label class="form-label">Bank Transfer Instructions</label><textarea class="textarea" rows="3" data-set="bankTransferInstructions">' + U.escapeHtml(s.bankTransferInstructions || '') + '</textarea></div>' +
            '</div>' +
          '</div></div>' +
        '</div>' +

        '<div class="preview-panel">' +
          '<div class="card"><div class="card-header">' +
            '<h3>Live Preview</h3>' +
            '<div class="flex gap-2 items-center">' +
              '<select id="previewLangSel" class="select" style="width:auto;padding:4px 8px;font-size:0.78rem;">' +
                L.LIST.map(function (m) { return '<option value="' + m.code + '"' + (state.previewLang === m.code ? ' selected' : '') + '>' + m.nativeName + '</option>'; }).join('') +
              '</select>' +
              '<button class="btn btn-icon btn-sm ' + (state.previewDevice === 'mobile' ? 'btn-primary' : 'btn-secondary') + '" id="prevMobBtn" title="Mobile">' + I.svg('smartphone') + '</button>' +
              '<button class="btn btn-icon btn-sm ' + (state.previewDevice === 'desktop' ? 'btn-primary' : 'btn-secondary') + '" id="prevDeskBtn" title="Desktop">' + I.svg('monitor') + '</button>' +
            '</div></div>' +
            '<div class="card-body">' +
              '<div class="preview-frame-shell ' + state.previewDevice + '" id="previewShell">' +
                '<iframe id="livePreviewIframe" class="preview-iframe" src="menu.html?preview=1" title="Customer Menu Live Preview"></iframe>' +
              '</div>' +
            '</div></div>' +
        '</div>' +
      '</div>';

    host.querySelectorAll('[data-set]').forEach(function (el) {
      const evt = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, function () {
        const key = el.getAttribute('data-set');
        state.settings[key] = el.type === 'checkbox' ? el.checked : (el.type === 'number' ? Number(el.value) : el.value);
        // Apply theme color presets smoothly when theme changes
        if (key === 'theme') {
          if (el.value === 'elegant-restaurant') { state.settings.primaryColor = '#b45309'; state.settings.backgroundColor = '#faf7f2'; state.settings.fontFamily = 'serif'; }
          if (el.value === 'professional-business') { state.settings.primaryColor = '#1d4ed8'; state.settings.backgroundColor = '#f1f5f9'; state.settings.fontFamily = 'clean'; }
          if (el.value === 'modern-minimal') { state.settings.primaryColor = '#0f766e'; state.settings.backgroundColor = '#f8fafc'; state.settings.fontFamily = 'system'; }
        }
        pushLivePreview();
      });
    });

    document.getElementById('livePreviewIframe').addEventListener('load', pushLivePreview);
    document.getElementById('previewLangSel').addEventListener('change', function (e) { state.previewLang = e.target.value; pushLivePreview(); });
    document.getElementById('prevMobBtn').addEventListener('click', function () { state.previewDevice = 'mobile'; renderCustomize(host); });
    document.getElementById('prevDeskBtn').addEventListener('click', function () { state.previewDevice = 'desktop'; renderCustomize(host); });

    document.getElementById('saveDraftBtn').addEventListener('click', async function () {
      try {
        await SLQR_API.adminAction('updateSettings', { settings: state.settings });
        U.toast('Draft saved! Click Publish Live when ready.', 'success');
      } catch (err) { U.toast(err.message, 'error'); }
    });
    document.getElementById('publishCustomizeBtn').addEventListener('click', async function () {
      try {
        await SLQR_API.adminAction('updateSettings', { settings: state.settings });
        await publishMenuAction();
      } catch (err) { U.toast(err.message, 'error'); }
    });
    const unpub = document.getElementById('unpublishBtn');
    if (unpub) unpub.addEventListener('click', async function () {
      const ok = await U.confirmDialog({ title: 'Unpublish Menu', message: 'Hide your menu from customers until you publish again?', danger: true, confirmText: 'Unpublish' });
      if (!ok) return;
      try {
        await SLQR_API.adminAction('unpublishMenu', {});
        state.settings.isPublished = false;
        const pill = document.getElementById('pubStatusPill');
        if (pill) { pill.className = 'badge badge-warning'; pill.textContent = 'Draft / Unpublished'; }
        U.toast('Menu unpublished.', 'info');
        renderCustomize(host);
      } catch (err) { U.toast(err.message, 'error'); }
    });
  }

  /* ==================== 6. QR CODE STUDIO ==================== */

  function renderQrStudio(host) {
    const q = state.qrOpts;
    host.innerHTML =
      '<div class="page-header">' +
        '<div><h1>QR Code Studio &amp; Printable Cards</h1><p>Generate scannable QR codes for any URL or print individual table tent cards.</p></div>' +
      '</div>' +
      '<div class="tabs mb-4">' +
        '<button class="tab-btn ' + (state.qrTab === 'custom' ? 'active' : '') + '" data-qrtab="custom">Standalone URL Generator</button>' +
        '<button class="tab-btn ' + (state.qrTab === 'tables' ? 'active' : '') + '" data-qrtab="tables">Table QR Codes (' + state.tables.length + ')</button>' +
      '</div>' +
      '<div id="qrTabBody"></div>';

    host.querySelectorAll('[data-qrtab]').forEach(function (b) {
      b.addEventListener('click', function () { state.qrTab = b.getAttribute('data-qrtab'); renderQrStudio(host); });
    });

    const body = document.getElementById('qrTabBody');
    if (state.qrTab === 'custom') renderStandaloneQrTab(body);
    else renderTablesQrTab(body);
  }

  function renderStandaloneQrTab(body) {
    const q = state.qrOpts;
    body.innerHTML =
      '<div class="qr-studio-grid">' +
        '<div class="card"><div class="card-header"><h3>QR Configuration</h3>' +
          '<button class="btn btn-ghost btn-sm" id="qrResetBtn">' + I.svg('rotate-ccw') + '<span>Reset</span></button></div>' +
          '<div class="card-body flex-col gap-4">' +
            '<div class="form-group">' +
              '<label class="form-label" for="qrUrlInp">Target URL (any valid http/https URL)</label>' +
              '<div class="flex gap-2">' +
                '<input id="qrUrlInp" class="input" type="url" value="' + U.escapeAttr(q.url) + '" placeholder="https://example.com/menu.html" />' +
                '<button class="btn btn-primary" id="qrGenerateBtn">Generate</button>' +
              '</div>' +
              '<span id="qrUrlError" class="form-error hidden"></span>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div class="form-group"><label class="form-label">Card Style</label><select id="qrStyleSel" class="select"><option value="branded"' + (q.cardStyle === 'branded' ? ' selected' : '') + '>Branded Card</option><option value="plain"' + (q.cardStyle === 'plain' ? ' selected' : '') + '>Plain QR Only</option></select></div>' +
              '<div class="form-group"><label class="form-label">Error Correction</label><select id="qrEccSel" class="select">' +
                '<option value="L"' + (q.eccLevel === 'L' ? ' selected' : '') + '>L (Low 7%)</option>' +
                '<option value="M"' + (q.eccLevel === 'M' ? ' selected' : '') + '>M (Medium 15%)</option>' +
                '<option value="Q"' + (q.eccLevel === 'Q' ? ' selected' : '') + '>Q (Quartile 25%)</option>' +
                '<option value="H"' + (q.eccLevel === 'H' ? ' selected' : '') + '>H (High 30% — best for logo)</option>' +
              '</select></div>' +
              '<div class="form-group"><label class="form-label">Size (px)</label><input id="qrSizeInp" class="input" type="range" min="160" max="420" step="20" value="' + q.size + '" /></div>' +
              '<div class="form-group"><label class="form-label">Print Layout</label><select id="qrLayoutSel" class="select">' +
                '<option value="1">1 Large QR / page</option><option value="2">2 QR / page</option><option value="4" selected>4 QR / page</option><option value="6">6 QR / page</option><option value="tent">Folded Table Tent</option>' +
              '</select></div>' +
              '<div class="form-group"><label class="form-label">Foreground Color</label><div class="color-input-wrap"><input id="qrFgCol" type="color" value="' + q.fgColor + '" /><span class="text-xs text-muted">' + q.fgColor + '</span></div></div>' +
              '<div class="form-group"><label class="form-label">Background Color</label><div class="color-input-wrap"><input id="qrBgCol" type="color" value="' + q.bgColor + '" /><span class="text-xs text-muted">' + q.bgColor + '</span></div></div>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div class="form-group"><label class="form-label">Business Name</label><input id="qrBizInp" class="input" value="' + U.escapeAttr(q.businessName) + '" /></div>' +
              '<div class="form-group"><label class="form-label">Title Above QR</label><input id="qrTitleInp" class="input" value="' + U.escapeAttr(q.title) + '" /></div>' +
              '<div class="form-group form-span-full"><label class="form-label">Instructions Below QR</label><input id="qrInstInp" class="input" value="' + U.escapeAttr(q.instructions) + '" /></div>' +
              '<div class="form-group form-span-full"><label class="form-label">Center Logo (optional PNG/JPG — switches ECC to H)</label><input id="qrLogoInp" class="input" type="file" accept="image/*" /></div>' +
            '</div>' +
          '</div></div>' +

        '<div class="card"><div class="card-header"><h3>Live Preview</h3></div><div class="card-body">' +
          '<div class="qr-preview-stage">' +
            '<div class="qr-card-mockup" id="qrMockupCard">' +
              '<div class="font-bold" id="qrPrevBiz"></div>' +
              '<div class="font-bold text-sm" style="color:var(--primary);" id="qrPrevTitle"></div>' +
              '<div class="qr-canvas-host"><canvas id="qrLiveCanvas"></canvas></div>' +
              '<div class="text-xs text-muted" id="qrPrevInst"></div>' +
            '</div>' +
          '</div>' +
          '<div class="flex gap-2 flex-wrap justify-center mt-4">' +
            '<button class="btn btn-secondary btn-sm" id="qrCopyUrlBtn">' + I.svg('copy') + '<span>Copy URL</span></button>' +
            '<button class="btn btn-primary btn-sm" id="qrDlPngBtn">' + I.svg('download') + '<span>Download PNG</span></button>' +
            '<button class="btn btn-secondary btn-sm" id="qrDlSvgBtn">' + I.svg('download') + '<span>Download SVG</span></button>' +
            '<button class="btn btn-secondary btn-sm" id="qrPrintBtn">' + I.svg('printer') + '<span>Print</span></button>' +
          '</div>' +
        '</div></div>' +
      '</div>';

    async function drawLive() {
      const errEl = document.getElementById('qrUrlError');
      if (!SLQR_VALIDATE.isValidUrl(q.url)) {
        errEl.textContent = 'Please enter a valid URL starting with https:// or http://';
        errEl.classList.remove('hidden');
        return;
      }
      errEl.classList.add('hidden');
      const logoImg = await SLQR_QR_STUDIO.loadLogoImage(q.logoDataUrl);
      const canvas = document.getElementById('qrLiveCanvas');
      try {
        SLQR_QRCODE.renderToCanvas(canvas, q.url, {
          size: Number(q.size) || 260,
          fgColor: q.fgColor,
          bgColor: q.bgColor,
          eccLevel: logoImg ? 'H' : q.eccLevel,
          logoImage: logoImg
        });
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
      document.getElementById('qrPrevBiz').textContent = q.cardStyle === 'plain' ? '' : q.businessName;
      document.getElementById('qrPrevTitle').textContent = q.cardStyle === 'plain' ? '' : q.title;
      document.getElementById('qrPrevInst').textContent = q.cardStyle === 'plain' ? '' : q.instructions;
    }

    drawLive();
    document.getElementById('qrGenerateBtn').addEventListener('click', function () { q.url = document.getElementById('qrUrlInp').value.trim(); drawLive(); });
    document.getElementById('qrUrlInp').addEventListener('input', U.debounce(function (e) { q.url = e.target.value.trim(); drawLive(); }, 250));
    document.getElementById('qrStyleSel').addEventListener('change', function (e) { q.cardStyle = e.target.value; drawLive(); });
    document.getElementById('qrEccSel').addEventListener('change', function (e) { q.eccLevel = e.target.value; drawLive(); });
    document.getElementById('qrSizeInp').addEventListener('input', function (e) { q.size = Number(e.target.value); drawLive(); });
    document.getElementById('qrLayoutSel').addEventListener('change', function (e) { q.printLayout = e.target.value; });
    document.getElementById('qrFgCol').addEventListener('input', function (e) { q.fgColor = e.target.value; drawLive(); });
    document.getElementById('qrBgCol').addEventListener('input', function (e) { q.bgColor = e.target.value; drawLive(); });
    document.getElementById('qrBizInp').addEventListener('input', function (e) { q.businessName = e.target.value; drawLive(); });
    document.getElementById('qrTitleInp').addEventListener('input', function (e) { q.title = e.target.value; drawLive(); });
    document.getElementById('qrInstInp').addEventListener('input', function (e) { q.instructions = e.target.value; drawLive(); });
    document.getElementById('qrLogoInp').addEventListener('change', function (e) {
      const f = e.target.files[0];
      if (!f) { q.logoDataUrl = ''; drawLive(); return; }
      const reader = new FileReader();
      reader.onload = function () { q.logoDataUrl = reader.result; q.eccLevel = 'H'; drawLive(); };
      reader.readAsDataURL(f);
    });
    document.getElementById('qrResetBtn').addEventListener('click', function () {
      state.qrOpts = Object.assign({}, SLQR_QR_STUDIO.DEFAULTS, { url: SLQR_CONFIG.getPublicMenuUrl(), businessName: state.settings.businessName || '' });
      renderStandaloneQrTab(body);
    });
    document.getElementById('qrCopyUrlBtn').addEventListener('click', function () {
      U.copyToClipboard(q.url).then(function () { U.toast('URL copied!', 'success'); });
    });
    document.getElementById('qrDlPngBtn').addEventListener('click', async function () {
      if (!SLQR_VALIDATE.isValidUrl(q.url)) { U.toast('Enter a valid URL first.', 'error'); return; }
      const dataUrl = await SLQR_QR_STUDIO.exportBrandedCardPng(q);
      U.downloadDataUrl(dataUrl, 'qr-menu-card.png');
    });
    document.getElementById('qrDlSvgBtn').addEventListener('click', function () {
      if (!SLQR_VALIDATE.isValidUrl(q.url)) { U.toast('Enter a valid URL first.', 'error'); return; }
      const svg = SLQR_QRCODE.renderToSVG(q.url, { size: 420, fgColor: q.fgColor, bgColor: q.bgColor, eccLevel: q.eccLevel });
      U.downloadFile(svg, 'qr-code.svg', 'image/svg+xml;charset=utf-8');
    });
    document.getElementById('qrPrintBtn').addEventListener('click', function () {
      if (!SLQR_VALIDATE.isValidUrl(q.url)) { U.toast('Enter a valid URL first.', 'error'); return; }
      SLQR_QR_STUDIO.printQrCards([{ url: q.url, businessName: q.businessName, title: q.title, instructions: q.instructions }], q.printLayout, q);
    });
  }

  function renderTablesQrTab(body) {
    const baseUrl = state.settings.publicMenuUrl || SLQR_CONFIG.getPublicMenuUrl();
    body.innerHTML =
      '<div class="card mb-4"><div class="card-body flex gap-3 flex-wrap items-end">' +
        '<div class="form-group flex-1" style="min-width:240px;"><label class="form-label" for="tblBaseUrl">Base Customer Menu URL</label>' +
          '<input id="tblBaseUrl" class="input" type="url" value="' + U.escapeAttr(baseUrl) + '" /></div>' +
        '<div class="form-group"><label class="form-label" for="tblPrintLayout">Print Layout</label>' +
          '<select id="tblPrintLayout" class="select"><option value="1">1 / page</option><option value="2">2 / page</option><option value="4" selected>4 / page</option><option value="6">6 / page</option><option value="tent">Table Tent</option></select></div>' +
        '<button class="btn btn-primary" id="addTableBtn">' + I.svg('plus') + '<span>Add Table</span></button>' +
        '<button class="btn btn-secondary" id="printAllTablesBtn">' + I.svg('printer') + '<span>Print All Tables</span></button>' +
      '</div></div>' +
      (state.tables.length ?
        '<div class="table-qr-grid">' +
          state.tables.map(function (t) {
            const url = SLQR_QR_STUDIO.buildTableUrl(baseUrl, t.tableNumber, '');
            return '<div class="table-qr-card">' +
              '<strong>' + U.escapeHtml(t.label || ('Table ' + t.tableNumber)) + '</strong>' +
              (t.zone ? '<span class="badge badge-neutral">' + U.escapeHtml(t.zone) + '</span>' : '') +
              '<canvas data-tbl-qr="' + U.escapeAttr(url) + '"></canvas>' +
              '<div class="text-xs text-muted truncate w-full" title="' + U.escapeAttr(url) + '">' + U.escapeHtml(url) + '</div>' +
              '<div class="flex gap-1 mt-1">' +
                '<button class="btn btn-soft btn-sm" data-dl-tbl="' + t.tableId + '">' + I.svg('download') + '</button>' +
                '<button class="btn btn-ghost btn-sm" data-edit-tbl="' + t.tableId + '">' + I.svg('edit') + '</button>' +
                '<button class="btn btn-ghost btn-sm text-danger" data-del-tbl="' + t.tableId + '">' + I.svg('trash-2') + '</button>' +
              '</div></div>';
          }).join('') +
        '</div>'
        : '<div class="card"><div class="empty-state"><p>No tables added yet. Add Table 1, Outdoor Seating, Counter, etc.</p></div></div>');

    body.querySelectorAll('[data-tbl-qr]').forEach(function (canvas) {
      try {
        SLQR_QRCODE.renderToCanvas(canvas, canvas.getAttribute('data-tbl-qr'), { size: 160, fgColor: state.qrOpts.fgColor, bgColor: '#ffffff', eccLevel: 'M' });
      } catch (e) {}
    });

    document.getElementById('tblBaseUrl').addEventListener('change', function (e) {
      state.settings.publicMenuUrl = e.target.value.trim();
      SLQR_CONFIG.setRuntimePublicMenuUrl(state.settings.publicMenuUrl);
      renderTablesQrTab(body);
    });
    document.getElementById('addTableBtn').addEventListener('click', function () { openTableModal(null); });
    document.getElementById('printAllTablesBtn').addEventListener('click', function () {
      if (!state.tables.length) return;
      const layout = document.getElementById('tblPrintLayout').value;
      const urlBase = document.getElementById('tblBaseUrl').value.trim();
      const cards = state.tables.map(function (t) {
        return {
          url: SLQR_QR_STUDIO.buildTableUrl(urlBase, t.tableNumber, ''),
          businessName: state.settings.businessName || '',
          title: t.label || ('Table ' + t.tableNumber),
          instructions: 'Scan to view menu & order directly from your table.'
        };
      });
      SLQR_QR_STUDIO.printQrCards(cards, layout, Object.assign({}, state.qrOpts, { cardStyle: 'branded' }));
    });
    body.querySelectorAll('[data-dl-tbl]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const t = state.tables.find(function (x) { return x.tableId === b.getAttribute('data-dl-tbl'); });
        if (!t) return;
        const url = SLQR_QR_STUDIO.buildTableUrl(document.getElementById('tblBaseUrl').value.trim(), t.tableNumber, '');
        const png = await SLQR_QR_STUDIO.exportBrandedCardPng(Object.assign({}, state.qrOpts, {
          url: url, businessName: state.settings.businessName, title: t.label || ('Table ' + t.tableNumber), cardStyle: 'branded'
        }));
        U.downloadDataUrl(png, 'qr-table-' + t.tableNumber + '.png');
      });
    });
    body.querySelectorAll('[data-edit-tbl]').forEach(function (b) {
      b.addEventListener('click', function () { openTableModal(state.tables.find(function (x) { return x.tableId === b.getAttribute('data-edit-tbl'); })); });
    });
    body.querySelectorAll('[data-del-tbl]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const t = state.tables.find(function (x) { return x.tableId === b.getAttribute('data-del-tbl'); });
        if (!t) return;
        const ok = await U.confirmDialog({ title: 'Delete Table', message: 'Remove "' + (t.label || t.tableNumber) + '"?', danger: true, confirmText: 'Delete' });
        if (!ok) return;
        try {
          await SLQR_API.adminAction('deleteTable', { tableId: t.tableId });
          state.tables = state.tables.filter(function (x) { return x.tableId !== t.tableId; });
          renderTablesQrTab(body);
          U.toast('Table removed.', 'success');
        } catch (err) { U.toast(err.message, 'error'); }
      });
    });
  }

  function openTableModal(existing) {
    const isEdit = Boolean(existing);
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const close = function () { backdrop.remove(); };
    backdrop.innerHTML =
      '<div class="modal modal-sm"><div class="modal-header"><h3>' + (isEdit ? 'Edit Table' : 'Add Table / Location') + '</h3>' +
        '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-close>' + I.svg('x') + '</button></div>' +
        '<form id="tblForm" class="modal-body flex-col gap-3">' +
          '<div class="form-group"><label class="form-label">Table Number / Code <span class="req">*</span></label><input id="tNum" class="input" required value="' + U.escapeAttr(isEdit ? existing.tableNumber : '') + '" placeholder="1, 2, A1, Counter" /></div>' +
          '<div class="form-group"><label class="form-label">Display Label</label><input id="tLabel" class="input" value="' + U.escapeAttr(isEdit ? existing.label : '') + '" placeholder="Table 1, Outdoor Seating" /></div>' +
          '<div class="form-group"><label class="form-label">Zone (optional)</label><input id="tZone" class="input" value="' + U.escapeAttr(isEdit ? existing.zone : '') + '" placeholder="Indoor, Patio, VIP" /></div>' +
        '</form>' +
        '<div class="modal-footer"><button type="button" class="btn btn-secondary" data-close>Cancel</button>' +
          '<button type="submit" form="tblForm" class="btn btn-primary">Save</button></div></div>';
    backdrop.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
    backdrop.querySelector('#tblForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      const payload = {
        tableId: isEdit ? existing.tableId : undefined,
        tableNumber: backdrop.querySelector('#tNum').value.trim(),
        label: backdrop.querySelector('#tLabel').value.trim() || ('Table ' + backdrop.querySelector('#tNum').value.trim()),
        zone: backdrop.querySelector('#tZone').value.trim(),
        isActive: true
      };
      try {
        const saved = await SLQR_API.adminAction('saveTable', payload);
        if (isEdit) {
          const i = state.tables.findIndex(function (t) { return t.tableId === existing.tableId; });
          if (i !== -1) state.tables[i] = saved;
        } else state.tables.push(saved);
        close();
        renderQrStudio(document.getElementById('adminViewContent'));
        U.toast('Table saved.', 'success');
      } catch (err) { U.toast(err.message, 'error'); }
    });
    document.body.appendChild(backdrop);
  }

  /* ==================== 7. LANGUAGES & TRANSLATIONS ==================== */

  function renderLanguages(host) {
    const s = state.settings;
    const avail = Array.isArray(s.availableLanguages) ? s.availableLanguages : ['en'];
    const getTr = function (type, id, field) {
      const m = state.translations.find(function (t) { return t.entityType === type && t.entityId === id && t.field === field && t.language === state.trLang; });
      return m ? m.value : '';
    };

    host.innerHTML =
      '<div class="page-header"><div><h1>Languages &amp; Translations</h1><p>Configure multilingual menus including full Urdu &amp; Arabic RTL layouts.</p></div>' +
        '<button class="btn btn-primary" id="saveLangSettingsBtn">Save Language Settings</button></div>' +
      '<div class="card mb-4"><div class="card-body form-grid">' +
        '<div class="form-group"><label class="form-label">Default Language</label>' +
          '<select id="defLangSel" class="select">' + L.LIST.map(function (m) { return '<option value="' + m.code + '"' + (s.defaultLanguage === m.code ? ' selected' : '') + '>' + m.name + ' (' + m.nativeName + ')</option>'; }).join('') + '</select></div>' +
        '<div class="form-group"><label class="form-label">Customer-Enabled Languages</label>' +
          '<div class="flex gap-2 flex-wrap">' + L.LIST.map(function (m) {
            return '<label class="badge badge-neutral" style="padding:7px 10px;cursor:pointer;"><input type="checkbox" data-lang-cb="' + m.code + '"' + (avail.includes(m.code) ? ' checked' : '') + '/> ' + m.nativeName + ' (' + m.dir.toUpperCase() + ')</label>';
          }).join('') + '</div></div>' +
      '</div></div>' +

      '<div class="card"><div class="card-header"><h3>Manual Content Translations</h3>' +
        '<div class="flex gap-2 items-center"><select id="trLangSel" class="select" style="width:auto;">' +
          L.LIST.map(function (m) { return '<option value="' + m.code + '"' + (state.trLang === m.code ? ' selected' : '') + '>' + m.name + ' (' + m.nativeName + ')</option>'; }).join('') +
        '</select><button class="btn btn-primary btn-sm" id="saveTrEntriesBtn">Save Translations</button></div></div>' +
        '<div class="card-body flex-col gap-3">' +
          '<p class="text-xs text-muted">Translations are never auto-generated without your approval. Blank fields fall back to the default text.</p>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr><th>Original (Default)</th><th>Translation (' + state.trLang.toUpperCase() + ')</th></tr></thead><tbody>' +
            state.categories.map(function (c) {
              return '<tr><td><span class="badge badge-neutral">Category</span> <strong>' + U.escapeHtml(c.name) + '</strong></td>' +
                '<td><input class="input" data-tr-type="category" data-tr-id="' + c.categoryId + '" data-tr-field="name" value="' + U.escapeAttr(getTr('category', c.categoryId, 'name')) + '" /></td></tr>';
            }).join('') +
            state.products.map(function (p) {
              return '<tr><td><span class="badge badge-primary">Item</span> <strong>' + U.escapeHtml(p.name) + '</strong></td>' +
                '<td><input class="input" data-tr-type="product" data-tr-id="' + p.productId + '" data-tr-field="name" value="' + U.escapeAttr(getTr('product', p.productId, 'name')) + '" /></td></tr>';
            }).join('') +
          '</tbody></table></div>' +
        '</div></div>';

    document.getElementById('trLangSel').addEventListener('change', function (e) { state.trLang = e.target.value; renderLanguages(host); });
    document.getElementById('saveLangSettingsBtn').addEventListener('click', async function () {
      const checked = Array.from(host.querySelectorAll('[data-lang-cb]:checked')).map(function (cb) { return cb.getAttribute('data-lang-cb'); });
      if (!checked.length) checked.push('en');
      state.settings.defaultLanguage = document.getElementById('defLangSel').value;
      state.settings.availableLanguages = checked;
      try {
        await SLQR_API.adminAction('updateSettings', { settings: state.settings });
        U.toast('Language settings saved (publish to update live menu).', 'success');
      } catch (err) { U.toast(err.message, 'error'); }
    });
    document.getElementById('saveTrEntriesBtn').addEventListener('click', async function () {
      const entries = Array.from(host.querySelectorAll('[data-tr-id]')).map(function (inp) {
        return {
          entityType: inp.getAttribute('data-tr-type'),
          entityId: inp.getAttribute('data-tr-id'),
          field: inp.getAttribute('data-tr-field'),
          language: state.trLang,
          value: inp.value.trim()
        };
      });
      try {
        const res = await SLQR_API.adminAction('saveTranslations', { entries: entries });
        if (res.translations) state.translations = res.translations;
        U.toast('Translations saved!', 'success');
      } catch (err) { U.toast(err.message, 'error'); }
    });
  }

  /* ==================== 8. CURRENCY SETTINGS ==================== */

  function renderCurrency(host) {
    const s = state.settings;
    host.innerHTML =
      '<div class="page-header"><div><h1>Currency Formatting</h1><p>Display-only formatting — changing currency never converts or alters stored product prices.</p></div>' +
        '<button class="btn btn-primary" id="saveCurrBtn">Save Currency</button></div>' +
      '<div class="alert alert-info mb-4">' + I.svg('info') + '<span><strong>Live Preview:</strong> 1234.5 displays as <strong id="currPreviewText" class="tabular">' + U.escapeHtml(C.format(1234.5, s)) + '</strong></span></div>' +
      '<div class="card"><div class="card-body form-grid">' +
        '<div class="form-group"><label class="form-label">Currency Preset</label>' +
          '<select id="currCodeSel" class="select">' + C.LIST.map(function (c) {
            return '<option value="' + c.code + '"' + (s.currency === c.code ? ' selected' : '') + '>' + c.code + ' — ' + c.name + ' (' + c.symbol + ')</option>';
          }).join('') + '</select></div>' +
        '<div class="form-group"><label class="form-label">Symbol</label><input id="currSym" class="input" value="' + U.escapeAttr(s.currencySymbol || '$') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Position</label><select id="currPos" class="select"><option value="before"' + (s.currencyPosition === 'before' ? ' selected' : '') + '>Before amount ($10)</option><option value="after"' + (s.currencyPosition === 'after' ? ' selected' : '') + '>After amount (10 €)</option></select></div>' +
        '<div class="form-group"><label class="form-label">Decimal Precision</label><select id="currDec" class="select"><option value="0"' + (Number(s.currencyDecimals) === 0 ? ' selected' : '') + '>0 (Rs. 450)</option><option value="2"' + (Number(s.currencyDecimals) === 2 ? ' selected' : '') + '>2 ($4.50)</option><option value="3"' + (Number(s.currencyDecimals) === 3 ? ' selected' : '') + '>3 ($4.500)</option></select></div>' +
        '<div class="form-group"><label class="form-label">Thousands Separator</label><input id="currThou" class="input" value="' + U.escapeAttr(s.thousandsSeparator !== undefined ? s.thousandsSeparator : ',') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Decimal Separator</label><input id="currDecSep" class="input" value="' + U.escapeAttr(s.decimalSeparator || '.') + '" /></div>' +
        '<label class="switch-row form-span-full"><span class="text-sm font-medium">Also display currency code (e.g., USD)</span><span class="switch"><input id="currShowCode" type="checkbox"' + (s.showCurrencyCode ? ' checked' : '') + '/><span class="switch-slider"></span></span></label>' +
      '</div></div>';

    function updatePreview() {
      const temp = {
        currency: document.getElementById('currCodeSel').value,
        currencySymbol: document.getElementById('currSym').value,
        currencyPosition: document.getElementById('currPos').value,
        currencyDecimals: Number(document.getElementById('currDec').value),
        thousandsSeparator: document.getElementById('currThou').value,
        decimalSeparator: document.getElementById('currDecSep').value,
        showCurrencyCode: document.getElementById('currShowCode').checked
      };
      document.getElementById('currPreviewText').textContent = C.format(1234.5, temp);
    }

    document.getElementById('currCodeSel').addEventListener('change', function (e) {
      const p = C.getPreset(e.target.value);
      document.getElementById('currSym').value = p.symbol;
      document.getElementById('currPos').value = p.position;
      document.getElementById('currDec').value = String(p.decimals);
      document.getElementById('currThou').value = p.thousands;
      document.getElementById('currDecSep').value = p.decimal;
      updatePreview();
    });
    ['currSym', 'currPos', 'currDec', 'currThou', 'currDecSep', 'currShowCode'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', updatePreview);
      document.getElementById(id).addEventListener('change', updatePreview);
    });
    document.getElementById('saveCurrBtn').addEventListener('click', async function () {
      state.settings.currency = document.getElementById('currCodeSel').value;
      state.settings.currencySymbol = document.getElementById('currSym').value;
      state.settings.currencyPosition = document.getElementById('currPos').value;
      state.settings.currencyDecimals = Number(document.getElementById('currDec').value);
      state.settings.thousandsSeparator = document.getElementById('currThou').value;
      state.settings.decimalSeparator = document.getElementById('currDecSep').value;
      state.settings.showCurrencyCode = document.getElementById('currShowCode').checked;
      try {
        await SLQR_API.adminAction('updateSettings', { settings: state.settings });
        U.toast('Currency formatting saved!', 'success');
      } catch (err) { U.toast(err.message, 'error'); }
    });
  }

  /* ==================== 9. SETTINGS, BACKUP & HELP ==================== */

  function renderSettings(host) {
    host.innerHTML =
      '<div class="page-header"><div><h1>Settings, Backup &amp; Help</h1><p>Manage backend connection, backups, sample data, and security.</p></div></div>' +
      '<div class="form-grid">' +
        '<div class="card"><div class="card-header"><h3>Google Sheets Connection</h3></div><div class="card-body flex-col gap-3">' +
          '<div class="text-sm">Mode: <span class="badge ' + (SLQR_API.isDemo() ? 'badge-warning' : 'badge-success') + '">' + (SLQR_API.isDemo() ? 'Interactive Demo Mode' : 'Live Google Sheets') + '</span></div>' +
          '<div class="text-xs text-muted" style="word-break:break-all;">Endpoint: ' + U.escapeHtml(SLQR_CONFIG.getApiUrl() || 'Not configured (using Demo Mode)') + '</div>' +
          '<div class="flex gap-2 flex-wrap">' +
            '<button class="btn btn-primary btn-sm" id="launchWizardBtn">Setup Wizard</button>' +
            '<button class="btn btn-secondary btn-sm" id="testConnBtn">Test Connection</button>' +
          '</div>' +
        '</div></div>' +

        '<div class="card"><div class="card-header"><h3>Backup &amp; Restore</h3></div><div class="card-body flex-col gap-3">' +
          '<p class="text-sm text-muted">Export your settings, categories, items, variants, translations, and tables as a JSON backup.</p>' +
          '<div class="flex gap-2 flex-wrap">' +
            '<button class="btn btn-secondary btn-sm" id="exportBackupBtn">' + I.svg('download') + '<span>Export Backup JSON</span></button>' +
            '<button class="btn btn-secondary btn-sm" id="restoreBackupBtn">' + I.svg('upload') + '<span>Restore Backup</span></button>' +
            '<input type="file" id="backupFileInp" accept=".json,application/json" class="hidden" />' +
          '</div>' +
        '</div></div>' +

        '<div class="card"><div class="card-header"><h3>Sample Demo Data</h3></div><div class="card-body flex-col gap-3">' +
          '<p class="text-sm text-muted">Remove "The Cozy Cafe" sample items when you are ready to enter your own business menu.</p>' +
          '<div class="flex gap-2 flex-wrap">' +
            '<button class="btn btn-danger-soft btn-sm" id="clearDemoBtn">Remove Demo Data</button>' +
            (SLQR_API.isDemo() ? '<button class="btn btn-secondary btn-sm" id="resetDemoBtn">Reset Demo Sandbox</button>' : '') +
          '</div>' +
        '</div></div>' +

        '<div class="card"><div class="card-header"><h3>Setup Documentation</h3></div><div class="card-body flex-col gap-2 text-sm">' +
          '<div>• <strong>Step 1:</strong> Create a Google Sheet &amp; paste files from <code>apps-script/</code></div>' +
          '<div>• <strong>Step 2:</strong> Run <code>setupDatabase()</code> once in Apps Script editor</div>' +
          '<div>• <strong>Step 3:</strong> Deploy Web App (Execute as: <em>Me</em>, Access: <em>Anyone</em>)</div>' +
          '<div>• <strong>Step 4:</strong> Paste URL in <code>js/config.js</code> or Setup Wizard</div>' +
          '<div>• <strong>Step 5:</strong> Upload to GitHub Pages &amp; generate table QR codes</div>' +
        '</div></div>' +

        (!SLQR_API.isDemo() ?
          '<div class="card form-span-full"><div class="card-header"><h3>Admin Account Security</h3></div>' +
            '<form id="changePassForm" class="card-body form-grid">' +
              '<div class="form-group"><label class="form-label" for="curPassInp">Current Password</label><input id="curPassInp" class="input" type="password" required /></div>' +
              '<div class="form-group"><label class="form-label" for="newPassInp">New Password (min 8 chars)</label><input id="newPassInp" class="input" type="password" minlength="8" required /></div>' +
              '<div class="form-span-full flex justify-end"><button type="submit" class="btn btn-primary btn-sm">' + I.svg('lock') + '<span>Update Password</span></button></div>' +
            '</form></div>' : '') +
      '</div>';

    document.getElementById('launchWizardBtn').addEventListener('click', openSetupWizard);
    document.getElementById('testConnBtn').addEventListener('click', async function () {
      try {
        await SLQR_API.ping();
        U.toast('API connection succeeded!', 'success');
      } catch (err) { U.toast('Connection failed: ' + err.message, 'error'); }
    });
    document.getElementById('exportBackupBtn').addEventListener('click', async function () {
      try {
        const b = await SLQR_API.adminAction('exportBackup', {});
        U.downloadFile(JSON.stringify(b, null, 2), 'smart-qr-menu-backup-' + U.formatDateOnly(new Date().toISOString()) + '.json', 'application/json');
        U.toast('Backup downloaded.', 'success');
      } catch (err) { U.toast(err.message, 'error'); }
    });
    document.getElementById('restoreBackupBtn').addEventListener('click', function () { document.getElementById('backupFileInp').click(); });
    document.getElementById('backupFileInp').addEventListener('change', async function (e) {
      const f = e.target.files[0];
      if (!f) return;
      const ok = await U.confirmDialog({ title: 'Restore Backup', message: 'Replace your current menu data with this backup file?', danger: true, confirmText: 'Restore' });
      if (!ok) return;
      try {
        const json = JSON.parse(await f.text());
        await SLQR_API.adminAction('restoreBackup', { backup: json });
        await bootstrapData(false);
        U.toast('Backup restored!', 'success');
      } catch (err) { U.toast('Restore failed: ' + err.message, 'error'); }
    });
    document.getElementById('clearDemoBtn').addEventListener('click', async function () {
      const ok = await U.confirmDialog({ title: 'Remove Demo Data', message: 'Delete sample items from "The Cozy Cafe"? Your own items will be kept.', danger: true, confirmText: 'Remove' });
      if (!ok) return;
      try {
        await SLQR_API.adminAction('clearDemoData', {});
        await bootstrapData(false);
        U.toast('Demo data removed.', 'success');
      } catch (err) { U.toast(err.message, 'error'); }
    });
    const resetBtn = document.getElementById('resetDemoBtn');
    if (resetBtn) resetBtn.addEventListener('click', async function () {
      await SLQR_API.resetDemoData();
      await bootstrapData(false);
      U.toast('Demo sandbox reset.', 'success');
    });
    const passForm = document.getElementById('changePassForm');
    if (passForm) passForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        await SLQR_API.adminAction('changePassword', {
          currentPassword: document.getElementById('curPassInp').value,
          newPassword: document.getElementById('newPassInp').value
        });
        passForm.reset();
        U.toast('Admin password updated successfully!', 'success');
      } catch (err) { U.toast(err.message, 'error'); }
    });
  }

  /* ==================== SETUP WIZARD ==================== */

  function openSetupWizard() {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const close = function () { backdrop.remove(); };
    backdrop.innerHTML =
      '<div class="modal"><div class="modal-header"><h3>Quick Setup Wizard</h3>' +
        '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-close>' + I.svg('x') + '</button></div>' +
        '<form id="wizardForm" class="modal-body flex-col gap-3">' +
          '<p class="text-sm text-muted">Connect your deployed Google Apps Script Web App URL. Leave blank to continue in Interactive Demo Mode.</p>' +
          '<div class="form-group"><label class="form-label" for="wizApiUrl">Google Apps Script Web App URL</label>' +
            '<input id="wizApiUrl" class="input" type="url" value="' + U.escapeAttr(SLQR_CONFIG.getApiUrl()) + '" placeholder="https://script.google.com/macros/s/.../exec" /></div>' +
          '<div class="form-group"><label class="form-label" for="wizMenuUrl">Public Customer Menu URL (for QR codes)</label>' +
            '<input id="wizMenuUrl" class="input" type="url" value="' + U.escapeAttr(SLQR_CONFIG.getPublicMenuUrl()) + '" /></div>' +
          '<div class="alert alert-info">' + I.svg('info') + '<span>For permanent multi-device setup across customers, also paste your Web App URL into <code>js/config.js</code> before uploading to GitHub Pages.</span></div>' +
        '</form>' +
        '<div class="modal-footer">' +
          '<button type="button" class="btn btn-secondary" data-close>Cancel</button>' +
          '<button type="submit" form="wizardForm" class="btn btn-primary">Save &amp; Reload</button>' +
        '</div></div>';
    backdrop.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
    backdrop.querySelector('#wizardForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const apiUrl = backdrop.querySelector('#wizApiUrl').value.trim();
      const menuUrl = backdrop.querySelector('#wizMenuUrl').value.trim();
      if (apiUrl && !SLQR_VALIDATE.isValidAppsScriptUrl(apiUrl)) {
        U.toast('Please enter a valid Google Apps Script URL ending in /exec', 'error');
        return;
      }
      SLQR_CONFIG.setRuntimeApiUrl(apiUrl);
      SLQR_CONFIG.setRuntimePublicMenuUrl(menuUrl);
      SLQR_API.setToken('');
      window.location.reload();
    });
    document.body.appendChild(backdrop);
  }

  /* ==================== INIT ==================== */

  async function init() {
    if (SLQR_API.isDemo()) {
      await bootstrapData(true);
      return;
    }
    if (!SLQR_API.getToken()) {
      renderLoginScreen('');
      return;
    }
    try {
      await bootstrapData(true);
    } catch (err) {
      SLQR_API.setToken('');
      renderLoginScreen(err.message || 'Session expired. Please sign in again.');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
