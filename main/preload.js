// main/preload.js
const { contextBridge, ipcRenderer } = require('electron');

console.log('Preload script loading...');

// Expose protected APIs to renderer
contextBridge.exposeInMainWorld('api', {
  db: {
    query: async (sql, params) => {
      console.log('db.query called:', sql, params);
      return await ipcRenderer.invoke('db:query', sql, params);
    }
  },
  audit: {
    log: async (action, details) => {
      console.log('audit.log called:', action, details);
      return await ipcRenderer.invoke('audit:log', action, details);
    }
  },
  backup: {
    getUSBDrives: async () => {
      return await ipcRenderer.invoke('backup:getUSBDrives');
    }
  }
});

console.log('Preload script loaded, API exposed');