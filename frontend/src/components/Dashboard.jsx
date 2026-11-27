import React, { useEffect, useState } from 'react';
import API from '../services/api';

export default function Dashboard({ user, onLogout }) {
  const [classes, setClasses] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [title, setTitle] = useState('');
  const [instructorId, setInstructorId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [maxCapacity, setMaxCapacity] = useState(20);

  const fetchClasses = async () => {
    try {
      const response = await API.get('/classes');
      setClasses(response.data);
    } catch (err) {
      setError('Nie udało się pobrać listy zajęć.');
    }
  };
  const [instructors, setInstructors] = useState([]);

  const fetchInstructors = async () => {
    try {
      const response = await API.get('/admin/users'); 
      const trainers = response.data.filter(u => u.role === 'instructor');
      setInstructors(trainers);
    } catch (err) {

      console.error('Nie udało się pobrać listy trenerów');
    }
  };

  useEffect(() => {
    fetchClasses();
    fetchInstructors();
  }, []);


  const handleReserve = async (classId) => {
    setError('');
    setSuccess('');
    try {
      const response = await API.post('/reservations', {
        class_id: classId,
        user_id: user.id
      });
      setSuccess(response.data.message);
      fetchClasses();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas rezerwacji.');
    }
  };


  const handleCreateClass = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const response = await API.post('/classes', {
        title,
        instructor_id: parseInt(instructorId),
        room_id: parseInt(roomId),
        group_id: parseInt(groupId),
        start_time: startTime,
        end_time: endTime,
        max_capacity: parseInt(maxCapacity)
      });
      setSuccess(response.data.message);
      setTitle('');
      fetchClasses();
    } catch (err) {

      const serverError = err.response?.data;
      setError(`${serverError?.error || 'Błąd'} - ${serverError?.details || ''}`);
    }
    const handleDeleteClass = async (classId) => {
      if (!window.confirm('Czy na pewno chcesz usunąć te zajęcia?')) return;
      setError('');
      setSuccess('');
      try {
        const response = await API.delete(`/classes/${classId}`);
        setSuccess(response.data.message);
        fetchClasses();
      } catch (err) {
        setError(err.response?.data?.error || 'Błąd podczas usuwania zajęć.');
      }
    };
  };

  const [trainerName, setTrainerName] = useState('');
  const [trainerEmail, setTrainerEmail] = useState('');
  const [trainerPassword, setTrainerPassword] = useState('');
  const [trainerError, setTrainerError] = useState('');
  const [trainerSuccess, setTrainerSuccess] = useState('');

  const handleCreateTrainer = async (e) => {
    e.preventDefault();
    setTrainerError('');
    setTrainerSuccess('');

    try {
      const response = await API.post('/admin/users', {
        name: trainerName,
        email: trainerEmail,
        password: trainerPassword,
        role: 'instructor' 
      });
      setTrainerSuccess(response.data.message);
      setTrainerName('');
      setTrainerEmail('');
      setTrainerPassword('');
      fetchInstructors();
    } catch (err) {
      setTrainerError(err.response?.data?.error || 'Błąd podczas tworzenia trenera.');
    }
  };
  const handleDeleteTrainer = async (trainerId, trainerName) => {
    if (!window.confirm(`Czy na pewno chcesz usunąć trenera ${trainerName}? Usunięte zostaną również zajęcia przezeń prowadzone.`)) {
      return;
    }
    setTrainerError('');
    setTrainerSuccess('');

    try {
      const response = await API.delete(`/admin/users/${trainerId}`);
      setTrainerSuccess(response.data.message);
      fetchInstructors(); 
      fetchClasses();     
    } catch (err) {
      setTrainerError(err.response?.data?.error || 'Błąd podczas usuwania trenera.');
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '900px', margin: 'auto', fontFamily: 'Arial, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f4f4f4', padding: '15px', borderRadius: '5px' }}>
        <div>
          <h2>Witaj, {user.name}!</h2>
          <p>Rola: <strong>{user.role}</strong> | E-mail: {user.email}</p>
        </div>
        <button onClick={onLogout} style={{ padding: '8px 15px', background: '#dc3545', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px' }}>Wyloguj się</button>
      </div>

      <hr style={{ margin: '20px 0' }} />

      {error && <div style={{ background: '#f8d7da', color: '#721c24', padding: '10px', marginBottom: '15px', borderRadius: '4px' }}>{error}</div>}
      {success && <div style={{ background: '#d4edda', color: '#155724', padding: '10px', marginBottom: '15px', borderRadius: '4px' }}>{success}</div>}

      {(user.role === 'admin' || user.role === 'instructor') && (
        <div style={{ background: '#e9ecef', padding: '20px', borderRadius: '5px', marginBottom: '30px' }}>
          <h3>Dodaj nowe zajęcia (Harmonogram i Walidacja Konfliktów)</h3>
          <form onSubmit={handleCreateClass} style={{ display: 'grid', gap: '10px', gridTemplateColumns: '1fr 1fr' }}>
            <input type="text" placeholder="Nazwa zajęć (np. Crossfit)" value={title} onChange={(e) => setTitle(e.target.value)} required style={{ padding: '8px' }} />
            <div>
              <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Wybierz Trenera:</label>
              <select
                value={instructorId}
                onChange={(e) => setInstructorId(e.target.value)}
                required
                style={{ width: '100%', padding: '8px', boxSizing: 'border-box', background: 'white', color: 'black', borderRadius: '4px', border: '1px solid #ccc' }}
              >
                <option value="">-- Wybierz trenera z listy --</option>
                {instructors.map((inst) => (
                  <option style={{ color: 'black' }} key={inst.id} value={inst.id}>
                    {inst.name} ({inst.email}) - {inst.role}
                  </option>
                ))}
              </select>
            </div>            
            <input type="number" placeholder="ID Sali (np. 1)" value={roomId} onChange={(e) => setRoomId(e.target.value)} required style={{ padding: '8px' }} />
            <input type="number" placeholder="ID Grupy (np. 1)" value={groupId} onChange={(e) => setGroupId(e.target.value)} required style={{ padding: '8px' }} />
            <div>
              <label style={{ fontSize: '12px' }}>Start:</label>
              <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} required style={{ width: '100%', padding: '8px' }} />
            </div>
            <div>
              <label style={{ fontSize: '12px' }}>Koniec:</label>
              <input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} required style={{ width: '100%', padding: '8px' }} />
            </div>
            <input type="number" placeholder="Maks. pojemność" value={maxCapacity} onChange={(e) => setMaxCapacity(e.target.value)} required style={{ padding: '8px', gridColumn: 'span 2' }} />
            <button type="submit" style={{ gridColumn: 'span 2', padding: '10px', background: '#28a745', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px' }}>Utwórz zajęcia (Sprawdź konflikty)</button>
          </form>
        </div>
      )}

      <h3>Aktualny Harmonogram Zajęć</h3>
      {classes.length === 0 ? (
        <p>Brak zaplanowanych zajęć.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '10px' }}>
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
                <td style={{ padding: '10px' }}>{new Date(cls.start_time).toLocaleString()} - {new Date(cls.end_time).toLocaleTimeString()}</td>
                <td style={{ padding: '10px' }}>
                  {user?.role === 'admin' && (
                    <button
                      onClick={() => handleDeleteClass(cls.id)}
                      style={{ padding: '6px 12px', background: '#dc3545', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px', marginLeft: '5px' }}
                    >
                      Usuń
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div style={{ background: '#e9ecef', padding: '20px', borderRadius: '5px', marginBottom: '30px' }}>
        <h3>Zarejestruj nowego Trenera / Instruktora</h3>

        {trainerError && <div style={{ background: '#f8d7da', color: '#721c24', padding: '8px', marginBottom: '10px', borderRadius: '4px', fontSize: '14px' }}>{trainerError}</div>}
        {trainerSuccess && <div style={{ background: '#d4edda', color: '#155724', padding: '8px', marginBottom: '10px', borderRadius: '4px', fontSize: '14px' }}>{trainerSuccess}</div>}

        <form onSubmit={handleCreateTrainer} style={{ display: 'grid', gap: '10px', gridTemplateColumns: '1fr 1fr 1fr 1fr', alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Imię i nazwisko:</label>
            <input type="text" placeholder="Imię i nazwisko" value={trainerName} onChange={(e) => setTrainerName(e.target.value)} required style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>E-mail:</label>
            <input type="email" placeholder="trener@sport.pl" value={trainerEmail} onChange={(e) => setTrainerEmail(e.target.value)} required style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Hasło:</label>
            <input type="password" placeholder="Hasło" value={trainerPassword} onChange={(e) => setTrainerPassword(e.target.value)} required style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }} />
          </div>
          <button type="submit" style={{ padding: '9px', background: '#007bff', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px', fontWeight: 'bold' }}>
            Dodaj Trenera
          </button>
        </form>
      </div>

      <div style={{ marginTop: '20px', background: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        <h3>Lista Zarejestrowanych Trenerów</h3>

        {instructors.length === 0 ? (
          <p style={{ color: '#666' }}>Brak zarejestrowanych trenerów w systemie.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '10px' }}>
            <thead>
              <tr style={{ background: '#343a40', color: 'white', textAlign: 'left' }}>
                <th style={{ padding: '10px' }}>ID</th>
                <th style={{ padding: '10px' }}>Imię i Nazwisko</th>
                <th style={{ padding: '10px' }}>E-mail</th>
                <th style={{ padding: '10px' }}>Rola</th>
                <th style={{ padding: '10px' }}>Akcja</th>
              </tr>
            </thead>
            <tbody>
              {instructors.map((trainer) => (
                <tr key={trainer.id} style={{ borderBottom: '1px solid #ddd' }}>
                  <td style={{ padding: '10px' }}>{trainer.id}</td>
                  <td style={{ padding: '10px' }}>{trainer.name}</td>
                  <td style={{ padding: '10px' }}>{trainer.email}</td>
                  <td style={{ padding: '10px' }}>
                    <span style={{ background: '#17a2b8', color: 'white', padding: '3px 8px', borderRadius: '4px', fontSize: '12px' }}>
                      {trainer.role}
                    </span>
                  </td>
                  <td style={{ padding: '10px' }}>
                    <button
                      onClick={() => handleDeleteTrainer(trainer.id, trainer.name)}
                      style={{ padding: '6px 12px', background: '#dc3545', color: 'white', border: 'none', cursor: 'pointer', borderRadius: '4px' }}
                    >
                      Usuń Trenera
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}