/**
 * Smart Link & QR Menu Generator — Checkout, Confirmation & Order Status Lookup
 * Brand: A Biz Code Lab
 * File: js/checkout.js
 */

(function (global) {
  'use strict';

  const U = SLQR_UTILS;
  const L = SLQR_LANG;
  const C = SLQR_CURRENCY;

  function paymentLabel(lang, method) {
    const map = {
      cash: 'cash',
      pay_at_counter: 'payAtCounter',
      pay_on_delivery: 'payOnDelivery',
      bank_transfer: 'bankTransfer'
    };
    return L.t(lang, map[method] || 'cash', method);
  }

  function orderTypeLabel(lang, type) {
    const map = { dine_in: 'dineIn', takeaway: 'takeaway', delivery: 'delivery' };
    return L.t(lang, map[type] || 'dineIn', type);
  }

  function openCheckoutModal(opts) {
    const settings = opts.settings || {};
    const lang = opts.lang || 'en';
    const onOrderPlaced = opts.onOrderPlaced;

    const enabledTypes = [];
    if (settings.enableDineIn !== false) enabledTypes.push('dine_in');
    if (settings.enableTakeaway !== false) enabledTypes.push('takeaway');
    if (settings.enableDelivery !== false) enabledTypes.push('delivery');
    if (!enabledTypes.length) enabledTypes.push('dine_in');

    const tableFromUrl = SLQR_CONFIG.TABLE_PARAM || '';
    let selectedType = tableFromUrl && enabledTypes.includes('dine_in') ? 'dine_in' : enabledTypes[0];
    const allowedPayments = Array.isArray(settings.paymentMethods) && settings.paymentMethods.length
      ? settings.paymentMethods
      : ['cash', 'pay_at_counter', 'pay_on_delivery', 'bank_transfer'];
    let selectedPayment = allowedPayments[0];
    const idempotencyKey = U.uid('idem');
    let submitting = false;

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    function close() {
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    }

    function renderForm() {
      const cart = SLQR_CART.get();
      const totals = SLQR_CART.calculateTotals(settings, selectedType);
      const minOrder = Number(settings.minimumOrderAmount) || 0;
      const belowMin = minOrder > 0 && totals.subtotal < minOrder;

      const typeBtns = enabledTypes.map(function (type) {
        const icon = type === 'dine_in' ? 'utensils' : (type === 'takeaway' ? 'shopping-bag' : 'truck');
        return '<button type="button" class="order-type-btn ' + (selectedType === type ? 'active' : '') + '" data-otype="' + type + '">' +
          SLQR_ICONS.svg(icon) + '<span>' + U.escapeHtml(orderTypeLabel(lang, type)) + '</span></button>';
      }).join('');

      const paymentOpts = allowedPayments.map(function (m) {
        return '<option value="' + U.escapeAttr(m) + '"' + (selectedPayment === m ? ' selected' : '') + '>' +
          U.escapeHtml(paymentLabel(lang, m)) + '</option>';
      }).join('');

      const bankBox = selectedPayment === 'bank_transfer' && settings.bankTransferInstructions
        ? '<div class="alert alert-info form-span-full">' + SLQR_ICONS.svg('info') +
          '<div style="white-space:pre-line;font-size:0.82rem;">' + U.escapeHtml(settings.bankTransferInstructions) + '</div></div>'
        : '';

      const itemsSummary = cart.items.map(function (it) {
        return '<div class="totals-row"><span>' + it.quantity + '× ' + U.escapeHtml(it.productName) +
          (it.variantName ? ' (' + U.escapeHtml(it.variantName) + ')' : '') + '</span>' +
          '<span class="tabular font-semibold">' + U.escapeHtml(C.format(it.unitPrice * it.quantity, settings)) + '</span></div>';
      }).join('');

      backdrop.innerHTML =
        '<div class="modal modal-lg">' +
          '<div class="modal-header">' +
            '<h3>' + U.escapeHtml(L.t(lang, 'checkout')) + '</h3>' +
            '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-close aria-label="Close">' + SLQR_ICONS.svg('x') + '</button>' +
          '</div>' +
          '<form class="modal-body flex-col gap-4" id="checkoutForm" novalidate>' +
            (belowMin ? '<div class="alert alert-warning">' + SLQR_ICONS.svg('alert-triangle') +
              '<span>' + U.escapeHtml(L.t(lang, 'minOrderNotice')) + ': ' + U.escapeHtml(C.format(minOrder, settings)) + '</span></div>' : '') +

            '<div class="form-group">' +
              '<label class="form-label">' + U.escapeHtml(L.t(lang, 'orderType')) + '</label>' +
              '<div class="order-type-grid">' + typeBtns + '</div>' +
            '</div>' +

            '<div class="form-grid">' +
              '<div class="form-group">' +
                '<label class="form-label" for="coName">' + U.escapeHtml(L.t(lang, 'customerName')) + ' <span class="req">*</span></label>' +
                '<input id="coName" class="input" type="text" required autocomplete="name" />' +
                '<span class="form-error hidden" data-err="customerName"></span>' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label" for="coPhone">' + U.escapeHtml(L.t(lang, 'phoneNumber')) + ' <span class="req">*</span></label>' +
                '<input id="coPhone" class="input" type="tel" required autocomplete="tel" />' +
                '<span class="form-error hidden" data-err="customerPhone"></span>' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label" for="coEmail">' + U.escapeHtml(L.t(lang, 'emailOptional')) + '</label>' +
                '<input id="coEmail" class="input" type="email" autocomplete="email" />' +
                '<span class="form-error hidden" data-err="customerEmail"></span>' +
              '</div>' +
              (selectedType === 'dine_in' ?
                '<div class="form-group">' +
                  '<label class="form-label" for="coTable">' + U.escapeHtml(L.t(lang, 'tableNumber')) + '</label>' +
                  '<input id="coTable" class="input" type="text" value="' + U.escapeAttr(tableFromUrl) + '" placeholder="e.g. 1" />' +
                  '<span class="form-error hidden" data-err="tableNumber"></span>' +
                '</div>' : '') +
              (selectedType === 'delivery' ?
                '<div class="form-group form-span-full">' +
                  '<label class="form-label" for="coAddress">' + U.escapeHtml(L.t(lang, 'deliveryAddress')) + ' <span class="req">*</span></label>' +
                  '<textarea id="coAddress" class="textarea" rows="2" required></textarea>' +
                  '<span class="form-error hidden" data-err="deliveryAddress"></span>' +
                '</div>' : '') +
              '<div class="form-group">' +
                '<label class="form-label" for="coPayment">' + U.escapeHtml(L.t(lang, 'paymentMethod')) + '</label>' +
                '<select id="coPayment" class="select">' + paymentOpts + '</select>' +
              '</div>' +
              bankBox +
              '<div class="form-group form-span-full">' +
                '<label class="form-label" for="coNotes">' + U.escapeHtml(L.t(lang, 'generalNotes')) + '</label>' +
                '<textarea id="coNotes" class="textarea" rows="2">' + U.escapeHtml(cart.generalNotes || '') + '</textarea>' +
              '</div>' +
              // Hidden honeypot anti-spam field
              '<div class="sr-only" aria-hidden="true"><label>Website<input id="coWebsite" type="text" tabindex="-1" autocomplete="off" /></label></div>' +
            '</div>' +

            '<div class="card" style="background:var(--surface-subtle);">' +
              '<div class="card-body">' +
                '<h4 class="text-sm font-bold mb-3">' + U.escapeHtml(L.t(lang, 'reviewOrder')) + '</h4>' +
                '<div class="totals-list">' +
                  itemsSummary +
                  '<div style="border-top:1px solid var(--border);margin:6px 0;"></div>' +
                  '<div class="totals-row"><span>' + U.escapeHtml(L.t(lang, 'subtotal')) + '</span><span class="tabular">' + U.escapeHtml(C.format(totals.subtotal, settings)) + '</span></div>' +
                  (totals.tax > 0 ? '<div class="totals-row"><span>' + U.escapeHtml(L.t(lang, 'tax')) + ' (' + totals.taxRate + '%)</span><span class="tabular">' + U.escapeHtml(C.format(totals.tax, settings)) + '</span></div>' : '') +
                  (totals.serviceCharge > 0 ? '<div class="totals-row"><span>' + U.escapeHtml(L.t(lang, 'serviceCharge')) + ' (' + totals.serviceRate + '%)</span><span class="tabular">' + U.escapeHtml(C.format(totals.serviceCharge, settings)) + '</span></div>' : '') +
                  (totals.deliveryCharge > 0 ? '<div class="totals-row"><span>' + U.escapeHtml(L.t(lang, 'deliveryCharge')) + '</span><span class="tabular">' + U.escapeHtml(C.format(totals.deliveryCharge, settings)) + '</span></div>' : '') +
                  '<div class="totals-row grand"><span>' + U.escapeHtml(L.t(lang, 'total')) + '</span><span class="tabular">' + U.escapeHtml(C.format(totals.grandTotal, settings)) + '</span></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div id="checkoutGlobalError" class="alert alert-danger hidden"></div>' +
          '</form>' +
          '<div class="modal-footer">' +
            '<button type="button" class="btn btn-secondary" data-close>' + U.escapeHtml(L.t(lang, 'close')) + '</button>' +
            '<button type="submit" form="checkoutForm" class="btn btn-primary btn-lg" id="placeOrderBtn"' + (belowMin ? ' disabled' : '') + '>' +
              SLQR_ICONS.svg('check-circle') + '<span>' + U.escapeHtml(L.t(lang, 'placeOrder')) + '</span>' +
            '</button>' +
          '</div>' +
        '</div>';

      // Preserve typed values across type/payment re-renders
      const saveDraft = function () {
        return {
          name: (backdrop.querySelector('#coName') || {}).value || '',
          phone: (backdrop.querySelector('#coPhone') || {}).value || '',
          email: (backdrop.querySelector('#coEmail') || {}).value || '',
          table: (backdrop.querySelector('#coTable') || {}).value || tableFromUrl,
          address: (backdrop.querySelector('#coAddress') || {}).value || '',
          notes: (backdrop.querySelector('#coNotes') || {}).value || ''
        };
      };
      const restoreDraft = function (d) {
        if (!d) return;
        const set = function (sel, val) { const el = backdrop.querySelector(sel); if (el && val) el.value = val; };
        set('#coName', d.name); set('#coPhone', d.phone); set('#coEmail', d.email);
        set('#coTable', d.table); set('#coAddress', d.address); set('#coNotes', d.notes);
      };

      backdrop.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
      backdrop.querySelectorAll('[data-otype]').forEach(function (b) {
        b.addEventListener('click', function () {
          const d = saveDraft();
          selectedType = b.getAttribute('data-otype');
          renderForm();
          restoreDraft(d);
        });
      });
      backdrop.querySelector('#coPayment').addEventListener('change', function (e) {
        const d = saveDraft();
        selectedPayment = e.target.value;
        renderForm();
        restoreDraft(d);
      });

      backdrop.querySelector('#checkoutForm').addEventListener('submit', async function (e) {
        e.preventDefault();
        if (submitting || belowMin) return;

        const payload = {
          customerName: (backdrop.querySelector('#coName').value || '').trim(),
          customerPhone: (backdrop.querySelector('#coPhone').value || '').trim(),
          customerEmail: (backdrop.querySelector('#coEmail').value || '').trim(),
          orderType: selectedType,
          tableNumber: backdrop.querySelector('#coTable') ? backdrop.querySelector('#coTable').value.trim() : '',
          deliveryAddress: backdrop.querySelector('#coAddress') ? backdrop.querySelector('#coAddress').value.trim() : '',
          paymentMethod: selectedPayment,
          customerNotes: backdrop.querySelector('#coNotes').value.trim(),
          website: backdrop.querySelector('#coWebsite').value,
          idempotencyKey: idempotencyKey,
          items: SLQR_CART.get().items.map(function (it) {
            return { productId: it.productId, variantId: it.variantId, quantity: it.quantity, itemNotes: it.itemNotes };
          })
        };

        // Clear errors
        backdrop.querySelectorAll('.form-error').forEach(function (el) { el.classList.add('hidden'); el.textContent = ''; });
        backdrop.querySelectorAll('.invalid').forEach(function (el) { el.classList.remove('invalid'); });
        const globalErr = backdrop.querySelector('#checkoutGlobalError');
        globalErr.classList.add('hidden');

        const check = SLQR_VALIDATE.validateOrderForm(payload, settings);
        if (!check.valid) {
          Object.keys(check.errors).forEach(function (k) {
            const errEl = backdrop.querySelector('[data-err="' + k + '"]');
            if (errEl) { errEl.textContent = check.errors[k]; errEl.classList.remove('hidden'); }
          });
          return;
        }

        submitting = true;
        const btn = backdrop.querySelector('#placeOrderBtn');
        btn.disabled = true;
        btn.innerHTML = '<div class="spinner" style="width:16px;height:16px;border-color:rgba(255,255,255,0.3);border-top-color:#fff;"></div><span>' + U.escapeHtml(L.t(lang, 'submittingOrder')) + '</span>';

        try {
          const confirmed = await SLQR_API.createOrder(payload);
          SLQR_CART.clear();
          if (typeof onOrderPlaced === 'function') onOrderPlaced(confirmed);
          renderConfirmation(confirmed);
        } catch (err) {
          globalErr.innerHTML = SLQR_ICONS.svg('alert-circle') + '<span>' + U.escapeHtml(err.message || 'Could not submit order. Please try again.') + '</span>';
          globalErr.classList.remove('hidden');
          btn.disabled = false;
          btn.innerHTML = SLQR_ICONS.svg('check-circle') + '<span>' + U.escapeHtml(L.t(lang, 'placeOrder')) + '</span>';
        } finally {
          submitting = false;
        }
      });
    }

    function renderConfirmation(order) {
      const waLink = settings.whatsapp
        ? U.safeWhatsAppLink(settings.whatsapp, 'Hello! I just placed order ' + order.orderReference + ' (' + C.format(order.grandTotal, settings) + ').')
        : '';

      backdrop.innerHTML =
        '<div class="modal modal-sm">' +
          '<div class="modal-body" style="text-align:center;padding:30px 24px;">' +
            '<div style="width:60px;height:60px;border-radius:50%;background:var(--success-soft);color:var(--success);display:flex;align-items:center;justify-content:center;margin:0 auto 14px;">' +
              SLQR_ICONS.svg('check-circle') +
            '</div>' +
            '<h2>' + U.escapeHtml(L.t(lang, 'orderConfirmed')) + '</h2>' +
            '<p class="text-sm text-muted mt-2">' + U.escapeHtml(L.t(lang, 'orderConfirmedDesc')) + '</p>' +
            '<div class="card mt-4" style="background:var(--surface-subtle);">' +
              '<div class="card-body">' +
                '<div class="text-xs text-muted font-semibold">' + U.escapeHtml(L.t(lang, 'orderReference')) + '</div>' +
                '<div style="font-size:1.35rem;font-weight:800;font-family:var(--font-mono);margin:4px 0;">' + U.escapeHtml(order.orderReference) + '</div>' +
                '<div class="flex justify-center gap-2 mt-2">' +
                  '<span class="badge badge-info">' + U.escapeHtml(orderTypeLabel(lang, order.orderType)) + '</span>' +
                  (order.tableNumber ? '<span class="badge badge-primary">' + U.escapeHtml(L.t(lang, 'tableLabel')) + ' ' + U.escapeHtml(order.tableNumber) + '</span>' : '') +
                  '<span class="badge badge-success">' + U.escapeHtml(L.statusLabel(lang, order.orderStatus)) + '</span>' +
                '</div>' +
                '<div class="totals-row grand mt-3"><span>' + U.escapeHtml(L.t(lang, 'total')) + '</span><span class="tabular">' + U.escapeHtml(C.format(order.grandTotal, settings)) + '</span></div>' +
              '</div>' +
            '</div>' +
            (selectedPayment === 'bank_transfer' && settings.bankTransferInstructions
              ? '<div class="alert alert-info mt-3" style="text-align:start;white-space:pre-line;font-size:0.8rem;">' + U.escapeHtml(settings.bankTransferInstructions) + '</div>'
              : '') +
            '<div class="flex-col gap-2 mt-4">' +
              '<button type="button" class="btn btn-secondary w-full" id="copyRefBtn">' + SLQR_ICONS.svg('copy') + '<span>Copy ' + U.escapeHtml(order.orderReference) + '</span></button>' +
              (waLink ? '<a class="btn btn-soft w-full" href="' + U.escapeAttr(waLink) + '" target="_blank" rel="noopener">' + SLQR_ICONS.svg('message-circle') + '<span>' + U.escapeHtml(L.t(lang, 'whatsappContact')) + '</span></a>' : '') +
              '<button type="button" class="btn btn-primary w-full" data-close>' + U.escapeHtml(L.t(lang, 'backToMenu')) + '</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      backdrop.querySelector('[data-close]').addEventListener('click', close);
      backdrop.querySelector('#copyRefBtn').addEventListener('click', function () {
        U.copyToClipboard(order.orderReference).then(function () { U.toast('Order reference copied!', 'success'); });
      });
    }

    backdrop.addEventListener('click', function (e) { if (e.target === backdrop && !submitting) close(); });
    renderForm();
    document.body.appendChild(backdrop);
  }

  function openOrderLookupModal(settings, lang) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    const close = function () { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); };

    backdrop.innerHTML =
      '<div class="modal modal-sm">' +
        '<div class="modal-header">' +
          '<h3>' + U.escapeHtml(L.t(lang, 'checkStatus')) + '</h3>' +
          '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-close aria-label="Close">' + SLQR_ICONS.svg('x') + '</button>' +
        '</div>' +
        '<div class="modal-body flex-col gap-3">' +
          '<form id="lookupForm" class="flex gap-2">' +
            '<input id="lookupRefInput" class="input" type="text" placeholder="' + U.escapeAttr(L.t(lang, 'enterReference')) + '" required />' +
            '<button type="submit" class="btn btn-primary">' + U.escapeHtml(L.t(lang, 'lookup')) + '</button>' +
          '</form>' +
          '<div id="lookupResult"></div>' +
        '</div>' +
      '</div>';

    backdrop.querySelector('[data-close]').addEventListener('click', close);
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });

    backdrop.querySelector('#lookupForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      const ref = backdrop.querySelector('#lookupRefInput').value.trim().toUpperCase();
      const out = backdrop.querySelector('#lookupResult');
      out.innerHTML = '<div class="loading-overlay"><div class="spinner"></div></div>';
      try {
        const order = await SLQR_API.lookupOrder(ref);
        const steps = ['new', 'confirmed', 'preparing', 'ready', 'completed'];
        const currentIdx = steps.indexOf(order.orderStatus);
        const stepsHtml = order.orderStatus === 'cancelled'
          ? '<div class="alert alert-danger mt-2">' + U.escapeHtml(L.statusLabel(lang, 'cancelled')) + '</div>'
          : '<div class="status-steps">' + steps.map(function (st, i) {
              const cls = i < currentIdx ? 'done' : (i === currentIdx ? 'current' : '');
              return '<div class="status-step ' + cls + '"><div class="dot"></div><span>' + U.escapeHtml(L.statusLabel(lang, st)) + '</span></div>';
            }).join('') + '</div>';

        const itemsHtml = (order.items || []).map(function (it) {
          return '<div class="totals-row"><span>' + it.quantity + '× ' + U.escapeHtml(it.productName) +
            (it.variantName ? ' (' + U.escapeHtml(it.variantName) + ')' : '') + '</span>' +
            '<span class="tabular">' + U.escapeHtml(C.format(it.lineTotal, settings)) + '</span></div>';
        }).join('');

        out.innerHTML =
          '<div class="card mt-2"><div class="card-body">' +
            '<div class="flex justify-between items-center">' +
              '<strong style="font-family:var(--font-mono);">' + U.escapeHtml(order.orderReference) + '</strong>' +
              '<span class="badge badge-primary">' + U.escapeHtml(L.statusLabel(lang, order.orderStatus)) + '</span>' +
            '</div>' +
            stepsHtml +
            '<div class="totals-list mt-2">' + itemsHtml +
              '<div class="totals-row grand"><span>' + U.escapeHtml(L.t(lang, 'total')) + '</span><span class="tabular">' + U.escapeHtml(C.format(order.grandTotal, settings)) + '</span></div>' +
            '</div>' +
            '<div class="text-xs text-muted">' + U.escapeHtml(U.formatDateTime(order.updatedAt)) + '</div>' +
          '</div></div>';
      } catch (err) {
        out.innerHTML = '<div class="alert alert-danger mt-2">' + SLQR_ICONS.svg('alert-circle') + '<span>' + U.escapeHtml(err.message) + '</span></div>';
      }
    });

    document.body.appendChild(backdrop);
    backdrop.querySelector('#lookupRefInput').focus();
  }

  global.SLQR_CHECKOUT = {
    openCheckoutModal: openCheckoutModal,
    openOrderLookupModal: openOrderLookupModal,
    paymentLabel: paymentLabel,
    orderTypeLabel: orderTypeLabel
  };
})(window);
