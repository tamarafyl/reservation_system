const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { app, pool } = require('../server');

let server;
let baseUrl;

const createdUserIds = [];
const createdRoomIds = [];
const createdGroupIds = [];

let instructor1Id;
let instructor2Id;
let room1Id;
let room2Id;
let group1Id;
let group2Id;
let adminToken;
let participantTokens = [];

describe('Testy integracyjne systemu rezerwacji sportowych (U-007, U-008, U-017, U-023)', () => {
  before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api`;

    const hash = await bcrypt.hash('TestPass123!', 10);
    const ts = Date.now();

    const adminRes = await pool.query(
      "INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, 'admin') RETURNING id, email, role;",
      ['Test Admin', `admin_${ts}@test.pl`, hash]
    );
    createdUserIds.push(adminRes.rows[0].id);
    adminToken = jwt.sign(adminRes.rows[0], process.env.JWT_SECRET, { expiresIn: '1h' });

    for (let i = 1; i <= 2; i++) {
      const instRes = await pool.query(
        "INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, 'instructor') RETURNING id;",
        [`Test Trener ${i}`, `trener_${ts}_${i}@test.pl`, hash]
      );
      createdUserIds.push(instRes.rows[0].id);
      if (i === 1) instructor1Id = instRes.rows[0].id;
      else instructor2Id = instRes.rows[0].id;
    }

    for (let i = 1; i <= 5; i++) {
      const pRes = await pool.query(
        "INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, 'participant') RETURNING id, email, role;",
        [`Uczestnik ${i}`, `user_${ts}_${i}@test.pl`, hash]
      );
      createdUserIds.push(pRes.rows[0].id);
      participantTokens.push(jwt.sign(pRes.rows[0], process.env.JWT_SECRET, { expiresIn: '1h' }));
    }

    for (let i = 1; i <= 2; i++) {
      const rRes = await pool.query(
        'INSERT INTO rooms (name, capacity) VALUES ($1, $2) RETURNING id;',
        [`Sala Testowa ${ts}_${i}`, 10]
      );
      createdRoomIds.push(rRes.rows[0].id);
      if (i === 1) room1Id = rRes.rows[0].id;
      else room2Id = rRes.rows[0].id;

      const gRes = await pool.query(
        'INSERT INTO groups (name) VALUES ($1) RETURNING id;',
        [`Grupa Testowa ${ts}_${i}`]
      );
      createdGroupIds.push(gRes.rows[0].id);
      if (i === 1) group1Id = gRes.rows[0].id;
      else group2Id = gRes.rows[0].id;
    }
  });

  after(async () => {
    if (createdRoomIds.length > 0) {
      await pool.query('DELETE FROM rooms WHERE id = ANY($1::int[]);', [createdRoomIds]);
    }
    if (createdGroupIds.length > 0) {
      await pool.query('DELETE FROM groups WHERE id = ANY($1::int[]);', [createdGroupIds]);
    }
    if (createdUserIds.length > 0) {
      await pool.query('DELETE FROM users WHERE id = ANY($1::int[]);', [createdUserIds]);
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
  });

  it('1. Weryfikuje zabezpieczenia JWT i RBAC (401 bez tokenu, 403 dla niewłaściwej roli)', async () => {
    const body = {
      title: 'Nieautoryzowane zajęcia',
      instructor_id: instructor1Id,
      room_id: room1Id,
      group_id: group1Id,
      start_time: '2027-05-10T10:00:00Z',
      end_time: '2027-05-10T11:00:00Z',
      max_capacity: 5
    };

    const resNoAuth = await fetch(`${baseUrl}/classes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    assert.equal(resNoAuth.status, 401);

    const resParticipant = await fetch(`${baseUrl}/classes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${participantTokens[0]}`
      },
      body: JSON.stringify(body)
    });
    assert.equal(resParticipant.status, 403);
  });

  it('2. Wykrywa kolizję osobno dla instruktora, sali i grupy (409) oraz dopuszcza styk przedziałów (201) i edycję (200)', async () => {
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`
    };

    const createBase = await fetch(`${baseUrl}/classes`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Joga Poranna',
        instructor_id: instructor1Id,
        room_id: room1Id,
        group_id: group1Id,
        start_time: '2027-05-11T10:00:00Z',
        end_time: '2027-05-11T11:00:00Z',
        max_capacity: 8
      })
    });
    assert.equal(createBase.status, 201);
    const baseClassId = (await createBase.json()).class.id;

    const resInstConflict = await fetch(`${baseUrl}/classes`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Kolizja Instruktora',
        instructor_id: instructor1Id,
        room_id: room2Id,
        group_id: group2Id,
        start_time: '2027-05-11T10:30:00Z',
        end_time: '2027-05-11T11:30:00Z',
        max_capacity: 8
      })
    });
    assert.equal(resInstConflict.status, 409);

    const resRoomConflict = await fetch(`${baseUrl}/classes`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Kolizja Sali',
        instructor_id: instructor2Id,
        room_id: room1Id,
        group_id: group2Id,
        start_time: '2027-05-11T10:30:00Z',
        end_time: '2027-05-11T11:30:00Z',
        max_capacity: 8
      })
    });
    assert.equal(resRoomConflict.status, 409);

    const resGroupConflict = await fetch(`${baseUrl}/classes`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Kolizja Grupy',
        instructor_id: instructor2Id,
        room_id: room2Id,
        group_id: group1Id,
        start_time: '2027-05-11T10:30:00Z',
        end_time: '2027-05-11T11:30:00Z',
        max_capacity: 8
      })
    });
    assert.equal(resGroupConflict.status, 409);

    const resAdjacent = await fetch(`${baseUrl}/classes`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Pilates Południowy',
        instructor_id: instructor1Id,
        room_id: room1Id,
        group_id: group1Id,
        start_time: '2027-05-11T11:00:00Z',
        end_time: '2027-05-11T12:00:00Z',
        max_capacity: 8
      })
    });
    assert.equal(resAdjacent.status, 201);

    const resEdit = await fetch(`${baseUrl}/classes/${baseClassId}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Joga Poranna (Edytowana)',
        instructor_id: instructor1Id,
        room_id: room1Id,
        group_id: group1Id,
        start_time: '2027-05-11T10:00:00Z',
        end_time: '2027-05-11T11:00:00Z',
        max_capacity: 8
      })
    });
    assert.equal(resEdit.status, 200);
  });

  it('3. Odrzuca jedno z dwóch równoczesnych żądań dodania kolidujących zajęć (EXCLUDE USING gist)', async () => {
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`
    };

    const payloadA = {
      title: 'Równoległy Trening A',
      instructor_id: instructor1Id,
      room_id: room1Id,
      group_id: group1Id,
      start_time: '2027-05-12T14:00:00Z',
      end_time: '2027-05-12T15:00:00Z',
      max_capacity: 5
    };

    const payloadB = {
      title: 'Równoległy Trening B',
      instructor_id: instructor2Id,
      room_id: room1Id,  
      group_id: group2Id,
      start_time: '2027-05-12T14:00:00Z',
      end_time: '2027-05-12T15:00:00Z',
      max_capacity: 5
    };

    const [resA, resB] = await Promise.all([
      fetch(`${baseUrl}/classes`, { method: 'POST', headers: authHeaders, body: JSON.stringify(payloadA) }),
      fetch(`${baseUrl}/classes`, { method: 'POST', headers: authHeaders, body: JSON.stringify(payloadB) })
    ]);

    const statuses = [resA.status, resB.status].sort();
    assert.deepEqual(statuses, [201, 409]);
  });

  it('4. Obsługuje rezerwację, przepełnienie, anulowanie i zwolnienie miejsca (max_capacity = 1)', async () => {
    const classRes = await fetch(`${baseUrl}/classes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        title: 'Konsultacja Indywidualna (Limit 1)',
        instructor_id: instructor1Id,
        room_id: room1Id,
        group_id: group1Id,
        start_time: '2027-05-13T10:00:00Z',
        end_time: '2027-05-13T11:00:00Z',
        max_capacity: 1
      })
    });
    const classId = (await classRes.json()).class.id;

    const res1 = await fetch(`${baseUrl}/reservations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${participantTokens[0]}`
      },
      body: JSON.stringify({ class_id: classId })
    });
    assert.equal(res1.status, 201);
    const reservationId = (await res1.json()).reservation.id;

    const res2 = await fetch(`${baseUrl}/reservations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${participantTokens[1]}`
      },
      body: JSON.stringify({ class_id: classId })
    });
    assert.equal(res2.status, 400);

    const cancelRes = await fetch(`${baseUrl}/reservations/${reservationId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${participantTokens[0]}` }
    });
    assert.equal(cancelRes.status, 200);

    const res3 = await fetch(`${baseUrl}/reservations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${participantTokens[1]}`
      },
      body: JSON.stringify({ class_id: classId })
    });
    assert.equal(res3.status, 201);
  });

  it('5. Zapobiega przekroczeniu limitu miejsc przy 5 równoczesnych zapisach (SELECT ... FOR UPDATE)', async () => {
    const classRes = await fetch(`${baseUrl}/classes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        title: 'Trening Kameralny (Limit 2)',
        instructor_id: instructor1Id,
        room_id: room1Id,
        group_id: group1Id,
        start_time: '2027-05-14T10:00:00Z',
        end_time: '2027-05-14T11:00:00Z',
        max_capacity: 2
      })
    });
    const createdClass = (await classRes.json()).class;

    const responses = await Promise.all(
      participantTokens.map((token) =>
        fetch(`${baseUrl}/reservations`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ class_id: createdClass.id })
        })
      )
    );

    const statuses = responses.map((r) => r.status);
    assert.equal(statuses.filter((s) => s === 201).length, 2);
    assert.equal(statuses.filter((s) => s === 400).length, 3);
  });
});