import React, { useEffect, useState } from 'react';
import API from '../services/api';

export default function InstructorPanel({ user, onBackToSchedule }) {
  const [myClasses, setMyClasses] = useState([]);
  const [selectedClassReservations, setSelectedClassReservations] = useState([]);
  const [selectedClassTitle, setSelectedClassTitle] = useState('');
  const [error, setError] = useState('');

  const fetchInstructorClasses = async () => {
    try {
      const response = await API.get('/classes');
      const filtered = response.data.filter(cls => cls.instructor_id === user.id);
      setMyClasses(filtered.length > 0 ? filtered : response.data); 
    } catch (err) {
      setError('Nie udało się pobrać listy zajęć.');
    }
  };

  useEffect(() => {
    fetchInstructorClasses();
  }, []);

  const handleViewReservations = async (cls) => {
    try {
      const response = await API.get(`/classes/${cls.id}/reservations`);
      setSelectedClassReservations(response.data);
      setSelectedClassTitle(cls.title);
    } catch (err) {
      setError('Błąd podczas pobierania uczestników.');
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '900px', margin: 'auto', fontFamily: 'Arial, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2>Panel Trenera / Instruktora</h2>
        <button onClick={onBackToSchedule} style={{ background: '#6c757d', color: 'white', border: 'none', padding: '8px 12px', borderRadius: '4px', cursor: 'pointer' }}>
          Powrót do harmonogramu
        </button>
      </div>

      <p>Witaj <strong>{user.name}</strong>! Poniżej znajduje się lista Twoich zajęć oraz lista zapisanych uczestników.</p>

      {error && <div style={{ background: '#f8d7da', color: '#721c24', padding: '10px', marginBottom: '15px', borderRadius: '4px' }}>{error}</div>}

      <h3>Moje Zajęcia</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '10px', background: 'white', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        <thead>
          <tr style={{ background: '#17a2b8', color: 'white', textAlign: 'left' }}>
            <th style={{ padding: '10px' }}>Nazwa Zajęć</th>
            <th style={{ padding: '10px' }}>Sala</th>
            <th style={{ padding: '10px' }}>Termin</th>
            <th style={{ padding: '10px' }}>Akcja</th>
          </tr>
        </thead>
        <tbody>
          {myClasses.map((cls) => (
            <tr key={cls.id} style={{ borderBottom: '1px solid #ddd' }}>
              <td style={{ padding: '10px' }}>{cls.title}</td>
              <td style={{ padding: '10px' }}>{cls.room_name || 'Brak'}</td>
              <td style={{ padding: '10px' }}>{new Date(cls.start_time).toLocaleString()}</td>
              <td style={{ padding: '10px' }}>
                <button 
                  onClick={() => handleViewReservations(cls)} 
                  style={{ padding: '6px 12px', background: '#007bff', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px' }}
                >
                  Zobacz zapisanych ({cls.title})
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {selectedClassTitle && (
        <div style={{ marginTop: '30px', background: '#e9ecef', padding: '20px', borderRadius: '5px' }}>
          <h3>Lista uczestników dla: {selectedClassTitle}</h3>
          {selectedClassReservations.length === 0 ? (
            <p>Brak zapisanych osób na te zajęcia.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '10px', background: 'white' }}>
              <thead>
                <tr style={{ background: '#343a40', color: 'white', textAlign: 'left' }}>
                  <th style={{ padding: '8px' }}>#</th>
                  <th style={{ padding: '8px' }}>Imię i Nazwisko</th>
                  <th style={{ padding: '8px' }}>E-mail</th>
                  <th style={{ padding: '8px' }}>Typ konta</th>
                </tr>
              </thead>
              <tbody>
                {selectedClassReservations.map((res, index) => (
                  <tr key={res.reservation_id} style={{ borderBottom: '1px solid #ddd' }}>
                    <td style={{ padding: '8px' }}>{index + 1}</td>
                    <td style={{ padding: '8px' }}>{res.registered_user_name || res.guest_name}</td>
                    <td style={{ padding: '8px' }}>{res.registered_user_email || res.guest_email}</td>
                    <td style={{ padding: '8px' }}>
                      {res.registered_user_name ? (
                        <span style={{ color: '#28a745', fontWeight: 'bold' }}>Zarejestrowany</span>
                      ) : (
                        <span style={{ color: '#6c757d' }}>Gość</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}