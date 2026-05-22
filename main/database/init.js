const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, '../../database/lhcms.db');
let db = null;

async function initDatabase() {
  try {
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
    console.log('✅ Database opened with sql.js');
    
    // Enable foreign keys
    db.exec('PRAGMA foreign_keys = ON;');
    
    // Create all tables
    createAllTables(db);
    
    // Seed initial data
    seedInitialData(db);
    
    // Save database
    saveDatabase();
    
    return db;
  } catch (error) {
    console.error('Database initialization error:', error);
    throw error;
  }
}

function createAllTables(db) {
  const schema = `
    -- ============================================
    -- CORE TABLES (Phase 0)
    -- ============================================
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
    
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      details TEXT,
      ip_address TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_by INTEGER
    );
    
    CREATE TABLE IF NOT EXISTS backup_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      backup_type TEXT NOT NULL,
      destination TEXT NOT NULL,
      status TEXT NOT NULL,
      file_size INTEGER,
      error_message TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    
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
    
    -- ============================================
    -- PATIENT MANAGEMENT
    -- ============================================
    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_number TEXT UNIQUE NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      date_of_birth TEXT,
      gender TEXT CHECK(gender IN ('M', 'F', 'Other')),
      phone TEXT,
      alternate_phone TEXT,
      address TEXT,
      emergency_contact TEXT,
      emergency_phone TEXT,
      profile_photo TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS patient_visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_number TEXT UNIQUE NOT NULL,
      patient_id INTEGER NOT NULL,
      visit_date TEXT DEFAULT CURRENT_TIMESTAMP,
      visit_type TEXT CHECK(visit_type IN ('OPD', 'IPD', 'ER', 'ANC', 'Lab')),
      triage_priority TEXT CHECK(triage_priority IN ('Emergent', 'Urgent', 'Non-urgent')),
      chief_complaint TEXT,
      referred_from TEXT,
      referred_to TEXT,
      status TEXT DEFAULT 'Active',
      closed_at TEXT,
      FOREIGN KEY (patient_id) REFERENCES patients(id)
    );
    
    -- ============================================
    -- CLINICAL
    -- ============================================
    CREATE TABLE IF NOT EXISTS vitals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER NOT NULL,
      temperature REAL,
      blood_pressure_systolic INTEGER,
      blood_pressure_diastolic INTEGER,
      heart_rate INTEGER,
      respiratory_rate INTEGER,
      oxygen_saturation INTEGER,
      weight REAL,
      height REAL,
      pain_score INTEGER CHECK(pain_score BETWEEN 0 AND 10),
      recorded_at TEXT DEFAULT CURRENT_TIMESTAMP,
      recorded_by INTEGER,
      FOREIGN KEY (visit_id) REFERENCES patient_visits(id)
    );
    
    CREATE TABLE IF NOT EXISTS clinical_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER NOT NULL,
      note_type TEXT CHECK(note_type IN ('Doctor', 'Nurse', 'Progress', 'Discharge')),
      content TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      created_by INTEGER,
      FOREIGN KEY (visit_id) REFERENCES patient_visits(id)
    );
    
    CREATE TABLE IF NOT EXISTS diagnoses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER NOT NULL,
      icd10_code TEXT,
      diagnosis TEXT NOT NULL,
      diagnosis_type TEXT CHECK(diagnosis_type IN ('Primary', 'Secondary', 'Chronic')),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (visit_id) REFERENCES patient_visits(id)
    );
    
    -- ============================================
    -- FINANCIAL
    -- ============================================
    CREATE TABLE IF NOT EXISTS fee_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      is_active INTEGER DEFAULT 1
    );
    
    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category_id INTEGER,
      price_lrd REAL NOT NULL,
      price_usd REAL NOT NULL,
      is_active INTEGER DEFAULT 1,
      FOREIGN KEY (category_id) REFERENCES fee_categories(id)
    );
    
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_number TEXT UNIQUE NOT NULL,
      visit_id INTEGER NOT NULL,
      payment_date TEXT DEFAULT CURRENT_TIMESTAMP,
      amount_lrd REAL DEFAULT 0,
      amount_usd REAL DEFAULT 0,
      payment_method TEXT CHECK(payment_method IN ('Cash', 'MobileMoney', 'BankTransfer', 'Insurance')),
      mobile_money_provider TEXT CHECK(mobile_money_provider IN ('MTN', 'Orange', 'None')),
      mobile_money_transaction_id TEXT,
      is_void INTEGER DEFAULT 0,
      void_reason TEXT,
      collected_by INTEGER,
      FOREIGN KEY (visit_id) REFERENCES patient_visits(id)
    );
    
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      expense_date TEXT DEFAULT CURRENT_TIMESTAMP,
      category TEXT CHECK(category IN ('Salaries', 'Medicines', 'Utilities', 'Maintenance', 'Equipment', 'Other')),
      description TEXT NOT NULL,
      amount_lrd REAL,
      amount_usd REAL,
      receipt_photo TEXT,
      approval_status TEXT DEFAULT 'Pending',
      approved_by INTEGER,
      approved_at TEXT,
      created_by INTEGER
    );
    
    -- ============================================
    -- PHARMACY
    -- ============================================
    CREATE TABLE IF NOT EXISTS drugs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      generic_name TEXT,
      category TEXT,
      batch_number TEXT,
      expiry_date TEXT NOT NULL,
      supplier TEXT,
      quantity_in_stock INTEGER DEFAULT 0,
      unit_type TEXT CHECK(unit_type IN ('Tablet', 'Capsule', 'ML', 'Vial', 'Pack')),
      price_per_unit_lrd REAL,
      price_per_unit_usd REAL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS drug_dispensations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER NOT NULL,
      drug_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      dispensed_at TEXT DEFAULT CURRENT_TIMESTAMP,
      dispensed_by INTEGER,
      FOREIGN KEY (visit_id) REFERENCES patient_visits(id),
      FOREIGN KEY (drug_id) REFERENCES drugs(id)
    );
    
    -- ============================================
    -- LABORATORY
    -- ============================================
    CREATE TABLE IF NOT EXISTS lab_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      normal_range TEXT,
      unit TEXT,
      price_lrd REAL,
      price_usd REAL
    );
    
    CREATE TABLE IF NOT EXISTS lab_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER NOT NULL,
      test_id INTEGER NOT NULL,
      requested_at TEXT DEFAULT CURRENT_TIMESTAMP,
      requested_by INTEGER,
      specimen_collected INTEGER DEFAULT 0,
      result_value TEXT,
      result_notes TEXT,
      is_critical INTEGER DEFAULT 0,
      resulted_at TEXT,
      resulted_by INTEGER,
      status TEXT DEFAULT 'Pending',
      FOREIGN KEY (visit_id) REFERENCES patient_visits(id),
      FOREIGN KEY (test_id) REFERENCES lab_tests(id)
    );
    
    -- ============================================
    -- INPATIENT
    -- ============================================
    CREATE TABLE IF NOT EXISTS wards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      floor TEXT,
      is_active INTEGER DEFAULT 1
    );
    
    CREATE TABLE IF NOT EXISTS beds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ward_id INTEGER NOT NULL,
      bed_number TEXT NOT NULL,
      status TEXT DEFAULT 'Available',
      status_updated_at TEXT,
      FOREIGN KEY (ward_id) REFERENCES wards(id)
    );
    
    CREATE TABLE IF NOT EXISTS admissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER NOT NULL,
      bed_id INTEGER NOT NULL,
      admission_date TEXT DEFAULT CURRENT_TIMESTAMP,
      expected_discharge_date TEXT,
      actual_discharge_date TEXT,
      discharge_summary TEXT,
      status TEXT DEFAULT 'Active',
      FOREIGN KEY (visit_id) REFERENCES patient_visits(id),
      FOREIGN KEY (bed_id) REFERENCES beds(id)
    );
    
    -- ============================================
    -- REFERRALS & MORTALITY
    -- ============================================
    CREATE TABLE IF NOT EXISTS referrals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_id INTEGER NOT NULL,
      referral_to TEXT NOT NULL,
      referral_reason TEXT,
      referral_date TEXT DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'Sent',
      return_date TEXT,
      return_findings TEXT,
      FOREIGN KEY (visit_id) REFERENCES patient_visits(id)
    );
    
    CREATE TABLE IF NOT EXISTS mortality (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      visit_id INTEGER NOT NULL,
      death_date TEXT DEFAULT CURRENT_TIMESTAMP,
      cause_of_death TEXT,
      category TEXT CHECK(category IN ('Maternal', 'Perinatal', 'Child', 'Adult')),
      death_certificate_issued INTEGER DEFAULT 0,
      reported_to_dhis2 INTEGER DEFAULT 0,
      FOREIGN KEY (patient_id) REFERENCES patients(id),
      FOREIGN KEY (visit_id) REFERENCES patient_visits(id)
    );
    
    -- ============================================
    -- COLD CHAIN
    -- ============================================
    CREATE TABLE IF NOT EXISTS refrigerators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT,
      min_temp REAL,
      max_temp REAL
    );
    
    CREATE TABLE IF NOT EXISTS cold_chain_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      refrigerator_id INTEGER NOT NULL,
      temperature REAL NOT NULL,
      reading_time TEXT DEFAULT CURRENT_TIMESTAMP,
      is_alert INTEGER DEFAULT 0,
      recorded_by INTEGER,
      FOREIGN KEY (refrigerator_id) REFERENCES refrigerators(id)
    );
    
    -- ============================================
    -- STAFF & PAYROLL
    -- ============================================
    CREATE TABLE IF NOT EXISTS staff (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_number TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL,
      department TEXT,
      phone TEXT,
      email TEXT,
      salary_lrd REAL,
      salary_usd REAL,
      hire_date TEXT,
      contract_end_date TEXT,
      is_active INTEGER DEFAULT 1
    );
    
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_id INTEGER NOT NULL,
      clock_in TEXT,
      clock_out TEXT,
      date TEXT DEFAULT CURRENT_DATE,
      hours_worked REAL,
      overtime_hours REAL,
      FOREIGN KEY (staff_id) REFERENCES staff(id)
    );
    
    -- Indexes
    CREATE INDEX IF NOT EXISTS idx_patients_number ON patients(patient_number);
    CREATE INDEX IF NOT EXISTS idx_patients_name ON patients(last_name, first_name);
    CREATE INDEX IF NOT EXISTS idx_visits_patient ON patient_visits(patient_id);
    CREATE INDEX IF NOT EXISTS idx_visits_date ON patient_visits(visit_date);
    CREATE INDEX IF NOT EXISTS idx_payments_receipt ON payments(receipt_number);
    CREATE INDEX IF NOT EXISTS idx_drugs_expiry ON drugs(expiry_date);
  `;
  
  db.exec(schema);
  console.log('✅ All tables created/verified');
}

function seedInitialData(db) {
  const defaultPasswordHash = bcrypt.hashSync('Admin2024', 10);
  
  // Check if users exist
  let userCount = 0;
  try {
    const result = db.exec('SELECT COUNT(*) as count FROM users');
    userCount = result[0]?.values[0]?.[0] || 0;
  } catch (e) {
    userCount = 0;
  }
  
  if (userCount === 0) {
    console.log('Seeding users...');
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
      ['doctor', defaultPasswordHash, 'Chief Clinician', 'doctor'],
      ['lab_tech', defaultPasswordHash, 'Laboratory Technician', 'lab_tech']
    ];
    
    for (const user of users) {
      insertUser.run(user);
    }
    console.log('✅ 7 users seeded');
  }
  
  // Check if fee categories exist
  let categoryCount = 0;
  try {
    const result = db.exec('SELECT COUNT(*) as count FROM fee_categories');
    categoryCount = result[0]?.values[0]?.[0] || 0;
  } catch (e) {
    categoryCount = 0;
  }
  
  if (categoryCount === 0) {
    console.log('Seeding fee categories...');
    const insertCategory = db.prepare(`INSERT INTO fee_categories (name, description) VALUES (?, ?)`);
    
    const categories = [
      ['Consultation', 'Doctor consultation fees'],
      ['Laboratory', 'Lab tests and investigations'],
      ['Pharmacy', 'Medications and drugs'],
      ['Admission', 'Ward and bed charges'],
      ['Surgery', 'Surgical procedures'],
      ['Maternity', 'Maternity and delivery services']
    ];
    
    for (const cat of categories) {
      insertCategory.run(cat);
    }
    console.log('✅ Fee categories seeded');
  }
  
  // Check if settings exist
  let settingsCount = 0;
  try {
    const result = db.exec('SELECT COUNT(*) as count FROM settings');
    settingsCount = result[0]?.values[0]?.[0] || 0;
  } catch (e) {
    settingsCount = 0;
  }
  
  if (settingsCount === 0) {
    console.log('Seeding settings...');
    const insertSetting = db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`);
    
    const settings = [
      ['exchange_rate_lrd_per_usd', '180'],
      ['hospital_name', 'LHCMS Liberia Hospital'],
      ['hospital_address', 'Monrovia, Liberia'],
      ['hospital_phone', '0888-123-456'],
      ['receipt_footer', 'Thank you for choosing us. God bless you.'],
      ['auto_backup_enabled', '1'],
      ['system_version', '1.0.0']
    ];
    
    for (const setting of settings) {
      insertSetting.run(setting);
    }
    console.log('✅ Settings seeded');
  }
  
  console.log('🎉 Initial data seeding complete!');
}

function saveDatabase() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
    console.log('💾 Database saved to disk');
  }
}

function getDb() {
  return db;
}

function closeDb() {
  if (db) {
    saveDatabase();
    db.close();
    console.log('Database closed');
  }
}

module.exports = { initDatabase, getDb, closeDb, saveDatabase };