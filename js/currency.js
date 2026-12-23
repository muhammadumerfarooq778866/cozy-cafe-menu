/**
 * Smart Link & QR Menu Generator — Multi-Currency Display Formatter
 * Brand: A Biz Code Lab
 * File: js/currency.js
 *
 * IMPORTANT: Currency selection ONLY changes how prices are displayed.
 * It NEVER converts or modifies underlying stored numeric prices.
 */

(function (global) {
  'use strict';

  const CURRENCIES = [
    { code: 'USD', name: 'US Dollar', symbol: '$', position: 'before', decimals: 2, thousands: ',', decimal: '.' },
    { code: 'GBP', name: 'British Pound', symbol: '£', position: 'before', decimals: 2, thousands: ',', decimal: '.' },
    { code: 'EUR', name: 'Euro', symbol: '€', position: 'after', decimals: 2, thousands: '.', decimal: ',' },
    { code: 'PKR', name: 'Pakistani Rupee', symbol: 'Rs.', position: 'before', decimals: 0, thousands: ',', decimal: '.' },
    { code: 'AED', name: 'UAE Dirham', symbol: 'AED', position: 'before', decimals: 2, thousands: ',', decimal: '.' },
    { code: 'SAR', name: 'Saudi Riyal', symbol: 'SAR', position: 'before', decimals: 2, thousands: ',', decimal: '.' },
    { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$', position: 'before', decimals: 2, thousands: ',', decimal: '.' },
    { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', position: 'before', decimals: 2, thousands: ',', decimal: '.' },
    { code: 'INR', name: 'Indian Rupee', symbol: '₹', position: 'before', decimals: 2, thousands: ',', decimal: '.' },
    { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', position: 'before', decimals: 0, thousands: ',', decimal: '.' }
  ];

  function getPreset(code) {
    return CURRENCIES.find(function (c) { return c.code === String(code || '').toUpperCase(); }) || CURRENCIES[0];
  }

  function formatNumber(amount, decimals, thousandsSep, decimalSep) {
    const n = Number(amount);
    const safe = isNaN(n) || !isFinite(n) ? 0 : n;
    const dec = Math.max(0, Math.min(3, Number(decimals)));
    const fixed = safe.toFixed(dec);
    const parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSep === undefined ? ',' : thousandsSep);
    return parts.length > 1 ? parts[0] + (decimalSep || '.') + parts[1] : parts[0];
  }

  function format(amount, settings) {
    const s = settings || {};
    const preset = getPreset(s.currency || 'USD');
    const symbol = (s.currencySymbol !== undefined && s.currencySymbol !== '') ? s.currencySymbol : preset.symbol;
    const position = s.currencyPosition || preset.position;
    const decimals = (s.currencyDecimals !== undefined && s.currencyDecimals !== '') ? Number(s.currencyDecimals) : preset.decimals;
    const thousands = s.thousandsSeparator !== undefined ? s.thousandsSeparator : preset.thousands;
    const decimal = s.decimalSeparator || preset.decimal;
    const showCode = Boolean(s.showCurrencyCode);

    const numStr = formatNumber(amount, decimals, thousands, decimal);
    let out = position === 'after' ? (numStr + ' ' + symbol) : (symbol + (symbol.length > 1 ? ' ' : '') + numStr);
    if (showCode && symbol.toUpperCase() !== preset.code) {
      out += ' ' + preset.code;
    }
    return out;
  }

  global.SLQR_CURRENCY = {
    LIST: CURRENCIES,
    getPreset: getPreset,
    format: format
  };
})(window);
