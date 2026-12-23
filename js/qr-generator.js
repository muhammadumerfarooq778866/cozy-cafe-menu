/**
 * Smart Link & QR Menu Generator — QR Code Studio & Printable Table Cards
 * Brand: A Biz Code Lab
 * File: js/qr-generator.js
 *
 * Supports:
 * - Standalone arbitrary URL QR generator (PNG + SVG export, colors, ECC, logo, title, instructions)
 * - Table-specific QR codes with full CRUD & batch printable sheets
 * - Print layouts: 1, 2, 4, 6 per page, and folded Table Tent
 */

(function (global) {
  'use strict';

  const U = SLQR_UTILS;

  const DEFAULTS = {
    url: '',
    size: 260,
    fgColor: '#0f172a',
    bgColor: '#ffffff',
    eccLevel: 'M',
    title: 'Scan to View Menu',
    instructions: 'Open your phone camera and point it at the QR code to browse & order.',
    businessName: '',
    cardStyle: 'branded',
    printLayout: '4',
    logoDataUrl: ''
  };

  function loadLogoImage(dataUrl) {
    return new Promise(function (resolve) {
      if (!dataUrl) { resolve(null); return; }
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = dataUrl;
    });
  }

  function buildTableUrl(baseMenuUrl, tableNumber, businessId) {
    const cleanBase = String(baseMenuUrl || SLQR_CONFIG.getPublicMenuUrl()).trim();
    try {
      const u = new URL(cleanBase);
      u.searchParams.set('table', String(tableNumber));
      if (businessId) u.searchParams.set('business', businessId);
      return u.toString();
    } catch (e) {
      const sep = cleanBase.indexOf('?') === -1 ? '?' : '&';
      return cleanBase + sep + 'table=' + encodeURIComponent(String(tableNumber));
    }
  }

  /**
   * Builds a high-DPI PNG data URL containing the branded card (business name,
   * title, QR code with optional logo, instructions) for single-click download.
   */
  async function exportBrandedCardPng(opts) {
    const logoImg = await loadLogoImage(opts.logoDataUrl);
    const qrCanvas = document.createElement('canvas');
    SLQR_QRCODE.renderToCanvas(qrCanvas, opts.url, {
      size: Math.max(360, Number(opts.size) || 360),
      fgColor: opts.fgColor || '#0f172a',
      bgColor: opts.bgColor || '#ffffff',
      eccLevel: logoImg ? 'H' : (opts.eccLevel || 'M'),
      logoImage: logoImg
    });

    if (opts.cardStyle === 'plain') {
      return qrCanvas.toDataURL('image/png');
    }

    const card = document.createElement('canvas');
    const W = 600, H = 760;
    card.width = W;
    card.height = H;
    const ctx = card.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = opts.fgColor || '#0f766e';
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, W - 40, H - 40);

    ctx.textAlign = 'center';
    let y = 88;
    if (opts.businessName) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 30px Arial, sans-serif';
      ctx.fillText(String(opts.businessName).slice(0, 32), W / 2, y);
      y += 42;
    }
    if (opts.title) {
      ctx.fillStyle = '#0f766e';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.fillText(String(opts.title).slice(0, 36), W / 2, y);
      y += 28;
    }

    const drawSize = 380;
    ctx.drawImage(qrCanvas, (W - drawSize) / 2, y + 10, drawSize, drawSize);
    y += drawSize + 52;

    if (opts.instructions) {
      ctx.fillStyle = '#475569';
      ctx.font = '18px Arial, sans-serif';
      const words = String(opts.instructions).split(' ');
      let line = '';
      words.forEach(function (w) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > 480) {
          ctx.fillText(line, W / 2, y);
          line = w;
          y += 26;
        } else {
          line = test;
        }
      });
      if (line) ctx.fillText(line, W / 2, y);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px monospace';
    ctx.fillText(String(opts.url).slice(0, 62), W / 2, H - 44);
    return card.toDataURL('image/png');
  }

  /**
   * Triggers clean browser printing for 1 or many QR cards using css/print.css.
   */
  async function printQrCards(cards, layout, opts) {
    let area = document.getElementById('printArea');
    if (!area) {
      area = document.createElement('div');
      area.id = 'printArea';
      document.body.appendChild(area);
    }
    const logoImg = await loadLogoImage(opts.logoDataUrl);

    const makeCardHtml = function (item) {
      const c = document.createElement('canvas');
      SLQR_QRCODE.renderToCanvas(c, item.url, {
        size: 320,
        fgColor: opts.fgColor || '#0f172a',
        bgColor: opts.bgColor || '#ffffff',
        eccLevel: logoImg ? 'H' : (opts.eccLevel || 'M'),
        logoImage: logoImg
      });
      const dataUrl = c.toDataURL('image/png');
      const styleClass = opts.cardStyle === 'plain' ? '' : 'style-branded';
      return '<div class="print-qr-card ' + styleClass + '">' +
        (opts.cardStyle !== 'plain' && item.businessName ? '<div class="print-qr-brand">' + U.escapeHtml(item.businessName) + '</div>' : '') +
        (item.title ? '<div class="print-qr-title">' + U.escapeHtml(item.title) + '</div>' : '') +
        '<img src="' + dataUrl + '" alt="QR Code" style="width:62mm;height:62mm;" />' +
        (opts.cardStyle !== 'plain' && item.instructions ? '<div class="print-qr-instructions">' + U.escapeHtml(item.instructions) + '</div>' : '') +
        (opts.cardStyle !== 'plain' ? '<div class="print-qr-url">' + U.escapeHtml(item.url) + '</div>' : '') +
      '</div>';
    };

    if (layout === 'tent') {
      area.innerHTML = cards.map(function (item) {
        const inner = makeCardHtml(item);
        return '<div class="print-tent-page">' +
          '<div class="print-tent-half flipped">' + inner + '</div>' +
          '<div class="print-tent-fold">— FOLD HERE —</div>' +
          '<div class="print-tent-half">' + inner + '</div>' +
        '</div>';
      }).join('');
    } else {
      const layoutCls = ['1', '2', '4', '6'].includes(String(layout)) ? String(layout) : '4';
      area.innerHTML = '<div class="print-sheet layout-' + layoutCls + '">' + cards.map(makeCardHtml).join('') + '</div>';
    }

    document.body.classList.add('is-printing-qr');
    setTimeout(function () {
      window.print();
      setTimeout(function () { document.body.classList.remove('is-printing-qr'); }, 300);
    }, 150);
  }

  global.SLQR_QR_STUDIO = {
    DEFAULTS: DEFAULTS,
    loadLogoImage: loadLogoImage,
    buildTableUrl: buildTableUrl,
    exportBrandedCardPng: exportBrandedCardPng,
    printQrCards: printQrCards
  };
})(window);
