import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Pidgin English welcome message in console
console.log('🇱🇷 LHCMS don ready! You fit start work now.');
console.log('🇱🇷 If power cut, no worry — your data dey safe.');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);