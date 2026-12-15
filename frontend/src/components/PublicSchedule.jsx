import React, { useEffect, useState } from 'react';
import API from '../services/api';

export default function PublicSchedule({ user }) {
  const [classes, setClasses] = useState([]);
  const [myReservations, setMyReservations] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [selectedClass, setSelectedClass] = useState(null);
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

  const fetchMyReservations = async () => {
    if (!user) {
      setMyReservations([]);
      return;
    }
    try {
      const response = await API.get('/reservations/my');
      setMyReservations(response.data);
    } catch (err) {
      console.error('Błąd pobierania moich rezerwacji:', err);
    }
  };

  useEffect(() => {
    fetchClasses();
    fetchMyReservations();
  }, [user]);

  const handleReserveSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const payload = { class_id: selectedClass.id };
      if (!user) {
        payload.guest_name = guestName;
        payload.guest_email = guestEmail;
      }

      const response = await API.post('/reservations', payload);
      setSuccess(response.data.message);
      setSelectedClass(null);
      setGuestName('');
      setGuestEmail('');
      fetchClasses();
      fetchMyReservations();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas rezerwacji.');
    }
  };

  const handleCancelMyReservation = async (reservationId) => {
    if (!window.confirm('Czy na pewno chcesz anulować swoją rezerwację?')) return;
    setError('');
    setSuccess('');
    try {
      const response = await API.delete(`/reservations/${reservationId}`);
      setSuccess(response.data.message);
      fetchClasses();
      fetchMyReservations();
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się anulować rezerwacji.');
    }
  };

  const reservedClassIds = new Set(myReservations.map((r) => r.class_id));

  return (
    <div>
      <div className="card">
        <h2>Harmonogram Zajęć Sportowych</h2>
        <p>Przeglądaj dostępne zajęcia i zarezerwuj swoje miejsce (jako gość lub po zalogowaniu).</p>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        {classes.length === 0 ? (
          <p>Brak zaplanowanych zajęć.</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nazwa zajęć</th>
                  <th>Instruktor</th>
                  <th>Sala</th>
                  <th>Grupa</th>
                  <th>Termin</th>
                  <th>Dostępność</th>
                  <th>Akcja</th>
                </tr>
              </thead>
              <tbody>
                {classes.map((cls) => {
                  const reserved = cls.reserved_count ?? 0;
                  const freeSpots = Math.max(0, cls.max_capacity - reserved);
                  const isFull = freeSpots === 0;
                  const isAlreadyBooked = reservedClassIds.has(cls.id);

                  return (
                    <tr key={cls.id}>
                      <td><strong>{cls.title}</strong></td>
                      <td>{cls.instructor_name || 'Brak'}</td>
                      <td>{cls.room_name || 'Brak'}</td>
                      <td>{cls.group_name || 'Brak'}</td>
                      <td>
                        {new Date(cls.start_time).toLocaleString()} –{' '}
                        {new Date(cls.end_time).toLocaleTimeString()}
                      </td>
                      <td>
                        {isFull ? (
                          <span className="badge badge-danger">
                            Brak miejsc (0 / {cls.max_capacity})
                          </span>
                        ) : (
                          <span className="badge badge-success">
                            Wolne: {freeSpots} / {cls.max_capacity}
                          </span>
                        )}
                      </td>
                      <td>
                        {isAlreadyBooked ? (
                          <span className="badge badge-instructor">Zapisano</span>
                        ) : (
                          <button
                            className="btn btn-warning btn-sm"
                            disabled={isFull}
                            onClick={() => {
                              setError('');
                              setSuccess('');
                              setSelectedClass(cls);
                            }}
                          >
                            Zarezerwuj
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedClass && (
        <div className="card-subtle">
          <h3>Rezerwacja miejsca: {selectedClass.title}</h3>
          <p>
            Termin: <strong>{new Date(selectedClass.start_time).toLocaleString()}</strong> | Sala:{' '}
            <strong>{selectedClass.room_name}</strong>
          </p>

          <form onSubmit={handleReserveSubmit} style={{ maxWidth: '420px' }}>
            {!user ? (
              <>
                <div className="form-group">
                  <label>Twoje imię i nazwisko</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="np. Jan Kowalski"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Twój adres e-mail</label>
                  <input
                    className="input"
                    type="email"
                    placeholder="np. jan@example.com"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    required
                  />
                </div>
              </>
            ) : (
              <p>
                Rezerwujesz jako: <strong>{user.name}</strong> ({user.email})
              </p>
            )}

            <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
              <button type="submit" className="btn btn-success">
                Potwierdź rezerwację
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedClass(null)}
              >
                Anuluj
              </button>
            </div>
          </form>
        </div>
      )}

      {user && (
        <div className="card">
          <h3>Moje Rezerwacje ({myReservations.length})</h3>
          {myReservations.length === 0 ? (
            <p>Nie masz jeszcze żadnych aktywnych rezerwacji.</p>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Zajęcia</th>
                    <th>Instruktor</th>
                    <th>Sala</th>
                    <th>Termin</th>
                    <th>Akcja</th>
                  </tr>
                </thead>
                <tbody>
                  {myReservations.map((res) => (
                    <tr key={res.reservation_id}>
                      <td><strong>{res.title}</strong></td>
                      <td>{res.instructor_name || 'Brak'}</td>
                      <td>{res.room_name || 'Brak'}</td>
                      <td>
                        {new Date(res.start_time).toLocaleString()} –{' '}
                        {new Date(res.end_time).toLocaleTimeString()}
                      </td>
                      <td>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleCancelMyReservation(res.reservation_id)}
                        >
                          Anuluj rezerwację
                        </button>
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