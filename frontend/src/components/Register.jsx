import React, { useState } from 'react';
import API from '../services/api';

export default function Register({ onRegisterSuccess }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const response = await API.post('/auth/register', { name, email, password });
      setSuccess(response.data.message);
      setTimeout(() => {
        if (onRegisterSuccess) onRegisterSuccess();
      }, 1200);
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas rejestracji.');
    }
  };

  return (
    <div>
      <h2>Rejestracja Uczestnika</h2>
      <p>Utwórz konto, aby zarządzać swoimi rezerwacjami zajęć.</p>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleRegister}>
        <div className="form-group">
          <label>Imię i nazwisko</label>
          <input
            className="input"
            type="text"
            placeholder="np. Anna Nowak"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label>Adres e-mail</label>
          <input
            className="input"
            type="email"
            placeholder="np. anna@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label>Hasło (minimum 8 znaków)</label>
          <input
            className="input"
            type="password"
            placeholder="Minimum 8 znaków"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn btn-success btn-block" style={{ marginTop: '8px' }}>
          Zarejestruj się
        </button>
      </form>
    </div>
  );
}