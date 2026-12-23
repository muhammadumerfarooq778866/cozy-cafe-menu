/**
 * Smart Link & QR Menu Generator — Admin Order Management Module
 * Brand: A Biz Code Lab
 * File: js/orders.js
 */

(function (global) {
  'use strict';

  const U = SLQR_UTILS;
  const C = SLQR_CURRENCY;

  const STATUSES = ['new', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'];

  function statusBadgeClass(status) {
    const map = {
      new: 'badge-info',
      confirmed: 'badge-primary',
      preparing: 'badge-warning',
      ready: 'badge-success',
      completed: 'badge-dark',
      cancelled: 'badge-danger'
    };
    return map[status] || 'badge-neutral';
  }

  function orderTypeText(t) {
    const map = { dine_in: 'Dine-in', takeaway: 'Takeaway', delivery: 'Delivery' };
    return map[t] || t;
  }

  function printReceipt(order, settings) {
    let area = document.getElementById('printArea');
    if (!area) {
      area = document.createElement('div');
      area.id = 'printArea';
      document.body.appendChild(area);
    }

    const itemsRows = (order.items || []).map(function (it) {
      return '<div class="print-receipt-row"><span>' + it.quantity + 'x ' + U.escapeHtml(it.productName) +
        (it.variantName ? ' (' + U.escapeHtml(it.variantName) + ')' : '') + '</span>' +
        '<span>' + U.escapeHtml(C.format(it.lineTotal, settings)) + '</span></div>' +
        (it.itemNotes ? '<div style="font-size:10px;padding-left:10px;">Note: ' + U.escapeHtml(it.itemNotes) + '</div>' : '');
    }).join('');

    area.innerHTML =
      '<div class="print-receipt">' +
        '<h2>' + U.escapeHtml(settings.businessName || 'Receipt') + '</h2>' +
        (settings.address ? '<div style="text-align:center;font-size:11px;">' + U.escapeHtml(settings.address) + '</div>' : '') +
        (settings.phone ? '<div style="text-align:center;font-size:11px;">' + U.escapeHtml(settings.phone) + '</div>' : '') +
        '<hr/>' +
        '<div class="print-receipt-row"><strong>Ref:</strong><span>' + U.escapeHtml(order.orderReference) + '</span></div>' +
        '<div class="print-receipt-row"><strong>Date:</strong><span>' + U.escapeHtml(U.formatDateTime(order.createdAt)) + '</span></div>' +
        '<div class="print-receipt-row"><strong>Type:</strong><span>' + U.escapeHtml(orderTypeText(order.orderType)) + (order.tableNumber ? ' (Table ' + U.escapeHtml(order.tableNumber) + ')' : '') + '</span></div>' +
        '<div class="print-receipt-row"><strong>Customer:</strong><span>' + U.escapeHtml(order.customerName) + '</span></div>' +
        '<div class="print-receipt-row"><strong>Phone:</strong><span>' + U.escapeHtml(order.customerPhone) + '</span></div>' +
        (order.deliveryAddress ? '<div><strong>Addr:</strong> ' + U.escapeHtml(order.deliveryAddress) + '</div>' : '') +
        '<hr/>' +
        itemsRows +
        '<hr/>' +
        '<div class="print-receipt-row"><span>Subtotal</span><span>' + U.escapeHtml(C.format(order.subtotal, settings)) + '</span></div>' +
        (Number(order.tax) > 0 ? '<div class="print-receipt-row"><span>Tax</span><span>' + U.escapeHtml(C.format(order.tax, settings)) + '</span></div>' : '') +
        (Number(order.serviceCharge) > 0 ? '<div class="print-receipt-row"><span>Service</span><span>' + U.escapeHtml(C.format(order.serviceCharge, settings)) + '</span></div>' : '') +
        (Number(order.deliveryCharge) > 0 ? '<div class="print-receipt-row"><span>Delivery</span><span>' + U.escapeHtml(C.format(order.deliveryCharge, settings)) + '</span></div>' : '') +
        '<div class="print-receipt-row" style="font-weight:bold;font-size:14px;margin-top:4px;"><span>TOTAL</span><span>' + U.escapeHtml(C.format(order.grandTotal, settings)) + '</span></div>' +
        '<hr/>' +
        '<div class="print-receipt-row"><span>Payment:</span><span>' + U.escapeHtml(order.paymentMethod) + '</span></div>' +
        (order.customerNotes ? '<div style="margin-top:6px;"><strong>Notes:</strong> ' + U.escapeHtml(order.customerNotes) + '</div>' : '') +
        '<div style="text-align:center;margin-top:12px;font-size:11px;">Thank you for your order!</div>' +
      '</div>';

    document.body.classList.add('is-printing-receipt');
    setTimeout(function () {
      window.print();
      setTimeout(function () { document.body.classList.remove('is-printing-receipt'); }, 300);
    }, 120);
  }

  function exportCsv(orders) {
    const headers = [
      'orderReference', 'createdAt', 'orderStatus', 'orderType', 'tableNumber',
      'customerName', 'customerPhone', 'customerEmail', 'deliveryAddress',
      'subtotal', 'tax', 'serviceCharge', 'deliveryCharge', 'grandTotal',
      'currency', 'paymentMethod', 'customerNotes', 'internalNotes', 'itemsSummary'
    ];
    const rows = orders.map(function (o) {
      return Object.assign({}, o, {
        itemsSummary: (o.items || []).map(function (i) {
          return i.quantity + 'x ' + i.productName + (i.variantName ? ' (' + i.variantName + ')' : '');
        }).join('; ')
      });
    });
    const csv = U.toCsv(headers, rows);
    U.downloadFile(csv, 'orders-export-' + U.formatDateOnly(new Date().toISOString()) + '.csv', 'text/csv;charset=utf-8');
  }

  function openOrderDetailModal(order, settings, onUpdate) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const close = function () { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); };

    const itemsRows = (order.items || []).map(function (i) {
      return '<tr>' +
        '<td><strong>' + U.escapeHtml(i.productName) + '</strong>' +
          (i.variantName ? '<div class="text-xs text-muted">' + U.escapeHtml(i.variantName) + '</div>' : '') +
          (i.itemNotes ? '<div class="text-xs text-secondary">Note: ' + U.escapeHtml(i.itemNotes) + '</div>' : '') +
        '</td>' +
        '<td class="tabular">' + i.quantity + '</td>' +
        '<td class="tabular">' + U.escapeHtml(C.format(i.unitPrice, settings)) + '</td>' +
        '<td class="tabular font-semibold">' + U.escapeHtml(C.format(i.lineTotal, settings)) + '</td>' +
      '</tr>';
    }).join('');

    const statusOptions = STATUSES.map(function (st) {
      return '<option value="' + st + '"' + (order.orderStatus === st ? ' selected' : '') + '>' + st.toUpperCase() + '</option>';
    }).join('');

    backdrop.innerHTML =
      '<div class="modal modal-lg">' +
        '<div class="modal-header">' +
          '<div><h3>Order ' + U.escapeHtml(order.orderReference) + '</h3><span class="text-xs text-muted">' + U.escapeHtml(U.formatDateTime(order.createdAt)) + '</span></div>' +
          '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-close>' + SLQR_ICONS.svg('x') + '</button>' +
        '</div>' +
        '<div class="modal-body flex-col gap-4">' +
          '<div class="form-grid">' +
            '<div class="card"><div class="card-body">' +
              '<div class="text-xs text-muted font-bold mb-2">CUSTOMER DETAILS</div>' +
              '<div class="font-bold">' + U.escapeHtml(order.customerName) + '</div>' +
              '<div class="text-sm text-secondary">' + U.escapeHtml(order.customerPhone) + '</div>' +
              (order.customerEmail ? '<div class="text-sm text-secondary">' + U.escapeHtml(order.customerEmail) + '</div>' : '') +
              (order.deliveryAddress ? '<div class="text-sm mt-2"><strong>Address:</strong> ' + U.escapeHtml(order.deliveryAddress) + '</div>' : '') +
            '</div></div>' +
            '<div class="card"><div class="card-body">' +
              '<div class="text-xs text-muted font-bold mb-2">ORDER INFO</div>' +
              '<div class="flex gap-2 flex-wrap mb-2">' +
                '<span class="badge badge-neutral">' + U.escapeHtml(orderTypeText(order.orderType)) + '</span>' +
                (order.tableNumber ? '<span class="badge badge-primary">Table ' + U.escapeHtml(order.tableNumber) + '</span>' : '') +
                '<span class="badge badge-info">' + U.escapeHtml(order.paymentMethod) + '</span>' +
              '</div>' +
              (order.customerNotes ? '<div class="text-sm"><strong>Customer Note:</strong> ' + U.escapeHtml(order.customerNotes) + '</div>' : '<div class="text-xs text-muted">No customer notes.</div>') +
            '</div></div>' +
          '</div>' +

          '<div class="card"><div class="table-wrap"><table class="data-table">' +
            '<thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead>' +
            '<tbody>' + itemsRows + '</tbody>' +
          '</table></div></div>' +

          '<div class="totals-list" style="max-width:300px;margin-inline-start:auto;width:100%;">' +
            '<div class="totals-row"><span>Subtotal</span><span class="tabular">' + U.escapeHtml(C.format(order.subtotal, settings)) + '</span></div>' +
            (Number(order.tax) > 0 ? '<div class="totals-row"><span>Tax</span><span class="tabular">' + U.escapeHtml(C.format(order.tax, settings)) + '</span></div>' : '') +
            (Number(order.serviceCharge) > 0 ? '<div class="totals-row"><span>Service Charge</span><span class="tabular">' + U.escapeHtml(C.format(order.serviceCharge, settings)) + '</span></div>' : '') +
            (Number(order.deliveryCharge) > 0 ? '<div class="totals-row"><span>Delivery</span><span class="tabular">' + U.escapeHtml(C.format(order.deliveryCharge, settings)) + '</span></div>' : '') +
            '<div class="totals-row grand"><span>Grand Total</span><span class="tabular">' + U.escapeHtml(C.format(order.grandTotal, settings)) + '</span></div>' +
          '</div>' +

          '<div class="form-grid">' +
            '<div class="form-group"><label class="form-label" for="ordStatusSel">Update Status</label>' +
              '<select id="ordStatusSel" class="select">' + statusOptions + '</select></div>' +
            '<div class="form-group"><label class="form-label" for="ordInternalNotes">Internal Staff Notes</label>' +
              '<input id="ordInternalNotes" class="input" value="' + U.escapeAttr(order.internalNotes || '') + '" placeholder="Kitchen note, prep status..." /></div>' +
          '</div>' +
        '</div>' +
        '<div class="modal-footer">' +
          '<button type="button" class="btn btn-secondary" id="printReceiptBtn">' + SLQR_ICONS.svg('printer') + '<span>Print Receipt</span></button>' +
          '<button type="button" class="btn btn-danger-soft" id="cancelOrdBtn">Cancel Order</button>' +
          '<button type="button" class="btn btn-primary" id="saveOrdBtn">Save Changes</button>' +
        '</div>' +
      '</div>';

    backdrop.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });
    backdrop.querySelector('#printReceiptBtn').addEventListener('click', function () { printReceipt(order, settings); });
    backdrop.querySelector('#cancelOrdBtn').addEventListener('click', async function () {
      const ok = await U.confirmDialog({ title: 'Cancel Order', message: 'Mark order ' + order.orderReference + ' as cancelled?', danger: true, confirmText: 'Cancel Order' });
      if (!ok) return;
      await onUpdate(order.orderId, { orderStatus: 'cancelled', internalNotes: backdrop.querySelector('#ordInternalNotes').value.trim() });
      close();
    });
    backdrop.querySelector('#saveOrdBtn').addEventListener('click', async function () {
      await onUpdate(order.orderId, {
        orderStatus: backdrop.querySelector('#ordStatusSel').value,
        internalNotes: backdrop.querySelector('#ordInternalNotes').value.trim()
      });
      close();
    });

    document.body.appendChild(backdrop);
  }

  global.SLQR_ORDERS = {
    STATUSES: STATUSES,
    statusBadgeClass: statusBadgeClass,
    orderTypeText: orderTypeText,
    printReceipt: printReceipt,
    exportCsv: exportCsv,
    openOrderDetailModal: openOrderDetailModal
  };
})(window);
