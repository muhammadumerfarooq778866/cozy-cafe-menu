/**
 * Smart Link & QR Menu Generator — Central Configuration
 * Brand: A Biz Code Lab
 * File: js/config.js
 *
 * IMPORTANT:
 * - Paste your deployed Google Apps Script Web App URL into API_URL below.
 * - Never put passwords, service account keys, or private tokens in this file.
 * - Leave API_URL empty ('') to run in clearly labeled Interactive Demo Mode
 *   using sample data ("The Cozy Cafe") stored temporarily in your browser.
 */

(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    BRAND_NAME: 'A Biz Code Lab',
    APP_NAME: 'Smart Link & QR Menu Generator',
    APP_VERSION: '1.0.0',

    // Central Google Apps Script Web App endpoint (ends in /exec)
    // Example: 'https://script.google.com/macros/s/AKfycbx.../exec'
    API_URL: 'https://script.google.com/macros/s/AKfycbwduoHq-TYZV1vTkBwtZiPZsLo25KojFvCXPDToQDCfLiUA97Dt4azpGGaKUGjYAg2dWg/exec',

    // Optional default business identifier for multi-installation links
    DEFAULT_BUSINESS_ID: 'cozy-cafe',

    // Public URL of your menu.html (used as default in QR Generator).
    // Leave blank to auto-detect from the current browser origin.
    PUBLIC_MENU_URL: '',

    // Request timeout in milliseconds
    REQUEST_TIMEOUT_MS: 20000,

    // Client-side cache duration for published menu data (minutes)
    MENU_CACHE_MINUTES: 5,

    // Allowed demo mode when API_URL is empty
    ALLOW_DEMO_FALLBACK: true
  };

  const STORAGE_KEY_ENDPOINT = 'slqr_runtime_api_url';
  const STORAGE_KEY_MENU_URL = 'slqr_runtime_menu_url';

  function getQueryParam(name) {
    try {
      return new URLSearchParams(global.location.search).get(name) || '';
    } catch (e) {
      return '';
    }
  }

  function resolveApiUrl() {
    if (DEFAULT_CONFIG.API_URL && DEFAULT_CONFIG.API_URL.trim()) {
      return DEFAULT_CONFIG.API_URL.trim();
    }
    try {
      const saved = global.localStorage.getItem(STORAGE_KEY_ENDPOINT);
      if (saved && saved.trim()) return saved.trim();
    } catch (e) {}
    return '';
  }

  function resolvePublicMenuUrl() {
    if (DEFAULT_CONFIG.PUBLIC_MENU_URL && DEFAULT_CONFIG.PUBLIC_MENU_URL.trim()) {
      return DEFAULT_CONFIG.PUBLIC_MENU_URL.trim();
    }
    try {
      const saved = global.localStorage.getItem(STORAGE_KEY_MENU_URL);
      if (saved && saved.trim()) return saved.trim();
    } catch (e) {}
    try {
      const loc = global.location;
      const baseDir = loc.pathname.replace(/[^/]*$/, '');
      if (loc.protocol === 'http:' || loc.protocol === 'https:') {
        return loc.origin + baseDir + 'menu.html';
      }
    } catch (e) {}
    return 'https://example.com/menu.html';
  }

  const runtimeApiUrl = resolveApiUrl();

  global.SLQR_CONFIG = Object.assign({}, DEFAULT_CONFIG, {
    getApiUrl: resolveApiUrl,
    setRuntimeApiUrl: function (url) {
      const clean = String(url || '').trim();
      try {
        if (clean) global.localStorage.setItem(STORAGE_KEY_ENDPOINT, clean);
        else global.localStorage.removeItem(STORAGE_KEY_ENDPOINT);
      } catch (e) {}
      global.SLQR_CONFIG.ACTIVE_API_URL = clean;
      global.SLQR_CONFIG.IS_DEMO_MODE = !clean;
    },
    getPublicMenuUrl: resolvePublicMenuUrl,
    setRuntimePublicMenuUrl: function (url) {
      const clean = String(url || '').trim();
      try {
        if (clean) global.localStorage.setItem(STORAGE_KEY_MENU_URL, clean);
        else global.localStorage.removeItem(STORAGE_KEY_MENU_URL);
      } catch (e) {}
    },
    ACTIVE_API_URL: runtimeApiUrl,
    IS_DEMO_MODE: !runtimeApiUrl,
    BUSINESS_ID: getQueryParam('business') || getQueryParam('id') || DEFAULT_CONFIG.DEFAULT_BUSINESS_ID,
    TABLE_PARAM: getQueryParam('table') || '',
    PREVIEW_MODE: getQueryParam('preview') === '1'
  });
})(window);
