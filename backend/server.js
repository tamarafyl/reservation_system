const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const {
  validateTimeRange,
  validateMaxCapacity,
  checkScheduleConflict,
  checkClassAvailability
} = require('./services/scheduleService');

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map(o => o.trim());

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Niedozwolone źródło żądania (CORS).'));
  },
  credentials: true
}));
app.use(express.json());

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

if (require.main === module) {
  pool.connect()
    .then(() => console.log('Połączono pomyślnie z bazą PostgreSQL!'))
    .catch(err => console.error('Błąd połączenia z bazą danych:', err.stack));
}

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Brak tokenu uwierzytelniającego.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Nieprawidłowy lub wygasły token JWT.' });
  }
}

function optionalAuthenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    req.user = null;
    return next();
  }
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Nieprawidłowy nagłówek autoryzacji.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Nieprawidłowy lub wygasły token JWT.' });
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Brak uprawnień do wykonania tej operacji.' });
    }
    next();
  };
}

app.get('/api/test', (req, res) => {
  res.json({ message: 'Serwer działa poprawnie!' });
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 8) {
    return res.status(400).json({ error: 'Podaj imię, e-mail oraz hasło (min. 8 znaków).' });
  }

  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
      [name, email, hashedPassword, 'participant']
    );

    res.status(201).json({
      message: 'Konto uczestnika utworzone pomyślnie! Możesz się teraz zalogować.',
      user: newUser.rows[0]
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: 'Ten adres e-mail jest już zajęty.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Błąd serwera podczas rejestracji.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const userResult = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(400).json({ error: 'Nieprawidłowy e-mail lub hasło.' });
    }

    const user = userResult.rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Nieprawidłowy e-mail lub hasło.' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role},
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Zalogowano pomyślnie!',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd serwera podczas logowania.' });
  }
});

app.get('/api/instructors', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email, role FROM users WHERE role = 'instructor' ORDER BY name ASC;"
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas pobierania listy instruktorów.' });
  }
});

app.get('/api/rooms', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name, capacity FROM rooms ORDER BY name ASC;');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas pobierania sal.' });
  }
});

app.get('/api/groups', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name FROM groups ORDER BY name ASC;');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas pobierania grup.' });
  }
});

app.post('/api/admin/rooms', authenticate, authorize('admin'), async (req, res) => {
  const { name, capacity } = req.body;
  if (!name || Number(capacity) <= 0) {
    return res.status(400).json({ error: 'Podaj nazwę sali oraz pojemność większą od zera.' });
  }
  try {
    const result = await pool.query(
      'INSERT INTO rooms (name, capacity) VALUES ($1, $2) RETURNING *;',
      [name, Number(capacity)]
    );
    res.status(201).json({ message: 'Sala została dodana.', room: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas dodawania sali.' });
  }
});

app.put('/api/admin/rooms/:id', authenticate, authorize('admin'), async (req, res) => {
  const { name, capacity } = req.body;
  if (!name || Number(capacity) <= 0) {
    return res.status(400).json({ error: 'Podaj nazwę sali oraz pojemność większą od zera.' });
  }
  try {
    const result = await pool.query(
      'UPDATE rooms SET name = $1, capacity = $2 WHERE id = $3 RETURNING *;',
      [name, Number(capacity), req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Nie znaleziono sali.' });
    res.json({ message: 'Dane sali zostały zaktualizowane.', room: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas aktualizacji sali.' });
  }
});

app.delete('/api/admin/rooms/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM rooms WHERE id = $1 RETURNING *;', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Nie znaleziono sali.' });
    res.json({ message: 'Sala została usunięta.' });
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas usuwania sali.' });
  }
});

app.post('/api/admin/groups', authenticate, authorize('admin'), async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Podaj nazwę grupy.' });
  try {
    const result = await pool.query('INSERT INTO groups (name) VALUES ($1) RETURNING *;', [name]);
    res.status(201).json({ message: 'Grupa została dodana.', group: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas dodawania grupy.' });
  }
});

app.put('/api/admin/groups/:id', authenticate, authorize('admin'), async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Podaj nazwę grupy.' });
  try {
    const result = await pool.query(
      'UPDATE groups SET name = $1 WHERE id = $2 RETURNING *;',
      [name, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Nie znaleziono grupy.' });
    res.json({ message: 'Nazwa grupy została zaktualizowana.', group: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas aktualizacji grupy.' });
  }
});

app.delete('/api/admin/groups/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM groups WHERE id = $1 RETURNING *;', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Nie znaleziono grupy.' });
    res.json({ message: 'Grupa została usunięta.' });
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas usuwania grupy.' });
  }
});

app.get('/api/admin/users', authenticate, authorize('admin'), async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name, email, role FROM users ORDER BY id ASC;');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas pobierania użytkowników.' });
  }
});

app.post('/api/admin/users', authenticate, authorize('admin'), async (req, res) => {
  const { name, email, password, role } = req.body;
  const assignedRole = ['participant', 'instructor', 'admin'].includes(role) ? role : 'instructor';

  if (!name || !email || !password || password.length < 8) {
    return res.status(400).json({ error: 'Uzupełnij wszystkie pola nowego konta (hasło min. 8 znaków).' });
  }

  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
      [name, email, hashedPassword, assignedRole]
    );

    res.status(201).json({
      message: `Konto użytkownika (${assignedRole}) zostało utworzone pomyślnie!`,
      user: newUser.rows[0]
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: 'Ten adres e-mail jest już zajęty.' });
    }
    res.status(500).json({ error: 'Błąd serwera podczas tworzenia użytkownika.' });
  }
});

app.put('/api/admin/users/:id/role', authenticate, authorize('admin'), async (req, res) => {
  const { role } = req.body;
  if (!['participant', 'instructor', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Nieprawidłowa rola użytkownika.' });
  }
  try {
    const result = await pool.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role;',
      [role, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Nie znaleziono użytkownika.' });
    res.json({ message: 'Rola użytkownika została zmieniona.', user: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas zmiany roli.' });
  }
});

app.delete('/api/admin/users/:id', authenticate, authorize('admin'), async (req, res) => {
  const userId = req.params.id;
  if (Number(userId) === Number(req.user.id)) {
    return res.status(400).json({ error: 'Nie możesz usunąć własnego konta administratora.' });
  }

  try {
    const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id;', [userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono takiego użytkownika.' });
    }
    res.json({ message: 'Użytkownik oraz powiązane dane zostali pomyślnie usunięci.' });
  } catch (err) {
    res.status(500).json({ error: 'Błąd serwera podczas usuwania użytkownika.' });
  }
});

app.get('/api/classes', async (req, res) => {
  try {
    const query = `
      SELECT
        c.*,
        u.name AS instructor_name,
        r.name AS room_name,
        r.capacity AS room_capacity,
        g.name AS group_name,
        COUNT(res.id)::int AS reserved_count
      FROM classes c
      LEFT JOIN users u ON c.instructor_id = u.id
      LEFT JOIN rooms r ON c.room_id = r.id
      LEFT JOIN groups g ON c.group_id = g.id
      LEFT JOIN reservations res ON res.class_id = c.id
      GROUP BY c.id, u.name, r.name, r.capacity, g.name
      ORDER BY c.start_time ASC;
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd podczas pobierania zajęć.' });
  }
});

app.post('/api/classes', authenticate, authorize('admin'), async (req, res) => {
  const { title, instructor_id, room_id, group_id, start_time, end_time, max_capacity } = req.body;

  const timeCheck = validateTimeRange(start_time, end_time);
  if (!timeCheck.valid) return res.status(400).json({ error: timeCheck.error });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const roomRes = await client.query('SELECT capacity FROM rooms WHERE id = $1;', [room_id]);
    if (roomRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Wybrana sala nie istnieje.' });
    }

    const capCheck = validateMaxCapacity(max_capacity, roomRes.rows[0].capacity);
    if (!capCheck.valid) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: capCheck.error });
    }

    const conflict = await checkScheduleConflict(client, {
      start_time,
      end_time,
      instructor_id: effectiveInstructorId,
      room_id,
      group_id
    });

    if (conflict.hasConflict) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: 'Wykryto konflikt harmonogramu!',
        details: `Zajęty zasób: ${conflict.reasons.join(', ')}.`,
        conflictingClasses: conflict.conflicts
      });
    }

    const newClass = await client.query(
      `INSERT INTO classes (title, instructor_id, room_id, group_id, start_time, end_time, max_capacity)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *;`,
      [title, effectiveInstructorId, room_id, group_id, start_time, end_time, capCheck.value]
    );

    await client.query('COMMIT');
    res.status(201).json({
      message: 'Zajęcia zostały pomyślnie utworzone!',
      class: newClass.rows[0]
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23P01') {
      return res.status(409).json({
        error: 'Wykryto konflikt harmonogramu (blokada bazy danych)!',
        details: 'Instruktor, sala lub grupa są już zajęci w tym przedziale czasowym.'
      });
    }
    console.error(err);
    res.status(500).json({ error: 'Błąd serwera podczas tworzenia zajęć.' });
  } finally {
    client.release();
  }
});

app.put('/api/classes/:id', authenticate, authorize('admin'), async (req, res) => {
  const classId = Number(req.params.id);
  if (!Number.isInteger(classId) || classId <= 0) {
    return res.status(400).json({ error: 'Nieprawidłowy identyfikator zajęć.' });
  }

  const { title, instructor_id, room_id, group_id, start_time, end_time, max_capacity } = req.body;

  const timeCheck = validateTimeRange(start_time, end_time);
  if (!timeCheck.valid) return res.status(400).json({ error: timeCheck.error });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existingClass = await client.query('SELECT * FROM classes WHERE id = $1 FOR UPDATE;', [classId]);
    if (existingClass.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Nie znaleziono zajęć do edycji.' });
    }

    const roomRes = await client.query('SELECT capacity FROM rooms WHERE id = $1;', [room_id]);
    if (roomRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Wybrana sala nie istnieje.' });
    }

    const capCheck = validateMaxCapacity(max_capacity, roomRes.rows[0].capacity);
    if (!capCheck.valid) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: capCheck.error });
    }

    const countRes = await client.query(
      'SELECT COUNT(*)::int AS count FROM reservations WHERE class_id = $1;',
      [classId]
    );
    const currentReservations = countRes.rows[0].count;

    if (capCheck.value < currentReservations) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: `Nie można ustawić limitu miejsc (${capCheck.value}) poniżej aktualnej liczby zapisanych uczestników (${currentReservations}).`
      });
    }

    const conflict = await checkScheduleConflict(client, {
      start_time,
      end_time,
      instructor_id,
      room_id,
      group_id,
      excludeClassId: classId
    });

    if (conflict.hasConflict) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: 'Wykryto konflikt harmonogramu podczas edycji!',
        details: `Zajęty zasób: ${conflict.reasons.join(', ')}.`,
        conflictingClasses: conflict.conflicts
      });
    }

    const updated = await client.query(
      `UPDATE classes
       SET title = $1, instructor_id = $2, room_id = $3, group_id = $4,
           start_time = $5, end_time = $6, max_capacity = $7
       WHERE id = $8 RETURNING *;`,
      [title, instructor_id, room_id, group_id, start_time, end_time, capCheck.value, classId]
    );

    await client.query('COMMIT');
    res.json({ message: 'Zajęcia zostały zaktualizowane!', class: updated.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23P01') {
      return res.status(409).json({
        error: 'Wykryto konflikt harmonogramu (blokada bazy danych)!',
        details: 'Instruktor, sala lub grupa są już zajęci w tym przedziale czasowym.'
      });
    }
    console.error(err);
    res.status(500).json({ error: 'Błąd serwera podczas edycji zajęć.' });
  } finally {
    client.release();
  }
});

app.delete('/api/classes/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const deleteResult = await pool.query('DELETE FROM classes WHERE id = $1 RETURNING *;', [req.params.id]);
    if (deleteResult.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono takich zajęć.' });
    }
    res.json({ message: 'Zajęcia zostały usunięte pomyślnie!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd serwera podczas usuwania zajęć.' });
  }
});

app.get('/api/classes/:id/reservations', authenticate, authorize('admin', 'instructor'), async (req, res) => {
  try {
    const classRes = await pool.query('SELECT instructor_id FROM classes WHERE id = $1;', [req.params.id]);
    if (classRes.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono takich zajęć.' });
    }
    if (req.user.role === 'instructor' && Number(classRes.rows[0].instructor_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Możesz przeglądać listy uczestników wyłącznie własnych zajęć.' });
    }

    const query = `
      SELECT
        r.id AS reservation_id, r.created_at,
        u.name AS registered_user_name, u.email AS registered_user_email,
        r.guest_name, r.guest_email
      FROM reservations r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.class_id = $1
      ORDER BY r.created_at ASC;
    `;
    const result = await pool.query(query, [req.params.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas pobierania listy rezerwacji.' });
  }
});

app.get('/api/reservations/my', authenticate, async (req, res) => {
  try {
    const query = `
      SELECT
        res.id AS reservation_id, res.created_at,
        c.id AS class_id, c.title, c.start_time, c.end_time,
        u.name AS instructor_name, r.name AS room_name, g.name AS group_name
      FROM reservations res
      JOIN classes c ON res.class_id = c.id
      LEFT JOIN users u ON c.instructor_id = u.id
      LEFT JOIN rooms r ON c.room_id = r.id
      LEFT JOIN groups g ON c.group_id = g.id
      WHERE res.user_id = $1
      ORDER BY c.start_time ASC;
    `;
    const result = await pool.query(query, [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas pobierania Twoich rezerwacji.' });
  }
});

app.get('/api/admin/reservations', authenticate, authorize('admin'), async (req, res) => {
  try {
    const query = `
      SELECT
        res.id AS reservation_id, res.created_at,
        c.id AS class_id, c.title AS class_title, c.start_time, c.end_time,
        u.name AS user_name, u.email AS user_email,
        res.guest_name, res.guest_email
      FROM reservations res
      JOIN classes c ON res.class_id = c.id
      LEFT JOIN users u ON res.user_id = u.id
      ORDER BY c.start_time DESC, res.created_at ASC;
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Błąd podczas pobierania wszystkich rezerwacji.' });
  }
});

app.post('/api/reservations', optionalAuthenticate, async (req, res) => {
  const { class_id, guest_name, guest_email } = req.body;
  if (!class_id) {
    return res.status(400).json({ error: 'Brak ID zajęć.' });
  }
  
  if (req.user && req.user.role !== 'participant') {
    return res.status(403).json({ error: 'Tylko uczestnicy lub goście mogą dokonywać rezerwacji.' });
  }
  const authenticatedUserId = req.user ? Number(req.user.id) : null;

  if (!authenticatedUserId && (!guest_name || !guest_email)) {
    return res.status(400).json({ error: 'Zaloguj się lub podaj imię i adres e-mail gościa.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const availability = await checkClassAvailability(client, class_id);
    if (!availability.found) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Nie znaleziono takich zajęć.' });
    }

    if (!availability.hasFreeSpots) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Brak wolnych miejsc na te zajęcia.' });
    }

    if (authenticatedUserId) {
      const dupCheck = await client.query(
        'SELECT id FROM reservations WHERE class_id = $1 AND user_id = $2;',
        [class_id, authenticatedUserId]
      );
      if (dupCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'Jesteś już zapisany/a na te zajęcia!' });
      }
    }

    const newReservation = await client.query(
      `INSERT INTO reservations (class_id, user_id, guest_name, guest_email)
       VALUES ($1, $2, $3, $4) RETURNING *;`,
      [
        class_id,
        authenticatedUserId,
        authenticatedUserId ? null : guest_name,
        authenticatedUserId ? null : guest_email
      ]
    );

    await client.query('COMMIT');
    res.status(201).json({
      message: 'Rezerwacja została pomyślnie utworzona!',
      reservation: newReservation.rows[0]
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Jesteś już zapisany/a na te zajęcia!' });
    }
    console.error('Błąd podczas tworzenia rezerwacji:', err);
    res.status(500).json({ error: 'Błąd serwera podczas tworzenia rezerwacji.' });
  } finally {
    client.release();
  }
});

app.delete('/api/reservations/:id', authenticate, async (req, res) => {
  try {
    const resCheck = await pool.query('SELECT * FROM reservations WHERE id = $1;', [req.params.id]);
    if (resCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono rezerwacji.' });
    }

    const reservation = resCheck.rows[0];
    const isOwner = Number(reservation.user_id) === Number(req.user.id);
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Nie możesz anulować cudzej rezerwacji.' });
    }

    await pool.query('DELETE FROM reservations WHERE id = $1;', [req.params.id]);
    res.json({ message: 'Rezerwacja została anulowana.' });
  } catch (err) {
    res.status(500).json({ error: 'Błąd serwera podczas anulowania rezerwacji.' });
  }
});

const PORT = process.env.PORT || 5000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Serwer uruchomiony na porcie ${PORT}`);
  });
}

module.exports = { app, pool };