/**
 * Smart Link & QR Menu Generator — Validation Helpers
 * Brand: A Biz Code Lab
 * File: js/validation.js
 */

(function (global) {
  'use strict';

  function isValidUrl(str) {
    const s = String(str || '').trim();
    if (!s) return false;
    try {
      const u = new URL(s);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (e) {
      return false;
    }
  }

  function isValidEmail(str) {
    const s = String(str || '').trim();
    if (!s) return true; // optional unless enforced
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  }

  function isValidPhone(str) {
    const digits = String(str || '').replace(/[^\d]/g, '');
    return digits.length >= 6 && digits.length <= 16;
  }

  function isValidPrice(val) {
    if (val === '' || val === null || val === undefined) return false;
    const n = Number(val);
    return !isNaN(n) && isFinite(n) && n >= 0;
  }

  function isValidAppsScriptUrl(str) {
    if (!isValidUrl(str)) return false;
    return /script\.google(usercontent)?\.com\/.+\/exec/i.test(str.trim());
  }

  function validateOrderForm(data, settings) {
    const errors = {};
    if (!data.customerName || String(data.customerName).trim().length < 2) {
      errors.customerName = 'Please enter your full name (at least 2 characters).';
    }
    if (!isValidPhone(data.customerPhone)) {
      errors.customerPhone = 'Please enter a valid phone number.';
    }
    if (data.customerEmail && !isValidEmail(data.customerEmail)) {
      errors.customerEmail = 'Please enter a valid email address.';
    }
    if (data.orderType === 'delivery' && (!data.deliveryAddress || String(data.deliveryAddress).trim().length < 5)) {
      errors.deliveryAddress = 'Please enter a complete delivery address.';
    }
    if (data.orderType === 'dine_in' && settings && settings.requireTableNumber && !String(data.tableNumber || '').trim()) {
      errors.tableNumber = 'Please enter your table number.';
    }
    if (!data.paymentMethod) {
      errors.paymentMethod = 'Please select a payment method.';
    }
    return { valid: Object.keys(errors).length === 0, errors: errors };
  }

  global.SLQR_VALIDATE = {
    isValidUrl: isValidUrl,
    isValidEmail: isValidEmail,
    isValidPhone: isValidPhone,
    isValidPrice: isValidPrice,
    isValidAppsScriptUrl: isValidAppsScriptUrl,
    validateOrderForm: validateOrderForm
  };
})(window);
