import React, { useEffect, useState } from 'react';
import API from '../services/api';

function toDateTimeLocal(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export default function Dashboard({ user }) {
  const [activeTab, setActiveTab] = useState('classes');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [classes, setClasses] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [users, setUsers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [groups, setGroups] = useState([]);
  const [allReservations, setAllReservations] = useState([]);

  const [editingClassId, setEditingClassId] = useState(null);
  const [title, setTitle] = useState('');
  const [instructorId, setInstructorId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [maxCapacity, setMaxCapacity] = useState(20);

  const [editingRoomId, setEditingRoomId] = useState(null);
  const [roomName, setRoomName] = useState('');
  const [roomCapacity, setRoomCapacity] = useState(20);

  const [editingGroupId, setEditingGroupId] = useState(null);
  const [groupName, setGroupName] = useState('');

  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState('instructor');

  const clearMessages = () => {
    setError('');
    setSuccess('');
  };

  const fetchAllData = async () => {
    try {
      const [classesRes, usersRes, roomsRes, groupsRes, reservationsRes] = await Promise.all([
        API.get('/classes'),
        API.get('/admin/users'),
        API.get('/rooms'),
        API.get('/groups'),
        API.get('/admin/reservations')
      ]);

      setClasses(classesRes.data);
      setUsers(usersRes.data);
      setInstructors(usersRes.data.filter((u) => u.role === 'instructor'));
      setRooms(roomsRes.data);
      setGroups(groupsRes.data);
      setAllReservations(reservationsRes.data);
    } catch (err) {
      setError('Nie udało się pobrać danych panelu administratora.');
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const resetClassForm = () => {
    setEditingClassId(null);
    setTitle('');
    setInstructorId('');
    setRoomId('');
    setGroupId('');
    setStartTime('');
    setEndTime('');
    setMaxCapacity(20);
  };

  const handleEditClassClick = (cls) => {
    clearMessages();
    setEditingClassId(cls.id);
    setTitle(cls.title);
    setInstructorId(cls.instructor_id || '');
    setRoomId(cls.room_id || '');
    setGroupId(cls.group_id || '');
    setStartTime(toDateTimeLocal(cls.start_time));
    setEndTime(toDateTimeLocal(cls.end_time));
    setMaxCapacity(cls.max_capacity);
  };

  const handleSaveClass = async (e) => {
    e.preventDefault();
    clearMessages();

    const payload = {
      title,
      instructor_id: Number(instructorId),
      room_id: Number(roomId),
      group_id: Number(groupId),
      start_time: startTime,
      end_time: endTime,
      max_capacity: Number(maxCapacity)
    };

    try {
      if (editingClassId) {
        const res = await API.put(`/classes/${editingClassId}`, payload);
        setSuccess(res.data.message);
      } else {
        const res = await API.post('/classes', payload);
        setSuccess(res.data.message);
      }
      resetClassForm();
      fetchAllData();
    } catch (err) {
      const serverErr = err.response?.data;
      setError(
        serverErr?.details
          ? `${serverErr.error} (${serverErr.details})`
          : serverErr?.error || 'Błąd podczas zapisywania zajęć.'
      );
    }
  };

  const handleDeleteClass = async (classId) => {
    if (!window.confirm('Czy na pewno chcesz usunąć te zajęcia?')) return;
    clearMessages();
    try {
      const res = await API.delete(`/classes/${classId}`);
      setSuccess(res.data.message);
      if (editingClassId === classId) resetClassForm();
      fetchAllData();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas usuwania zajęć.');
    }
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    clearMessages();
    try {
      if (editingRoomId) {
        const res = await API.put(`/admin/rooms/${editingRoomId}`, {
          name: roomName,
          capacity: Number(roomCapacity)
        });
        setSuccess(res.data.message);
      } else {
        const res = await API.post('/admin/rooms', {
          name: roomName,
          capacity: Number(roomCapacity)
        });
        setSuccess(res.data.message);
      }
      setEditingRoomId(null);
      setRoomName('');
      setRoomCapacity(20);
      fetchAllData();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas zapisywania sali.');
    }
  };

  const handleDeleteRoom = async (id) => {
    if (!window.confirm('Usunięcie sali usunie również powiązane zajęcia. Kontynuować?')) return;
    clearMessages();
    try {
      const res = await API.delete(`/admin/rooms/${id}`);
      setSuccess(res.data.message);
      fetchAllData();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas usuwania sali.');
    }
  };

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    clearMessages();
    try {
      if (editingGroupId) {
        const res = await API.put(`/admin/groups/${editingGroupId}`, { name: groupName });
        setSuccess(res.data.message);
      } else {
        const res = await API.post('/admin/groups', { name: groupName });
        setSuccess(res.data.message);
      }
      setEditingGroupId(null);
      setGroupName('');
      fetchAllData();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas zapisywania grupy.');
    }
  };

  const handleDeleteGroup = async (id) => {
    if (!window.confirm('Usunięcie grupy usunie również powiązane zajęcia. Kontynuować?')) return;
    clearMessages();
    try {
      const res = await API.delete(`/admin/groups/${id}`);
      setSuccess(res.data.message);
      fetchAllData();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas usuwania grupy.');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    clearMessages();
    try {
      const res = await API.post('/admin/users', {
        name: newUserName,
        email: newUserEmail,
        password: newUserPassword,
        role: newUserRole
      });
      setSuccess(res.data.message);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserRole('instructor');
      fetchAllData();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas tworzenia konta.');
    }
  };

  const handleChangeUserRole = async (userId, role) => {
    clearMessages();
    try {
      const res = await API.put(`/admin/users/${userId}/role`, { role });
      setSuccess(res.data.message);
      fetchAllData();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas zmiany roli.');
    }
  };

  const handleDeleteUser = async (userId, name) => {
    if (!window.confirm(`Czy na pewno chcesz usunąć konto użytkownika ${name}?`)) return;
    clearMessages();
    try {
      const res = await API.delete(`/admin/users/${userId}`);
      setSuccess(res.data.message);
      fetchAllData();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas usuwania użytkownika.');
    }
  };

  const handleCancelReservation = async (reservationId) => {
    if (!window.confirm('Czy na pewno chcesz anulować tę rezerwację?')) return;
    clearMessages();
    try {
      const res = await API.delete(`/reservations/${reservationId}`);
      setSuccess(res.data.message);
      fetchAllData();
    } catch (err) {
      setError(err.response?.data?.error || 'Błąd podczas anulowania rezerwacji.');
    }
  };

  return (
    <div>
      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === 'classes' ? 'active' : ''}`}
          onClick={() => { clearMessages(); setActiveTab('classes'); }}
        >
          Harmonogram zajęć ({classes.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'resources' ? 'active' : ''}`}
          onClick={() => { clearMessages(); setActiveTab('resources'); }}
        >
          Sale i grupy ({rooms.length} / {groups.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => { clearMessages(); setActiveTab('users'); }}
        >
          Użytkownicy i role ({users.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'reservations' ? 'active' : ''}`}
          onClick={() => { clearMessages(); setActiveTab('reservations'); }}
        >
          Wszystkie rezerwacje ({allReservations.length})
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {activeTab === 'classes' && (
        <>
          <div className="card">
            <h3>{editingClassId ? `Edycja zajęć (ID: ${editingClassId})` : 'Dodaj nowe zajęcia'}</h3>
            <p>System automatycznie weryfikuje konflikty instruktora, sali i grupy w przedziale półotwartym.</p>

            <form onSubmit={handleSaveClass} className="form-grid-2">
              <div className="form-group">
                <label>Nazwa zajęć</label>
                <input
                  className="input"
                  type="text"
                  placeholder="np. Crossfit"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Trener / Instruktor</label>
                <select
                  className="select"
                  value={instructorId}
                  onChange={(e) => setInstructorId(e.target.value)}
                  required
                >
                  <option value="">-- Wybierz instruktora --</option>
                  {instructors.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name} ({inst.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Sala sportowa</label>
                <select
                  className="select"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  required
                >
                  <option value="">-- Wybierz salę --</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (pojemność: {r.capacity})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Grupa zajęciowa</label>
                <select
                  className="select"
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  required
                >
                  <option value="">-- Wybierz grupę --</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Data i godzina rozpoczęcia</label>
                <input
                  className="input"
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Data i godzina zakończenia</label>
                <input
                  className="input"
                  type="datetime-local"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>

              <div className="form-group span-2">
                <label>Maksymalny limit miejsc (max_capacity)</label>
                <input
                  className="input"
                  type="number"
                  min="1"
                  value={maxCapacity}
                  onChange={(e) => setMaxCapacity(e.target.value)}
                  required
                />
              </div>

              <div className="span-2" style={{ display: 'flex', gap: '10px' }}>
                <button type="submit" className="btn btn-success" style={{ flex: 1 }}>
                  {editingClassId ? 'Zapisz zmiany' : 'Utwórz zajęcia'}
                </button>
                {editingClassId && (
                  <button type="button" className="btn btn-secondary" onClick={resetClassForm}>
                    Anuluj edycję
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="card">
            <h3>Aktualny Harmonogram Zajęć</h3>
            {classes.length === 0 ? (
              <p>Brak zaplanowanych zajęć.</p>
            ) : (
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Nazwa</th>
                      <th>Instruktor</th>
                      <th>Sala</th>
                      <th>Grupa</th>
                      <th>Termin</th>
                      <th>Miejsca</th>
                      <th>Akcje</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classes.map((cls) => (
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
                          <strong>{cls.reserved_count ?? 0}</strong> / {cls.max_capacity}
                        </td>
                        <td>
                          <div className="actions-cell">
                            <button
                              className="btn btn-warning btn-sm"
                              onClick={() => handleEditClassClick(cls)}
                            >
                              Edytuj
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteClass(cls.id)}
                            >
                              Usuń
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'resources' && (
        <div className="two-col-grid">
          <div className="card">
            <h3>Zarządzanie Salami</h3>
            <form onSubmit={handleSaveRoom} style={{ marginBottom: '18px' }}>
              <div className="form-group">
                <label>Nazwa sali</label>
                <input
                  className="input"
                  type="text"
                  placeholder="np. Sala Fitness A"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Maksymalna pojemność sali</label>
                <input
                  className="input"
                  type="number"
                  min="1"
                  value={roomCapacity}
                  onChange={(e) => setRoomCapacity(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="submit" className="btn btn-success" style={{ flex: 1 }}>
                  {editingRoomId ? 'Zapisz salę' : 'Dodaj salę'}
                </button>
                {editingRoomId && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => { setEditingRoomId(null); setRoomName(''); setRoomCapacity(20); }}
                  >
                    Anuluj
                  </button>
                )}
              </div>
            </form>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nazwa</th>
                    <th>Pojemność</th>
                    <th>Akcje</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.name}</strong></td>
                      <td>{r.capacity} os.</td>
                      <td>
                        <div className="actions-cell">
                          <button
                            className="btn btn-warning btn-sm"
                            onClick={() => { setEditingRoomId(r.id); setRoomName(r.name); setRoomCapacity(r.capacity); }}
                          >
                            Edytuj
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteRoom(r.id)}
                          >
                            Usuń
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h3>Zarządzanie Grupami</h3>
            <form onSubmit={handleSaveGroup} style={{ marginBottom: '18px' }}>
              <div className="form-group">
                <label>Nazwa grupy zajęciowej</label>
                <input
                  className="input"
                  type="text"
                  placeholder="np. Początkujący"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="submit" className="btn btn-success" style={{ flex: 1 }}>
                  {editingGroupId ? 'Zapisz grupę' : 'Dodaj grupę'}
                </button>
                {editingGroupId && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => { setEditingGroupId(null); setGroupName(''); }}
                  >
                    Anuluj
                  </button>
                )}
              </div>
            </form>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nazwa grupy</th>
                    <th>Akcje</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <tr key={g.id}>
                      <td><strong>{g.name}</strong></td>
                      <td>
                        <div className="actions-cell">
                          <button
                            className="btn btn-warning btn-sm"
                            onClick={() => { setEditingGroupId(g.id); setGroupName(g.name); }}
                          >
                            Edytuj
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteGroup(g.id)}
                          >
                            Usuń
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <>
          <div className="card">
            <h3>Utwórz nowe konto użytkownika</h3>
            <form onSubmit={handleCreateUser} className="form-grid-4">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Imię i nazwisko</label>
                <input
                  className="input"
                  type="text"
                  placeholder="Jan Kowalski"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>E-mail</label>
                <input
                  className="input"
                  type="email"
                  placeholder="trener@sport.pl"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Hasło</label>
                <input
                  className="input"
                  type="password"
                  placeholder="••••••••"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Rola</label>
                <select
                  className="select"
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value)}
                >
                  <option value="instructor">instructor (Trener)</option>
                  <option value="participant">participant (Uczestnik)</option>
                  <option value="admin">admin (Administrator)</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary">
                Dodaj konto
              </button>
            </form>
          </div>

          <div className="card">
            <h3>Wszystkie Konta w Systemie</h3>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Imię i nazwisko</th>
                    <th>E-mail</th>
                    <th>Rola</th>
                    <th>Akcja</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.id}</td>
                      <td><strong>{u.name}</strong></td>
                      <td>{u.email}</td>
                      <td>
                        <select
                          className="select"
                          style={{ maxWidth: '160px', padding: '6px 10px' }}
                          value={u.role}
                          onChange={(e) => handleChangeUserRole(u.id, e.target.value)}
                          disabled={u.id === user.id}
                        >
                          <option value="participant">participant</option>
                          <option value="instructor">instructor</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td>
                        {u.id !== user.id ? (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteUser(u.id, u.name)}
                          >
                            Usuń
                          </button>
                        ) : (
                          <span className="badge badge-admin">Bieżące konto</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === 'reservations' && (
        <div className="card">
          <h3>Lista Wszystkich Rezerwacji</h3>
          {allReservations.length === 0 ? (
            <p>Brak rezerwacji w systemie.</p>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Zajęcia</th>
                    <th>Termin</th>
                    <th>Uczestnik</th>
                    <th>E-mail</th>
                    <th>Akcja</th>
                  </tr>
                </thead>
                <tbody>
                  {allReservations.map((r) => (
                    <tr key={r.reservation_id}>
                      <td>{r.reservation_id}</td>
                      <td><strong>{r.class_title}</strong></td>
                      <td>{new Date(r.start_time).toLocaleString()}</td>
                      <td>
                        {r.user_name ? (
                          <>
                            {r.user_name} <span className="badge badge-success">Konto</span>
                          </>
                        ) : (
                          <>
                            {r.guest_name} <span className="badge badge-guest">Gość</span>
                          </>
                        )}
                      </td>
                      <td>{r.user_email || r.guest_email}</td>
                      <td>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleCancelReservation(r.reservation_id)}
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