// Register and log in
const express = require('express');
const db = require('../db');
const validate = require('../middleware/validate');
const { createToken } = require('../middleware/auth');
const { hashPassword, verifyPassword } = require('../lib/secure-store');
const { registerRules, loginRules } = require('../validators/users');
const router = express.Router();

// POST register
router.post('/register', validate(registerRules), async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const passwordHash = await hashPassword(password);
    const { rows } = await db.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, created_at`,
      [name, email, passwordHash],
    );
    const user = rows[0];
    res.status(201).json({ user, token: createToken(user) });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    return next(err);
  }
});

//POST login
router.post('/login', validate(loginRules), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const { rows } = await db.query('SELECT id, name, email, password_hash FROM users WHERE email = $1', [email]);
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) { 
      return res.status(401).json({ error: 'Invalid email or password' }); // Same message for both
    }
    const { password_hash: _hash, ...safeUser } = user;
    return res.json({ user: safeUser, token: createToken(user) });
  } catch (err) {
    return next(err);
  }
});
module.exports = router;
