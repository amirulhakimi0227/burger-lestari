const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');
const Jimp = require('jimp');
const jsQR = require('jsqr');
const {
  QRCodeReader,
  RGBLuminanceSource,
  BinaryBitmap,
  HybridBinarizer,
  GlobalHistogramBinarizer,
  DecodeHintType
} = require('@zxing/library');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Sediakan jsQR terus dari pelayan (elak ralat CDN 404 di browser)
app.get('/vendor/jsQR.js', (req, res) => {
  res.sendFile(require.resolve('jsqr'));
});

// Sambungan ke Railway MySQL (pecahkan URL supaya allowPublicKeyRetrieval berfungsi)
const dbUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;
let dbConfig;

if (dbUrl) {
  const parsed = new URL(dbUrl);
  dbConfig = {
    host: parsed.hostname,
    port: Number(parsed.port) || 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ''),
    allowPublicKeyRetrieval: true,
    waitForConnections: true,
    connectionLimit: 10
  };
} else {
  dbConfig = {
    host: process.env.MYSQLHOST || 'localhost',
    user: process.env.MYSQLUSER || 'root',
    password: process.env.MYSQLPASSWORD || '',
    database: process.env.MYSQLDATABASE || 'railway',
    port: Number(process.env.MYSQLPORT) || 3306,
    allowPublicKeyRetrieval: true,
    waitForConnections: true,
    connectionLimit: 10
  };
}

const pool = mysql.createPool(dbConfig);

// Data Asal (Default)
const defaultBlockFees = {
  'Kasturi': 2.00,
  'Lembah': 2.00,
  'Srikandi': 2.00,
  'Bukit Putera': 2.00,
  'Tuah': 2.00,
  'Jebat': 2.00
};

const defaultHeroContent = {
  badge: '100% Daging Segar Tempatan • Dibakar Panas Bila Dipesan',
  titleStart: 'Gigitan Pertama Terus',
  titleHighlight: 'Meleleh & Padu.',
  description: 'Lupakan burger kering dan sejuk. Di Burger Lestari, setiap patty daging smash diperap segar, diapit roti brioche mentega lembut, dan disiram Sos Lestari rahsia buatan sendiri.',
  btnPrimary: 'Pesan Sekarang 🔥',
  btnSecondary: 'Promo 3 Burger Biasa RM10',
  stat1Value: '4.9/5 ⭐',
  stat1Label: '1,200+ Ulasan',
  stat2Value: '15 Minit',
  stat2Label: 'Siap Panas-Panas',
  stat3Value: '100%',
  stat3Label: 'Halal & Segar'
};

const defaultSettings = {
  whatsapp: '60139361325',
  isOpen: true,
  closedMessage: 'MAAF, KEDAI SEDANG DITUTUP • Pesanan ditutup buat sementara waktu',
  deliveryMode: 'auto',
  adminPin: '1234',
  qrPayload: '',
  qrImage: '',
  blockFees: defaultBlockFees,
  heroContent: defaultHeroContent
};

const defaultMenuItems = [
  { id: 19, name: 'Promosi 3 Burger Biasa', category: 'promosi', price: 10.00, badge: '🔥 PROMO JIMAT', desc: '3 biji Burger Biasa (boleh pilih Ayam Biasa atau Daging Biasa) dengan harga promosi RM10 sahaja.', img: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 1, name: 'Ayam Biasa', category: 'ayam', price: 3.50, badge: '🍗 Burger Ayam', desc: 'Patty ayam lembut bersama sayur segar, sos istimewa Burger Lestari & roti dibakar mentega.', img: 'https://images.unsplash.com/photo-1615297928064-24977384d0da?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 2, name: 'Ayam Special', category: 'ayam', price: 5.00, badge: '🍳 Ayam + Telur', desc: 'Patty ayam dibalut telur goreng lembut, sayur segar & limpahan sos padu Burger Lestari.', img: 'https://images.unsplash.com/photo-1615297928064-24977384d0da?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 3, name: 'Ayam Cheese', category: 'ayam', price: 5.00, badge: '🧀 Ayam + Cheese', desc: 'Patty ayam panas dilapisi kepingan keju cheddar cair, sayur segar & sos rahsia.', img: 'https://images.unsplash.com/photo-1615297928064-24977384d0da?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 4, name: 'Ayam Double', category: 'ayam', price: 6.00, badge: '🍗 2x Patty Ayam', desc: 'Dua keping patty ayam berjus untuk kepuasan berganda bersama sayur segar & sos lestari.', img: 'https://images.unsplash.com/photo-1615297928064-24977384d0da?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 5, name: 'Ayam Double Special', category: 'ayam', price: 7.00, badge: '⭐ Padu', desc: '2 keping patty ayam dibalut telur goreng, sayur segar & limpahan sos istimewa.', img: 'https://images.unsplash.com/photo-1615297928064-24977384d0da?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 6, name: 'Ayam Double Special Cheese', category: 'ayam', price: 8.00, badge: '🔥 Paling Padu', desc: '2x patty ayam, telur goreng balut, keju cheddar cair & sos banjir Burger Lestari.', img: 'https://images.unsplash.com/photo-1615297928064-24977384d0da?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 7, name: 'Daging Biasa', category: 'daging', price: 3.50, badge: '🥩 Burger Daging', desc: 'Patty daging lembu dibakar panas, sayur segar & sos rahsia Burger Lestari.', img: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 8, name: 'Daging Special', category: 'daging', price: 5.00, badge: '🍳 Daging + Telur', desc: 'Patty daging lembu dibalut telur goreng panas bersama sayur segar & sos istimewa.', img: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 9, name: 'Daging Cheese', category: 'daging', price: 5.00, badge: '🧀 Daging + Cheese', desc: 'Patty daging berjus dengan keju cheddar cair, sayur segar & roti mentega lembut.', img: 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 10, name: 'Daging Double', category: 'daging', price: 6.00, badge: '🥩 2x Patty Daging', desc: 'Dua lapis patty daging lembu panggang yang padat bersama sayur segar & sos istimewa.', img: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 11, name: 'Daging Double Special', category: 'daging', price: 7.00, badge: '⭐ Kegemaran Ramai', desc: '2x patty daging lembu dibalut telur goreng lembut dengan limpahan sos Burger Lestari.', img: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 12, name: 'Daging Double Special Cheese', category: 'daging', price: 8.00, badge: '🔥 Paling Laris', desc: '2x patty daging lembu, telur balut, keju cheddar leleh & sos padu Burger Lestari.', img: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 13, name: 'Benjo Biasa', category: 'benjo', price: 2.50, badge: '🍳 Burger Benjo', desc: 'Telur goreng panas berempah bersama sayur segar, sos istimewa & roti bakar mentega.', img: 'https://images.unsplash.com/photo-1525059696034-4967a8e1dca2?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 14, name: 'Benjo Special', category: 'benjo', price: 4.00, badge: '🍳 Benjo Special', desc: 'Burger Benjo gaya special dengan balutan telur gebu, sayur segar & limpahan sos.', img: 'https://images.unsplash.com/photo-1525059696034-4967a8e1dca2?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 15, name: 'Benjo Cheese', category: 'benjo', price: 3.50, badge: '🧀 Benjo + Cheese', desc: 'Telur goreng lembut dilapisi kepingan keju cheddar cair & sos padu Burger Lestari.', img: 'https://images.unsplash.com/photo-1525059696034-4967a8e1dca2?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 16, name: 'Benjo Double', category: 'benjo', price: 5.00, badge: '🍳 2x Telur', desc: 'Dua biji telur goreng gebu bersama sayur segar & sos rahsia Burger Lestari.', img: 'https://images.unsplash.com/photo-1525059696034-4967a8e1dca2?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 17, name: 'Benjo Double Special', category: 'benjo', price: 6.00, badge: '⭐ Padu', desc: 'Benjo Double gaya special dengan tekstur telur yang lebih tebal, lembut & bersos.', img: 'https://images.unsplash.com/photo-1525059696034-4967a8e1dca2?auto=format&fit=crop&w=600&q=80', available: true },
  { id: 18, name: 'Benjo Double Special Cheese', category: 'benjo', price: 7.00, badge: '🧀 Lengkap & Lemak', desc: 'Benjo Double Special lengkap bersama keju cheddar cair & limpahan sos Burger Lestari.', img: 'https://images.unsplash.com/photo-1525059696034-4967a8e1dca2?auto=format&fit=crop&w=600&q=80', available: true }
];

// ==================== SERVER-SIDE LOCAL QR DECODER ENGINE ====================
function tryDecodeRGBA(rgba, w, h) {
  const clamped = rgba instanceof Uint8ClampedArray
    ? rgba
    : new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength);

  const jRes = jsQR(clamped, w, h, { inversionAttempts: 'attemptBoth' });
  if (jRes && jRes.data) return jRes.data.trim();

  try {
    const luminances = new Uint8ClampedArray(w * h);
    for (let i = 0, p = 0; i < clamped.length; i += 4, p++) {
      luminances[p] = (clamped[i] + 2 * clamped[i + 1] + clamped[i + 2]) >> 2;
    }
    const hints = new Map();
    hints.set(DecodeHintType.TRY_HARDER, true);
    const source = new RGBLuminanceSource(luminances, w, h);
    const reader = new QRCodeReader();

    try {
      const r1 = reader.decode(new BinaryBitmap(new HybridBinarizer(source)), hints);
      if (r1 && r1.getText()) return r1.getText().trim();
    } catch {}

    try {
      const r2 = reader.decode(new BinaryBitmap(new GlobalHistogramBinarizer(source)), hints);
      if (r2 && r2.getText()) return r2.getText().trim();
    } catch {}
  } catch {}

  return null;
}

function findLargestSegment(counts, maxGap, minLen) {
  let best = null;
  let start = -1;
  let lastNonZero = -1;
  let sum = 0;

  for (let i = 0; i < counts.length; i++) {
    if (counts[i] >= 3) {
      if (start === -1) start = i;
      lastNonZero = i;
      sum += counts[i];
    } else if (start !== -1 && (i - lastNonZero) > maxGap) {
      const len = lastNonZero - start + 1;
      if (len >= minLen && (!best || sum > best.sum)) {
        best = { start, end: lastNonZero, sum };
      }
      start = -1;
      lastNonZero = -1;
      sum = 0;
    }
  }
  if (start !== -1) {
    const len = lastNonZero - start + 1;
    if (len >= minLen && (!best || sum > best.sum)) {
      best = { start, end: lastNonZero, sum };
    }
  }
  return best;
}

function findLargestPinkBox(mask, sw, sh) {
  const rowCounts = new Int32Array(sh);
  for (let y = 0; y < sh; y++) {
    const row = y * sw;
    let c = 0;
    for (let x = 0; x < sw; x++) if (mask[row + x]) c++;
    rowCounts[y] = c;
  }

  const vSeg = findLargestSegment(rowCounts, Math.max(10, Math.round(sh * 0.015)), 40);
  if (!vSeg) return null;

  const colCounts = new Int32Array(sw);
  for (let y = vSeg.start; y <= vSeg.end; y++) {
    const row = y * sw;
    for (let x = 0; x < sw; x++) if (mask[row + x]) colCounts[x]++;
  }

  const hSeg = findLargestSegment(colCounts, Math.max(10, Math.round(sw * 0.015)), 40);
  if (!hSeg) return null;

  return { minX: hSeg.start, maxX: hSeg.end, minY: vSeg.start, maxY: vSeg.end };
}

function stripOuterPinkFrame(mask, sw, minX, minY, maxX, maxY) {
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const my1 = minY + Math.round(bh * 0.15);
  const my2 = maxY - Math.round(bh * 0.15);
  const mSpanY = Math.max(1, my2 - my1 + 1);

  let ix1 = minX;
  let sawLeft = false;
  const leftLimit = minX + Math.round(bw * 0.22);
  for (let x = minX; x <= leftLimit; x++) {
    let c = 0;
    for (let y = my1; y <= my2; y++) if (mask[y * sw + x]) c++;
    const dens = c / mSpanY;
    if (dens > 0.65) sawLeft = true;
    else if (sawLeft && dens < 0.05) { ix1 = x; break; }
  }

  let ix2 = maxX;
  let sawRight = false;
  const rightLimit = maxX - Math.round(bw * 0.22);
  for (let x = maxX; x >= rightLimit; x--) {
    let c = 0;
    for (let y = my1; y <= my2; y++) if (mask[y * sw + x]) c++;
    const dens = c / mSpanY;
    if (dens > 0.65) sawRight = true;
    else if (sawRight && dens < 0.05) { ix2 = x; break; }
  }

  const innerW = Math.max(1, ix2 - ix1 + 1);
  const mx1 = ix1 + Math.round(innerW * 0.15);
  const mx2 = ix2 - Math.round(innerW * 0.15);
  const mSpanX = Math.max(1, mx2 - mx1 + 1);

  let iy1 = minY;
  let sawTop = false;
  const topLimit = minY + Math.round(bh * 0.22);
  for (let y = minY; y <= topLimit; y++) {
    let c = 0;
    const row = y * sw;
    for (let x = mx1; x <= mx2; x++) if (mask[row + x]) c++;
    const dens = c / mSpanX;
    if (dens > 0.65) sawTop = true;
    else if (sawTop && dens < 0.05) { iy1 = y; break; }
  }

  let iy2 = maxY;
  let sawBottom = false;
  const bottomLimit = maxY - Math.round(bh * 0.36);
  for (let y = maxY; y >= bottomLimit; y--) {
    let c = 0;
    const row = y * sw;
    for (let x = mx1; x <= mx2; x++) if (mask[row + x]) c++;
    const dens = c / mSpanX;
    if (dens > 0.50) sawBottom = true;
    else if (sawBottom && dens < 0.05) { iy2 = y; break; }
  }

  let qx1 = ix2, qx2 = ix1, qy1 = iy2, qy2 = iy1;
  for (let y = iy1; y <= iy2; y++) {
    const row = y * sw;
    for (let x = ix1; x <= ix2; x++) {
      if (mask[row + x]) {
        if (x < qx1) qx1 = x;
        if (x > qx2) qx2 = x;
        if (y < qy1) qy1 = y;
        if (y > qy2) qy2 = y;
      }
    }
  }

  if (qx2 - qx1 < 30 || qy2 - qy1 < 30) return null;
  return { x1: qx1, y1: qy1, x2: qx2, y2: qy2 };
}

function buildPaddedMaskRGBA(mask, sw, x1, y1, x2, y2) {
  const cw = x2 - x1 + 1;
  const ch = y2 - y1 + 1;
  if (cw < 30 || ch < 30) return null;

  const scale = cw < 320 ? 2 : 1;
  const pad = 48;
  const fw = cw * scale + pad * 2;
  const fh = ch * scale + pad * 2;
  const out = new Uint8ClampedArray(fw * fh * 4);
  out.fill(255);

  for (let y = 0; y < ch; y++) {
    const srcRow = (y1 + y) * sw;
    for (let x = 0; x < cw; x++) {
      if (mask[srcRow + (x1 + x)]) {
        for (let sy = 0; sy < scale; sy++) {
          const dy = pad + y * scale + sy;
          for (let sx = 0; sx < scale; sx++) {
            const dx = pad + x * scale + sx;
            const idx = (dy * fw + dx) * 4;
            out[idx] = 0;
            out[idx + 1] = 0;
            out[idx + 2] = 0;
            out[idx + 3] = 255;
          }
        }
      }
    }
  }
  return { rgba: out, w: fw, h: fh };
}

function padRGBA(srcData, sw, sh, pad = 48) {
  const fw = sw + pad * 2;
  const fh = sh + pad * 2;
  const out = new Uint8ClampedArray(fw * fh * 4);
  out.fill(255);
  for (let y = 0; y < sh; y++) {
    const srcStart = y * sw * 4;
    const dstStart = ((y + pad) * fw + pad) * 4;
    out.set(srcData.subarray(srcStart, srcStart + sw * 4), dstStart);
  }
  return { rgba: out, w: fw, h: fh };
}

async function decodeQrBuffer(buffer) {
  const baseImg = await Jimp.read(buffer);
  const maxDims = [1200, 700, 450];

  for (const maxDim of maxDims) {
    const img = baseImg.clone();
    if (img.bitmap.width > maxDim || img.bitmap.height > maxDim) {
      img.scaleToFit(maxDim, maxDim);
    }

    const sw = img.bitmap.width;
    const sh = img.bitmap.height;
    const sd = img.bitmap.data;

    // 1. Gambar asal dengan ruang putih (quiet zone)
    const padded = padRGBA(sd, sw, sh, 48);
    const directRes = tryDecodeRGBA(padded.rgba, padded.w, padded.h);
    if (directRes) return directRes;

    // 2. Penapis saluran hijau terus (sangat tepat untuk QR pink yang di-crop rapat)
    const greenThresholds = [165, 130, 195];
    for (const th of greenThresholds) {
      const bw = new Uint8ClampedArray(padded.w * padded.h * 4);
      for (let i = 0; i < padded.rgba.length; i += 4) {
        const v = padded.rgba[i + 1] < th ? 0 : 255;
        bw[i] = v; bw[i + 1] = v; bw[i + 2] = v; bw[i + 3] = 255;
      }
      const gRes = tryDecodeRGBA(bw, padded.w, padded.h);
      if (gRes) return gRes;
    }

    // 3. Pengasingan kelompok warna pink terbesar (buang logo TNG/Maybank, teks & bingkai)
    const pinkProfiles = [
      { minR: 135, diff: 100, maxG: 135 },
      { minR: 125, diff: 70,  maxG: 155 },
      { minR: 145, diff: 125, maxG: 115 }
    ];

    for (const prof of pinkProfiles) {
      const mask = new Uint8Array(sw * sh);
      for (let y = 0; y < sh; y++) {
        const row = y * sw;
        for (let x = 0; x < sw; x++) {
          const i = (row + x) * 4;
          const r = sd[i], g = sd[i + 1];
          if (r > prof.minR && (r - g) > prof.diff && g < prof.maxG) {
            mask[row + x] = 1;
          }
        }
      }

      const box = findLargestPinkBox(mask, sw, sh);
      if (!box) continue;

      // 3A: Kotak kelompok pink penuh (Maybank poster & QR tanpa bingkai)
      const fullCand = buildPaddedMaskRGBA(mask, sw, box.minX, box.minY, box.maxX, box.maxY);
      if (fullCand) {
        const res = tryDecodeRGBA(fullCand.rgba, fullCand.w, fullCand.h);
        if (res) return res;
      }

      // 3B: Buang bingkai pink luar & bar "MALAYSIA NATIONAL QR" (poster TNG / MAE)
      const inner = stripOuterPinkFrame(mask, sw, box.minX, box.minY, box.maxX, box.maxY);
      if (inner) {
        const innerCand = buildPaddedMaskRGBA(mask, sw, inner.x1, inner.y1, inner.x2, inner.y2);
        if (innerCand) {
          const res = tryDecodeRGBA(innerCand.rgba, innerCand.w, innerCand.h);
          if (res) return res;
        }
      }
    }
  }

  return null;
}

// Helper untuk tambah kolum baharu tanpa ralat jika sudah wujud
async function ensureColumn(table, column, definition) {
  try {
    await pool.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  } catch (err) {
    if (err.code !== 'ER_DUP_FIELDNAME') throw err;
  }
}

// Auto-padam resit lebih daripada 14 hari
async function cleanupOldReceipts() {
  try {
    await pool.query('DELETE FROM receipts WHERE created_at < NOW() - INTERVAL 14 DAY');
  } catch (err) {
    console.error('Ralat auto-padam resit:', err);
  }
}

// Auto-create tables & seed default data
async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS settings (
      id INT PRIMARY KEY,
      whatsapp VARCHAR(30) NOT NULL,
      is_open TINYINT(1) NOT NULL DEFAULT 1,
      closed_message TEXT NOT NULL,
      delivery_mode VARCHAR(20) NOT NULL DEFAULT 'auto',
      admin_pin VARCHAR(50) NOT NULL DEFAULT '1234',
      qr_payload TEXT,
      qr_image LONGTEXT,
      block_fees TEXT,
      hero_content TEXT
    )
  `);

  await ensureColumn('settings', 'qr_payload', 'TEXT');
  await ensureColumn('settings', 'qr_image', 'LONGTEXT');
  await ensureColumn('settings', 'block_fees', 'TEXT');
  await ensureColumn('settings', 'hero_content', 'TEXT');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS menu_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      category VARCHAR(50) NOT NULL,
      price DECIMAL(10,2) NOT NULL,
      badge VARCHAR(100) NOT NULL,
      description TEXT NOT NULL,
      img LONGTEXT NOT NULL,
      available TINYINT(1) NOT NULL DEFAULT 1
    )
  `);

  await pool.query('ALTER TABLE menu_items MODIFY COLUMN img LONGTEXT NOT NULL');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS receipts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      customer_name VARCHAR(150) NOT NULL,
      total_amount DECIMAL(10,2) NOT NULL,
      order_summary TEXT NOT NULL,
      receipt_image LONGTEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const [setRows] = await pool.query('SELECT id FROM settings WHERE id = 1');
  if (setRows.length === 0) {
    await pool.query(
      'INSERT INTO settings (id, whatsapp, is_open, closed_message, delivery_mode, admin_pin, qr_payload, qr_image, block_fees, hero_content) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        defaultSettings.whatsapp,
        defaultSettings.isOpen ? 1 : 0,
        defaultSettings.closedMessage,
        defaultSettings.deliveryMode,
        defaultSettings.adminPin,
        '',
        '',
        JSON.stringify(defaultBlockFees),
        JSON.stringify(defaultHeroContent)
      ]
    );
  }

  const [menuRows] = await pool.query('SELECT COUNT(*) AS count FROM menu_items');
  if (menuRows[0].count === 0) {
    await seedDefaultMenu();
  }

  await cleanupOldReceipts();
  // Jalankan auto-padam setiap 12 jam
  setInterval(cleanupOldReceipts, 12 * 60 * 60 * 1000);
}

async function seedDefaultMenu() {
  for (const item of defaultMenuItems) {
    await pool.query(
      'INSERT INTO menu_items (id, name, category, price, badge, description, img, available) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [item.id, item.name, item.category, item.price, item.badge, item.desc, item.img, item.available ? 1 : 0]
    );
  }
}

// Middleware pengesahan PIN Admin
async function requireAdmin(req, res, next) {
  try {
    const pin = req.headers['x-admin-pin'];
    const [rows] = await pool.query('SELECT admin_pin FROM settings WHERE id = 1');
    if (!rows.length || pin !== rows[0].admin_pin) {
      return res.status(401).json({ error: 'Akses ditolak. PIN Admin tidak sah.' });
    }
    next();
  } catch (err) {
    res.status(500).json({ error: 'Ralat pelayan semasa pengesahan.' });
  }
}

function safeParseJSON(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

// ==================== PUBLIC API ====================
app.get('/api/data', async (req, res) => {
  try {
    const [setRows] = await pool.query(
      'SELECT whatsapp, is_open, closed_message, delivery_mode, qr_payload, qr_image, block_fees, hero_content FROM settings WHERE id = 1'
    );
    const [menuRows] = await pool.query('SELECT * FROM menu_items ORDER BY CASE WHEN id = 19 THEN 0 ELSE 1 END, id ASC');

    const r = setRows[0];
    const settings = r
      ? {
          whatsapp: r.whatsapp,
          isOpen: Boolean(r.is_open),
          closedMessage: r.closed_message,
          deliveryMode: r.delivery_mode,
          qrPayload: r.qr_payload || '',
          qrImage: r.qr_image || '',
          blockFees: { ...defaultBlockFees, ...safeParseJSON(r.block_fees, defaultBlockFees) },
          heroContent: { ...defaultHeroContent, ...safeParseJSON(r.hero_content, defaultHeroContent) }
        }
      : { ...defaultSettings };

    const menuItems = menuRows.map(m => ({
      id: m.id,
      name: m.name,
      category: m.category,
      price: Number(m.price),
      badge: m.badge,
      desc: m.description,
      img: m.img,
      available: Boolean(m.available)
    }));

    res.json({ settings, menuItems });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal memuatkan data dari pangkalan data.' });
  }
});

// Simpan Resit Pelanggan & Auto-Padam Resit > 14 Hari
app.post('/api/receipts', async (req, res) => {
  try {
    await cleanupOldReceipts();
    const { customerName, totalAmount, orderSummary, receiptImage } = req.body;
    if (!receiptImage) {
      return res.status(400).json({ error: 'Sila muat naik gambar resit.' });
    }

    const [result] = await pool.query(
      'INSERT INTO receipts (customer_name, total_amount, order_summary, receipt_image) VALUES (?, ?, ?, ?)',
      [customerName || 'Pelanggan Burger Lestari', Number(totalAmount) || 0, orderSummary || '-', receiptImage]
    );

    res.json({ success: true, id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menyimpan resit.' });
  }
});

// Papar Halaman Resit (Pautan Dihantar ke WhatsApp)
app.get('/resit/:id', async (req, res) => {
  try {
    await cleanupOldReceipts();
    const id = Number(req.params.id);
    const [rows] = await pool.query('SELECT * FROM receipts WHERE id = ?', [id]);

    if (!rows.length) {
      return res.status(404).send(`
        <!DOCTYPE html><html lang="ms"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Resit Tidak Dijumpai</title>
        <style>body{background:#121110;color:#F5F5F4;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px;text-align:center;}
        .box{background:#1C1A18;border:1px solid #333;padding:30px;border-radius:16px;max-width:400px;}</style></head>
        <body><div class="box"><h2>Resit Tidak Dijumpai</h2><p style="color:#a8a29e;">Resit ini mungkin telah tamat tempoh dan dipadam secara automatik selepas 14 hari.</p></div></body></html>
      `);
    }

    const rec = rows[0];
    const safeName = String(rec.customer_name).replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const safeSummary = String(rec.order_summary).replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    const dateStr = new Date(rec.created_at).toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur' });

    res.send(`
      <!DOCTYPE html>
      <html lang="ms">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Resit #${rec.id} - Burger Lestari</title>
        <style>
          body { background:#121110; color:#F5F5F4; font-family:system-ui,-apple-system,sans-serif; margin:0; padding:16px; }
          .card { max-width:480px; margin:0 auto; background:#1C1A18; border:1px solid rgba(255,255,255,0.12); border-radius:20px; overflow:hidden; }
          .header { background:#F59E0B; color:#121110; padding:18px 20px; }
          .header h2 { margin:0; font-size:20px; }
          .header p { margin:4px 0 0; font-size:12px; font-weight:700; }
          .body { padding:20px; }
          .meta { font-size:14px; line-height:1.6; color:#d6d3d1; margin-bottom:16px; }
          .meta strong { color:#fff; }
          .img-wrap { background:#000; border-radius:12px; overflow:hidden; border:1px solid rgba(255,255,255,0.1); }
          .img-wrap img { width:100%; display:block; }
          .note { font-size:11px; color:#a8a29e; text-align:center; margin-top:14px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <h2>🍔 Resit Pembayaran #${rec.id}</h2>
            <p>BURGER LESTARI • ${dateStr}</p>
          </div>
          <div class="body">
            <div class="meta">
              <div><strong>Pelanggan:</strong> ${safeName}</div>
              <div><strong>Jumlah:</strong> RM${Number(rec.total_amount).toFixed(2)}</div>
              <div style="margin-top:8px;"><strong>Ringkasan Pesanan:</strong><br>${safeSummary}</div>
            </div>
            <div class="img-wrap">
              <img src="${rec.receipt_image}" alt="Resit Pembayaran #${rec.id}" />
            </div>
            <p class="note">Nota: Resit ini akan dipadam secara automatik selepas 14 hari.</p>
          </div>
        </div>
      </body>
      </html>
    `);
  } catch (err) {
    console.error(err);
    res.status(500).send('Ralat pelayan.');
  }
});

// ==================== ADMIN API ====================
app.post('/api/admin/login', async (req, res) => {
  try {
    const { pin } = req.body;
    const [rows] = await pool.query('SELECT admin_pin FROM settings WHERE id = 1');
    if (rows.length && pin === rows[0].admin_pin) {
      return res.json({ success: true });
    }
    res.status(401).json({ success: false, error: 'PIN Admin salah!' });
  } catch (err) {
    res.status(500).json({ error: 'Ralat pelayan.' });
  }
});

// Dekod QR secara tempatan di pelayan (Jimp + jsQR + @zxing/library)
app.post('/api/admin/decode-qr', requireAdmin, async (req, res) => {
  try {
    const { image } = req.body;
    if (!image || typeof image !== 'string' || !image.includes(',')) {
      return res.json({ success: false, data: '' });
    }

    const buffer = Buffer.from(image.split(',')[1], 'base64');
    const decoded = await decodeQrBuffer(buffer);
    if (decoded) {
      return res.json({ success: true, data: decoded });
    }
    res.json({ success: false, data: '' });
  } catch (err) {
    console.error('Ralat dekod QR pelayan:', err);
    res.json({ success: false, data: '' });
  }
});

app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const { whatsapp, isOpen, closedMessage, deliveryMode, newPin, qrPayload, qrImage, blockFees, heroContent } = req.body;
    const [rows] = await pool.query('SELECT * FROM settings WHERE id = 1');
    const cur = rows[0];

    const updatedWa = whatsapp !== undefined ? (whatsapp || cur.whatsapp) : cur.whatsapp;
    const updatedOpen = typeof isOpen === 'boolean' ? (isOpen ? 1 : 0) : cur.is_open;
    const updatedClosedMsg = closedMessage !== undefined ? (closedMessage || cur.closed_message) : cur.closed_message;
    const updatedDelMode = deliveryMode !== undefined ? (deliveryMode || cur.delivery_mode) : cur.delivery_mode;
    const updatedPin = newPin && newPin.trim().length >= 4 ? newPin.trim() : cur.admin_pin;
    const updatedQrPayload = qrPayload !== undefined ? qrPayload : cur.qr_payload;
    const updatedQrImage = qrImage !== undefined ? qrImage : cur.qr_image;
    const updatedBlockFees = blockFees !== undefined ? JSON.stringify(blockFees) : cur.block_fees;
    const updatedHeroContent = heroContent !== undefined ? JSON.stringify(heroContent) : cur.hero_content;

    await pool.query(
      'UPDATE settings SET whatsapp = ?, is_open = ?, closed_message = ?, delivery_mode = ?, admin_pin = ?, qr_payload = ?, qr_image = ?, block_fees = ?, hero_content = ? WHERE id = 1',
      [updatedWa, updatedOpen, updatedClosedMsg, updatedDelMode, updatedPin, updatedQrPayload, updatedQrImage, updatedBlockFees, updatedHeroContent]
    );

    res.json({ success: true, pinChanged: updatedPin !== cur.admin_pin });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menyimpan tetapan.' });
  }
});

app.post('/api/admin/menu', requireAdmin, async (req, res) => {
  try {
    const { name, category, price, badge, desc, img } = req.body;
    const [result] = await pool.query(
      'INSERT INTO menu_items (name, category, price, badge, description, img, available) VALUES (?, ?, ?, ?, ?, ?, 1)',
      [name, category, price, badge, desc, img]
    );
    res.json({ success: true, id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menambah menu.' });
  }
});

app.put('/api/admin/menu/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, category, price, badge, desc, img, available } = req.body;

    if (typeof available === 'boolean' && !name) {
      await pool.query('UPDATE menu_items SET available = ? WHERE id = ?', [available ? 1 : 0, id]);
    } else {
      await pool.query(
        'UPDATE menu_items SET name = ?, category = ?, price = ?, badge = ?, description = ?, img = ? WHERE id = ?',
        [name, category, price, badge, desc, img, id]
      );
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal mengemas kini menu.' });
  }
});

app.delete('/api/admin/menu/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (id === 19) return res.status(400).json({ error: 'Menu promosi utama tidak boleh dipadam.' });
    await pool.query('DELETE FROM menu_items WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal memadam menu.' });
  }
});

app.post('/api/admin/reset', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM menu_items');
    await seedDefaultMenu();
    await pool.query(
      'UPDATE settings SET whatsapp = ?, is_open = ?, closed_message = ?, delivery_mode = ?, admin_pin = ?, qr_payload = ?, qr_image = ?, block_fees = ?, hero_content = ? WHERE id = 1',
      [
        defaultSettings.whatsapp,
        1,
        defaultSettings.closedMessage,
        defaultSettings.deliveryMode,
        defaultSettings.adminPin,
        '',
        '',
        JSON.stringify(defaultBlockFees),
        JSON.stringify(defaultHeroContent)
      ]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal reset data.' });
  }
});

// Fallback ke index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Mulakan pelayan selepas database siap
initDatabase()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Burger Lestari berjalan di port ${PORT} (MySQL disambungkan)`);
    });
  })
  .catch(err => {
    console.error('Gagal menyambung ke MySQL:', err);
    process.exit(1);
  });
