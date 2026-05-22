// test-power-loss.js
// Run this to verify the system survives power loss

const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('=== LHCMS LEC Power-Loss Test ===\n');

// 1. Check if SQLite WAL mode is enabled
const dbPath = path.join(__dirname, 'database', 'lhcms.db');
if (fs.existsSync(dbPath)) {
  console.log('✅ Database found');
  
  const walPath = dbPath + '-wal';
  if (fs.existsSync(walPath)) {
    console.log('✅ WAL mode active (wal file exists)');
  } else {
    console.log('⚠️ WAL file not found - may not be enabled');
  }
} else {
  console.log('❌ Database not found. Run the app first.');
}

console.log('\n=== Manual LEC Test Instructions ===');
console.log('1. Start the app and register a test patient');
console.log('2. While typing, UNPLUG the laptop from power');
console.log('3. Wait 30 seconds');
console.log('4. Plug power back and restart the app');
console.log('5. Check if the patient data is still there');
console.log('\nExpected result: NO DATA LOSS\n');

console.log('=== USB Backup Test ===');
console.log('1. Insert a USB drive');
console.log('2. Check if system detects it (look for USB icon)');
console.log('3. Close the app');
console.log('4. Check USB drive for backup file\n');

console.log('=== Grandma Test ===');
console.log('Give the app to a 58+ year old staff member.');
console.log('Ask them to find a patient by name.');
console.log('Expected: Under 10 seconds.\n');