// Script darurat untuk reset password user (misalnya admin yang lupa password)
// langsung lewat database, tanpa lewat API/login.
//
// Cara pakai (dari folder backend/):
//   node reset-password.js <email> <passwordBaru>
//
// Contoh:
//   node reset-password.js admin@cafe.com admin123
//
// Script ini membaca koneksi database dari file .env (folder backend/),
// sama seperti index.js.

require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_PORT = process.env.DB_PORT || 3306;
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'cafeorder_db';

async function main() {
  const [email, newPassword] = process.argv.slice(2);

  if (!email || !newPassword) {
    console.error('Penggunaan: node reset-password.js <email> <passwordBaru>');
    console.error('Contoh   : node reset-password.js admin@cafe.com admin123');
    process.exit(1);
  }

  if (newPassword.length < 6) {
    console.error('Password baru minimal 6 karakter.');
    process.exit(1);
  }

  const conn = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
  });

  try {
    const [users] = await conn.execute('SELECT id, name, email, role FROM users WHERE email = ?', [email]);
    if (!users.length) {
      throw new Error(`User dengan email "${email}" tidak ditemukan.`);
    }
    const user = users[0];

    const hashed = await bcrypt.hash(newPassword, 10);
    await conn.execute('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?', [hashed, user.id]);

    console.log(`Password untuk "${user.name}" (${user.email}, role: ${user.role}) berhasil direset.`);
    console.log('Silakan login menggunakan password baru tersebut.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Gagal reset password:', err.message);
  process.exit(1);
});
