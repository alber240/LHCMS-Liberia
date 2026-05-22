const { ipcMain } = require('electron');
const { getDb } = require('../database/init');

let writeInterval = null;

function setupAutoSave() {
  // Handle database queries from renderer
  ipcMain.handle('db:query', async (event, sql, params = []) => {
    return executeQuery(sql, params);
  });
  
  ipcMain.handle('db:transaction', async (event, queries) => {
    return executeTransaction(queries);
  });
  
  // Periodic WAL checkpoint (every 5 seconds)
  writeInterval = setInterval(() => {
    try {
      const db = getDb();
      if (db) {
        db.pragma('wal_checkpoint(PASSIVE)');
      }
    } catch (error) {
      console.error('Auto-flush error:', error);
    }
  }, 5000);
  
  console.log('Auto-save system initialized');
}

function executeQuery(sql, params) {
  const db = getDb();
  const sqlUpper = sql.trim().toUpperCase();
  
  try {
    if (sqlUpper.startsWith('SELECT')) {
      const stmt = db.prepare(sql);
      return stmt.all(params);
    } else {
      // For write queries
      const stmt = db.prepare(sql);
      const result = stmt.run(params);
      // Force WAL checkpoint for durability
      db.pragma('wal_checkpoint(PASSIVE)');
      return { lastID: result.lastInsertRowid, changes: result.changes };
    }
  } catch (error) {
    console.error('Query error:', error);
    throw error;
  }
}

function executeTransaction(queries) {
  const db = getDb();
  
  try {
    db.exec('BEGIN TRANSACTION');
    
    const results = [];
    for (const query of queries) {
      const stmt = db.prepare(query.sql);
      const result = stmt.run(query.params || []);
      results.push({ lastID: result.lastInsertRowid, changes: result.changes });
    }
    
    db.exec('COMMIT');
    db.pragma('wal_checkpoint(TRUNCATE)');
    return results;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function stopAutoSave() {
  if (writeInterval) {
    clearInterval(writeInterval);
    writeInterval = null;
  }
}

module.exports = { setupAutoSave, stopAutoSave };