const fs = require('fs');
const path = require('path');
const { getDb, saveDatabase } = require('../database/init');

let backupInterval = null;

function startUSBBackupMonitor() {
  backupInterval = setInterval(scanAndBackup, 60000);
  console.log('USB backup monitor started');
}

async function scanAndBackup() {
  try {
    const usbDrives = getUSBDrives();
    
    if (usbDrives.length === 0) {
      return;
    }
    
    // Auto-backup to first available USB
    for (const drive of usbDrives) {
      await backupToUSB(drive);
    }
  } catch (error) {
    console.error('USB backup error:', error);
  }
}

function getUSBDrives() {
  const drives = [];
  for (let i = 68; i <= 90; i++) {
    const driveLetter = String.fromCharCode(i) + ':\\';
    try {
      fs.accessSync(driveLetter, fs.constants.R_OK | fs.constants.W_OK);
      if (driveLetter !== 'C:\\') {
        drives.push(driveLetter);
      }
    } catch (err) {}
  }
  return drives;
}

async function backupToUSB(destinationPath) {
  const dbPath = path.join(__dirname, '../../database/lhcms.db');
  const backupFileName = `lhcms_backup_${formatDate(new Date())}.db`;
  const backupPath = path.join(destinationPath, backupFileName);
  
  try {
    // First save the current database
    saveDatabase();
    
    // Copy file
    fs.copyFileSync(dbPath, backupPath);
    
    console.log(`Backup successful to ${backupPath}`);
    
    // Delete old backups (keep last 5)
    cleanOldBackups(destinationPath);
  } catch (error) {
    console.error(`Backup failed:`, error);
  }
}

function cleanOldBackups(destinationPath) {
  try {
    const files = fs.readdirSync(destinationPath)
      .filter(f => f.startsWith('lhcms_backup_') && f.endsWith('.db'))
      .map(f => ({ name: f, path: path.join(destinationPath, f), time: fs.statSync(path.join(destinationPath, f)).mtime }))
      .sort((a, b) => b.time - a.time);
    
    const toDelete = files.slice(5);
    for (const file of toDelete) {
      fs.unlinkSync(file.path);
    }
  } catch (error) {}
}

function formatDate(date) {
  return date.toISOString().slice(0, 19).replace(/:/g, '-');
}

function stopUSBBackupMonitor() {
  if (backupInterval) {
    clearInterval(backupInterval);
    backupInterval = null;
  }
}

module.exports = { startUSBBackupMonitor, stopUSBBackupMonitor, backupToUSB, getUSBDrives };