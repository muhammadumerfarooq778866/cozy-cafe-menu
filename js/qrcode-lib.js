/**
 * Smart Link & QR Menu Generator — Pure JS QR Code Encoder
 * Brand: A Biz Code Lab
 * File: js/qrcode-lib.js
 *
 * Self-contained QR Code (Model 2, Byte mode) generator supporting:
 * - Automatic version selection (Versions 1–15, covering URLs up to ~400+ bytes)
 * - Error correction levels: L, M, Q, H
 * - Reed-Solomon error correction over GF(256)
 * - All 8 mask patterns with penalty scoring
 * - Canvas PNG export with custom colors, quiet zone, and optional center logo
 * - Crisp vector SVG export
 */

(function (global) {
  'use strict';

  // GF(256) tables with primitive polynomial 0x11d
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const coef = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecLen - 1] = 0;
      if (coef !== 0) {
        for (let j = 0; j < ecLen; j++) {
          res[j] ^= gfMul(gen[j + 1], coef);
        }
      }
    }
    return Array.from(res);
  }

  // EC format bits: L=1, M=0, Q=3, H=2
  const ECC_INFO = {
    L: { format: 1, index: 0 },
    M: { format: 0, index: 1 },
    Q: { format: 3, index: 2 },
    H: { format: 2, index: 3 }
  };

  // [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] for versions 1..15
  // Indexed by [version - 1][eccIndex]
  const BLOCK_TABLE = [
    [[7,1,19,0,0],[10,1,16,0,0],[13,1,13,0,0],[17,1,9,0,0]],        // V1
    [[10,1,34,0,0],[16,1,28,0,0],[22,1,22,0,0],[28,1,16,0,0]],      // V2
    [[15,1,55,0,0],[26,1,44,0,0],[18,2,17,0,0],[22,2,13,0,0]],      // V3
    [[20,1,80,0,0],[18,2,32,0,0],[26,2,24,0,0],[16,4,9,0,0]],       // V4
    [[26,1,108,0,0],[24,2,43,0,0],[18,2,15,2,16],[22,2,11,2,12]],   // V5
    [[18,2,68,0,0],[16,4,27,0,0],[24,4,19,0,0],[28,4,15,0,0]],      // V6
    [[20,2,78,0,0],[18,4,31,0,0],[18,2,14,4,15],[26,4,13,1,14]],    // V7
    [[24,2,97,0,0],[22,2,38,2,39],[22,4,18,2,19],[26,4,14,2,15]],   // V8
    [[30,2,116,0,0],[22,3,36,2,37],[20,4,16,4,17],[24,4,12,4,13]],  // V9
    [[18,2,68,2,69],[26,4,43,1,44],[24,6,19,2,20],[28,6,15,2,16]],  // V10
    [[20,4,81,0,0],[30,1,50,4,51],[28,4,22,4,23],[24,3,12,8,13]],   // V11
    [[24,2,92,2,93],[22,6,36,2,37],[26,4,20,6,21],[28,7,14,4,15]],  // V12
    [[26,4,107,0,0],[22,8,37,1,38],[24,8,20,4,21],[22,12,11,4,12]], // V13
    [[30,3,115,1,116],[24,4,40,5,41],[20,11,16,5,17],[24,11,12,5,13]], // V14
    [[22,5,87,1,88],[24,5,41,5,42],[30,5,24,7,25],[24,11,12,7,13]]  // V15
  ];

  // Alignment pattern centers for versions 1..15
  const ALIGN_POS = [
    [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
    [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
    [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70]
  ];

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
      else { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
    }
    return out;
  }

  function pickVersion(byteLen, eccKey) {
    const eccIdx = ECC_INFO[eccKey].index;
    for (let v = 1; v <= BLOCK_TABLE.length; v++) {
      const spec = BLOCK_TABLE[v - 1][eccIdx];
      const totalData = spec[1] * spec[2] + spec[3] * spec[4];
      const countBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + countBits + byteLen * 8;
      if (neededBits <= totalData * 8) return v;
    }
    throw new Error('URL/text is too long for QR code with selected error correction level.');
  }

  function encodeDataBytes(bytes, version, eccKey) {
    const spec = BLOCK_TABLE[version - 1][ECC_INFO[eccKey].index];
    const ecLen = spec[0];
    const g1Blocks = spec[1], g1Data = spec[2];
    const g2Blocks = spec[3], g2Data = spec[4];
    const totalData = g1Blocks * g1Data + g2Blocks * g2Data;

    const bits = [];
    const pushBits = function (val, len) {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Byte mode indicator = 0100
    pushBits(4, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    bytes.forEach(function (b) { pushBits(b, 8); });

    // Terminator up to 4 zeros
    const capBits = totalData * 8;
    const term = Math.min(4, capBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);

    // Byte alignment
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }

    // Pad bytes 0xEC, 0x11
    let padToggle = true;
    while (data.length < totalData) {
      data.push(padToggle ? 0xEC : 0x11);
      padToggle = !padToggle;
    }

    // Split into blocks & compute RS EC
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < g1Blocks; b++) {
      const blk = data.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsRemainder(blk, ecLen));
    }
    for (let b = 0; b < g2Blocks; b++) {
      const blk = data.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsRemainder(blk, ecLen));
    }

    // Interleave data codewords
    const finalBytes = [];
    const maxDataLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) finalBytes.push(dataBlocks[b][i]);
      }
    }
    // Interleave EC codewords
    for (let i = 0; i < ecLen; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        finalBytes.push(ecBlocks[b][i]);
      }
    }
    return finalBytes;
  }

  function makeMatrix(version) {
    const size = 17 + version * 4;
    const mat = Array.from({ length: size }, function () { return new Uint8Array(size); });
    const isFunc = Array.from({ length: size }, function () { return new Uint8Array(size); });

    const setFunc = function (r, c, dark) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      mat[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    // Finder patterns + separators
    const placeFinder = function (tr, tc) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setFunc(tr + r, tc + c, inOuter && (border || inner));
        }
      }
    };
    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    const pos = ALIGN_POS[version - 1];
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const cr = pos[i], cc = pos[j];
        if ((cr <= 8 && cc <= 8) || (cr <= 8 && cc >= size - 9) || (cr >= size - 9 && cc <= 8)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            setFunc(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }

    // Dark module & reserve format info
    setFunc(size - 8, 8, true);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, false);
      if (i < 7) setFunc(size - 1 - i, 8, false);
    }

    // Reserve version info for V7+
    if (version >= 7) {
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 3; j++) {
          setFunc(i, size - 11 + j, false);
          setFunc(size - 11 + j, i, false);
        }
      }
    }

    return { size: size, mat: mat, isFunc: isFunc };
  }

  function placeFormatBits(mat, size, eccKey, mask) {
    const data = (ECC_INFO[eccKey].format << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;

    const getBit = function (i) { return (bits >>> i) & 1; };

    for (let i = 0; i <= 5; i++) mat[8][i] = getBit(14 - i);
    mat[8][7] = getBit(8);
    mat[8][8] = getBit(7);
    mat[7][8] = getBit(6);
    for (let i = 9; i <= 14; i++) mat[14 - i][8] = getBit(14 - i);

    for (let i = 0; i <= 6; i++) mat[size - 1 - i][8] = getBit(14 - i);
    for (let i = 0; i <= 7; i++) mat[8][size - 8 + i] = getBit(7 - i);
  }

  function placeVersionBits(mat, size, version) {
    if (version < 7) return;
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = (bits >>> i) & 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      mat[b][a] = bit;
      mat[a][b] = bit;
    }
  }

  function maskBit(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function placeCodewords(mat, isFunc, size, codewords) {
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? (size - 1 - vert) : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (isFunc[r][c]) continue;
          let dark = 0;
          if (bitIdx < totalBits) {
            dark = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          mat[r][c] = dark;
        }
      }
      upward = !upward;
    }
  }

  function penaltyScore(mat, size) {
    let score = 0;
    // Rule 1: runs of 5+
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (mat[r][c] === mat[r][c - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (mat[r][c] === mat[r - 1][c]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const sum = mat[r][c] + mat[r][c + 1] + mat[r + 1][c] + mat[r + 1][c + 1];
        if (sum === 0 || sum === 4) score += 3;
      }
    }
    // Rule 4: dark ratio
    let dark = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) dark += mat[r][c];
    }
    const pct = Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5);
    score += pct * 10;
    return score;
  }

  /**
   * Encodes text into a QR boolean matrix.
   */
  function encode(text, eccLevel) {
    const eccKey = ECC_INFO[eccLevel] ? eccLevel : 'M';
    const bytes = utf8Bytes(String(text || ''));
    const version = pickVersion(bytes.length, eccKey);
    const codewords = encodeDataBytes(bytes, version, eccKey);
    const base = makeMatrix(version);
    placeCodewords(base.mat, base.isFunc, base.size, codewords);

    let bestMask = 0;
    let bestScore = Infinity;
    let bestMat = null;

    for (let mask = 0; mask < 8; mask++) {
      const m = base.mat.map(function (row) { return new Uint8Array(row); });
      for (let r = 0; r < base.size; r++) {
        for (let c = 0; c < base.size; c++) {
          if (!base.isFunc[r][c] && maskBit(mask, r, c)) {
            m[r][c] ^= 1;
          }
        }
      }
      placeFormatBits(m, base.size, eccKey, mask);
      placeVersionBits(m, base.size, version);
      const s = penaltyScore(m, base.size);
      if (s < bestScore) {
        bestScore = s;
        bestMask = mask;
        bestMat = m;
      }
    }

    return {
      version: version,
      size: base.size,
      eccLevel: eccKey,
      mask: bestMask,
      modules: bestMat
    };
  }

  function renderToCanvas(canvas, text, opts) {
    const o = Object.assign({
      size: 280,
      fgColor: '#0f172a',
      bgColor: '#ffffff',
      eccLevel: 'M',
      quietZone: 4,
      logoImage: null,
      logoScale: 0.22
    }, opts || {});

    const qr = encode(text, o.eccLevel);
    const totalMods = qr.size + o.quietZone * 2;
    const scale = Math.max(1, Math.floor(o.size / totalMods));
    const px = totalMods * scale;
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = o.bgColor;
    ctx.fillRect(0, 0, px, px);

    ctx.fillStyle = o.fgColor;
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx.fillRect((c + o.quietZone) * scale, (r + o.quietZone) * scale, scale, scale);
        }
      }
    }

    // Optional centered logo
    if (o.logoImage && o.logoImage.complete && o.logoImage.naturalWidth > 0) {
      const logoSize = Math.floor(px * o.logoScale);
      const lx = Math.floor((px - logoSize) / 2);
      const ly = Math.floor((px - logoSize) / 2);
      const pad = Math.floor(logoSize * 0.14);
      ctx.fillStyle = o.bgColor;
      ctx.fillRect(lx - pad, ly - pad, logoSize + pad * 2, logoSize + pad * 2);
      ctx.drawImage(o.logoImage, lx, ly, logoSize, logoSize);
    }

    return qr;
  }

  function renderToSVG(text, opts) {
    const o = Object.assign({
      size: 280,
      fgColor: '#0f172a',
      bgColor: '#ffffff',
      eccLevel: 'M',
      quietZone: 4
    }, opts || {});

    const qr = encode(text, o.eccLevel);
    const totalMods = qr.size + o.quietZone * 2;
    const parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + totalMods + ' ' + totalMods + '" width="' + o.size + '" height="' + o.size + '" shape-rendering="crispEdges">');
    parts.push('<rect width="100%" height="100%" fill="' + o.bgColor + '"/>');
    let d = '';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          d += 'M' + (c + o.quietZone) + ',' + (r + o.quietZone) + 'h1v1h-1z';
        }
      }
    }
    parts.push('<path d="' + d + '" fill="' + o.fgColor + '"/>');
    parts.push('</svg>');
    return parts.join('');
  }

  global.SLQR_QRCODE = {
    encode: encode,
    renderToCanvas: renderToCanvas,
    renderToSVG: renderToSVG
  };
})(window);
