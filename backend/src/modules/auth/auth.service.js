// import bcrypt from 'bcryptjs';
// import jwt from 'jsonwebtoken';
// import { env } from '../../config/env.js';
// import { query, withTransaction } from '../../config/database.js';
// import { badRequest, forbidden, unauthorized, notFound } from '../../utils/errors.js';
// import { reqString, parseEmail, parsePassword, parseEnum, parseIntField, optString } from '../../utils/validators.js';

// const SALT_ROUNDS = 10;

// const signToken = (user) =>
//   jwt.sign({ sub: user.user_id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

// /** FR-01/FR-03: registers a STUDENT (profile + wallet) or an ADMIN (needs the admin registration code). */
// export async function register(body = {}) {
//   const role = parseEnum(body.role || 'STUDENT', 'Role', ['STUDENT', 'ADMIN']);
//   const fullName = reqString(body.fullName, 'Full name', { max: 100 });
//   const email = parseEmail(body.email);
//   const password = parsePassword(body.password);

//   let student = null;
//   let designation = null;
//   if (role === 'STUDENT') {
//     student = {
//       registerNumber: reqString(body.registerNumber, 'Register number', { max: 30 }).toUpperCase(),
//       department: reqString(body.department, 'Department', { max: 80 }),
//       studyYear: parseIntField(body.studyYear, 'Year of study', { min: 1, max: 6 })
//     };
//   } else {
//     if (!env.adminRegistrationCode || body.adminCode !== env.adminRegistrationCode) {
//       throw forbidden('Invalid administrator registration code.');
//     }
//     designation = optString(body.designation, 'Designation', { max: 80 }) || 'Administrator';
//   }

//   const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);   // NFR-10: never store plain text

//   const user = await withTransaction(async (client) => {
//     const u = await client.query(
//       `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1,$2,$3,$4)
//        RETURNING user_id, full_name, email, role`,
//       [fullName, email, passwordHash, role]
//     );
//     const created = u.rows[0];
//     if (role === 'STUDENT') {
//       const sp = await client.query(
//         `INSERT INTO student_profiles (user_id, register_number, department, study_year)
//          VALUES ($1,$2,$3,$4) RETURNING student_id`,
//         [created.user_id, student.registerNumber, student.department, student.studyYear]
//       );
//       await client.query(`INSERT INTO wallets (student_id) VALUES ($1)`, [sp.rows[0].student_id]);
//     } else {
//       await client.query(`INSERT INTO admin_profiles (user_id, designation) VALUES ($1,$2)`, [created.user_id, designation]);
//     }
//     return created;
//   });

//   return { token: signToken(user), user: await getProfile(user.user_id) };
// }

// /** FR-01: invalid credentials -> error, no token. */
// export async function login(body = {}) {
//   const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
//   const password = typeof body.password === 'string' ? body.password : '';
//   if (!email || !password) throw badRequest('Enter your email and password.');

//   const { rows } = await query(
//     `SELECT user_id, password_hash, account_status, role FROM users WHERE email = $1`, [email]
//   );
//   const u = rows[0];
//   // Same message for unknown email and wrong password so accounts cannot be probed.
//   const valid = u ? await bcrypt.compare(password, u.password_hash) : false;
//   if (!valid) throw unauthorized('Invalid email or password.');
//   if (u.account_status !== 'ACTIVE') throw forbidden('This account is inactive. Contact an administrator.');

//   return { token: signToken(u), user: await getProfile(u.user_id) };
// }

// /** FR-03: identifier and basic account details. */
// export async function getProfile(userId) {
//   const { rows } = await query(
//     `SELECT u.user_id, u.full_name, u.email, u.role, u.account_status, u.created_at,
//             sp.student_id, sp.register_number, sp.department, sp.study_year,
//             ap.admin_id, ap.designation
//        FROM users u
//        LEFT JOIN student_profiles sp ON sp.user_id = u.user_id
//        LEFT JOIN admin_profiles  ap ON ap.user_id = u.user_id
//       WHERE u.user_id = $1`,
//     [userId]
//   );
//   if (!rows[0]) throw notFound('Account not found.');
//   return rows[0];
// }

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { query, withTransaction } from '../../config/database.js';
import {
  badRequest,
  forbidden,
  unauthorized,
  notFound
} from '../../utils/errors.js';

import {
  reqString,
  parseEmail,
  parsePassword,
  parseEnum,
  parseIntField,
  optString
} from '../../utils/validators.js';

const SALT_ROUNDS = 10;

const signToken = (user) =>
  jwt.sign(
    { sub: user.user_id, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

export async function register(body = {}) {
  const role = parseEnum(body.role || 'STUDENT', 'Role', ['STUDENT', 'ADMIN']);

  const fullName = reqString(body.fullName, 'Full name', { max: 100 });
  const email = parseEmail(body.email);
  const password = parsePassword(body.password);

  let student = null;
  let designation = null;

  if (role === 'STUDENT') {
    student = {
      registerNumber: reqString(body.registerNumber, 'Register number', { max: 30 }).toUpperCase(),
      department: reqString(body.department, 'Department', { max: 80 }),
      studyYear: parseIntField(body.studyYear, 'Year of study', { min: 1, max: 6 })
    };
  } else {
    if (!env.adminRegistrationCode || body.adminCode !== env.adminRegistrationCode) {
      throw forbidden('Invalid administrator registration code.');
    }

    designation = optString(body.designation, 'Designation', { max: 80 }) || 'Administrator';
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await withTransaction(async (client) => {
    const u = await client.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1,$2,$3,$4)
       RETURNING user_id, full_name, email, role`,
      [fullName, email, passwordHash, role]
    );

    const created = u.rows[0];

    if (role === 'STUDENT') {
      const sp = await client.query(
        `INSERT INTO student_profiles
          (user_id, register_number, department, study_year)
         VALUES ($1,$2,$3,$4)
         RETURNING student_id`,
        [
          created.user_id,
          student.registerNumber,
          student.department,
          student.studyYear
        ]
      );

      await client.query(
        `INSERT INTO wallets (student_id) VALUES ($1)`,
        [sp.rows[0].student_id]
      );
    } else {
      await client.query(
        `INSERT INTO admin_profiles (user_id, designation)
         VALUES ($1,$2)`,
        [created.user_id, designation]
      );
    }

    return created;
  });

  return {
    token: signToken(user),
    user: await getProfile(user.user_id)
  };
}

export async function login(body = {}) {
  const email = typeof body.email === 'string'
    ? body.email.trim().toLowerCase()
    : '';

  const password = typeof body.password === 'string'
    ? body.password
    : '';

  if (!email || !password) {
    throw badRequest('Enter your email and password.');
  }

  const { rows } = await query(
    `SELECT user_id, password_hash, account_status, role
     FROM users WHERE email = $1`,
    [email]
  );

  const u = rows[0];

  const valid = u
    ? await bcrypt.compare(password, u.password_hash)
    : false;

  if (!valid) {
    throw unauthorized('Invalid email or password.');
  }

  if (u.account_status !== 'ACTIVE') {
    throw forbidden('This account is inactive. Contact an administrator.');
  }

  return {
    token: signToken(u),
    user: await getProfile(u.user_id)
  };
}

export async function getProfile(userId) {
  const { rows } = await query(
    `SELECT
       u.user_id,
       u.full_name,
       u.email,
       u.role,
       u.account_status,
       u.created_at,
       sp.student_id,
       sp.register_number,
       sp.department,
       sp.study_year,
       ap.admin_id,
       ap.designation
     FROM users u
     LEFT JOIN student_profiles sp ON sp.user_id = u.user_id
     LEFT JOIN admin_profiles ap ON ap.user_id = u.user_id
     WHERE u.user_id = $1`,
    [userId]
  );

  if (!rows[0]) {
    throw notFound('Account not found.');
  }

  return rows[0];
}

// Update profile information
export async function updateProfile(userId, body = {}) {
  const current = await getProfile(userId);

  const fullName = reqString(body.full_name, 'Full name', { max: 100 });
  const email = parseEmail(body.email);

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE users
       SET full_name = $1, email = $2
       WHERE user_id = $3`,
      [fullName, email, userId]
    );

    if (current.role === 'STUDENT') {
      const department = reqString(
        body.department,
        'Department',
        { max: 80 }
      );

      const studyYear = parseIntField(
        body.study_year,
        'Year of study',
        { min: 1, max: 6 }
      );

      await client.query(
        `UPDATE student_profiles
         SET department = $1, study_year = $2
         WHERE user_id = $3`,
        [department, studyYear, userId]
      );
    } else {
      const designation = reqString(
        body.designation,
        'Designation',
        { max: 80 }
      );

      await client.query(
        `UPDATE admin_profiles
         SET designation = $1
         WHERE user_id = $2`,
        [designation, userId]
      );
    }
  });

  return await getProfile(userId);
}

// Change password securely
export async function changePassword(userId, body = {}) {
  const currentPassword = body.currentPassword;
  const newPassword = parsePassword(body.newPassword);

  if (typeof currentPassword !== 'string' || !currentPassword) {
    throw badRequest('Enter your current password.');
  }

  if (currentPassword === newPassword) {
    throw badRequest('Your new password must be different from your current password.');
  }

  const { rows } = await query(
    `SELECT password_hash FROM users WHERE user_id = $1`,
    [userId]
  );

  if (!rows[0]) {
    throw notFound('Account not found.');
  }

  const valid = await bcrypt.compare(
    currentPassword,
    rows[0].password_hash
  );

  if (!valid) {
    throw unauthorized('Your current password is incorrect.');
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  await query(
    `UPDATE users SET password_hash = $1 WHERE user_id = $2`,
    [passwordHash, userId]
  );

  return { updated: true };
}