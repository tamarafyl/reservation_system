const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Połączenie z bazą PostgreSQL
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

pool.connect()
  .then(() => console.log('Połączono pomyślnie z bazą PostgreSQL!'))
  .catch(err => console.error('Błąd połączenia z bazą danych:', err.stack));

// Testowy endpoint
app.get('/api/test', (req, res) => {
  res.json({ message: 'Serwer działa poprawnie!' });
});

// Rejestracja użytkownika (zawsze jako uczestnik)
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  const role = 'participant';

  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
      [name, email, hashedPassword, role]
    );

    res.status(201).json({
      message: 'Konto uczestnika utworzone pomyślnie! Możesz się teraz zalogować.',
      user: newUser.rows[0]
    });
  } catch (err) {
    console.error(err);
    if (err.code === '23505') {
      res.status(400).json({ error: 'Ten adres e-mail jest już zajęty.' });
    } else {
      res.status(500).json({ error: 'Błąd serwera podczas rejestracji.' });
    }
  }
});

// Logowanie użytkownika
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
      { id: user.id, role: user.role, email: user.email },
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

// Tworzenie użytkownika (np. trenera) przez administratora
app.post('/api/admin/users', async (req, res) => {
  const { name, email, password, role } = req.body;
  const assignedRole = ['instructor', 'admin'].includes(role) ? role : 'instructor';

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
    console.error(err);
    if (err.code === '23505') {
      res.status(400).json({ error: 'Ten adres e-mail jest już zajęty.' });
    } else {
      res.status(500).json({ error: 'Błąd serwera podczas tworzenia użytkownika.' });
    }
  }
});

// Pobieranie listy zajęć
app.get('/api/classes', async (req, res) => {
  try {
    const query = `
      SELECT c.*, u.name AS instructor_name, r.name AS room_name, g.name AS group_name
      FROM classes c
      LEFT JOIN users u ON c.instructor_id = u.id
      LEFT JOIN rooms r ON c.room_id = r.id
      LEFT JOIN groups g ON c.group_id = g.id
      ORDER BY c.start_time ASC;
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd podczas pobierania zajęć.' });
  }
});

// Tworzenie zajęć z wykrywaniem konfliktów
app.post('/api/classes', async (req, res) => {
  const { title, instructor_id, room_id, group_id, start_time, end_time, max_capacity } = req.body;

  try {
    const conflictQuery = `
      SELECT * FROM classes 
      WHERE (start_time < $2 AND end_time > $1) 
      AND (instructor_id = $3 OR room_id = $4 OR group_id = $5);
    `;

    const conflictResult = await pool.query(conflictQuery, [
      start_time, end_time, instructor_id, room_id, group_id
    ]);

    if (conflictResult.rows.length > 0) {
      return res.status(400).json({
        error: 'Wykryto konflikt harmonogramu!',
        details: 'Instruktor, sala lub grupa są już zajęci w tym przedziale czasowym.',
        conflictingClasses: conflictResult.rows
      });
    }

    const insertQuery = `
      INSERT INTO classes (title, instructor_id, room_id, group_id, start_time, end_time, max_capacity)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `;

    const newClass = await pool.query(insertQuery, [
      title, instructor_id, room_id, group_id, start_time, end_time, max_capacity
    ]);

    res.status(201).json({
      message: 'Zajęcia zostały pomyślnie utworzone!',
      class: newClass.rows[0]
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd serwera podczas tworzenia zajęć.' });
  }
});

// Usunięcie zajęć przez administratora
app.delete('/api/classes/:id', async (req, res) => {
  const classId = req.params.id;

  try {
    await pool.query('DELETE FROM reservations WHERE class_id = $1', [classId]);
    const deleteResult = await pool.query('DELETE FROM classes WHERE id = $1 RETURNING *;', [classId]);

    if (deleteResult.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono takich zajęć.' });
    }

    res.json({ message: 'Zajęcia zostały usunięte pomyślnie!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd serwera podczas usuwania zajęć.' });
  }
});

// Endpoint do pobierania listy zapisanych osób dla danych zajęć
app.get('/api/classes/:id/reservations', async (req, res) => {
  const classId = req.params.id;

  try {
    const query = `
      SELECT 
        r.id AS reservation_id,
        r.created_at,
        u.name AS registered_user_name,
        u.email AS registered_user_email,
        r.guest_name,
        r.guest_email
      FROM reservations r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.class_id = $1
      ORDER BY r.created_at ASC;
    `;
    const result = await pool.query(query, [classId]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd podczas pobierania listy rezerwacji.' });
  }
});

// Pobieranie listy użytkowników dla administratora
app.get('/api/admin/users', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name, email, role FROM users ORDER BY name ASC;');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Błąd podczas pobierania użytkowników.' });
  }
});

// Rezerwacja miejsca (obsługa zalogowanych oraz gości)
app.post('/api/reservations', async (req, res) => {
  const { class_id, user_id, guest_name, guest_email } = req.body;

  if (!class_id) {
    return res.status(400).json({ error: 'Brak ID zajęć.' });
  }

  try {
    const classQuery = await pool.query('SELECT * FROM classes WHERE id = $1', [class_id]);
    if (classQuery.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono takich zajęć.' });
    }

    const classData = classQuery.rows[0];
    const capacity = classData.capacity || classData.max_participants || 30;

    const countQuery = await pool.query('SELECT COUNT(*) FROM reservations WHERE class_id = $1', [class_id]);
    const currentCount = parseInt(countQuery.rows[0].count, 10);

    if (currentCount >= capacity) {
      return res.status(400).json({ error: 'Brak wolnych miejsc na te zajęcia.' });
    }

    if (user_id) {
      const existingUserRes = await pool.query(
        'SELECT id FROM reservations WHERE class_id = $1 AND user_id = $2',
        [class_id, user_id]
      );
      if (existingUserRes.rows.length > 0) {
        return res.status(400).json({ error: 'Jesteś już zapisany/a na te zajęcia!' });
      }
    }

    const finalUserId = user_id ? parseInt(user_id, 10) : null;
    const finalGuestName = user_id ? null : (guest_name || null);
    const finalGuestEmail = user_id ? null : (guest_email || null);

    const insertQuery = `
      INSERT INTO reservations (class_id, user_id, guest_name, guest_email)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
    `;

    const newReservation = await pool.query(insertQuery, [
      class_id,
      finalUserId,
      finalGuestName,
      finalGuestEmail
    ]);

    res.status(201).json({
      message: 'Rezerwacja została pomyślnie utworzona!',
      reservation: newReservation.rows[0]
    });
  } catch (err) {
    console.error('Błąd podczas tworzenia rezerwacji:', err);
    res.status(500).json({ error: 'Błąd serwera podczas tworzenia rezerwacji.' });
  }
});

// Usunięcie użytkownika przez administratora
app.delete('/api/admin/users/:id', async (req, res) => {
  const userId = req.params.id;

  try {
    const userCheck = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono takiego użytkownika.' });
    }

    await pool.query(
      'DELETE FROM reservations WHERE class_id IN (SELECT id FROM classes WHERE instructor_id = $1)',
      [userId]
    );
    await pool.query('DELETE FROM classes WHERE instructor_id = $1', [userId]);
    await pool.query('DELETE FROM users WHERE id = $1', [userId]);

    res.json({ message: 'Trener oraz jego zajęcia zostali pomyślnie usunięci.' });
  } catch (err) {
    console.error('Błąd podczas usuwania trenera:', err);
    res.status(500).json({ error: 'Błąd serwera podczas usuwania trenera.' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Serwer uruchomiony na porcie ${PORT}`);
});