import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Register from './components/Register';
import Dashboard from './components/Dashboard';
import InstructorPanel from './components/InstructorPanel';
import PublicSchedule from './components/PublicSchedule';
import WelcomeModal from './components/WelcomeModal';

export default function App() {
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState('modal');

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
      setAuthMode(null);
    }
  }, []);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
    setAuthMode(null);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setAuthMode('modal');
  };

  const roleBadgeClass = user ? `badge badge-${user.role}` : 'badge badge-guest';

  return (
    <div className="app-shell">
      {!user && authMode === 'modal' && (
        <WelcomeModal onSelectMode={(mode) => setAuthMode(mode)} />
      )}

      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-dot" />
            <h1>System Rezerwacji Sportowych</h1>
          </div>

          <div className="user-bar">
            {user ? (
              <>
                <span>
                  Witaj, <strong>{user.name}</strong>
                </span>
                <span className={roleBadgeClass}>{user.role}</span>
                <button className="btn btn-danger btn-sm" onClick={handleLogout}>
                  Wyloguj się
                </button>
              </>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={() => setAuthMode('modal')}>
                Zaloguj / Zarejestruj
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="main-container">
        {!user && authMode === 'login' && (
          <div className="auth-card">
            <Login onLoginSuccess={handleLoginSuccess} />
            <div style={{ marginTop: '14px' }}>
              <button className="btn-link" onClick={() => setAuthMode('modal')}>
                ← Powrót do menu startowego
              </button>
            </div>
          </div>
        )}

        {!user && authMode === 'register' && (
          <div className="auth-card">
            <Register onRegisterSuccess={() => setAuthMode('login')} />
            <div style={{ marginTop: '14px' }}>
              <button className="btn-link" onClick={() => setAuthMode('modal')}>
                ← Powrót do menu startowego
              </button>
            </div>
          </div>
        )}

        {(user || authMode === 'guest' || authMode === null) && (
          <>
            {user?.role === 'admin' ? (
              <Dashboard user={user} />
            ) : user?.role === 'instructor' ? (
              <InstructorPanel user={user} />
            ) : (
              <PublicSchedule user={user} />
            )}
          </>
        )}
      </main>
    </div>
  );
}