/**
 * Smart Link & QR Menu Generator — Shopping Cart Engine
 * Brand: A Biz Code Lab
 * File: js/cart.js
 *
 * Uses sessionStorage so the cart persists while browsing categories,
 * without permanently storing customer data in localStorage.
 */

(function (global) {
  'use strict';

  const CART_KEY = 'slqr_session_cart_v1';

  function roundMoney(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function makeKey(productId, variantId) {
    return String(productId) + '::' + String(variantId || '');
  }

  function load() {
    try {
      const raw = global.sessionStorage.getItem(CART_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.items)) return parsed;
      }
    } catch (e) {}
    return { items: [], generalNotes: '' };
  }

  function save(cart) {
    try {
      global.sessionStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (e) {}
  }

  const cartApi = {
    get() {
      return load();
    },

    count() {
      return load().items.reduce(function (sum, it) { return sum + (Number(it.quantity) || 0); }, 0);
    },

    addItem(product, variant) {
      const cart = load();
      const variantId = variant ? variant.variantId : '';
      const key = makeKey(product.productId, variantId);
      const unitPrice = variant
        ? roundMoney(Number(variant.price) + Number(variant.additionalCharge || 0))
        : roundMoney(product.discountedPrice !== null && product.discountedPrice !== undefined && product.discountedPrice !== ''
          ? Number(product.discountedPrice)
          : Number(product.basePrice));

      const existing = cart.items.find(function (it) { return it.key === key; });
      if (existing) {
        existing.quantity = Math.min(99, existing.quantity + 1);
      } else {
        cart.items.push({
          key: key,
          productId: product.productId,
          productName: product.name,
          icon: product.icon || 'utensils',
          variantId: variantId,
          variantName: variant ? variant.name : '',
          unitPrice: unitPrice,
          quantity: 1,
          itemNotes: ''
        });
      }
      save(cart);
      return cart;
    },

    updateQuantity(key, delta) {
      const cart = load();
      const idx = cart.items.findIndex(function (it) { return it.key === key; });
      if (idx === -1) return cart;
      const next = cart.items[idx].quantity + delta;
      if (next <= 0) cart.items.splice(idx, 1);
      else cart.items[idx].quantity = Math.min(99, next);
      save(cart);
      return cart;
    },

    updateItemNote(key, note) {
      const cart = load();
      const it = cart.items.find(function (x) { return x.key === key; });
      if (it) {
        it.itemNotes = String(note || '').slice(0, 200);
        save(cart);
      }
      return cart;
    },

    setGeneralNotes(notes) {
      const cart = load();
      cart.generalNotes = String(notes || '').slice(0, 400);
      save(cart);
      return cart;
    },

    removeItem(key) {
      const cart = load();
      cart.items = cart.items.filter(function (it) { return it.key !== key; });
      save(cart);
      return cart;
    },

    clear() {
      const empty = { items: [], generalNotes: '' };
      save(empty);
      return empty;
    },

    calculateTotals(settings, orderType) {
      const cart = load();
      const s = settings || {};
      const subtotal = roundMoney(cart.items.reduce(function (sum, it) {
        return sum + roundMoney(Number(it.unitPrice) * Number(it.quantity));
      }, 0));
      const taxRate = Math.max(0, Number(s.taxRate) || 0);
      const serviceRate = Math.max(0, Number(s.serviceChargeRate) || 0);
      const deliveryCharge = orderType === 'delivery' ? roundMoney(Math.max(0, Number(s.deliveryCharge) || 0)) : 0;
      const tax = roundMoney(subtotal * (taxRate / 100));
      const serviceCharge = roundMoney(subtotal * (serviceRate / 100));
      const grandTotal = roundMoney(subtotal + tax + serviceCharge + deliveryCharge);
      return {
        subtotal: subtotal,
        tax: tax,
        taxRate: taxRate,
        serviceCharge: serviceCharge,
        serviceRate: serviceRate,
        deliveryCharge: deliveryCharge,
        grandTotal: grandTotal
      };
    }
  };

  global.SLQR_CART = cartApi;
})(window);
