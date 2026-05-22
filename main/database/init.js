const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, '../../database/lhcms.db');
let db = null;

async function initDatabase() {
  // Ensure database directory exists
  const dbDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  
  // Load SQLite WASM
  const SQL = await initSqlJs({
    locateFile: () => require.resolve('sql.js/dist/sql-wasm.wasm')
  });
  
  // Check if database file exists
  let dbData = null;
  if (fs.existsSync(DB_PATH)) {
    dbData = new Uint8Array(fs.readFileSync(DB_PATH));
  }
  
  // Create database
  db = new SQL.Database(dbData);
  
  console.log('Database opened with sql.js (pure JavaScript - no compilation)');
  
  createTables(db);
  seedInitialData(db);
  saveDatabase();
  
  return db;
}

function createTables(db) {
  // Enable foreign keys
  db.exec('PRAGMA foreign_keys = ON;');
  
  const schema = `
    -- Users & Roles
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'matron', 'cashier', 'pharmacist', 'records', 'doctor', 'lab_tech')),
      is_active INTEGER DEFAULT 1,
      last_login TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      created_by INTEGER
    );
    
    -- Audit Log
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      details TEXT,
      ip_address TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    
    -- Settings
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_by INTEGER
    );
    
    -- Backup log
    CREATE TABLE IF NOT EXISTS backup_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      backup_type TEXT NOT NULL,
      destination TEXT NOT NULL,
      status TEXT NOT NULL,
      file_size INTEGER,
      error_message TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    
    -- Sync queue
    CREATE TABLE IF NOT EXISTS sync_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_name TEXT NOT NULL,
      record_id INTEGER NOT NULL,
      operation TEXT NOT NULL,
      data TEXT,
      synced INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      synced_at TEXT
    );
  `;
  
  db.exec(schema);
  console.log('Tables created/verified');
}

function seedInitialData(db) {
  const defaultPasswordHash = bcrypt.hashSync('Admin2024', 10);
  
  // Check if users exist
  const userCount = db.exec('SELECT COUNT(*) as count FROM users');
  if (userCount.length === 0 || userCount[0].values[0][0] === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (username, password_hash, full_name, role, is_active)
      VALUES (?, ?, ?, ?, 1)
    `);
    
    const users = [
      ['admin', defaultPasswordHash, 'System Administrator', 'admin'],
      ['matron', defaultPasswordHash, 'Head Matron', 'matron'],
      ['cashier', defaultPasswordHash, 'Head Cashier', 'cashier'],
      ['pharmacist', defaultPasswordHash, 'Chief Pharmacist', 'pharmacist'],
      ['records', defaultPasswordHash, 'Health Records Officer', 'records'],
      ['doctor', defaultPasswordHash, 'Chief Clinician', 'doctor']
    ];
    
    for (const user of users) {
      insertUser.run(user);
    }
    console.log('Users seeded');
  }
  
  // Check if settings exist
  const settingsCount = db.exec('SELECT COUNT(*) as count FROM settings');
  if (settingsCount.length === 0 || settingsCount[0].values[0][0] === 0) {
    const insertSetting = db.prepare(`
      INSERT INTO settings (key, value)
      VALUES (?, ?)
    `);
    
    const settings = [
      ['exchange_rate_lrd_per_usd', '180'],
      ['hospital_name', 'Liberia Clinic'],
      ['hospital_address', 'Monrovia, Liberia'],
      ['hospital_phone', '0888-123-456'],
      ['receipt_footer', 'Thank you for choosing us. God bless you.'],
      ['auto_backup_enabled', '1'],
      ['auto_backup_usb1_path', ''],
      ['auto_backup_usb2_path', '']
    ];
    
    for (const setting of settings) {
      insertSetting.run(setting);
    }
    console.log('Settings seeded');
  }
}

function saveDatabase() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
    console.log('Database saved to disk');
  }
}

function getDb() {
  return db;
}

function executeQuery(sql, params = []) {
  try {
    const stmt = db.prepare(sql);
    return stmt.run(params);
  } catch (error) {
    console.error('Query error:', error);
    throw error;
  }
}

function closeDb() {
  if (db) {
    saveDatabase();
    db.close();
  }
}

module.exports = { initDatabase, getDb, closeDb, saveDatabase, executeQuery };