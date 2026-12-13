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
const defaultSettings = {
  whatsapp: '60139361325',
  isOpen: true,
  closedMessage: 'MAAF, KEDAI SEDANG DITUTUP • Pesanan ditutup buat sementara waktu',
  deliveryMode: 'auto',
  adminPin: '1234'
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

// Auto-create tables & seed default data
async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS settings (
      id INT PRIMARY KEY,
      whatsapp VARCHAR(30) NOT NULL,
      is_open TINYINT(1) NOT NULL DEFAULT 1,
      closed_message TEXT NOT NULL,
      delivery_mode VARCHAR(20) NOT NULL DEFAULT 'auto',
      admin_pin VARCHAR(50) NOT NULL DEFAULT '1234'
    )
  `);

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

  // Pastikan kolum img sedia ada dinaik taraf ke LONGTEXT untuk sokong gambar dari peranti
  await pool.query('ALTER TABLE menu_items MODIFY COLUMN img LONGTEXT NOT NULL');

  const [setRows] = await pool.query('SELECT id FROM settings WHERE id = 1');
  if (setRows.length === 0) {
    await pool.query(
      'INSERT INTO settings (id, whatsapp, is_open, closed_message, delivery_mode, admin_pin) VALUES (1, ?, ?, ?, ?, ?)',
      [defaultSettings.whatsapp, defaultSettings.isOpen ? 1 : 0, defaultSettings.closedMessage, defaultSettings.deliveryMode, defaultSettings.adminPin]
    );
  }

  const [menuRows] = await pool.query('SELECT COUNT(*) AS count FROM menu_items');
  if (menuRows[0].count === 0) {
    await seedDefaultMenu();
  }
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

// ==================== PUBLIC API ====================
app.get('/api/data', async (req, res) => {
  try {
    const [setRows] = await pool.query('SELECT whatsapp, is_open, closed_message, delivery_mode FROM settings WHERE id = 1');
    const [menuRows] = await pool.query('SELECT * FROM menu_items ORDER BY CASE WHEN id = 19 THEN 0 ELSE 1 END, id ASC');

    const settings = setRows[0]
      ? {
          whatsapp: setRows[0].whatsapp,
          isOpen: Boolean(setRows[0].is_open),
          closedMessage: setRows[0].closed_message,
          deliveryMode: setRows[0].delivery_mode
        }
      : { ...defaultSettings };

    const menuItems = menuRows.map(r => ({
      id: r.id,
      name: r.name,
      category: r.category,
      price: Number(r.price),
      badge: r.badge,
      desc: r.description,
      img: r.img,
      available: Boolean(r.available)
    }));

    res.json({ settings, menuItems });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal memuatkan data dari pangkalan data.' });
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

app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const { whatsapp, isOpen, closedMessage, deliveryMode, newPin } = req.body;
    const [rows] = await pool.query('SELECT * FROM settings WHERE id = 1');
    const cur = rows[0];

    const updatedWa = whatsapp || cur.whatsapp;
    const updatedOpen = typeof isOpen === 'boolean' ? (isOpen ? 1 : 0) : cur.is_open;
    const updatedClosedMsg = closedMessage || cur.closed_message;
    const updatedDelMode = deliveryMode || cur.delivery_mode;
    const updatedPin = newPin && newPin.trim().length >= 4 ? newPin.trim() : cur.admin_pin;

    await pool.query(
      'UPDATE settings SET whatsapp = ?, is_open = ?, closed_message = ?, delivery_mode = ?, admin_pin = ? WHERE id = 1',
      [updatedWa, updatedOpen, updatedClosedMsg, updatedDelMode, updatedPin]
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
      'UPDATE settings SET whatsapp = ?, is_open = ?, closed_message = ?, delivery_mode = ?, admin_pin = ? WHERE id = 1',
      [defaultSettings.whatsapp, 1, defaultSettings.closedMessage, defaultSettings.deliveryMode, defaultSettings.adminPin]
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
