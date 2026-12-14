const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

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
  qrRecipientName: '',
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
      qr_recipient_name VARCHAR(150),
      block_fees TEXT,
      hero_content TEXT
    )
  `);

  await ensureColumn('settings', 'qr_payload', 'TEXT');
  await ensureColumn('settings', 'qr_image', 'LONGTEXT');
  await ensureColumn('settings', 'qr_recipient_name', 'VARCHAR(150)');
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
      reference_id VARCHAR(150),
      verified TINYINT(1) NOT NULL DEFAULT 0,
      verified_details TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await ensureColumn('receipts', 'reference_id', 'VARCHAR(150)');
  await ensureColumn('receipts', 'verified', 'TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn('receipts', 'verified_details', 'TEXT');

  const [setRows] = await pool.query('SELECT id FROM settings WHERE id = 1');
  if (setRows.length === 0) {
    await pool.query(
      'INSERT INTO settings (id, whatsapp, is_open, closed_message, delivery_mode, admin_pin, qr_payload, qr_image, qr_recipient_name, block_fees, hero_content) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        defaultSettings.whatsapp,
        defaultSettings.isOpen ? 1 : 0,
        defaultSettings.closedMessage,
        defaultSettings.deliveryMode,
        defaultSettings.adminPin,
        '',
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

// ==================== GEMINI AI RECEIPT VERIFICATION ENGINE ====================
function isRecipientMatch(expectedName, actualRecipient) {
  if (!expectedName || !expectedName.trim()) return true;
  if (!actualRecipient || !actualRecipient.trim()) return false;

  const cleanExp = expectedName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanAct = actualRecipient.toLowerCase().replace(/[^a-z0-9]/g, '');

  if (cleanExp.length >= 4 && (cleanAct.includes(cleanExp) || cleanExp.includes(cleanAct))) {
    return true;
  }

  const words = expectedName
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(w => w.length >= 3);

  if (words.length === 0) return true;
  const matched = words.filter(w => cleanAct.includes(w));
  return matched.length / words.length >= 0.6;
}

async function verifyReceiptWithGemini(receiptDataUrl) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('NO_API_KEY');
  }

  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(receiptDataUrl);
  if (!match) {
    throw new Error('INVALID_IMAGE');
  }
  const mimeType = match[1];
  const base64Data = match[2];
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  const nowMYT = new Date().toLocaleString('en-GB', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });

  const prompt = `Anda adalah sistem pengesahan resit pembayaran bank & eWallet Malaysia (MAE, Maybank2u, Touch 'n Go eWallet, CIMB Clicks/OCTO, RHB, Bank Islam, Public Bank, Hong Leong, DuitNow QR, dll).
Masa semasa di Malaysia (MYT, UTC+8) ialah: ${nowMYT}.

Analisis gambar yang dilampirkan dan pulangkan JSON SAHAJA dengan struktur tepat berikut:
{
  "isReceipt": boolean,
  "isSuccessful": boolean,
  "amount": number atau null,
  "recipient": string atau null,
  "referenceId": string atau null,
  "dateTimeMYT": string format "YYYY-MM-DD HH:mm" (24-jam waktu Malaysia) atau null,
  "reason": string ringkas dalam Bahasa Melayu jika tidak sah
}

Peraturan pengekstrakan:
1. "isReceipt": true HANYA jika gambar adalah resit/bukti transaksi pembayaran sebenar.
2. "isSuccessful": true HANYA jika status transaksi jelas menunjukkan Berjaya / Successful / Completed / Approved / Paid. Jika Pending, Failed, Rejected, atau skrin sebelum bayar (contoh: skrin pengesahan / enter amount), set false.
3. "amount": nombor perpuluhan tepat bagi jumlah bayaran dalam RM (contoh: 10.50).
4. "recipient": nama penerima / kedai / akaun penerima seperti tertera pada resit.
5. "referenceId": nombor rujukan transaksi / Reference ID / DuitNow Ref No / Transaction ID (buang ruang kosong di tepi).
6. "dateTimeMYT": tukar tarikh & masa transaksi pada resit kepada format 24-jam "YYYY-MM-DD HH:mm". Jika tahun tidak ditulis pada resit, gunakan tahun semasa Malaysia.`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
          }
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json'
        }
      })
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    console.error('Ralat Gemini API:', response.status, errText);
    throw new Error('GEMINI_API_ERROR');
  }

  const json = await response.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  return JSON.parse(cleaned);
}

// ==================== PUBLIC API ====================
app.get('/api/data', async (req, res) => {
  try {
    const [setRows] = await pool.query(
      'SELECT whatsapp, is_open, closed_message, delivery_mode, qr_payload, qr_image, qr_recipient_name, block_fees, hero_content FROM settings WHERE id = 1'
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
          qrRecipientName: r.qr_recipient_name || '',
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

// Sahkan & Simpan Resit Pelanggan (AI Verification + Anti-Duplicate + Auto-Padam > 14 Hari)
app.post('/api/receipts', async (req, res) => {
  try {
    await cleanupOldReceipts();
    const { customerName, totalAmount, orderSummary, receiptImage } = req.body;
    const expectedAmount = Number(totalAmount);

    if (!receiptImage) {
      return res.status(400).json({ error: 'Sila muat naik gambar resit pembayaran.' });
    }
    if (isNaN(expectedAmount) || expectedAmount <= 0) {
      return res.status(400).json({ error: 'Jumlah pesanan tidak sah.' });
    }

    // Dapatkan nama penerima yang ditetapkan oleh Admin
    const [setRows] = await pool.query('SELECT qr_recipient_name FROM settings WHERE id = 1');
    const expectedRecipient = (setRows[0]?.qr_recipient_name || '').trim();

    // 1. Jalankan semakan AI Vision (Gemini)
    let ai;
    try {
      ai = await verifyReceiptWithGemini(receiptImage);
    } catch (err) {
      if (err.message === 'NO_API_KEY') {
        return res.status(500).json({ error: 'Sistem pengesahan resit belum diaktifkan oleh peniaga (GEMINI_API_KEY belum ditetapkan).' });
      }
      if (err.message === 'INVALID_IMAGE') {
        return res.status(400).json({ error: 'Format gambar resit tidak sah.' });
      }
      return res.status(502).json({ error: 'Gagal menyemak resit buat sementara waktu. Sila cuba lagi sebentar.' });
    }

    // 2. Semak sama ada gambar ialah resit sah
    if (!ai || !ai.isReceipt) {
      return res.status(422).json({
        error: ai?.reason || 'Gambar yang dimuat naik bukan resit pembayaran yang sah. Sila muat naik tangkapan skrin resit bank/eWallet.'
      });
    }

    // 3. Semak status transaksi (mesti Berjaya / Successful)
    if (!ai.isSuccessful) {
      return res.status(422).json({
        error: ai?.reason || 'Status transaksi pada resit tidak menunjukkan bayaran berjaya (Successful/Completed).'
      });
    }

    // 4. Semak amaun tepat mengikut jumlah pesanan
    const paidAmount = Number(ai.amount);
    if (ai.amount === null || ai.amount === undefined || isNaN(paidAmount)) {
      return res.status(422).json({
        error: 'Amaun bayaran tidak dapat dibaca pada resit. Sila muat naik gambar resit yang lebih jelas.'
      });
    }
    if (Math.abs(paidAmount - expectedAmount) > 0.01) {
      return res.status(422).json({
        error: `Amaun pada resit (RM${paidAmount.toFixed(2)}) tidak sepadan dengan jumlah pesanan (RM${expectedAmount.toFixed(2)}).`
      });
    }

    // 5. Semak nama penerima (jika ditetapkan di Admin Dashboard)
    if (expectedRecipient && !isRecipientMatch(expectedRecipient, ai.recipient)) {
      return res.status(422).json({
        error: `Nama penerima pada resit (${ai.recipient || 'Tidak dikesan'}) tidak sepadan dengan akaun kedai (${expectedRecipient}).`
      });
    }

    // 6. Semak tarikh & masa transaksi (mesti dalam lingkungan 30 minit terkini)
    if (!ai.dateTimeMYT || !/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}$/.test(ai.dateTimeMYT.trim())) {
      return res.status(422).json({
        error: 'Tarikh dan masa transaksi tidak kelihatan jelas pada resit. Sila muat naik resit penuh yang memaparkan masa bayaran.'
      });
    }

    const receiptTime = new Date(ai.dateTimeMYT.trim().replace(' ', 'T') + ':00+08:00');
    if (isNaN(receiptTime.getTime())) {
      return res.status(422).json({
        error: 'Format tarikh dan masa pada resit tidak sah.'
      });
    }

    const diffMinutes = (Date.now() - receiptTime.getTime()) / 60000;
    if (diffMinutes > 30) {
      return res.status(422).json({
        error: `Resit sudah tamat tempoh (${ai.dateTimeMYT} — melebihi 30 minit). Sila muat naik resit bayaran terkini.`
      });
    }
    if (diffMinutes < -10) {
      return res.status(422).json({
        error: `Masa pada resit (${ai.dateTimeMYT}) tidak sah kerana melebihi waktu semasa.`
      });
    }

    // 7. Semak anti-resit berulang (Duplicate Reference ID)
    const cleanRef = ai.referenceId ? String(ai.referenceId).trim().slice(0, 140) : '';
    if (cleanRef) {
      const [dupRows] = await pool.query('SELECT id FROM receipts WHERE reference_id = ? LIMIT 1', [cleanRef]);
      if (dupRows.length > 0) {
        return res.status(422).json({
          error: `Resit ini (No. Rujukan: ${cleanRef}) telah digunakan untuk pesanan sebelum ini.`
        });
      }
    }

    // Semua semakan lulus — simpan resit ke MySQL
    const verifiedDetails = JSON.stringify({
      amount: paidAmount,
      recipient: ai.recipient || '',
      dateTimeMYT: ai.dateTimeMYT.trim(),
      referenceId: cleanRef
    });

    const [result] = await pool.query(
      'INSERT INTO receipts (customer_name, total_amount, order_summary, receipt_image, reference_id, verified, verified_details) VALUES (?, ?, ?, ?, ?, 1, ?)',
      [customerName || 'Pelanggan Burger Lestari', expectedAmount, orderSummary || '-', receiptImage, cleanRef || null, verifiedDetails]
    );

    res.json({
      success: true,
      id: result.insertId,
      verified: true,
      referenceId: cleanRef,
      dateTimeMYT: ai.dateTimeMYT.trim()
    });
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
    const vInfo = safeParseJSON(rec.verified_details, {});
    const safeRef = String(rec.reference_id || vInfo.referenceId || '-').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const safeTxTime = String(vInfo.dateTimeMYT || '-').replace(/</g, '&lt;').replace(/>/g, '&gt;');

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
          .badge { display:inline-block; background:#16A34A; color:#fff; font-size:11px; font-weight:800; padding:4px 10px; border-radius:999px; margin-bottom:12px; }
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
            ${rec.verified ? `<div class="badge">✅ DISAHKAN AUTOMATIK OLEH SISTEM</div>` : ''}
            <div class="meta">
              <div><strong>Pelanggan:</strong> ${safeName}</div>
              <div><strong>Jumlah:</strong> RM${Number(rec.total_amount).toFixed(2)}</div>
              ${rec.verified ? `<div><strong>No. Rujukan:</strong> ${safeRef}</div><div><strong>Masa Transaksi:</strong> ${safeTxTime}</div>` : ''}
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

// Dekod QR melalui pelayan (sandaran kuat untuk QR DuitNow padat / pink)
app.post('/api/admin/decode-qr', requireAdmin, async (req, res) => {
  try {
    const { images, image } = req.body;
    const list = Array.isArray(images) ? images : (image ? [image] : []);

    for (const dataUrl of list) {
      if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.includes(',')) continue;
      const mime = dataUrl.startsWith('data:image/jpeg') ? 'image/jpeg' : 'image/png';
      const ext = mime === 'image/jpeg' ? 'qr.jpg' : 'qr.png';
      const buffer = Buffer.from(dataUrl.split(',')[1], 'base64');
      const form = new FormData();
      form.append('file', new Blob([buffer], { type: mime }), ext);

      const apiRes = await fetch('https://api.qrserver.com/v1/read-qr-code/', {
        method: 'POST',
        body: form
      });
      if (!apiRes.ok) continue;

      const json = await apiRes.json();
      const decoded = json?.[0]?.symbol?.[0]?.data;
      if (decoded && decoded.trim()) {
        return res.json({ success: true, data: decoded.trim() });
      }
    }

    res.json({ success: false, data: '' });
  } catch (err) {
    console.error('Ralat dekod QR pelayan:', err);
    res.json({ success: false, data: '' });
  }
});

app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const { whatsapp, isOpen, closedMessage, deliveryMode, newPin, qrPayload, qrImage, qrRecipientName, blockFees, heroContent } = req.body;
    const [rows] = await pool.query('SELECT * FROM settings WHERE id = 1');
    const cur = rows[0];

    const updatedWa = whatsapp !== undefined ? (whatsapp || cur.whatsapp) : cur.whatsapp;
    const updatedOpen = typeof isOpen === 'boolean' ? (isOpen ? 1 : 0) : cur.is_open;
    const updatedClosedMsg = closedMessage !== undefined ? (closedMessage || cur.closed_message) : cur.closed_message;
    const updatedDelMode = deliveryMode !== undefined ? (deliveryMode || cur.delivery_mode) : cur.delivery_mode;
    const updatedPin = newPin && newPin.trim().length >= 4 ? newPin.trim() : cur.admin_pin;
    const updatedQrPayload = qrPayload !== undefined ? qrPayload : cur.qr_payload;
    const updatedQrImage = qrImage !== undefined ? qrImage : cur.qr_image;
    const updatedQrRecipient = qrRecipientName !== undefined ? qrRecipientName : cur.qr_recipient_name;
    const updatedBlockFees = blockFees !== undefined ? JSON.stringify(blockFees) : cur.block_fees;
    const updatedHeroContent = heroContent !== undefined ? JSON.stringify(heroContent) : cur.hero_content;

    await pool.query(
      'UPDATE settings SET whatsapp = ?, is_open = ?, closed_message = ?, delivery_mode = ?, admin_pin = ?, qr_payload = ?, qr_image = ?, qr_recipient_name = ?, block_fees = ?, hero_content = ? WHERE id = 1',
      [updatedWa, updatedOpen, updatedClosedMsg, updatedDelMode, updatedPin, updatedQrPayload, updatedQrImage, updatedQrRecipient, updatedBlockFees, updatedHeroContent]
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
      'UPDATE settings SET whatsapp = ?, is_open = ?, closed_message = ?, delivery_mode = ?, admin_pin = ?, qr_payload = ?, qr_image = ?, qr_recipient_name = ?, block_fees = ?, hero_content = ? WHERE id = 1',
      [
        defaultSettings.whatsapp,
        1,
        defaultSettings.closedMessage,
        defaultSettings.deliveryMode,
        defaultSettings.adminPin,
        '',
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
