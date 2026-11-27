import React from 'react';

export default function WelcomeModal({ onSelectMode }) {
  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100vw',
      height: '100vh',
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1000,
      fontFamily: 'Arial, sans-serif'
    }}>
      <div style={{
        background: 'white',
        padding: '35px 40px',
        borderRadius: '10px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
        textAlign: 'center',
        width: '380px'
      }}>
        <h2 style={{ marginBottom: '10px', color: '#333' }}>Witaj w Systemie Rezerwacji</h2>
        <p style={{ color: '#666', marginBottom: '25px', fontSize: '14px' }}>
          Wybierz, co chcesz zrobić, aby kontynuować:
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <button 
            onClick={() => onSelectMode('login')}
            style={{ padding: '12px', background: '#007bff', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px' }}
          >
            Zaloguj się
          </button>
          
          <button 
            onClick={() => onSelectMode('register')}
            style={{ padding: '12px', background: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px' }}
          >
            Zarejestruj się (Uczestnik)
          </button>

          <div style={{ margin: '5px 0', borderTop: '1px solid #eee' }}></div>

          <button 
            onClick={() => onSelectMode('guest')}
            style={{ padding: '12px', background: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px' }}
          >
            Wejdź jako Gość
          </button>
        </div>
      </div>
    </div>
  );
}