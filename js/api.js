/**
 * Smart Link & QR Menu Generator — Centralized API Client
 * Brand: A Biz Code Lab
 * File: js/api.js
 *
 * PRODUCTION MODE (when SLQR_CONFIG.API_URL is set):
 * - Communicates directly with your deployed Google Apps Script Web App.
 * - Uses POST with text/plain;charset=utf-8 to avoid CORS preflight failures.
 * - Stores admin session token ONLY in sessionStorage (never localStorage).
 * - Never fabricates fake responses on error.
 *
 * DEMO MODE (only when no API_URL is configured):
 * - Uses browser LocalStorage to let buyers try all features immediately with
 *   clearly labeled sample data ("The Cozy Cafe").
 */

(function (global) {
  'use strict';

  const TOKEN_KEY = 'slqr_admin_session_token';
  const DEMO_STORE_KEY = 'slqr_demo_database_v1';
  const MENU_CACHE_KEY = 'slqr_published_menu_cache_v1';

  function getToken() {
    try { return global.sessionStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }

  function setToken(token) {
    try {
      if (token) global.sessionStorage.setItem(TOKEN_KEY, token);
      else global.sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }

  function isDemo() {
    return !global.SLQR_CONFIG.getApiUrl();
  }

  /* ==================== LIVE HTTP CLIENT ==================== */

  async function fetchWithTimeout(url, options) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeout = setTimeout(function () {
      if (controller) controller.abort();
    }, global.SLQR_CONFIG.REQUEST_TIMEOUT_MS || 20000);

    try {
      const res = await fetch(url, Object.assign({
        redirect: 'follow',
        signal: controller ? controller.signal : undefined
      }, options));
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch (e) {
        throw new Error('Unexpected response from server. Verify your Apps Script Web App URL and deployment permissions ("Anyone").');
      }
      if (!json.success) {
        const err = new Error(json.message || 'Server request failed.');
        if (json.data && json.data.code) err.code = json.data.code;
        throw err;
      }
      return json.data;
    } catch (err) {
      if (err.name === 'AbortError') {
        throw new Error('Request timed out. Please check your internet connection and retry.');
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }

  function liveGet(action, params) {
    const base = global.SLQR_CONFIG.getApiUrl();
    const q = new URLSearchParams(Object.assign({ action: action }, params || {}));
    return fetchWithTimeout(base + (base.indexOf('?') === -1 ? '?' : '&') + q.toString(), { method: 'GET' });
  }

  function livePost(action, payload) {
    const base = global.SLQR_CONFIG.getApiUrl();
    return fetchWithTimeout(base, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: action,
        token: getToken(),
        payload: payload || {}
      })
    });
  }

  /* ==================== DEMO SANDBOX ADAPTER ==================== */

  function loadDemoDb() {
    try {
      const raw = global.localStorage.getItem(DEMO_STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const fresh = global.SLQR_DEMO_DATA.createDemoState();
    saveDemoDb(fresh);
    return fresh;
  }

  function saveDemoDb(db) {
    try { global.localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(db)); } catch (e) {}
  }

  function demoLog(db, action, entityType, entityId, summary) {
    db.activityLogs.unshift({
      logId: SLQR_UTILS.uid('log'),
      actor: 'demo-admin',
      action: action,
      entityType: entityType,
      entityId: entityId || '',
      summary: summary,
      createdAt: new Date().toISOString()
    });
    db.activityLogs = db.activityLogs.slice(0, 40);
  }

  function roundMoney(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function makeDemoRef() {
    const ymd = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 4; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return 'ORD-' + ymd + '-' + s;
  }

  function demoDispatch(action, payload) {
    const db = loadDemoDb();
    const p = payload || {};
    const now = new Date().toISOString();

    switch (action) {
      case 'ping':
        return { service: 'Demo Sandbox Mode', timestamp: now };

      case 'getPublishedMenu':
        if (!db.publishedSnapshot || !db.settings.isPublished) {
          return { isPublished: false, settings: db.settings, categories: [], products: [], translations: [], tables: [] };
        }
        return JSON.parse(JSON.stringify(db.publishedSnapshot));

      case 'getAdminBootstrap':
        return {
          user: { username: 'demo-owner', displayName: 'Demo Owner', role: 'owner' },
          settings: JSON.parse(JSON.stringify(db.settings)),
          categories: JSON.parse(JSON.stringify(db.categories)).sort(function (a, b) { return a.displayOrder - b.displayOrder; }),
          products: JSON.parse(JSON.stringify(db.products)).sort(function (a, b) { return a.displayOrder - b.displayOrder; }),
          translations: JSON.parse(JSON.stringify(db.translations)),
          tables: JSON.parse(JSON.stringify(db.tables)),
          orders: JSON.parse(JSON.stringify(db.orders)).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); }),
          activityLogs: JSON.parse(JSON.stringify(db.activityLogs)),
          syncedAt: now
        };

      case 'createCategory': {
        if (!p.name || !String(p.name).trim()) throw new Error('Category name is required.');
        const maxOrd = db.categories.reduce(function (m, c) { return Math.max(m, Number(c.displayOrder) || 0); }, 0);
        const rec = {
          categoryId: SLQR_UTILS.uid('cat'),
          name: String(p.name).trim(),
          description: String(p.description || ''),
          icon: p.icon || 'tag',
          displayOrder: p.displayOrder !== undefined && p.displayOrder !== '' ? Number(p.displayOrder) : maxOrd + 1,
          isEnabled: p.isEnabled !== undefined ? Boolean(p.isEnabled) : true,
          isVisible: p.isVisible !== undefined ? Boolean(p.isVisible) : true,
          createdAt: now, updatedAt: now
        };
        db.categories.push(rec);
        demoLog(db, 'CREATE_CATEGORY', 'Category', rec.categoryId, 'Created category "' + rec.name + '"');
        saveDemoDb(db);
        return rec;
      }

      case 'updateCategory': {
        const idx = db.categories.findIndex(function (c) { return c.categoryId === p.categoryId; });
        if (idx === -1) throw new Error('Category not found.');
        db.categories[idx] = Object.assign({}, db.categories[idx], p, { updatedAt: now });
        demoLog(db, 'UPDATE_CATEGORY', 'Category', p.categoryId, 'Updated category "' + db.categories[idx].name + '"');
        saveDemoDb(db);
        return db.categories[idx];
      }

      case 'deleteCategory': {
        const count = db.products.filter(function (x) { return x.categoryId === p.categoryId; }).length;
        if (count > 0) throw new Error('Cannot delete this category because it contains ' + count + ' item(s). Please reassign or delete them first.');
        db.categories = db.categories.filter(function (c) { return c.categoryId !== p.categoryId; });
        db.translations = db.translations.filter(function (t) { return !(t.entityType === 'category' && t.entityId === p.categoryId); });
        demoLog(db, 'DELETE_CATEGORY', 'Category', p.categoryId, 'Deleted category.');
        saveDemoDb(db);
        return { deleted: true };
      }

      case 'reorderCategories': {
        (p.orderedIds || []).forEach(function (id, i) {
          const cat = db.categories.find(function (c) { return c.categoryId === id; });
          if (cat) { cat.displayOrder = i + 1; cat.updatedAt = now; }
        });
        db.categories.sort(function (a, b) { return a.displayOrder - b.displayOrder; });
        saveDemoDb(db);
        return db.categories;
      }

      case 'createProduct': {
        if (!p.name || !String(p.name).trim()) throw new Error('Product name is required.');
        const maxOrd = db.products.reduce(function (m, x) { return Math.max(m, Number(x.displayOrder) || 0); }, 0);
        const rec = {
          productId: SLQR_UTILS.uid('prod'),
          categoryId: p.categoryId,
          sku: String(p.sku || ''),
          name: String(p.name).trim(),
          description: String(p.description || ''),
          icon: p.icon || 'utensils',
          basePrice: Math.max(0, Number(p.basePrice) || 0),
          discountedPrice: (p.discountedPrice === '' || p.discountedPrice === null || p.discountedPrice === undefined) ? null : Math.max(0, Number(p.discountedPrice)),
          originalPrice: (p.originalPrice === '' || p.originalPrice === null || p.originalPrice === undefined) ? null : Math.max(0, Number(p.originalPrice)),
          prepTime: String(p.prepTime || ''),
          dietary: String(p.dietary || ''),
          status: p.status === 'inactive' ? 'inactive' : 'active',
          isPopular: Boolean(p.isPopular),
          isRecommended: Boolean(p.isRecommended),
          isNew: Boolean(p.isNew),
          isFeatured: Boolean(p.isFeatured),
          isAvailable: p.isAvailable !== undefined ? Boolean(p.isAvailable) : true,
          displayOrder: p.displayOrder !== undefined && p.displayOrder !== '' ? Number(p.displayOrder) : maxOrd + 1,
          variants: Array.isArray(p.variants) ? p.variants.map(function (v, i) {
            return Object.assign({ variantId: SLQR_UTILS.uid('var'), groupName: 'Size', additionalCharge: 0, displayOrder: i + 1, status: 'active' }, v);
          }) : [],
          createdAt: now, updatedAt: now
        };
        db.products.push(rec);
        demoLog(db, 'CREATE_PRODUCT', 'Product', rec.productId, 'Added item "' + rec.name + '"');
        saveDemoDb(db);
        return rec;
      }

      case 'updateProduct': {
        const idx = db.products.findIndex(function (x) { return x.productId === p.productId; });
        if (idx === -1) throw new Error('Item not found.');
        const next = Object.assign({}, db.products[idx], p, { updatedAt: now });
        if (p.basePrice !== undefined) next.basePrice = Math.max(0, Number(p.basePrice) || 0);
        if (p.discountedPrice !== undefined) {
          next.discountedPrice = (p.discountedPrice === '' || p.discountedPrice === null) ? null : Math.max(0, Number(p.discountedPrice));
        }
        if (Array.isArray(p.variants)) {
          next.variants = p.variants.map(function (v, i) {
            return Object.assign({ variantId: v.variantId || SLQR_UTILS.uid('var'), groupName: 'Size', additionalCharge: 0, displayOrder: i + 1, status: 'active' }, v);
          });
        }
        db.products[idx] = next;
        demoLog(db, 'UPDATE_PRODUCT', 'Product', next.productId, 'Updated item "' + next.name + '"');
        saveDemoDb(db);
        return next;
      }

      case 'deleteProduct':
        db.products = db.products.filter(function (x) { return x.productId !== p.productId; });
        demoLog(db, 'DELETE_PRODUCT', 'Product', p.productId, 'Deleted item.');
        saveDemoDb(db);
        return { deleted: true };

      case 'bulkProducts': {
        const ids = Array.isArray(p.productIds) ? p.productIds : [];
        let affected = 0;
        if (p.bulkAction === 'activate' || p.bulkAction === 'deactivate') {
          db.products.forEach(function (x) { if (ids.includes(x.productId)) { x.status = p.bulkAction === 'activate' ? 'active' : 'inactive'; x.updatedAt = now; affected++; } });
        } else if (p.bulkAction === 'available' || p.bulkAction === 'sold_out') {
          db.products.forEach(function (x) { if (ids.includes(x.productId)) { x.isAvailable = p.bulkAction === 'available'; x.updatedAt = now; affected++; } });
        } else if (p.bulkAction === 'delete') {
          const before = db.products.length;
          db.products = db.products.filter(function (x) { return !ids.includes(x.productId); });
          affected = before - db.products.length;
        } else if (p.bulkAction === 'assign_category') {
          db.products.forEach(function (x) { if (ids.includes(x.productId)) { x.categoryId = p.categoryId; x.updatedAt = now; affected++; } });
        } else if (p.bulkAction === 'adjust_price_percent') {
          const factor = 1 + (Number(p.percent) || 0) / 100;
          db.products.forEach(function (x) {
            if (!ids.includes(x.productId)) return;
            x.basePrice = Math.max(0, roundMoney(x.basePrice * factor));
            if (x.discountedPrice !== null && x.discountedPrice !== undefined) x.discountedPrice = Math.max(0, roundMoney(x.discountedPrice * factor));
            (x.variants || []).forEach(function (v) { v.price = Math.max(0, roundMoney(Number(v.price) * factor)); });
            affected++;
          });
        } else if (p.bulkAction === 'duplicate') {
          ids.forEach(function (id) {
            const orig = db.products.find(function (x) { return x.productId === id; });
            if (!orig) return;
            const copy = JSON.parse(JSON.stringify(orig));
            copy.productId = SLQR_UTILS.uid('prod');
            copy.name += ' (Copy)';
            copy.variants = (copy.variants || []).map(function (v) { v.variantId = SLQR_UTILS.uid('var'); return v; });
            db.products.push(copy);
            affected++;
          });
        }
        demoLog(db, 'BULK_' + String(p.bulkAction).toUpperCase(), 'Product', '', 'Updated ' + affected + ' items.');
        saveDemoDb(db);
        return { affected: affected };
      }

      case 'importProducts': {
        let imported = 0;
        (p.items || []).forEach(function (row, idx) {
          if (!row.name) return;
          const catName = row.category || 'General';
          let cat = db.categories.find(function (c) { return c.name.toLowerCase() === catName.toLowerCase(); });
          if (!cat) {
            cat = { categoryId: SLQR_UTILS.uid('cat'), name: catName, description: '', icon: 'tag', displayOrder: db.categories.length + 1, isEnabled: true, isVisible: true, createdAt: now, updatedAt: now };
            db.categories.push(cat);
          }
          db.products.push({
            productId: SLQR_UTILS.uid('prod'), categoryId: cat.categoryId, sku: row.sku || '', name: row.name,
            description: row.description || '', icon: row.icon || 'utensils',
            basePrice: Math.max(0, Number(row.basePrice) || 0),
            discountedPrice: row.discountedPrice ? Math.max(0, Number(row.discountedPrice)) : null,
            originalPrice: null, prepTime: row.prepTime || '', dietary: row.dietary || '',
            status: row.status === 'inactive' ? 'inactive' : 'active',
            isPopular: row.isPopular === 'true' || row.isPopular === true,
            isRecommended: false, isNew: row.isNew === 'true' || row.isNew === true,
            isFeatured: false, isAvailable: row.isAvailable === undefined ? true : !(row.isAvailable === 'false' || row.isAvailable === false),
            displayOrder: db.products.length + idx + 1, variants: [], createdAt: now, updatedAt: now
          });
          imported++;
        });
        saveDemoDb(db);
        return { imported: imported };
      }

      case 'updateSettings':
        db.settings = Object.assign({}, db.settings, p.settings || {});
        demoLog(db, 'UPDATE_SETTINGS', 'Settings', 'draft', 'Updated customization settings (draft).');
        saveDemoDb(db);
        return db.settings;

      case 'publishMenu': {
        const activeCats = db.categories
          .filter(function (c) { return c.isEnabled && c.isVisible; })
          .sort(function (a, b) { return a.displayOrder - b.displayOrder; });
        const catSet = {};
        activeCats.forEach(function (c) { catSet[c.categoryId] = true; });
        const activeProds = db.products
          .filter(function (x) { return x.status === 'active' && catSet[x.categoryId]; })
          .sort(function (a, b) { return a.displayOrder - b.displayOrder; });
        const nextVer = (Number(db.settings.publishedVersion) || 0) + 1;
        db.settings.isPublished = true;
        db.settings.publishedVersion = nextVer;
        db.settings.publishedAt = now;
        db.publishedSnapshot = {
          version: nextVer,
          publishedAt: now,
          isPublished: true,
          settings: JSON.parse(JSON.stringify(db.settings)),
          categories: JSON.parse(JSON.stringify(activeCats)),
          products: JSON.parse(JSON.stringify(activeProds)),
          translations: JSON.parse(JSON.stringify(db.translations)),
          tables: JSON.parse(JSON.stringify(db.tables.filter(function (t) { return t.isActive; })))
        };
        demoLog(db, 'PUBLISH_MENU', 'Menu', String(nextVer), 'Published menu v' + nextVer);
        saveDemoDb(db);
        return { version: nextVer, publishedAt: now, categoriesCount: activeCats.length, productsCount: activeProds.length };
      }

      case 'unpublishMenu':
        db.settings.isPublished = false;
        if (db.publishedSnapshot) db.publishedSnapshot.isPublished = false;
        demoLog(db, 'UNPUBLISH_MENU', 'Menu', '', 'Menu unpublished.');
        saveDemoDb(db);
        return { isPublished: false };

      case 'saveTable': {
        if (!p.tableNumber) throw new Error('Table number is required.');
        if (p.tableId) {
          const i = db.tables.findIndex(function (t) { return t.tableId === p.tableId; });
          if (i === -1) throw new Error('Table not found.');
          db.tables[i] = Object.assign({}, db.tables[i], p, { updatedAt: now });
          saveDemoDb(db);
          return db.tables[i];
        }
        if (db.tables.some(function (t) { return String(t.tableNumber).toLowerCase() === String(p.tableNumber).toLowerCase(); })) {
          throw new Error('Table number already exists.');
        }
        const tbl = { tableId: SLQR_UTILS.uid('tbl'), tableNumber: String(p.tableNumber), label: p.label || ('Table ' + p.tableNumber), zone: p.zone || '', capacity: Number(p.capacity) || 0, isActive: p.isActive !== false, createdAt: now, updatedAt: now };
        db.tables.push(tbl);
        saveDemoDb(db);
        return tbl;
      }

      case 'deleteTable':
        db.tables = db.tables.filter(function (t) { return t.tableId !== p.tableId; });
        saveDemoDb(db);
        return { deleted: true };

      case 'saveTranslations': {
        (p.entries || []).forEach(function (entry) {
          const idx = db.translations.findIndex(function (t) {
            return t.entityType === entry.entityType && t.entityId === entry.entityId && t.field === entry.field && t.language === entry.language;
          });
          if (!String(entry.value || '').trim()) {
            if (idx !== -1) db.translations.splice(idx, 1);
            return;
          }
          if (idx !== -1) db.translations[idx].value = entry.value;
          else db.translations.push(Object.assign({ translationId: SLQR_UTILS.uid('tr') }, entry));
        });
        saveDemoDb(db);
        return { translations: db.translations };
      }

      case 'createOrder': {
        if (p.website && String(p.website).trim()) throw new Error('Order blocked by spam filter.');
        const snap = db.publishedSnapshot;
        if (!snap || !db.settings.isPublished) throw new Error('Menu is not currently published.');
        const s = snap.settings;
        const prodMap = {};
        (snap.products || []).forEach(function (x) { prodMap[x.productId] = x; });

        let subtotal = 0;
        const items = (p.items || []).map(function (it) {
          const prod = prodMap[it.productId];
          if (!prod) throw new Error('Item not found in published menu.');
          if (!prod.isAvailable) throw new Error('"' + prod.name + '" is currently sold out.');
          let unitPrice = (prod.discountedPrice !== null && prod.discountedPrice !== undefined) ? Number(prod.discountedPrice) : Number(prod.basePrice);
          let variantName = '';
          if (it.variantId) {
            const v = (prod.variants || []).find(function (vr) { return vr.variantId === it.variantId; });
            if (v) { unitPrice = Number(v.price) + Number(v.additionalCharge || 0); variantName = v.name; }
          }
          const qty = Math.max(1, Math.min(99, Math.floor(Number(it.quantity) || 1)));
          const lineTotal = roundMoney(unitPrice * qty);
          subtotal = roundMoney(subtotal + lineTotal);
          return { orderItemId: SLQR_UTILS.uid('oi'), productId: prod.productId, productName: prod.name, variantId: it.variantId || '', variantName: variantName, unitPrice: roundMoney(unitPrice), quantity: qty, lineTotal: lineTotal, itemNotes: it.itemNotes || '' };
        });

        if (!items.length) throw new Error('Cart is empty.');
        if (Number(s.minimumOrderAmount) > 0 && subtotal < Number(s.minimumOrderAmount)) {
          throw new Error('Minimum order amount is ' + s.minimumOrderAmount);
        }
        const tax = roundMoney(subtotal * ((Number(s.taxRate) || 0) / 100));
        const serviceCharge = roundMoney(subtotal * ((Number(s.serviceChargeRate) || 0) / 100));
        const deliveryCharge = p.orderType === 'delivery' ? roundMoney(Number(s.deliveryCharge) || 0) : 0;
        const grandTotal = roundMoney(subtotal + tax + serviceCharge + deliveryCharge);

        const order = {
          orderId: SLQR_UTILS.uid('ord'),
          orderReference: makeDemoRef(),
          customerName: p.customerName,
          customerPhone: p.customerPhone,
          customerEmail: p.customerEmail || '',
          orderType: p.orderType,
          tableNumber: p.orderType === 'dine_in' ? (p.tableNumber || '') : '',
          deliveryAddress: p.orderType === 'delivery' ? (p.deliveryAddress || '') : '',
          subtotal: subtotal, tax: tax, serviceCharge: serviceCharge, deliveryCharge: deliveryCharge, grandTotal: grandTotal,
          paymentMethod: p.paymentMethod,
          orderStatus: 'new',
          customerNotes: p.customerNotes || '',
          internalNotes: '',
          currency: s.currency || 'USD',
          items: items,
          createdAt: now, updatedAt: now
        };
        db.orders.unshift(order);
        demoLog(db, 'CREATE_ORDER', 'Order', order.orderId, 'Order ' + order.orderReference + ' placed (' + grandTotal + ' ' + order.currency + ')');
        saveDemoDb(db);
        return order;
      }

      case 'lookupOrder': {
        const ref = String(p.orderReference || '').trim().toUpperCase();
        const found = db.orders.find(function (o) { return o.orderReference.toUpperCase() === ref; });
        if (!found) throw new Error('No order found with reference ' + ref + '.');
        return {
          orderReference: found.orderReference, orderStatus: found.orderStatus, orderType: found.orderType,
          tableNumber: found.tableNumber, subtotal: found.subtotal, tax: found.tax,
          serviceCharge: found.serviceCharge, deliveryCharge: found.deliveryCharge,
          grandTotal: found.grandTotal, currency: found.currency, paymentMethod: found.paymentMethod,
          items: found.items.map(function (i) { return { productName: i.productName, variantName: i.variantName, quantity: i.quantity, lineTotal: i.lineTotal }; }),
          createdAt: found.createdAt, updatedAt: found.updatedAt
        };
      }

      case 'getOrders':
        return db.orders;

      case 'updateOrderStatus': {
        const o = db.orders.find(function (x) { return x.orderId === p.orderId; });
        if (!o) throw new Error('Order not found.');
        if (p.orderStatus) o.orderStatus = p.orderStatus;
        if (p.internalNotes !== undefined) o.internalNotes = p.internalNotes;
        o.updatedAt = now;
        demoLog(db, 'UPDATE_ORDER', 'Order', o.orderId, 'Order ' + o.orderReference + ' -> ' + o.orderStatus);
        saveDemoDb(db);
        return o;
      }

      case 'exportBackup':
        return { exportedAt: now, version: '1.0', settings: db.settings, categories: db.categories, products: db.products, translations: db.translations, tables: db.tables };

      case 'restoreBackup':
        if (!p.backup || !Array.isArray(p.backup.categories)) throw new Error('Invalid backup file.');
        if (p.backup.settings) db.settings = Object.assign({}, db.settings, p.backup.settings);
        db.categories = p.backup.categories;
        db.products = p.backup.products || [];
        db.translations = p.backup.translations || [];
        db.tables = p.backup.tables || [];
        saveDemoDb(db);
        return { restored: true };

      case 'clearDemoData':
        db.categories = db.categories.filter(function (c) { return String(c.categoryId).indexOf('demo_') !== 0; });
        db.products = db.products.filter(function (x) { return String(x.productId).indexOf('demo_') !== 0; });
        db.tables = db.tables.filter(function (t) { return String(t.tableId).indexOf('demo_') !== 0; });
        db.orders = db.orders.filter(function (o) { return String(o.orderId).indexOf('demo_') !== 0; });
        db.settings.isDemoDataPresent = false;
        saveDemoDb(db);
        return { cleared: true };

      case 'resetDemoData': {
        const fresh = global.SLQR_DEMO_DATA.createDemoState();
        saveDemoDb(fresh);
        return fresh;
      }

      case 'testConnection':
        return { mode: 'demo', timestamp: now };

      default:
        throw new Error('Unsupported demo action: ' + action);
    }
  }

  /* ==================== PUBLIC API INTERFACE ==================== */

  const api = {
    isDemo: isDemo,
    getToken: getToken,
    setToken: setToken,

    async ping() {
      if (isDemo()) return demoDispatch('ping');
      return liveGet('ping');
    },

    async getPublishedMenu(forceRefresh) {
      if (isDemo()) return demoDispatch('getPublishedMenu');
      const ttlMs = (global.SLQR_CONFIG.MENU_CACHE_MINUTES || 5) * 60 * 1000;
      if (!forceRefresh) {
        try {
          const cached = JSON.parse(global.localStorage.getItem(MENU_CACHE_KEY) || 'null');
          if (cached && cached.timestamp && (Date.now() - cached.timestamp) < ttlMs && cached.data) {
            return cached.data;
          }
        } catch (e) {}
      }
      const data = await liveGet('getPublishedMenu', { business: global.SLQR_CONFIG.BUSINESS_ID || '' });
      try {
        global.localStorage.setItem(MENU_CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data: data }));
      } catch (e) {}
      return data;
    },

    clearMenuCache() {
      try { global.localStorage.removeItem(MENU_CACHE_KEY); } catch (e) {}
    },

    async lookupOrder(orderReference) {
      if (isDemo()) return demoDispatch('lookupOrder', { orderReference: orderReference });
      return liveGet('lookupOrder', { orderReference: orderReference });
    },

    async createOrder(orderPayload) {
      if (isDemo()) return demoDispatch('createOrder', orderPayload);
      return livePost('createOrder', orderPayload);
    },

    async adminLogin(username, password) {
      if (isDemo()) {
        const res = { token: 'demo-session', user: { username: 'demo-owner', displayName: 'Demo Owner', role: 'owner' } };
        setToken(res.token);
        return res;
      }
      const res = await livePost('adminLogin', { username: username, password: password });
      setToken(res.token);
      return res;
    },

    async adminLogout() {
      const token = getToken();
      setToken('');
      if (!isDemo() && token) {
        try { await livePost('adminLogout', {}); } catch (e) {}
      }
    },

    async adminAction(action, payload) {
      if (isDemo()) return demoDispatch(action, payload);
      const result = await livePost(action, payload);
      if (action === 'publishMenu' || action === 'unpublishMenu') {
        api.clearMenuCache();
      }
      return result;
    },

    async resetDemoData() {
      return demoDispatch('resetDemoData');
    }
  };

  global.SLQR_API = api;
})(window);
