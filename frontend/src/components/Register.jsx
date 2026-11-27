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
      const response = await API.post('/auth/register', {
        name,
        email,
        password
      });
      setSuccess(response.data.message);
      setTimeout(() => {
        if (onRegisterSuccess) onRegisterSuccess();
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas rejestracji.');
    }
  };

  return (
    <div>
      <h3 style={{ marginBottom: '15px', color: '#333' }}>Rejestracja Uczestnika</h3>
      
      {error && <div style={{ background: '#f8d7da', color: '#721c24', padding: '10px', marginBottom: '15px', borderRadius: '4px', fontSize: '14px' }}>{error}</div>}
      {success && <div style={{ background: '#d4edda', color: '#155724', padding: '10px', marginBottom: '15px', borderRadius: '4px', fontSize: '14px' }}>{success}</div>}

      <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px', color: '#555' }}>Imię i nazwisko:</label>
          <input 
            type="text" 
            placeholder="np. Anna Nowak" 
            value={name} 
            onChange={(e) => setName(e.target.value)} 
            required 
            style={{ width: '100%', padding: '8px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid #ccc' }} 
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px', color: '#555' }}>E-mail:</label>
          <input 
            type="email" 
            placeholder="np. anna@example.com" 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            required 
            style={{ width: '100%', padding: '8px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid #ccc' }} 
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px', color: '#555' }}>Hasło:</label>
          <input 
            type="password" 
            placeholder="Minimum 6 znaków" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            required 
            style={{ width: '100%', padding: '8px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid #ccc' }} 
          />
        </div>

        <button 
          type="submit" 
          style={{ padding: '10px', background: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', marginTop: '5px' }}
        >
          Zarejestruj się
        </button>
      </form>
    </div>
  );
}