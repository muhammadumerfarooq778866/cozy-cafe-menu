/**
 * Smart Link & QR Menu Generator — Shared Utilities
 * Brand: A Biz Code Lab
 * File: js/utils.js
 */

(function (global) {
  'use strict';

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/`/g, '&#96;');
  }

  function debounce(fn, wait) {
    let timer;
    return function () {
      const ctx = this;
      const args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, wait || 200);
    };
  }

  function uid(prefix) {
    const p = prefix || 'id';
    const r = Math.random().toString(36).slice(2, 10);
    return p + '_' + Date.now().toString(36) + '_' + r;
  }

  function formatDateTime(iso, locale) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    try {
      return d.toLocaleString(locale || undefined, {
        year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (e) {
      return d.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function formatDateOnly(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function isToday(iso) {
    if (!iso) return false;
    return formatDateOnly(iso) === formatDateOnly(new Date().toISOString());
  }

  function downloadFile(content, filename, mimeType) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 150);
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); }, 100);
  }

  function csvEscape(val) {
    const s = String(val === null || val === undefined ? '' : val);
    // Neutralize formula injection in exported CSV
    const safe = /^[=+\-@]/.test(s) ? "'" + s : s;
    if (/[",\n\r]/.test(safe)) {
      return '"' + safe.replace(/"/g, '""') + '"';
    }
    return safe;
  }

  function toCsv(headers, rows) {
    const lines = [headers.map(csvEscape).join(',')];
    rows.forEach(function (row) {
      lines.push(headers.map(function (h) { return csvEscape(row[h]); }).join(','));
    });
    return '\uFEFF' + lines.join('\r\n');
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    const src = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      const next = src[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(cell.trim());
          cell = '';
        } else if (ch === '\n' || ch === '\r') {
          if (ch === '\r' && next === '\n') i++;
          row.push(cell.trim());
          if (row.some(function (c) { return c !== ''; })) rows.push(row);
          row = [];
          cell = '';
        } else {
          cell += ch;
        }
      }
    }
    if (cell.length || row.length) {
      row.push(cell.trim());
      if (row.some(function (c) { return c !== ''; })) rows.push(row);
    }
    if (!rows.length) return [];
    const headers = rows[0];
    return rows.slice(1).map(function (r) {
      const obj = {};
      headers.forEach(function (h, idx) { obj[h.trim()] = r[idx] !== undefined ? r[idx] : ''; });
      return obj;
    });
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (e) {
        reject(e);
      }
    });
  }

  function getToastContainer() {
    let c = document.getElementById('toastContainer');
    if (!c) {
      c = document.createElement('div');
      c.id = 'toastContainer';
      c.className = 'toast-container';
      c.setAttribute('aria-live', 'polite');
      document.body.appendChild(c);
    }
    return c;
  }

  function toast(message, type) {
    const c = getToastContainer();
    const el = document.createElement('div');
    const kind = type || 'info';
    el.className = 'toast toast-' + kind;
    const iconName = kind === 'success' ? 'check-circle' : (kind === 'error' ? 'alert-circle' : (kind === 'warning' ? 'alert-triangle' : 'info'));
    el.innerHTML = (global.SLQR_ICONS ? global.SLQR_ICONS.svg(iconName) : '') + '<span>' + escapeHtml(message) + '</span>';
    c.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 200);
    }, 3400);
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      const isDanger = Boolean(opts.danger);
      backdrop.innerHTML =
        '<div class="modal modal-sm">' +
          '<div class="modal-header">' +
            '<h3>' + escapeHtml(opts.title || 'Confirm Action') + '</h3>' +
            '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-close aria-label="Close">' +
              (global.SLQR_ICONS ? global.SLQR_ICONS.svg('x') : '×') +
            '</button>' +
          '</div>' +
          '<div class="modal-body"><p class="text-sm text-secondary">' + escapeHtml(opts.message || 'Are you sure?') + '</p></div>' +
          '<div class="modal-footer">' +
            '<button type="button" class="btn btn-secondary" data-cancel>' + escapeHtml(opts.cancelText || 'Cancel') + '</button>' +
            '<button type="button" class="btn ' + (isDanger ? 'btn-danger' : 'btn-primary') + '" data-confirm>' +
              escapeHtml(opts.confirmText || 'Confirm') +
            '</button>' +
          '</div>' +
        '</div>';

      function close(result) {
        if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        resolve(result);
      }

      backdrop.querySelector('[data-close]').addEventListener('click', function () { close(false); });
      backdrop.querySelector('[data-cancel]').addEventListener('click', function () { close(false); });
      backdrop.querySelector('[data-confirm]').addEventListener('click', function () { close(true); });
      backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(false); });
      document.body.appendChild(backdrop);
      backdrop.querySelector('[data-confirm]').focus();
    });
  }

  function safeWhatsAppLink(phone, message) {
    const digits = String(phone || '').replace(/[^\d]/g, '');
    if (!digits) return '';
    return 'https://wa.me/' + digits + (message ? '?text=' + encodeURIComponent(message) : '');
  }

  function playNotificationChime() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.42);
    } catch (e) {}
  }

  global.SLQR_UTILS = {
    escapeHtml: escapeHtml,
    escapeAttr: escapeAttr,
    debounce: debounce,
    uid: uid,
    formatDateTime: formatDateTime,
    formatDateOnly: formatDateOnly,
    isToday: isToday,
    downloadFile: downloadFile,
    downloadDataUrl: downloadDataUrl,
    toCsv: toCsv,
    parseCsv: parseCsv,
    copyToClipboard: copyToClipboard,
    toast: toast,
    confirmDialog: confirmDialog,
    safeWhatsAppLink: safeWhatsAppLink,
    playNotificationChime: playNotificationChime
  };
})(window);
