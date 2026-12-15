import React, { useEffect, useState } from 'react';
import API from '../services/api';

export default function InstructorPanel({ user }) {
  const [myClasses, setMyClasses] = useState([]);
  const [selectedClassReservations, setSelectedClassReservations] = useState([]);
  const [selectedClassTitle, setSelectedClassTitle] = useState('');
  const [error, setError] = useState('');

  const fetchInstructorClasses = async () => {
    try {
      const response = await API.get('/classes');
      const filtered = response.data.filter((cls) => Number(cls.instructor_id) === Number(user.id));
      setMyClasses(filtered);
    } catch (err) {
      setError('Nie udało się pobrać listy zajęć.');
    }
  };

  useEffect(() => {
    fetchInstructorClasses();
  }, [user.id]);

  const handleViewReservations = async (cls) => {
    setError('');
    try {
      const response = await API.get(`/classes/${cls.id}/reservations`);
      setSelectedClassReservations(response.data);
      setSelectedClassTitle(cls.title);
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas pobierania uczestników.');
    }
  };

  return (
    <div>
      <div className="card">
        <div className="section-header">
          <div>
            <h2>Panel Trenera / Instruktora</h2>
            <p style={{ margin: 0 }}>
              Zalogowany instruktor: <strong>{user.name}</strong> — podgląd przypisanych zajęć i list obecności.
            </p>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <h3 style={{ marginTop: '16px' }}>Moje Zajęcia ({myClasses.length})</h3>
        {myClasses.length === 0 ? (
          <p>Nie masz jeszcze przypisanych żadnych zajęć w harmonogramie.</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nazwa zajęć</th>
                  <th>Sala</th>
                  <th>Grupa</th>
                  <th>Termin</th>
                  <th>Zapisani</th>
                  <th>Akcja</th>
                </tr>
              </thead>
              <tbody>
                {myClasses.map((cls) => (
                  <tr key={cls.id}>
                    <td><strong>{cls.title}</strong></td>
                    <td>{cls.room_name || 'Brak'}</td>
                    <td>{cls.group_name || 'Brak'}</td>
                    <td>
                      {new Date(cls.start_time).toLocaleString()} –{' '}
                      {new Date(cls.end_time).toLocaleTimeString()}
                    </td>
                    <td>
                      <strong>{cls.reserved_count ?? 0}</strong> / {cls.max_capacity}
                    </td>
                    <td>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => handleViewReservations(cls)}
                      >
                        Lista uczestników
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedClassTitle && (
        <div className="card">
          <div className="section-header">
            <h3>Lista uczestników: {selectedClassTitle}</h3>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setSelectedClassTitle('')}
            >
              Zamknij listę
            </button>
          </div>

          {selectedClassReservations.length === 0 ? (
            <p>Brak zapisanych osób na te zajęcia.</p>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Imię i nazwisko</th>
                    <th>E-mail</th>
                    <th>Typ konta</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedClassReservations.map((res, index) => (
                    <tr key={res.reservation_id}>
                      <td>{index + 1}</td>
                      <td>{res.registered_user_name || res.guest_name}</td>
                      <td>{res.registered_user_email || res.guest_email}</td>
                      <td>
                        {res.registered_user_name ? (
                          <span className="badge badge-success">Zarejestrowany</span>
                        ) : (
                          <span className="badge badge-guest">Gość</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}