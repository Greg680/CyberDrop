// The logged-in user's profile: view, update, delete (FR1).

const express = require('express');
const db = require('../db');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { hashPassword, verifyPassword } = require('../lib/secure-store');
const { updateProfileRules } = require('../validators/users');
const router = express.Router();
router.use(requireAuth);

// GET /api/users/me
router.get('/me', async (req, res, next) => {
  try {
    const { rows } = await db.query('SELECT id, name, email, created_at FROM users WHERE id = $1', [req.userId]);
    if (!rows[0]) return res.status(401).json({ error: 'Account no longer exists' });
    return res.json(rows[0]);
  } catch (err) {
    return next(err);
  }
});

// PUT /api/users/me  - any of: name, email, currentPassword + newPassword
router.put('/me', validate(updateProfileRules), async (req, res, next) => {
  try {
    const { name, email, currentPassword, newPassword } = req.body;

    let newHash = null;
    if (newPassword) {
      const { rows } = await db.query('SELECT password_hash FROM users WHERE id = $1', [req.userId]);
      if (!rows[0] || !(await verifyPassword(currentPassword, rows[0].password_hash))) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }
      newHash = await hashPassword(newPassword);
    }

    // COALESCE keeps the old value for any field that wasn't sent
    const { rows } = await db.query(
      `UPDATE users
          SET name = COALESCE($1, name),
              email = COALESCE($2, email),
              password_hash = COALESCE($3, password_hash)
        WHERE id = $4
        RETURNING id, name, email, created_at`,
      [name ?? null, email ?? null, newHash, req.userId],
    );
    if (!rows[0]) return res.status(401).json({ error: 'Account no longer exists' });
    return res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    return next(err);
  }
});

// DELETE /api/users/me  - removes the account and, through ON DELETE CASCADE, all its data
router.delete('/me', async (req, res, next) => {
  try {
    await db.query('DELETE FROM users WHERE id = $1', [req.userId]);
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
