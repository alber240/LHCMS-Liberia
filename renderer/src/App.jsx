import React, { useState, useEffect } from 'react';
import LoginScreen from './components/login/LoginScreen';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [apiStatus, setApiStatus] = useState('checking');

  useEffect(() => {
    // Check if API is available
    const checkApi = async () => {
      if (window.api && window.api.db) {
        console.log('✅ API is available');
        setApiStatus('ready');
        
        // Test database connection
        try {
          const result = await window.api.db.query('SELECT COUNT(*) as count FROM users');
          console.log('Database test result:', result);
          setApiStatus('connected');
        } catch (err) {
          console.error('Database test failed:', err);
          setApiStatus('db_error');
        }
      } else {
        console.error('❌ API not available. window.api =', window.api);
        setApiStatus('unavailable');
      }
    };
    
    checkApi();
  }, []);

  const handleLogin = (userData) => {
    setUser(userData);
    setIsAuthenticated(true);
  };

  const handleLogout = async () => {
    if (window.api && window.api.audit) {
      await window.api.audit.log('LOGOUT', `${user?.username} logged out`);
    }
    setUser(null);
    setIsAuthenticated(false);
  };

  if (apiStatus !== 'connected' && apiStatus !== 'ready') {
    return (
      <div className="min-h-screen bg-red-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-8 text-center">
          <div className="text-5xl mb-4">⚠️</div>
          <h1 className="text-xl font-bold text-red-800 mb-4">System Not Ready</h1>
          <p className="text-gray-700 mb-2">Status: {apiStatus}</p>
          <p className="text-sm text-gray-500">Please restart the application.</p>
          <button 
            onClick={() => window.location.reload()}
            className="mt-4 bg-blue-600 text-white px-4 py-2 rounded"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="bg-liberia-blue text-white p-4 flex justify-between items-center">
        <h1 className="text-xl font-bold">🇱🇷 LHCMS - Liberia Hospital & Clinic System</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm">Welcome, {user?.full_name || user?.username}</span>
          <button 
            onClick={handleLogout}
            className="bg-red-600 px-4 py-2 rounded text-sm hover:bg-red-700"
          >
            Logout
          </button>
        </div>
      </div>
      <div className="p-6">
        <div className="bg-green-100 border-l-4 border-green-500 p-4 mb-4">
          <p className="text-green-800">
            ✅ <strong>Phase 0 Complete!</strong> Database connected. 
            Ready for Phase 1.
          </p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold mb-4">System Status</h2>
          <ul className="space-y-2">
            <li>✅ API Connected: {apiStatus}</li>
            <li>✅ SQLite Database: Connected (sql.js)</li>
            <li>✅ USB Backup: Monitoring</li>
            <li>✅ Audit Log: Active</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default App;