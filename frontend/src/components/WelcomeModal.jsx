import React from 'react';

export default function WelcomeModal({ onSelectMode }) {
  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <h2>System Rezerwacji Sportowych</h2>
        <p>Wybierz sposób korzystania z aplikacji, aby kontynuować:</p>

        <div className="modal-actions">
          <button className="btn btn-primary btn-block" onClick={() => onSelectMode('login')}>
            Zaloguj się
          </button>

          <button className="btn btn-neon-outline btn-block" onClick={() => onSelectMode('register')}>
            Zarejestruj się (Uczestnik)
          </button>

          <div className="divider" />

          <button className="btn btn-secondary btn-block" onClick={() => onSelectMode('guest')}>
            Przeglądaj jako Gość
          </button>
        </div>
      </div>
    </div>
  );
}