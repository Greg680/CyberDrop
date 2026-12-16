// Notes on watchlist items, Note text is encrypted with secure-store before being saved
const express = require('express');
const db = require('../db');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { encrypt, decrypt } = require('../lib/secure-store');
const { idParam, noteContent } = require('../validators/watchlist');

function toNote(row) {
  return {
    id: row.id,
    watchlistItemId: row.watchlist_item_id,
    content: decrypt(row.content),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// true if item exists and belongs to this user
async function ownsItem(itemId, userId) {
  const { rowCount } = await db.query('SELECT 1 FROM watchlist_items WHERE id = $1 AND user_id = $2', [itemId, userId]);
  return rowCount > 0;
}

// (reminder: follows structure): /api/watchlist/:itemId/notes
const itemNotes = express.Router({ mergeParams: true });
itemNotes.use(requireAuth);

itemNotes.get('/', validate([idParam('itemId')]), async (req, res, next) => {
  try {
    if (!(await ownsItem(req.params.itemId, req.userId))) {
      return res.status(404).json({ error: 'Watchlist item not found' });
    }
    const { rows } = await db.query(
      'SELECT * FROM notes WHERE watchlist_item_id = $1 AND user_id = $2 ORDER BY created_at, id',
      [req.params.itemId, req.userId],
    );
    return res.json(rows.map(toNote));
  } catch (err) {
    return next(err);
  }
});

itemNotes.post('/', validate([idParam('itemId'), noteContent()]), async (req, res, next) => {
  try {
    if (!(await ownsItem(req.params.itemId, req.userId))) {
      return res.status(404).json({ error: 'Watchlist item not found' });
    }
    const { rows } = await db.query(
      'INSERT INTO notes (watchlist_item_id, user_id, content) VALUES ($1, $2, $3) RETURNING *',
      [req.params.itemId, req.userId, encrypt(req.body.content)],
    );
    return res.status(201).json(toNote(rows[0]));
  } catch (err) {
    return next(err);
  }
});

// notes/:id 
const notes = express.Router();
notes.use(requireAuth);

notes.put('/:id', validate([idParam('id'), noteContent()]), async (req, res, next) => {
  try {
    const { rows } = await db.query(
      'UPDATE notes SET content = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3 RETURNING *',
      [encrypt(req.body.content), req.params.id, req.userId],
    );
    if (!rows[0]) return res.status(404).json({ error: 'Note not found' });
    return res.json(toNote(rows[0]));
  } catch (err) {
    return next(err);
  }
});

notes.delete('/:id', validate([idParam('id')]), async (req, res, next) => {
  try {
    const { rowCount } = await db.query('DELETE FROM notes WHERE id = $1 AND user_id = $2', [req.params.id, req.userId]);
    if (!rowCount) return res.status(404).json({ error: 'Note not found' });
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});
module.exports = { itemNotes, notes };
