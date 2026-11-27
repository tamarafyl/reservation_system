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

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f4f6f8', padding: '20px', position: 'relative' }}>
      
      {!user && authMode === 'modal' && (
        <WelcomeModal onSelectMode={(mode) => setAuthMode(mode)} />
      )}

      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', background: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
        <h1 style={{ margin: 0, fontSize: '22px', color: '#333' }}>System Rezerwacji Sportowych</h1>
        <div>
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
              <span>Witaj, <strong>{user.name}</strong> ({user.role})</span>
              <button onClick={handleLogout} style={{ background: '#dc3545', color: 'white', border: 'none', padding: '8px 12px', borderRadius: '4px', cursor: 'pointer' }}>
                Wyloguj
              </button>
            </div>
          ) : (
            <button onClick={() => setAuthMode('modal')} style={{ background: '#007bff', color: 'white', border: 'none', padding: '8px 12px', borderRadius: '4px', cursor: 'pointer' }}>
              Zaloguj / Zarejestruj
            </button>
          )}
        </div>
      </header>

      <main>
        {!user && authMode === 'login' && (
          <div style={{ maxWidth: '400px', margin: '40px auto', background: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
            <Login onLoginSuccess={handleLoginSuccess} />
            <button onClick={() => setAuthMode('modal')} style={{ marginTop: '15px', background: 'none', border: 'none', color: '#007bff', cursor: 'pointer', textDecoration: 'underline' }}>
              ← Powrót do menu startowego
            </button>
          </div>
        )}

        {!user && authMode === 'register' && (
          <div style={{ maxWidth: '400px', margin: '40px auto', background: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
            <Register onRegisterSuccess={() => setAuthMode('login')} />
            <button onClick={() => setAuthMode('modal')} style={{ marginTop: '15px', background: 'none', border: 'none', color: '#007bff', cursor: 'pointer', textDecoration: 'underline' }}>
              ← Powrót do menu startowego
            </button>
          </div>
        )}

        {(user || authMode === 'guest' || authMode === null) && (
          <>
            {user?.role === 'admin' ? (
              <Dashboard user={user} onLogout={handleLogout} />
            ) : user?.role === 'instructor' ? (
              <InstructorPanel user={user} onBackToSchedule={() => {}} />
            ) : (
              <PublicSchedule user={user} />
            )}
          </>
        )}
      </main>
    </div>
  );
}