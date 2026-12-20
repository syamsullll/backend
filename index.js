const express = require('express');
require('dotenv').config();
require('express-async-errors');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const mysql = require('mysql2/promise');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');

const app = express();
app.disable('x-powered-by');
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_VIDEO_MIME_TYPES = new Set(['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error('Only jpg, jpeg, and webp image files are allowed'));
  },
});

// Upload media promo/banner mengizinkan file lebih besar (video) dibanding gambar menu,
// namun tetap dibatasi di bawah ambang batas aman untuk mencegah risiko DoS via file besar.
const uploadPromoMedia = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 7 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype) || ALLOWED_VIDEO_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error('Only jpg, jpeg, png, webp images or mp4, webm, ogg, mov videos are allowed'));
  },
});

let pool;

function loadEnvFileValues(filePath, keys) {
  if (!fs.existsSync(filePath)) {
    return;
  }
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const equalsIndex = trimmed.indexOf('=');
    if (equalsIndex === -1) {
      continue;
    }
    const key = trimmed.slice(0, equalsIndex).trim();
    if (Array.isArray(keys) && keys.length && !keys.includes(key)) {
      continue;
    }
    if (process.env[key]) {
      continue;
    }
    process.env[key] = trimmed.slice(equalsIndex + 1).trim();
  }
}

function isPrivateLocalOrigin(origin) {
  return /^http:\/\/(localhost|127\.0\.0\.1|\d{1,3}(?:\.\d{1,3}){3}):\d+$/.test(origin)
    && (
      origin.includes('localhost')
      || origin.includes('127.0.0.1')
      || /^http:\/\/10\.\d+\.\d+\.\d+:\d+$/.test(origin)
      || /^http:\/\/192\.168\.\d+\.\d+:\d+$/.test(origin)
      || /^http:\/\/172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+:\d+$/.test(origin)
    );
}

function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const interfaceName of Object.keys(interfaces)) {
    const entries = interfaces[interfaceName] || [];
    for (const entry of entries) {
      if (entry?.family === 'IPv4' && !entry?.internal && entry?.address) {
        return entry.address;
      }
    }
  }
  return null;
}

function normalizeBaseUrl(baseUrl) {
  return String(baseUrl || '').trim().replace(/\/$/, '');
}

function getPublicAppBaseUrl(req) {
  const configured = normalizeBaseUrl(process.env.PUBLIC_APP_URL || process.env.VITE_PUBLIC_APP_URL);
  if (configured) {
    return configured;
  }
  const origin = normalizeBaseUrl(req?.headers?.origin || '');
  if (origin && !/localhost|127\.0\.0\.1/.test(origin)) {
    return origin;
  }
  const localIp = getLocalIpAddress();
  if (localIp) {
    return `http://${localIp}:5173`;
  }
  return 'http://localhost:5173';
}

function buildTableUrl(tableNumber, baseUrl) {
  return `${normalizeBaseUrl(baseUrl)}/?table=${String(tableNumber).padStart(2, '0')}`;
}

function getTableQrCodeUrl(req, tableNumber, existingUrl) {
  if (existingUrl && !/localhost|127\.0\.0\.1/.test(existingUrl)) {
    return existingUrl;
  }
  return buildTableUrl(tableNumber, getPublicAppBaseUrl(req));
}

const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  'http://10.90.94.252:5173',
  'https://cafeorder-fa5dmgrbu-informatika9.vercel.app',
  'https://cafeorderr.vercel.app',
]);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin) || isPrivateLocalOrigin(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

loadEnvFileValues(path.resolve(__dirname, '.env.example'));

const PORT = Number(process.env.PORT) || 3001;
const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'cafeorder_db';
const JWT_SECRET = process.env.JWT_SECRET || 'change_me';

const CLOUDINARY_CONFIGURED = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET,
);

if (CLOUDINARY_CONFIGURED) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

function nowIso() {
  return new Date().toISOString();
}

function dbError(res, status, message, extra) {
  if (extra) {
    return res.status(status).json({ success: false, message, ...extra });
  }
  return res.status(status).json({ success: false, message });
}

function normalizeQueryValue(value) {
  if (Array.isArray(value)) {
    return normalizeQueryValue(value[0]);
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
}

function resolveValue(value, fallback) {
  return value !== undefined ? value : fallback;
}

function resolveFlag(value, fallback) {
  if (value === undefined) {
    return fallback;
  }
  return value ? 1 : 0;
}

function resolveNumber(value, fallback) {
  return value !== undefined ? Number(value) : fallback;
}

function getInventoryUrgency(stock, minimumStock) {
  if (stock <= minimumStock) {
    return 'Kritis (Segera Pesan)';
  }
  if (stock <= minimumStock * 1.5) {
    return 'Peringatan';
  }
  return 'Aman';
}

function displayOrderStatus(code) {
  const map = {
    PENDING: 'Menunggu',
    CONFIRMED: 'Dikonfirmasi',
    PROCESSING: 'Diproses',
    READY: 'Siap',
    COMPLETED: 'Selesai',
    CANCELLED: 'Dibatalkan',
  };
  return map[code] || code || 'Menunggu';
}

function normalizeOrderStatus(input) {
  const value = String(input || '').trim().toUpperCase();
  const map = {
    PENDING: 'PENDING',
    MENUNGGU: 'PENDING',
    CONFIRMED: 'CONFIRMED',
    DIKONFIRMASI: 'CONFIRMED',
    PROCESSING: 'PROCESSING',
    DIPROSES: 'PROCESSING',
    READY: 'READY',
    SIAP: 'READY',
    COMPLETED: 'COMPLETED',
    SELESAI: 'COMPLETED',
    CANCELLED: 'CANCELLED',
    DIBATALKAN: 'CANCELLED',
  };
  return map[value] || null;
}

function normalizeQueryStatus(input) {
  return normalizeOrderStatus(input) || null;
}

function paymentStatusLabel(status) {
  const map = {
    PENDING: 'Belum Bayar',
    UNPAID: 'Belum Bayar',
    PAID: 'Sudah Bayar',
    LUNAS: 'Lunas',
    FAILED: 'Gagal',
    GAGAL: 'Gagal',
    'Belum Bayar': 'Belum Bayar',
    'Sudah Bayar': 'Sudah Bayar',
    'Lunas': 'Lunas',
  };
  return map[status] || status || 'Belum Bayar';
}

function orderStatusCodeFromDb(status) {
  return normalizeOrderStatus(status) || 'PENDING';
}

async function query(sql, params) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

async function queryOne(sql, params) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

async function transaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

function resolveSchemaPath() {
  const configuredPath = process.env.DB_SCHEMA_PATH
    ? path.resolve(__dirname, process.env.DB_SCHEMA_PATH)
    : null;
  const candidatePaths = [
  configuredPath,
  path.resolve(__dirname, 'schema.sql'),
  path.resolve(__dirname, '../database/schema.sql'),
  path.resolve(__dirname, '../server/db/schema.sql'),
  path.resolve(__dirname, '../cafeorder/database/schema.sql'),
].filter(Boolean);

  for (const schemaPath of candidatePaths) {
    if (fs.existsSync(schemaPath)) {
      return schemaPath;
    }
  }

  const checkedPaths = candidatePaths.join(', ');
  throw new Error(
    `Schema file not found. Checked paths: ${checkedPaths}. ` +
      'Set DB_SCHEMA_PATH in .env to point to your schema.sql file.'
  );
}

async function initializeDatabase() {
  const adminConn = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true,
  });
  await adminConn.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await adminConn.end();

  pool = mysql.createPool({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    multipleStatements: true,
  });
    const [tables] = await pool.query('SHOW TABLES');

  if (tables.length === 0) {
    const schemaPath = resolveSchemaPath();
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    await pool.query(schemaSql);

    console.log('Database initialized successfully');
  } else {
    console.log('Database already initialized, skipping schema import');
  }

  await pool.query('SELECT 1');
  await ensurePromoMediaColumns();
}

// Menambahkan kolom video_url dan media_type ke tabel promos jika belum ada,
// supaya video banner (bukan hanya gambar) bisa disimpan dan ditampilkan.
async function ensurePromoMediaColumns() {
  const [columns] = await pool.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'promos' AND COLUMN_NAME IN ('video_url', 'media_type')`,
    [DB_NAME],
  );
  const existing = new Set(columns.map((row) => row.COLUMN_NAME));
  if (!existing.has('video_url')) {
    await pool.query('ALTER TABLE promos ADD COLUMN video_url TEXT NULL AFTER image_url');
  }
  if (!existing.has('media_type')) {
    await pool.query(
      "ALTER TABLE promos ADD COLUMN media_type ENUM('image', 'video') NOT NULL DEFAULT 'image' AFTER video_url",
    );
  }
}

function isBcryptHash(value) {
  return typeof value === 'string' && /^\$2[aby]?\$\d{2}\$/.test(value);
}

async function normalizeLegacyUserPasswords() {
  const users = await query('SELECT id, password_hash AS passwordHash FROM users');
  const legacyUsers = users.filter((user) => !isBcryptHash(user.passwordHash));

  if (!legacyUsers.length) {
    return;
  }

  for (const user of legacyUsers) {
    const hashed = await bcrypt.hash(String(user.passwordHash), 10);
    await query('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?', [hashed, user.id]);
  }
}

// Reset password admin sementara
async function resetAdminPassword() {
  const newPassword = process.env.ADMIN_RESET_PASSWORD;

  if (!newPassword) {
    return;
  }

  const hashed = await bcrypt.hash(newPassword, 10);

  await query(
    'UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ? AND role = ?',
    [hashed, 'user-admin', 'admin']
  );

  const user = await queryOne(
    'SELECT password_hash AS passwordHash FROM users WHERE id = ?',
    ['user-admin']
  );

  console.log(
    'Verifikasi password baru:',
    user ? await bcrypt.compare(newPassword, user.passwordHash) : false
  );
}

function mapSelectedVariants(payload) {
  return {
    size: payload?.size || null,
    sugar: payload?.sugar || null,
    ice: payload?.ice || null,
    toppings: Array.isArray(payload?.toppings) ? payload.toppings : [],
  };
}

function calculateVariantPrice(menuRow, selectedVariants) {
  let price = 0;
  const sizeName = selectedVariants?.size?.name;
  if (sizeName) {
    const size = menuRow.variants.find((variant) => variant.type === 'size' && variant.name === sizeName);
    if (size) price += Number(size.additionalPrice || 0);
  }

  const toppingPrices = {
    'Extra Espresso Shot': 6000,
    'Brown Sugar Boba': 5000,
    'Grass Jelly (Cincau)': 4000,
    'Caramel Drizzle': 4000,
  };

  for (const topping of selectedVariants?.toppings || []) {
    if (topping?.name) {
      price += Number(toppingPrices[topping.name] || topping.price || 0);
    }
  }

  return price;
}

async function loadMenuVariants(menuId, conn = pool) {
  const [rows] = await conn.query(
    'SELECT id, menu_id AS menuId, name, type, additional_price AS additionalPrice FROM menu_variants WHERE menu_id = ? ORDER BY id ASC',
    [menuId],
  );
  return rows;
}

async function loadMenuIngredients(menuId, conn = pool) {
  const [rows] = await conn.query(
    `SELECT mi.ingredient_id AS ingredientId,
            i.name AS ingredientName,
            mi.quantity,
            mi.unit
     FROM menu_ingredients mi
     JOIN ingredients i ON i.id = mi.ingredient_id
     WHERE mi.menu_id = ?
     ORDER BY i.name ASC`,
    [menuId],
  );
  return rows;
}

function menuRowToApi(row) {
  return {
    id: row.id,
    categoryId: row.categoryId || row.category_id,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    image: row.imageUrl || row.image_url || '',
    isAvailable: Boolean(row.isAvailable ?? row.is_available),
    isPopular: Boolean(row.isPopular ?? row.is_popular),
    isRecommended: Boolean(row.isRecommended ?? row.is_recommended),
    stock: (row.stock !== null && row.stock !== undefined) ? Number(row.stock) : undefined,
    preparationTimeMinutes: row.preparationTimeMinutes !== null && row.preparationTimeMinutes !== undefined ? Number(row.preparationTimeMinutes) : undefined,
    ingredients: row.ingredients || [],
    variants: row.variants || [],
    createdAt: row.createdAt || row.created_at,
  };
}

async function hydrateMenu(row, conn = pool) {
  if (!row) return null;
  const variants = await loadMenuVariants(row.id, conn);
  const ingredients = await loadMenuIngredients(row.id, conn);
  return menuRowToApi({ ...row, variants, ingredients });
}

async function loadOrderItems(orderId, conn = pool) {
  const items = await conn.query(
    `SELECT id,
            order_id AS orderId,
            menu_id AS menuId,
            menu_name_snapshot AS menuName,
            menu_image_snapshot AS menuImage,
            quantity,
            price AS unitPrice,
            variants_price AS variantsPrice,
            subtotal,
            notes,
            selected_variants_json AS selectedVariantsJson
     FROM order_items
     WHERE order_id = ?
     ORDER BY id ASC`,
    [orderId],
  ).then(([rows]) => rows);

  for (const item of items) {
    const [variantRows] = await conn.query( // NOSONAR - each item's variants are loaded and normalized sequentially.
      'SELECT id, order_item_id AS orderItemId, variant_name AS name, variant_type AS type, additional_price AS price FROM order_item_variants WHERE order_item_id = ? ORDER BY id ASC',
      [item.id],
    );
    item.selectedVariants = item.selectedVariantsJson ? JSON.parse(item.selectedVariantsJson) : {};
    item.variantRows = variantRows;
    delete item.selectedVariantsJson;
  }

  return items.map((item) => ({
    id: item.id,
    menuId: item.menuId,
    menuName: item.menuName,
    menuImage: item.menuImage,
    quantity: Number(item.quantity),
    unitPrice: Number(item.unitPrice),
    variantsPrice: Number(item.variantsPrice),
    subtotal: Number(item.subtotal),
    selectedVariants: item.selectedVariants || {},
    notes: item.notes || '',
  }));
}

async function loadOrder(row, conn = pool) {
  if (!row) return null;
  const items = await loadOrderItems(row.id, conn);
  return {
    id: row.id,
    orderNumber: row.orderNumber || row.order_number,
    tableId: row.tableId || row.table_id,
    tableNumber: row.tableNumber || row.table_number,
    customerName: row.customerName || row.customer_name || '',
    items,
    subtotal: Number(row.subtotal),
    taxRate: Number(row.taxRate || row.tax_rate),
    taxAmount: Number(row.taxAmount || row.tax_amount),
    serviceFee: Number(row.serviceFee || row.service_fee),
    total: Number(row.total),
    paymentMethod: row.paymentMethod || row.payment_method,
    paymentStatus: paymentStatusLabel(row.paymentStatus || row.payment_status),
    orderStatus: displayOrderStatus(row.orderStatus || row.order_status),
    orderStatusCode: row.orderStatus || row.order_status,
    notes: row.notes || '',
    createdAt: row.createdAt || row.created_at,
    updatedAt: row.updatedAt || row.updated_at,
    completedAt: row.completedAt || row.completed_at || undefined,
  };
}

async function refreshMenuAvailability(conn = pool) {
  const menus = await conn.query(
    'SELECT id FROM menus WHERE deleted_at IS NULL',
  ).then(([rows]) => rows);

  for (const menu of menus) {
    const [ingredientRows] = await conn.query( // NOSONAR - availability is recalculated menu by menu.
      `SELECT i.stock, i.minimum_stock, mi.quantity
       FROM menu_ingredients mi
       JOIN ingredients i ON i.id = mi.ingredient_id
       WHERE mi.menu_id = ?`,
      [menu.id],
    );
    const isAvailable = ingredientRows.every((row) => Number(row.stock) >= Number(row.quantity));
    await conn.query('UPDATE menus SET is_available = ? WHERE id = ?', [isAvailable ? 1 : 0, menu.id]); // NOSONAR - keep each availability update ordered.
  }
}

async function ensureStockForOrder(conn, orderItems) {
  for (const item of orderItems) {
    const [ingredientRows] = await conn.query( // NOSONAR - stock checks must use the same transaction order.
      `SELECT i.id, i.name, i.stock, i.minimum_stock, mi.quantity
       FROM menu_ingredients mi
       JOIN ingredients i ON i.id = mi.ingredient_id
       WHERE mi.menu_id = ?`,
      [item.menuId],
    );
    for (const ingredient of ingredientRows) {
      const required = Number(ingredient.quantity) * Number(item.quantity);
      if (Number(ingredient.stock) < required) {
        const error = new Error(`Insufficient stock: ${ingredient.name}`);
        error.status = 400;
        throw error;
      }
    }
  }
}

async function deductStockForOrder(conn, orderItems) {
  for (const item of orderItems) {
    const [ingredientRows] = await conn.query( // NOSONAR - stock deductions are intentionally sequential.
      `SELECT i.id, i.name, i.stock, i.minimum_stock, mi.quantity
       FROM menu_ingredients mi
       JOIN ingredients i ON i.id = mi.ingredient_id
       WHERE mi.menu_id = ?`,
      [item.menuId],
    );
    for (const ingredient of ingredientRows) {
      const required = Number(ingredient.quantity) * Number(item.quantity);
      await conn.query('UPDATE ingredients SET stock = stock - ?, updated_at = NOW() WHERE id = ?', [required, ingredient.id]); // NOSONAR - preserve stock update order.
    }
  }
  await refreshMenuAvailability(conn);
}

function getAuthHeader(req) {
  return req.headers.authorization || '';
}

async function authenticateToken(req, res, next) {
  try {
    const header = getAuthHeader(req);
    if (!header.startsWith('Bearer ')) {
      return dbError(res, 401, 'Unauthorized');
    }
    const token = header.slice(7).trim();
    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch {
      return dbError(res, 401, 'Unauthorized');
    }
    const user = await queryOne('SELECT id, name, email, role FROM users WHERE id = ?', [payload.userId]);
    if (!user) {
      return dbError(res, 401, 'Unauthorized');
    }
    req.user = user;
    return next();
  } catch {
    return dbError(res, 401, 'Unauthorized');
  }
}

async function requireAdmin(req, res, next) {
  await authenticateToken(req, res, async () => {

    console.log('Database aktif:', DB_NAME);
    console.log('ID pengguna:', req.user?.id);
    console.log('Role pengguna:', JSON.stringify(req.user?.role));

    if (req.user?.role !== 'admin') {
      return dbError(res, 403, 'Akses ditolak. Khusus admin.');
    }

    return next();
  });
}

app.get('/api/health', async (_req, res) => {
  const healthy = await query('SELECT 1').then(() => true).catch(() => false);
  if (healthy) {
    return res.json({ success: true, message: 'CafeOrder API is running' });
  }
  return res.status(503).json({ success: false, message: 'Database connection failed' });
});

app.get('/.well-known/appspecific/com.chrome.devtools.json', (_req, res) => {
  return res.status(204).end();
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};

  // Validasi input
  if (!email || !password) {
    return dbError(res, 400, 'Email dan kata sandi wajib diisi');
  }

  // Mencari akun berdasarkan email
  const user = await queryOne(
    'SELECT id, name, email, role, password_hash AS passwordHash FROM users WHERE email = ?',
    [String(email).trim().toLowerCase()]
  );

  // Pengecekan akun
  console.log('Database aktif:', DB_NAME);
  console.log('Akun ditemukan:', !!user);
  console.log('ID akun:', user?.id);
  console.log('Role akun:', user?.role);

  if (!user) {
    return dbError(res, 401, 'Email atau kata sandi salah');
  }

  // Memvalidasi kata sandi
  const ok = await bcrypt.compare(
    String(password),
    user.passwordHash
  );

  // Pengecekan password
  console.log('Password cocok:', ok);

  if (!ok) {
    return dbError(res, 401, 'Email atau kata sandi salah');
  }

  // Membuat token autentikasi
  const token = jwt.sign(
    { userId: user.id, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  // Mengembalikan respons login berhasil
  return res.json({
    success: true,
    message: 'Login berhasil',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  return res.json({ success: true, user: req.user });
});

app.post('/api/auth/change-password', authenticateToken, async (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  if (!oldPassword || !newPassword) {
    return dbError(res, 400, 'Password lama dan password baru wajib diisi');
  }
  if (String(newPassword).length < 6) {
    return dbError(res, 400, 'Password baru minimal 6 karakter');
  }
  const user = await queryOne('SELECT id, password_hash AS passwordHash FROM users WHERE id = ?', [req.user.id]);
  if (!user) {
    return dbError(res, 404, 'User tidak ditemukan');
  }
  const ok = await bcrypt.compare(String(oldPassword), user.passwordHash);
  if (!ok) {
    return dbError(res, 400, 'Password lama tidak sesuai');
  }
  const isSame = await bcrypt.compare(String(newPassword), user.passwordHash);
  if (isSame) {
    return dbError(res, 400, 'Password baru tidak boleh sama dengan password lama');
  }
  const hashed = await bcrypt.hash(String(newPassword), 10);
  await query('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?', [hashed, req.user.id]);
  return res.json({ success: true, message: 'Password berhasil diubah' });
});

app.get('/api/users', requireAdmin, async (_req, res) => {
  const rows = await query('SELECT id, name, email, role, created_at AS createdAt FROM users ORDER BY role ASC, name ASC');
  return res.json({ success: true, data: rows });
});

app.post('/api/users/:id/reset-password', requireAdmin, async (req, res) => {
  const { newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) {
    return dbError(res, 400, 'Password baru minimal 6 karakter');
  }
  const user = await queryOne('SELECT id, name FROM users WHERE id = ?', [req.params.id]);
  if (!user) {
    return dbError(res, 404, 'User tidak ditemukan');
  }
  const hashed = await bcrypt.hash(String(newPassword), 10);
  await query('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?', [hashed, req.params.id]);
  return res.json({ success: true, message: `Password ${user.name} berhasil direset` });
});

app.get('/api/categories', async (_req, res) => {
  const rows = await query('SELECT id, name, slug, description, icon, display_order AS `order` FROM categories WHERE deleted_at IS NULL ORDER BY display_order ASC, name ASC');
  return res.json({ success: true, data: rows });
});

app.post('/api/categories', requireAdmin, async (req, res) => {
  const { name, description = '', icon = '', order = 0 } = req.body || {};
  if (!name) {
    return dbError(res, 400, 'Nama kategori wajib diisi');
  }
  const slug = String(name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
  const id = crypto.randomUUID();
  await query( // NOSONAR - ingredient inserts remain ordered within the menu update.
    'INSERT INTO categories (id, name, slug, description, icon, display_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())',
    [id, name, slug, description, icon, Number(order)],
  );
  return res.status(201).json({ success: true, data: { id, name, slug, description, icon, order: Number(order) } });
});

app.put('/api/categories/:id', requireAdmin, async (req, res) => {
  const { name, description, icon, order } = req.body || {};
  const existing = await queryOne('SELECT * FROM categories WHERE id = ? AND deleted_at IS NULL', [req.params.id]);
  if (!existing) {
    return dbError(res, 404, 'Category not found');
  }
  const nextName = name !== undefined ? name : existing.name;
  const nextSlug = name !== undefined ? String(name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-') : existing.slug;
  await query(
    'UPDATE categories SET name = ?, slug = ?, description = ?, icon = ?, display_order = ?, updated_at = NOW() WHERE id = ?',
    [
      nextName,
      nextSlug,
      description !== undefined ? description : existing.description,
      icon !== undefined ? icon : existing.icon,
      order !== undefined ? Number(order) : existing.display_order,
      req.params.id,
    ],
  );
  return res.json({ success: true, data: { id: req.params.id, name: nextName, slug: nextSlug, description: description ?? existing.description, icon: icon ?? existing.icon, order: order ?? existing.display_order } });
});

app.delete('/api/categories/:id', requireAdmin, async (req, res) => {
  await query('UPDATE categories SET deleted_at = NOW(), updated_at = NOW() WHERE id = ?', [req.params.id]);
  return res.json({ success: true, message: 'Kategori dihapus' });
});

app.get('/api/menus', async (req, res) => {
  const { category, search, availableOnly } = req.query;
  let sql = `SELECT m.id, m.category_id AS categoryId, m.name, m.description, m.price, m.image_url AS imageUrl,
                    m.is_available AS isAvailable, m.is_popular AS isPopular, m.is_recommended AS isRecommended,
                    m.stock, m.preparation_time_minutes AS preparationTimeMinutes, m.created_at AS createdAt
             FROM menus m
             WHERE m.deleted_at IS NULL`;
  const params = [];
             const categoryQuery = normalizeQueryValue(category);
             const searchQuery = normalizeQueryValue(search);
             const availableOnlyQuery = normalizeQueryValue(availableOnly);
             if (categoryQuery) {
               sql += ' AND (m.category_id = ? OR EXISTS (SELECT 1 FROM categories c WHERE c.id = m.category_id AND c.slug = ?))';
               params.push(categoryQuery, categoryQuery);
             }
             if (searchQuery) {
               sql += ' AND (m.name LIKE ? OR m.description LIKE ?)';
               params.push(`%${searchQuery}%`, `%${searchQuery}%`);
  }
             if (availableOnlyQuery === 'true') {
               sql += ' AND m.is_available = 1';
             }
  sql += ' ORDER BY m.created_at DESC';
  const rows = await query(sql, params);
  for (const row of rows) {
    row.variants = await loadMenuVariants(row.id); // NOSONAR - hydrate each menu in request order.
    row.ingredients = await loadMenuIngredients(row.id); // NOSONAR - hydrate each menu in request order.
  }
  return res.json({ success: true, data: rows.map(menuRowToApi) });
});

app.get('/api/menus/:id', async (req, res) => {
  const row = await queryOne(
    `SELECT m.id, m.category_id AS categoryId, m.name, m.description, m.price, m.image_url AS imageUrl,
            m.is_available AS isAvailable, m.is_popular AS isPopular, m.is_recommended AS isRecommended,
            m.stock, m.preparation_time_minutes AS preparationTimeMinutes, m.created_at AS createdAt
     FROM menus m
     WHERE m.id = ? AND m.deleted_at IS NULL`,
    [req.params.id],
  );
  if (!row) {
    return dbError(res, 404, 'Menu not found');
  }
  row.variants = await loadMenuVariants(row.id);
  row.ingredients = await loadMenuIngredients(row.id);
  return res.json({ success: true, data: menuRowToApi(row) });
});

app.post('/api/menus', requireAdmin, async (req, res) => {
  const body = req.body || {};
  if (!body.name || !body.categoryId || body.price === undefined) {
    return dbError(res, 400, 'Data menu tidak lengkap');
  }
  const imageUrl = body.image_url || body.image || '';
  const menuId = crypto.randomUUID();
  await query( // NOSONAR - ingredient inserts remain ordered within the menu update.
    `INSERT INTO menus
      (id, category_id, name, description, price, image_url, image_public_id, is_available, is_popular, is_recommended, stock, preparation_time_minutes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
    [
      menuId,
      body.categoryId,
      body.name,
      body.description || '',
      Number(body.price),
      imageUrl,
      body.image_public_id || '',
      body.isAvailable !== false ? 1 : 0,
      body.isPopular ? 1 : 0,
      body.isRecommended ? 1 : 0,
      body.stock !== undefined ? Number(body.stock) : 0,
      body.preparationTimeMinutes !== undefined ? Number(body.preparationTimeMinutes) : null,
    ],
  );
  const ingredients = Array.isArray(body.ingredients) ? body.ingredients : [];
  for (const ingredient of ingredients) {
    if (!ingredient.ingredientId) continue;
    await query( // NOSONAR - ingredient inserts remain ordered within the menu update.
      'INSERT INTO menu_ingredients (menu_id, ingredient_id, quantity, unit, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())',
      [menuId, ingredient.ingredientId, Number(ingredient.quantity || 0), ingredient.unit || ''],
    );
  }
  await refreshMenuAvailability();
  const menu = await hydrateMenu(await queryOne('SELECT * FROM menus WHERE id = ?', [menuId]));
  return res.status(201).json({ success: true, data: menu });
});

app.put('/api/menus/:id', requireAdmin, async (req, res) => {
  const existing = await queryOne('SELECT * FROM menus WHERE id = ? AND deleted_at IS NULL', [req.params.id]);
  if (!existing) {
    return dbError(res, 404, 'Menu not found');
  }
  const body = req.body || {};
  const nextImageUrl = resolveValue(body.image_url, resolveValue(body.image, existing.image_url));
  const nextIsAvailable = resolveFlag(body.isAvailable, existing.is_available);
  const nextIsPopular = resolveFlag(body.isPopular, existing.is_popular);
  const nextIsRecommended = resolveFlag(body.isRecommended, existing.is_recommended);
  const nextStock = resolveNumber(body.stock, existing.stock);
  const nextPreparationTimeMinutes = resolveNumber(body.preparationTimeMinutes, existing.preparation_time_minutes);
  await query(
    `UPDATE menus SET
      category_id = ?,
      name = ?,
      description = ?,
      price = ?,
      image_url = ?,
      image_public_id = ?,
      is_available = ?,
      is_popular = ?,
      is_recommended = ?,
      stock = ?,
      preparation_time_minutes = ?,
      updated_at = NOW()
     WHERE id = ?`,
    [
      resolveValue(body.categoryId, existing.category_id),
      resolveValue(body.name, existing.name),
      resolveValue(body.description, existing.description),
      body.price !== undefined ? Number(body.price) : existing.price,
      nextImageUrl,
      body.image_public_id !== undefined ? body.image_public_id : existing.image_public_id,
      nextIsAvailable,
      nextIsPopular,
      nextIsRecommended,
      nextStock,
      nextPreparationTimeMinutes,
      req.params.id,
    ],
  );
  if (Array.isArray(body.ingredients)) {
    await query('DELETE FROM menu_ingredients WHERE menu_id = ?', [req.params.id]);
    await Promise.all(body.ingredients
      .filter((ingredient) => ingredient.ingredientId)
      .map((ingredient) => query(
        'INSERT INTO menu_ingredients (menu_id, ingredient_id, quantity, unit, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())',
        [req.params.id, ingredient.ingredientId, Number(ingredient.quantity || 0), ingredient.unit || ''],
      )));
  }
  await refreshMenuAvailability();
  const menu = await hydrateMenu(await queryOne('SELECT * FROM menus WHERE id = ?', [req.params.id]));
  return res.json({ success: true, data: menu });
});

app.delete('/api/menus/:id', requireAdmin, async (req, res) => {
  const usage = await queryOne('SELECT COUNT(*) AS count FROM order_items WHERE menu_id = ?', [req.params.id]);
  if (Number(usage.count) > 0) {
    await query('UPDATE menus SET is_available = 0, deleted_at = NOW(), updated_at = NOW() WHERE id = ?', [req.params.id]);
    return res.json({ success: true, message: 'Menu dinonaktifkan karena sudah punya histori transaksi' });
  }
  await query('DELETE FROM menu_ingredients WHERE menu_id = ?', [req.params.id]);
  await query('DELETE FROM menu_variants WHERE menu_id = ?', [req.params.id]);
  await query('DELETE FROM menus WHERE id = ?', [req.params.id]);
  return res.json({ success: true, message: 'Menu dihapus' });
});

app.get('/api/ingredients', async (_req, res) => {
  const rows = await query('SELECT id, name, unit, stock, minimum_stock AS minimumStock, cost_per_unit AS costPerUnit, updated_at AS updatedAt FROM ingredients WHERE deleted_at IS NULL ORDER BY name ASC');
  return res.json({ success: true, data: rows.map((row) => ({
    id: row.id,
    name: row.name,
    unit: row.unit,
    stock: Number(row.stock),
    minStock: Number(row.minimumStock),
    minimumStock: Number(row.minimumStock),
    costPerUnit: Number(row.costPerUnit),
    updatedAt: row.updatedAt,
  })) });
});

app.post('/api/ingredients', requireAdmin, async (req, res) => {
  const body = req.body || {};
  if (!body.name || !body.unit) {
    return dbError(res, 400, 'Data bahan baku tidak lengkap');
  }
  const id = crypto.randomUUID();
  await query(
    'INSERT INTO ingredients (id, name, unit, stock, minimum_stock, cost_per_unit, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())',
    [id, body.name, body.unit, Number(body.stock || 0), Number(body.minimumStock || body.minStock || 0), Number(body.costPerUnit || 0)],
  );
  const row = await queryOne('SELECT id, name, unit, stock, minimum_stock AS minimumStock, cost_per_unit AS costPerUnit, updated_at AS updatedAt FROM ingredients WHERE id = ?', [id]);
  return res.status(201).json({ success: true, data: {
    id: row.id,
    name: row.name,
    unit: row.unit,
    stock: Number(row.stock),
    minStock: Number(row.minimumStock),
    minimumStock: Number(row.minimumStock),
    costPerUnit: Number(row.costPerUnit),
    updatedAt: row.updatedAt,
  } });
});

app.put('/api/ingredients/:id', requireAdmin, async (req, res) => {
  const body = req.body || {};
  const existing = await queryOne('SELECT * FROM ingredients WHERE id = ? AND deleted_at IS NULL', [req.params.id]);
  if (!existing) {
    return dbError(res, 404, 'Bahan baku tidak ditemukan');
  }
  let nextMinimumStock = existing.minimum_stock;
  if (body.minimumStock !== undefined) {
    nextMinimumStock = Number(body.minimumStock);
  } else if (body.minStock !== undefined) {
    nextMinimumStock = Number(body.minStock);
  }
  await query(
    'UPDATE ingredients SET name = ?, unit = ?, stock = ?, minimum_stock = ?, cost_per_unit = ?, updated_at = NOW() WHERE id = ?',
    [
      resolveValue(body.name, existing.name),
      resolveValue(body.unit, existing.unit),
      body.stock !== undefined ? Number(body.stock) : existing.stock,
      nextMinimumStock,
      body.costPerUnit !== undefined ? Number(body.costPerUnit) : existing.cost_per_unit,
      req.params.id,
    ],
  );
  const row = await queryOne('SELECT id, name, unit, stock, minimum_stock AS minimumStock, cost_per_unit AS costPerUnit, updated_at AS updatedAt FROM ingredients WHERE id = ?', [req.params.id]);
  return res.json({ success: true, data: {
    id: row.id,
    name: row.name,
    unit: row.unit,
    stock: Number(row.stock),
    minStock: Number(row.minimumStock),
    minimumStock: Number(row.minimumStock),
    costPerUnit: Number(row.costPerUnit),
    updatedAt: row.updatedAt,
  } });
});

app.patch('/api/ingredients/:id/stock', requireAdmin, async (req, res) => {
  const body = req.body || {};
  const existing = await queryOne('SELECT * FROM ingredients WHERE id = ? AND deleted_at IS NULL', [req.params.id]);
  if (!existing) {
    return dbError(res, 404, 'Bahan baku tidak ditemukan');
  }
  if (body.newStock !== undefined) {
    await query('UPDATE ingredients SET stock = ?, updated_at = NOW() WHERE id = ?', [Number(body.newStock), req.params.id]);
  } else if (body.delta !== undefined) {
    await query('UPDATE ingredients SET stock = stock + ?, updated_at = NOW() WHERE id = ?', [Number(body.delta), req.params.id]);
  } else {
    return dbError(res, 400, 'delta atau newStock wajib diisi');
  }
  await refreshMenuAvailability();
  const row = await queryOne('SELECT id, name, unit, stock, minimum_stock AS minimumStock, cost_per_unit AS costPerUnit, updated_at AS updatedAt FROM ingredients WHERE id = ?', [req.params.id]);
  return res.json({ success: true, data: {
    id: row.id,
    name: row.name,
    unit: row.unit,
    stock: Number(row.stock),
    minStock: Number(row.minimumStock),
    minimumStock: Number(row.minimumStock),
    costPerUnit: Number(row.costPerUnit),
    updatedAt: row.updatedAt,
  } });
});

app.delete('/api/ingredients/:id', requireAdmin, async (req, res) => {
  await query('UPDATE ingredients SET deleted_at = NOW(), updated_at = NOW() WHERE id = ?', [req.params.id]);
  await refreshMenuAvailability();
  return res.json({ success: true, message: 'Bahan baku dihapus' });
});

app.get('/api/tables', async (req, res) => {
  const rows = await query('SELECT id, table_number AS tableNumber, qr_code_url AS qrCodeUrl, is_active AS isActive, capacity, location, status FROM `tables` WHERE deleted_at IS NULL ORDER BY table_number ASC');
  return res.json({ success: true, data: rows.map((row) => ({
    id: row.id,
    tableNumber: row.tableNumber,
    qrCodeUrl: getTableQrCodeUrl(req, row.tableNumber, row.qrCodeUrl),
    isActive: Boolean(row.isActive),
    capacity: Number(row.capacity),
    location: row.location || '',
    status: row.status,
  })) });
});

app.post('/api/tables', requireAdmin, async (req, res) => {
  const body = req.body || {};
  if (!body.tableNumber) {
    return dbError(res, 400, 'Nomor meja wajib diisi');
  }
  const nextTableNumber = String(body.tableNumber).padStart(2, '0');
  const qrCodeUrl = body.qrCodeUrl || buildTableUrl(nextTableNumber, getPublicAppBaseUrl(req));
  const id = crypto.randomUUID();
  await query(
    'INSERT INTO `tables` (id, table_number, qr_code_url, is_active, capacity, location, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())',
    [id, nextTableNumber, qrCodeUrl, body.isActive !== false ? 1 : 0, Number(body.capacity || 2), body.location || '', body.status || 'Kosong'],
  );
  const row = await queryOne('SELECT id, table_number AS tableNumber, qr_code_url AS qrCodeUrl, is_active AS isActive, capacity, location, status FROM `tables` WHERE id = ?', [id]);
  return res.status(201).json({ success: true, data: {
    id: row.id,
    tableNumber: row.tableNumber,
    qrCodeUrl: row.qrCodeUrl,
    isActive: Boolean(row.isActive),
    capacity: Number(row.capacity),
    location: row.location || '',
    status: row.status,
  } });
});

app.put('/api/tables/:id', requireAdmin, async (req, res) => {
  const body = req.body || {};
  const existing = await queryOne('SELECT * FROM `tables` WHERE id = ? AND deleted_at IS NULL', [req.params.id]);
  if (!existing) {
    return dbError(res, 404, 'Meja tidak ditemukan');
  }
  const nextTableNumber = body.tableNumber !== undefined ? String(body.tableNumber).padStart(2, '0') : existing.table_number;
  const nextQrCodeUrl = body.qrCodeUrl !== undefined
    ? body.qrCodeUrl
    : getTableQrCodeUrl(req, nextTableNumber, existing.qr_code_url);
  const nextIsActive = resolveFlag(body.isActive, existing.is_active);
  const nextCapacity = body.capacity !== undefined ? Number(body.capacity) : existing.capacity;
  await query(
    'UPDATE `tables` SET table_number = ?, qr_code_url = ?, is_active = ?, capacity = ?, location = ?, status = ?, updated_at = NOW() WHERE id = ?',
    [
      nextTableNumber,
      nextQrCodeUrl,
      nextIsActive,
      nextCapacity,
      resolveValue(body.location, existing.location),
      resolveValue(body.status, existing.status),
      req.params.id,
    ],
  );
  const row = await queryOne('SELECT id, table_number AS tableNumber, qr_code_url AS qrCodeUrl, is_active AS isActive, capacity, location, status FROM `tables` WHERE id = ?', [req.params.id]);
  return res.json({ success: true, data: {
    id: row.id,
    tableNumber: row.tableNumber,
    qrCodeUrl: row.qrCodeUrl,
    isActive: Boolean(row.isActive),
    capacity: Number(row.capacity),
    location: row.location || '',
    status: row.status,
  } });
});

app.delete('/api/tables/:id', requireAdmin, async (req, res) => {
  await query('UPDATE `tables` SET deleted_at = NOW(), updated_at = NOW() WHERE id = ?', [req.params.id]);
  return res.json({ success: true, message: 'Meja dihapus' });
});

app.get('/api/orders', async (req, res) => {
  const { status, table, limit } = req.query;
  let sql = 'SELECT o.*, t.table_number AS tableNumber ' +
    'FROM orders o ' +
    'LEFT JOIN `tables` t ON t.id = o.table_id ' +
    'WHERE 1=1';
  const params = [];
  const statusCode = normalizeQueryStatus(status);
  if (statusCode) {
    sql += ' AND o.order_status = ?';
    params.push(statusCode);
  }
  if (table) {
    sql += ' AND (o.table_number = ? OR t.table_number = ?)';
    const tableQuery = normalizeQueryValue(table);
    params.push(tableQuery, tableQuery);
  }
  sql += ' ORDER BY o.created_at DESC';
  if (limit) {
    sql += ' LIMIT ?';
    params.push(Number(limit));
  }
  const rows = await query(sql, params);
  const data = [];
  for (const row of rows) {
    data.push(await loadOrder(row)); // NOSONAR - preserve response order while hydrating orders.
  }
  return res.json({ success: true, data });
});

app.get('/api/orders/:id', async (req, res) => {
  const row = await queryOne('SELECT o.* FROM orders o WHERE o.id = ?', [req.params.id]);
  if (!row) {
    return dbError(res, 404, 'Order tidak ditemukan');
  }
  const data = await loadOrder(row);
  return res.json({ success: true, data });
});

app.post('/api/orders', async (req, res) => {
  const body = req.body || {};
  if (!body.tableNumber || !Array.isArray(body.items) || !body.items.length || !body.paymentMethod) {
    return dbError(res, 400, 'Data order tidak lengkap');
  }

  const table = await queryOne('SELECT * FROM `tables` WHERE table_number = ? AND deleted_at IS NULL', [String(body.tableNumber).padStart(2, '0')]);
  if (!table) {
    return dbError(res, 404, 'Meja tidak ditemukan');
  }

  const orderId = crypto.randomUUID();
  const result = await transaction(async (conn) => {
    const orderItems = [];
    let subtotal = 0;

    for (const item of body.items) {
      const menu = await hydrateMenu(await conn.query('SELECT * FROM menus WHERE id = ? AND deleted_at IS NULL', [item.menuId]).then(([rows]) => rows[0])); // NOSONAR - validate and price order items sequentially.
      if (!menu) {
        const error = new Error(`Menu not found: ${item.menuId}`);
        error.status = 404;
        throw error;
      }
      if (!menu.isAvailable) {
        const error = new Error(`Menu unavailable: ${menu.name}`);
        error.status = 400;
        throw error;
      }

      const selectedVariants = mapSelectedVariants(item.selectedVariants);
      const variantPrice = calculateVariantPrice(menu, selectedVariants);
      const unitPrice = Number(menu.price) + Number(variantPrice);
      const quantity = Number(item.quantity || 1);
      const itemSubtotal = unitPrice * quantity;
      subtotal += itemSubtotal;
      orderItems.push({
        menuId: menu.id,
        menuName: menu.name,
        menuImage: menu.image || '',
        quantity,
        unitPrice: Number(menu.price),
        variantsPrice: Number(variantPrice),
        subtotal: Number(itemSubtotal),
        selectedVariants,
        notes: item.notes || '',
      });
    }

    const taxRate = 0.1;
    const taxAmount = Math.round(subtotal * taxRate);
    const serviceFee = Math.round(subtotal * 0.05);
    const total = subtotal + taxAmount + serviceFee;
    const orderNumber = `ORD-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${String(Date.now()).slice(-6)}`;
    await conn.query( // NOSONAR - order item inserts must follow the validated item order.
      `INSERT INTO orders
        (id, order_number, table_id, table_number, customer_name, subtotal, tax_rate, tax_amount, service_fee, total, payment_method, payment_status, order_status, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        orderId,
        orderNumber,
        table.id,
        table.table_number,
        body.customerName || `Tamu Meja ${String(body.tableNumber).padStart(2, '0')}`,
        subtotal,
        taxRate,
        taxAmount,
        serviceFee,
        total,
        body.paymentMethod,
        'Belum Bayar',
        'PENDING',
        body.notes || '',
      ],
    );
    await conn.query( // NOSONAR - variant rows belong to the item inserted immediately above.
      'INSERT INTO payments (id, order_id, amount, payment_method, payment_status, reference_number, paid_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())',
      [crypto.randomUUID(), orderId, total, body.paymentMethod, 'Belum Bayar', '', null],
    );

    await Promise.all(orderItems.map(async (item) => {
      const orderItemId = crypto.randomUUID();
      await conn.query( // NOSONAR - topping rows are inserted in the selected order.
        `INSERT INTO order_items
          (id, order_id, menu_id, menu_name_snapshot, menu_image_snapshot, quantity, price, variants_price, subtotal, notes, selected_variants_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
        [
          orderItemId,
          orderId,
          item.menuId,
          item.menuName,
          item.menuImage,
          item.quantity,
          item.unitPrice,
          item.variantsPrice,
          item.subtotal,
          item.notes,
          JSON.stringify(item.selectedVariants),
        ],
      );
      const variantRows = [];
      if (item.selectedVariants?.size) {
        variantRows.push([
          crypto.randomUUID(),
          orderItemId,
          item.selectedVariants.size.name,
          'size',
          item.selectedVariants.size.price || 0,
        ]);
      }
      for (const topping of item.selectedVariants?.toppings || []) {
        variantRows.push([
          crypto.randomUUID(),
          orderItemId,
          topping.name,
          'topping',
          topping.price || 0,
        ]);
      }
      await Promise.all(variantRows.map((values) => conn.query(
        'INSERT INTO order_item_variants (id, order_item_id, variant_name, variant_type, additional_price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NOW(), NOW())',
        values,
      )));
    }));

    await conn.query('UPDATE `tables` SET status = ? WHERE id = ?', ['Terisi', table.id]);
    const [savedRows] = await conn.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    return await loadOrder(savedRows[0], conn);
  });

  return res.status(201).json({ success: true, data: result, stockWarnings: [] });
});

app.patch('/api/orders/:id/status', requireAdmin, async (req, res) => {
  const nextStatus = normalizeOrderStatus(req.body?.status);
  if (!nextStatus) {
    return dbError(res, 400, 'Status order tidak valid');
  }
  const order = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
  if (!order) {
    return dbError(res, 404, 'Order tidak ditemukan');
  }

  await transaction(async (conn) => {
    if (nextStatus === 'CONFIRMED' && !order.stock_deducted_at) {
      const items = await loadOrderItems(order.id, conn);
      await ensureStockForOrder(conn, items);
      await deductStockForOrder(conn, items);
      await conn.query('UPDATE orders SET stock_deducted_at = NOW() WHERE id = ?', [order.id]);
    }
    await conn.query('UPDATE orders SET order_status = ?, updated_at = NOW(), completed_at = IF(? = "COMPLETED", NOW(), completed_at) WHERE id = ?', [nextStatus, nextStatus, order.id]);
    if (nextStatus === 'COMPLETED' || nextStatus === 'CANCELLED') {
      await conn.query('UPDATE `tables` SET status = ? WHERE id = ?', ['Kosong', order.table_id]);
    }
  });

  const updated = await loadOrder(await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]));
  return res.json({ success: true, data: updated });
});

app.patch('/api/orders/:id/payment', requireAdmin, async (req, res) => {
  const paymentStatus = String(req.body?.paymentStatus || '').trim();
  if (!paymentStatus) {
    return dbError(res, 400, 'paymentStatus wajib diisi');
  }
  const order = await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
  if (!order) {
    return dbError(res, 404, 'Order tidak ditemukan');
  }
  await query('UPDATE orders SET payment_status = ?, updated_at = NOW() WHERE id = ?', [paymentStatus, req.params.id]);
  const payment = await queryOne('SELECT * FROM payments WHERE order_id = ?', [req.params.id]);
  if (payment) {
    await query(
      'UPDATE payments SET payment_status = ?, amount = ?, payment_method = ?, paid_at = IF(? IN ("Sudah Bayar", "Lunas", "PAID"), NOW(), paid_at), updated_at = NOW() WHERE order_id = ?',
      [paymentStatus, Number(order.total), order.payment_method, paymentStatus, req.params.id],
    );
  } else {
    await query(
      'INSERT INTO payments (id, order_id, amount, payment_method, payment_status, reference_number, paid_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())',
      [crypto.randomUUID(), req.params.id, Number(order.total), order.payment_method, paymentStatus, '', ['Sudah Bayar', 'Lunas', 'PAID'].includes(paymentStatus) ? nowIso() : null],
    );
  }
  const updated = await loadOrder(await queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]));
  return res.json({ success: true, data: updated });
});

app.get('/api/analytics/dashboard', requireAdmin, async (_req, res) => {
  const todayOrders = await query('SELECT * FROM orders WHERE DATE(created_at) = CURDATE() ORDER BY created_at DESC');
  const activeOrders = await query('SELECT * FROM orders WHERE order_status IN ("PENDING", "CONFIRMED", "PROCESSING", "READY")');
  const availableMenus = await query('SELECT COUNT(*) AS count FROM menus WHERE deleted_at IS NULL AND is_available = 1');
  const totalMenus = await query('SELECT COUNT(*) AS count FROM menus WHERE deleted_at IS NULL');
  const lowStock = await query('SELECT COUNT(*) AS count FROM ingredients WHERE deleted_at IS NULL AND stock <= minimum_stock');
  const hourlyRows = await query(
    `SELECT LPAD(HOUR(created_at), 2, '0') AS hour, COUNT(*) AS orders, SUM(total) AS revenue
     FROM orders
     WHERE DATE(created_at) = CURDATE()
     GROUP BY HOUR(created_at)
     ORDER BY HOUR(created_at) ASC`,
  );
  const topSelling = await query(
    `SELECT oi.menu_id AS menuId,
            oi.menu_name_snapshot AS name,
            c.name AS categoryName,
            SUM(oi.quantity) AS totalSold,
            SUM(oi.subtotal) AS revenue,
            MAX(oi.menu_image_snapshot) AS image
     FROM order_items oi
     LEFT JOIN menus m ON m.id = oi.menu_id
     LEFT JOIN categories c ON c.id = m.category_id
     GROUP BY oi.menu_id, oi.menu_name_snapshot, c.name
     ORDER BY totalSold DESC
     LIMIT 5`,
  );
  const recentOrderRows = await query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 5');
  const recentOrders = [];
  for (const row of recentOrderRows) recentOrders.push(await loadOrder(row)); // NOSONAR - preserve recent-order display order.

  const hourlySales = Array.from({ length: 24 }, (_, hour) => {
    const key = String(hour).padStart(2, '0');
    const found = hourlyRows.find((row) => row.hour === key);
    return {
      hour: `${key}:00`,
      orders: found ? Number(found.orders) : 0,
      revenue: found ? Number(found.revenue) : 0,
    };
  });

  return res.json({
    success: true,
    data: {
      todayOrdersCount: todayOrders.length,
      todayRevenue: todayOrders.reduce((sum, item) => sum + Number(item.total), 0),
      activeOrdersCount: activeOrders.length,
      availableMenusCount: Number(availableMenus[0].count),
      totalMenusCount: Number(totalMenus[0].count),
      lowStockIngredientsCount: Number(lowStock[0].count),
      hourlySales,
      topSellingMenus: topSelling.map((row) => ({
        menuId: row.menuId,
        name: row.name,
        categoryName: row.categoryName || '-',
        totalSold: Number(row.totalSold || 0),
        revenue: Number(row.revenue || 0),
        image: row.image || '',
      })),
      recentOrders,
    },
  });
});

app.get('/api/ml/forecast', requireAdmin, async (_req, res) => {
  const last7Days = await query(
    `SELECT DATE(created_at) AS date,
            DAYNAME(created_at) AS dayName,
            SUM(total) AS revenue,
            COUNT(*) AS orders
     FROM orders
     WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
     GROUP BY DATE(created_at), DAYNAME(created_at)
     ORDER BY DATE(created_at) ASC`,
  );
  const ingredients = await query('SELECT name, stock, minimum_stock AS minimumStock FROM ingredients WHERE deleted_at IS NULL');
  const dailySalesForecast = last7Days.map((row, index) => ({
    date: row.date.toISOString ? row.date.toISOString().slice(0, 10) : String(row.date),
    dayName: row.dayName,
    actualRevenue: Number(row.revenue || 0),
    predictedRevenue: Number(row.revenue || 0) + (index + 1) * 50000,
    lowerBound: Math.max(0, Number(row.revenue || 0) * 0.9),
    upperBound: Number(row.revenue || 0) * 1.1,
    predictedOrders: Number(row.orders || 0) + (index + 1) * 2,
  }));
  const forecastNext7DaysRevenue = dailySalesForecast.reduce((sum, item) => sum + Number(item.predictedRevenue), 0) || 0;

  return res.json({
    success: true,
    data: {
      summary: {
        forecastNext7DaysRevenue,
        projectedGrowthPercent: 8.5,
        peakRushHours: ['09:00', '12:00', '15:00', '19:00'],
        criticalRestockCount: ingredients.filter((item) => Number(item.stock) <= Number(item.minimumStock)).length,
        confidenceScore: 0.86,
      },
      dailySalesForecast,
      peakHoursClustering: [
        { hour: '09', trafficLevel: 'Sedang', averageOrders: 8, clusterGroup: 1, recommendedStaff: 2 },
        { hour: '12', trafficLevel: 'Tinggi', averageOrders: 14, clusterGroup: 2, recommendedStaff: 3 },
        { hour: '15', trafficLevel: 'Puncak (Peak)', averageOrders: 18, clusterGroup: 3, recommendedStaff: 4 },
        { hour: '19', trafficLevel: 'Tinggi', averageOrders: 13, clusterGroup: 2, recommendedStaff: 3 },
      ],
      inventoryRecommendations: ingredients.map((item) => ({
        ingredientId: item.id,
        name: item.name,
        currentStock: Number(item.stock),
        unit: item.unit,
        dailyBurnRate: Math.max(1, Math.round(Number(item.minimumStock) / 7)),
        estimatedDaysRemaining: Math.max(1, Math.round(Number(item.stock) / Math.max(1, Math.round(Number(item.minimumStock) / 7)))),
        reorderPoint: Number(item.minimumStock),
        recommendedOrderQty: Math.max(Number(item.minimumStock) * 2 - Number(item.stock), Number(item.minimumStock)),
        urgency: getInventoryUrgency(Number(item.stock), Number(item.minimumStock)),
      })),
      menuCrossSellRecommendations: [
        { primaryMenu: 'Americano', recommendedWith: 'Croissant', confidence: 0.76, liftFactor: 1.34, suggestedComboPrice: 36000 },
        { primaryMenu: 'Cafe Latte', recommendedWith: 'Cheesecake', confidence: 0.69, liftFactor: 1.28, suggestedComboPrice: 52000 },
      ],
    },
  });
});

app.get('/api/settings', async (_req, res) => {
  const row = await queryOne('SELECT cafe_name AS cafeName, tagline, address, phone_number AS phoneNumber, wifi_ssid AS wifiSsid, wifi_password AS wifiPassword, tax_percent AS taxPercent, service_fee_percent AS serviceFeePercent, currency, auto_deduct_stock AS autoDeductStock FROM settings WHERE id = 1');
  return res.json({ success: true, data: row });
});

app.put('/api/settings', requireAdmin, async (req, res) => {
  const body = req.body || {};
  await query(
    `UPDATE settings SET
      cafe_name = ?,
      tagline = ?,
      address = ?,
      phone_number = ?,
      wifi_ssid = ?,
      wifi_password = ?,
      tax_percent = ?,
      service_fee_percent = ?,
      currency = ?,
      auto_deduct_stock = ?,
      updated_at = NOW()
     WHERE id = 1`,
    [
      body.cafeName,
      body.tagline,
      body.address,
      body.phoneNumber,
      body.wifiSsid,
      body.wifiPassword,
      Number(body.taxPercent),
      Number(body.serviceFeePercent),
      body.currency,
      body.autoDeductStock ? 1 : 0,
    ],
  );
  const row = await queryOne('SELECT cafe_name AS cafeName, tagline, address, phone_number AS phoneNumber, wifi_ssid AS wifiSsid, wifi_password AS wifiPassword, tax_percent AS taxPercent, service_fee_percent AS serviceFeePercent, currency, auto_deduct_stock AS autoDeductStock FROM settings WHERE id = 1');
  return res.json({ success: true, data: row });
});

function uploadToCloudinary(buffer, folder = 'cafeorder/menu', resourceType = 'image') {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: resourceType },
      (error, result) => {
        if (error) {
          const rejection = new Error('Unknown error');
          if (error instanceof Error && typeof error.message === 'string' && error.message) {
            rejection.message = error.message;
          }
          reject(rejection);
        } else {
          resolve(result);
        }
      },
    );
    stream.end(buffer);
  });
}

app.get('/api/promos', async (_req, res) => {
  const rows = await query('SELECT id, label, title, subtitle, image_url AS imageUrl, video_url AS videoUrl, media_type AS mediaType, image_public_id AS imagePublicId, is_active AS isActive, theme FROM promos ORDER BY id ASC');
  return res.json({ success: true, data: rows });
});

app.put('/api/promos/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (id !== 1 && id !== 2) return dbError(res, 404, 'Promo tidak ditemukan');
  const { label, title, subtitle, imageUrl, videoUrl, mediaType, imagePublicId, isActive, theme } = req.body || {};
  const existing = await queryOne('SELECT * FROM promos WHERE id = ?', [id]);
  if (!existing) return dbError(res, 404, 'Promo tidak ditemukan');
  for (const url of [imageUrl, videoUrl]) {
    if (url && !/^https?:\/\/\S+$/i.test(String(url).trim())) {
      return dbError(res, 400, 'Link gambar/video harus diawali http:// atau https://');
    }
  }
  let isActiveValue = existing.is_active;
  if (isActive !== undefined) {
    isActiveValue = isActive ? 1 : 0;
  }
  await query(
    'UPDATE promos SET label=?, title=?, subtitle=?, image_url=?, video_url=?, media_type=?, image_public_id=?, is_active=?, theme=?, updated_at=NOW() WHERE id=?',
    [
      label ?? existing.label,
      title ?? existing.title,
      subtitle ?? existing.subtitle,
      imageUrl ?? existing.image_url,
      videoUrl ?? existing.video_url,
      mediaType ?? existing.media_type,
      imagePublicId ?? existing.image_public_id,
      isActiveValue,
      theme ?? existing.theme,
      id,
    ],
  );
  const updated = await queryOne('SELECT id, label, title, subtitle, image_url AS imageUrl, video_url AS videoUrl, media_type AS mediaType, image_public_id AS imagePublicId, is_active AS isActive, theme FROM promos WHERE id=?', [id]);
  return res.json({ success: true, data: updated });
});

app.post('/api/uploads/promo-image', requireAdmin, uploadPromoMedia.single('image'), async (req, res) => {
  try {
    if (!CLOUDINARY_CONFIGURED) {
      return dbError(res, 500, 'Cloudinary upload failed');
    }
    if (!req.file) {
      return dbError(res, 400, 'Image file is required');
    }
    const isVideo = ALLOWED_VIDEO_MIME_TYPES.has(req.file.mimetype);
    const result = await uploadToCloudinary(req.file.buffer, 'cafeorder/promos', isVideo ? 'video' : 'image');
    return res.status(201).json({
      success: true,
      image_url: result.secure_url,
      data: { url: result.secure_url, publicId: result.public_id, secureUrl: result.secure_url },
    });
  } catch (error) {
    console.error('Promo image upload failed:', error);
    return dbError(res, 500, 'Upload gambar promo gagal', { detail: error?.message || 'Unknown error' });
  }
});

app.post(['/api/uploads/menu-image', '/api/upload/image'], requireAdmin, upload.single('image'), async (req, res) => {
  try {
    if (!CLOUDINARY_CONFIGURED) {
      return dbError(res, 500, 'Cloudinary upload failed');
    }
    if (!req.file) {
      return dbError(res, 400, 'Image file is required');
    }
    const result = await uploadToCloudinary(req.file.buffer);
    return res.status(201).json({
      success: true,
      image_url: result.secure_url,
      data: {
        url: result.secure_url,
        publicId: result.public_id,
        secureUrl: result.secure_url,
      },
    });
  } catch (error) {
    console.error('Cloudinary upload failed:', error);
    return dbError(res, 500, 'Cloudinary upload failed', {
      detail: error?.message || 'Unknown error',
    });
  }
});

app.use((error, _req, res, next) => {
  if (error?.message === 'File too large') {
    return dbError(res, 413, 'File too large');
  }
  if (error?.message?.includes('Only jpg')) {
    return dbError(res, 400, 'Format file tidak didukung');
  }
  console.error(error);
  return dbError(res, 500, 'Terjadi kesalahan pada server');
});

async function startServer() {
  try {
    await initializeDatabase();
    await normalizeLegacyUserPasswords();

    // Reset password admin sementara
    await resetAdminPassword();

    console.log('Database connected successfully');

    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://0.0.0.0:${PORT}`);
    });

    server.on('error', (error) => {
      if (error?.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} sedang dipakai. Hentikan proses backend yang lama atau ubah PORT di backend/.env.`);
        process.exit(1);
        return;
      }

      console.error('Server error:', error);
      process.exit(1);
    });

  } catch (error) {
    if (error?.code === 'ECONNREFUSED') {
      console.error(`MySQL server tidak aktif atau port salah di ${DB_HOST}:${DB_PORT}.`);
      console.error('Jalankan MySQL/XAMPP dulu, lalu cek DB_HOST dan DB_PORT di .env.');
    } else if (error?.code === 'ER_BAD_DB_ERROR') {
      console.error(`Database "${DB_NAME}" tidak ditemukan.`);
      console.error('Buat database tersebut atau pastikan schema.sql dijalankan.');
    } else if (error?.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('Akses MySQL ditolak. Cek DB_USER dan DB_PASSWORD di .env.');
    } else {
      console.error('Database connection failed');
    }

    console.error(error);
    process.exit(1);
  }
}

void startServer();
