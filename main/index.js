const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { initDatabase, getDb, closeDb, saveDatabase } = require('./database/init');
const { startUSBBackupMonitor } = require('./backup/usb-backup');

let mainWindow = null;
let isShuttingDown = false;

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      await initDatabase();
      startUSBBackupMonitor();
      setupIpcHandlers();
      createWindow();
    } catch (error) {
      console.error('Startup error:', error);
      dialog.showErrorBox('Startup Failed', error.message);
      app.quit();
    }
  });
}

function setupIpcHandlers() {
  // Handle database queries from renderer
  ipcMain.handle('db:query', async (event, sql, params = []) => {
    try {
      const db = getDb();
      if (!db) {
        throw new Error('Database not initialized');
      }
      
      // Check if it's a SELECT query
      const isSelect = sql.trim().toUpperCase().startsWith('SELECT');
      
      if (isSelect) {
        // For SELECT, return all rows
        const stmt = db.prepare(sql);
        const results = stmt.get(params);
        // Return as array for compatibility
        if (results && typeof results === 'object' && !Array.isArray(results)) {
          return [results];
        }
        return results || [];
      } else {
        // For INSERT/UPDATE/DELETE
        const stmt = db.prepare(sql);
        const result = stmt.run(params);
        saveDatabase(); // Save after each write
        return { lastID: result.lastInsertRowid, changes: result.changes };
      }
    } catch (error) {
      console.error('Query error:', error);
      throw error;
    }
  });
  
  // Handle audit log
  ipcMain.handle('audit:log', async (event, action, details) => {
    try {
      const db = getDb();
      const stmt = db.prepare(`
        INSERT INTO audit_log (user_id, action, details, ip_address, created_at)
        VALUES (0, ?, ?, 'renderer', datetime('now'))
      `);
      stmt.run(action, details);
      saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('Audit log error:', error);
      return { success: false, error: error.message };
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 1024,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    show: false,
    backgroundColor: '#f3f4f6',
    title: 'LHCMS - Liberia Hospital & Clinic Management System'
  });

  const isDev = process.argv.includes('--dev');
  
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });

  mainWindow.on('close', async (event) => {
    if (!isShuttingDown) {
      event.preventDefault();
      await gracefulShutdown();
    }
  });
}

async function gracefulShutdown() {
  isShuttingDown = true;
  console.log('Saving database before shutdown...');
  saveDatabase();
  closeDb();
  app.quit();
}

process.on('uncaughtException', async (error) => {
  console.error('Uncaught exception:', error);
  saveDatabase();
  process.exit(1);
});

module.exports = { gracefulShutdown };