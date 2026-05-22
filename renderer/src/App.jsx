import React, { useState, useEffect } from 'react';
import LoginScreen from './components/login/LoginScreen';
import PatientRegistration from './components/records/PatientRegistration';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('register');
  const [apiStatus, setApiStatus] = useState('checking');

  useEffect(() => {
    const checkApi = async () => {
      if (window.api && window.api.db) {
        try {
          await window.api.db.query('SELECT COUNT(*) as count FROM users');
          setApiStatus('connected');
        } catch (err) {
          setApiStatus('db_error');
        }
      } else {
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

  if (apiStatus !== 'connected') {
    return (
      <div className="min-h-screen bg-red-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-8 text-center">
          <div className="text-5xl mb-4">⚠️</div>
          <h1 className="text-xl font-bold text-red-800 mb-4">System Not Ready</h1>
          <p>Status: {apiStatus}</p>
          <button onClick={() => window.location.reload()} className="mt-4 bg-blue-600 text-white px-4 py-2 rounded">
            Reload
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
      {/* Header */}
      <div className="bg-liberia-blue text-white p-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">🇱🇷 LHCMS - Liberia Hospital & Clinic System</h1>
            <p className="text-sm opacity-90">Welcome, {user?.full_name || user?.username} ({user?.role})</p>
          </div>
          <button onClick={handleLogout} className="bg-red-600 px-4 py-2 rounded hover:bg-red-700">
            Logout
          </button>
        </div>
      </div>
      
      {/* Tabs */}
      <div className="bg-white border-b px-6">
        <div className="flex gap-4">
          <button
            onClick={() => setActiveTab('register')}
            className={`px-4 py-3 font-semibold ${activeTab === 'register' ? 'border-b-2 border-liberia-blue text-liberia-blue' : 'text-gray-500'}`}
          >
            📝 Register Patient
          </button>
          <button
            onClick={() => setActiveTab('search')}
            className={`px-4 py-3 font-semibold ${activeTab === 'search' ? 'border-b-2 border-liberia-blue text-liberia-blue' : 'text-gray-500'}`}
          >
            🔍 Search Patients
          </button>
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-3 font-semibold ${activeTab === 'dashboard' ? 'border-b-2 border-liberia-blue text-liberia-blue' : 'text-gray-500'}`}
          >
            📊 Dashboard
          </button>
        </div>
      </div>
      
      {/* Content */}
      <div className="p-6">
        {activeTab === 'register' && <PatientRegistration />}
        {activeTab === 'search' && (
          <div className="bg-white rounded-lg shadow p-6 text-center text-gray-500">
            🔍 Patient Search - Coming in Phase 2B
          </div>
        )}
        {activeTab === 'dashboard' && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">System Dashboard</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-green-100 p-4 rounded">
                <div className="text-2xl font-bold">✅</div>
                <div>API Connected</div>
              </div>
              <div className="bg-blue-100 p-4 rounded">
                <div className="text-2xl font-bold">💾</div>
                <div>SQLite Database Active</div>
              </div>
              <div className="bg-yellow-100 p-4 rounded">
                <div className="text-2xl font-bold">🔌</div>
                <div>USB Backup Monitoring</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;