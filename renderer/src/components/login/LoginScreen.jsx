import React, { useState } from 'react';

function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Check if API is available
      if (!window.api || !window.api.db) {
        setError('System not ready. Please restart the application.');
        setLoading(false);
        return;
      }

      // Query database for user
      const result = await window.api.db.query(
        'SELECT id, username, full_name, role, password_hash FROM users WHERE username = ? AND is_active = 1',
        [username]
      );

      console.log('Query result:', result);

      if (result && result.length > 0) {
        const user = result[0];
        
        // For demo, compare plain text (in production use bcrypt)
        // Default password for all seeded users is "Admin2024"
        if (password === 'Admin2024') {
          // Log successful login
          if (window.api.audit) {
            await window.api.audit.log('LOGIN_SUCCESS', `${username} logged in`);
          }
          
          onLogin({
            id: user.id,
            username: user.username,
            full_name: user.full_name,
            role: user.role
          });
        } else {
          setError('Wrong password. Default password: Admin2024');
          if (window.api.audit) {
            await window.api.audit.log('LOGIN_FAILED', `Failed login for ${username}`);
          }
        }
      } else {
        setError('User not found. Try: admin / Admin2024');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(`Database error: ${err.message || 'Check if system is running'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-liberia-blue to-liberia-green flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-8">
        <div className="text-center mb-8">
          <div className="text-5xl mb-4">🇱🇷</div>
          <h1 className="text-2xl font-bold text-gray-800">LHCMS Liberia</h1>
          <p className="text-gray-600 mt-2">Hospital & Clinic Management System</p>
          <p className="text-sm text-gray-500 mt-1">"Offline-first, power-loss resilient"</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-gray-700 text-sm font-bold mb-2">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-liberia-blue"
              placeholder="Enter username"
              required
              autoFocus
            />
          </div>

          <div className="mb-6">
            <label className="block text-gray-700 text-sm font-bold mb-2">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-liberia-blue"
              placeholder="Enter password"
              required
            />
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-liberia-blue text-white py-3 rounded-lg font-semibold hover:bg-blue-800 transition duration-200 disabled:opacity-50"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-gray-500">
          <p>Default login: <strong>admin</strong> / <strong>Admin2024</strong></p>
          <p className="text-xs mt-2">⚠️ Change password after first login</p>
        </div>
      </div>
    </div>
  );
}

export default LoginScreen;