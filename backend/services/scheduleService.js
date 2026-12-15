function validateTimeRange(startTime, endTime) {
  const start = new Date(startTime);
  const end = new Date(endTime);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { valid: false, error: 'Nieprawidłowy format daty rozpoczęcia lub zakończenia zajęć.' };
  }
  if (start >= end) {
    return { valid: false, error: 'Godzina zakończenia zajęć musi być późniejsza niż godzina rozpoczęcia.' };
  }
  return { valid: true };
}

function validateMaxCapacity(maxCapacity, roomCapacity = null) {
  const parsed = Number(maxCapacity);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return { valid: false, error: 'Limit miejsc musi być liczbą całkowitą większą od zera.' };
  }
  if (roomCapacity !== null && parsed > Number(roomCapacity)) {
    return {
      valid: false,
      error: `Limit miejsc (${parsed}) przekracza pojemność wybranej sali (${roomCapacity}).`
    };
  }
  return { valid: true, value: parsed };
}

async function checkScheduleConflict(dbClient, {
  start_time,
  end_time,
  instructor_id,
  room_id,
  group_id,
  excludeClassId = null
}) {
  const params = [start_time, end_time, instructor_id, room_id, group_id];
  let excludeClause = '';

  if (excludeClassId !== null && excludeClassId !== undefined) {
    params.push(excludeClassId);
    excludeClause = 'AND c.id <> $6';
  }

  const query = `
    SELECT
      c.id, c.title, c.start_time, c.end_time,
      c.instructor_id, c.room_id, c.group_id,
      u.name AS instructor_name, r.name AS room_name, g.name AS group_name
    FROM classes c
    LEFT JOIN users u ON c.instructor_id = u.id
    LEFT JOIN rooms r ON c.room_id = r.id
    LEFT JOIN groups g ON c.group_id = g.id
    WHERE (c.start_time < $2 AND c.end_time > $1)
      AND (c.instructor_id = $3 OR c.room_id = $4 OR c.group_id = $5)
      ${excludeClause};
  `;

  const result = await dbClient.query(query, params);
  if (result.rows.length === 0) {
    return { hasConflict: false, conflicts: [], reasons: [] };
  }

  const reasons = new Set();
  for (const row of result.rows) {
    if (Number(row.instructor_id) === Number(instructor_id)) reasons.add('instruktor');
    if (Number(row.room_id) === Number(room_id)) reasons.add('sala');
    if (Number(row.group_id) === Number(group_id)) reasons.add('grupa');
  }

  return {
    hasConflict: true,
    conflicts: result.rows,
    reasons: Array.from(reasons)
  };
}

async function checkClassAvailability(dbClient, classId) {
  const classRes = await dbClient.query(
    'SELECT id, title, max_capacity FROM classes WHERE id = $1 FOR UPDATE;',
    [classId]
  );
  if (classRes.rows.length === 0) {
    return { found: false };
  }

  const classData = classRes.rows[0];
  const countRes = await dbClient.query(
    'SELECT COUNT(*)::int AS count FROM reservations WHERE class_id = $1;',
    [classId]
  );
  const reservedCount = countRes.rows[0].count;

  return {
    found: true,
    classData,
    reservedCount,
    hasFreeSpots: reservedCount < classData.max_capacity
  };
}

module.exports = {
  validateTimeRange,
  validateMaxCapacity,
  checkScheduleConflict,
  checkClassAvailability
};