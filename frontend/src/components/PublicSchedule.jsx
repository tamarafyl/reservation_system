import React, { useEffect, useState } from 'react';
import API from '../services/api';

export default function PublicSchedule({ user }) {
  const [classes, setClasses] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [selectedClassId, setSelectedClassId] = useState(null);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  const fetchClasses = async () => {
    try {
      const response = await API.get('/classes');
      setClasses(response.data);
    } catch (err) {
      setError('Nie udało się pobrać listy zajęć.');
    }
  };

  useEffect(() => {
    fetchClasses();
  }, []);

  const handleReserveSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const payload = { class_id: selectedClassId };

      if (user) {
        payload.user_id = user.id;
      } else {
        payload.guest_name = guestName;
        payload.guest_email = guestEmail;
      }

      const response = await API.post('/reservations', payload);
      setSuccess(response.data.message);
      setSelectedClassId(null);
      setGuestName('');
      setGuestEmail('');
      fetchClasses();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas rezerwacji.');
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '900px', margin: 'auto', fontFamily: 'Arial, sans-serif' }}>
      <h2>Harmonogram Zajęć Sportowych</h2>
      <p>Przeglądaj dostępne zajęcia i zarezerwuj swoje miejsce (jako gość lub po zalogowaniu).</p>

      {error && <div style={{ background: '#f8d7da', color: '#721c24', padding: '10px', marginBottom: '15px', borderRadius: '4px' }}>{error}</div>}
      {success && <div style={{ background: '#d4edda', color: '#155724', padding: '10px', marginBottom: '15px', borderRadius: '4px' }}>{success}</div>}

      {classes.length === 0 ? (
        <p>Brak zaplanowanych zajęć.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '10px', background: 'white', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
          <thead>
            <tr style={{ background: '#007BFF', color: 'white', textAlign: 'left' }}>
              <th style={{ padding: '10px' }}>Nazwa</th>
              <th style={{ padding: '10px' }}>Instruktor</th>
              <th style={{ padding: '10px' }}>Sala</th>
              <th style={{ padding: '10px' }}>Grupa</th>
              <th style={{ padding: '10px' }}>Czas</th>
              <th style={{ padding: '10px' }}>Akcja</th>
            </tr>
          </thead>
          <tbody>
            {classes.map((cls) => (
              <tr key={cls.id} style={{ borderBottom: '1px solid #ddd' }}>
                <td style={{ padding: '10px' }}>{cls.title}</td>
                <td style={{ padding: '10px' }}>{cls.instructor_name || 'Brak'}</td>
                <td style={{ padding: '10px' }}>{cls.room_name || 'Brak'}</td>
                <td style={{ padding: '10px' }}>{cls.group_name || 'Brak'}</td>
                <td style={{ padding: '10px' }}>
                  {new Date(cls.start_time).toLocaleString()} - {new Date(cls.end_time).toLocaleTimeString()}
                </td>
                <td style={{ padding: '10px' }}>
                  <button 
                    onClick={() => setSelectedClassId(cls.id)} 
                    style={{ padding: '6px 12px', background: '#ffc107', border: 'none', cursor: 'pointer', borderRadius: '4px', fontWeight: 'bold' }}
                  >
                    Zarezerwuj
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {selectedClassId && (
        <div style={{ marginTop: '25px', background: '#e9ecef', padding: '20px', borderRadius: '5px' }}>
          <h3>Formularz Rezerwacji</h3>
          <p>Rezerwujesz miejsce na wybrane zajęcia.</p>
          
          <form onSubmit={handleReserveSubmit} style={{ display: 'grid', gap: '10px', maxWidth: '400px' }}>
            {!user ? (
              <>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Twoje Imię:</label>
                  <input 
                    type="text" 
                    placeholder="np. Jan Kowalski" 
                    value={guestName} 
                    onChange={(e) => setGuestName(e.target.value)} 
                    required 
                    style={{ width: '100%', padding: '8px' }} 
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Twój E-mail:</label>
                  <input 
                    type="email" 
                    placeholder="np. jan@example.com" 
                    value={guestEmail} 
                    onChange={(e) => setGuestEmail(e.target.value)} 
                    required 
                    style={{ width: '100%', padding: '8px' }} 
                  />
                </div>
              </>
            ) : (
              <p>Zalogowany jako: <strong>{user.name}</strong> ({user.email})</p>
            )}

            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
              <button type="submit" style={{ padding: '8px 15px', background: '#28a745', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px' }}>
                Potwierdź rezerwację
              </button>
              <button type="button" onClick={() => setSelectedClassId(null)} style={{ padding: '8px 15px', background: '#6c757d', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px' }}>
                Anuluj
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}