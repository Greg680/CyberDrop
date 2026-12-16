// The user's watchlist of CVEs (FR4, FR5, FR8). Every query filters by user_id, so users
// only ever see their own items; anyone else's item simply returns 404 (NFR2).

const express = require('express');
const db = require('../db');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { encrypt, decrypt } = require('../lib/secure-store');
const nvd = require('../services/nvd');
const kev = require('../services/kev');
const { idParam, listRules, addRules, updateRules } = require('../validators/watchlist');

const router = express.Router();
router.use(requireAuth);

// Database row -> JSON for the front-end (affected device decrypted)
function toItem(row) {
  return {
    id: row.id,
    cveId: row.cve_id,
    summary: row.summary,
    severity: row.severity,
    cvssScore: row.cvss_score === null ? null : Number(row.cvss_score),
    exploited: row.exploited,
    sourceUrl: row.source_url,
    status: row.status,
    affectedDevice: row.affected_device ? decrypt(row.affected_device) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const encryptOrNull = (text) => (text ? encrypt(text) : null);

// GET /api/watchlist?status=Open&severity=CRITICAL
router.get('/', validate(listRules), async (req, res, next) => {
  try {
    const { status, severity } = req.query;
    const { rows } = await db.query(
      `SELECT * FROM watchlist_items
        WHERE user_id = $1
          AND ($2::text IS NULL OR status = $2)
          AND ($3::text IS NULL OR severity = $3)
        ORDER BY created_at DESC, id DESC`,
      [req.userId, status || null, severity || null],
    );
    res.json(rows.map(toItem));
  } catch (err) {
    next(err);
  }
});

// GET /api/watchlist/summary - counts for the dashboard cards (FR8)
router.get('/summary', async (req, res, next) => {
  try {
    const { rows } = await db.query('SELECT severity, status, exploited FROM watchlist_items WHERE user_id = $1', [
      req.userId,
    ]);
    const summary = { total: rows.length, exploited: 0, bySeverity: {}, byStatus: {} };
    for (const r of rows) {
      if (r.exploited) summary.exploited += 1;
      summary.bySeverity[r.severity] = (summary.bySeverity[r.severity] || 0) + 1;
      summary.byStatus[r.status] = (summary.byStatus[r.status] || 0) + 1;
    }
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

// GET /api/watchlist/:id
router.get('/:id', validate([idParam('id')]), async (req, res, next) => {
  try {
    const { rows } = await db.query('SELECT * FROM watchlist_items WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.userId,
    ]);
    if (!rows[0]) return res.status(404).json({ error: 'Watchlist item not found' });
    return res.json(toItem(rows[0]));
  } catch (err) {
    return next(err);
  }
});

// POST /api/watchlist  { cveId, affectedDevice?, status? }
// The CVE's details come from NVD on the server, not from the browser, so they can't be faked.
router.post('/', validate(addRules), async (req, res, next) => {
  try {
    const { cveId, affectedDevice, status } = req.body;
    const cve = await nvd.getCve(cveId);
    if (!cve) return res.status(404).json({ error: `${cveId} was not found in the National Vulnerability Database` });

    const { rows } = await db.query(
      `INSERT INTO watchlist_items
         (user_id, cve_id, summary, severity, cvss_score, exploited, source_url, status, affected_device)
       VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8, 'Open'), $9)
       RETURNING *`,
      [
        req.userId,
        cve.cveId,
        cve.summary,
        cve.severity,
        cve.cvssScore,
        kev.isExploited(cve.cveId),
        cve.sourceUrl,
        status || null,
        encryptOrNull(affectedDevice),
      ],
    );
    return res.status(201).json(toItem(rows[0]));
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'This CVE is already on your watchlist' });
    return next(err);
  }
});

// PUT /api/watchlist/:id  { status?, affectedDevice? }
router.put('/:id', validate(updateRules), async (req, res, next) => {
  try {
    const { status } = req.body;
    const deviceSent = Object.prototype.hasOwnProperty.call(req.body, 'affectedDevice');
    const { rows } = await db.query(
      `UPDATE watchlist_items
          SET status = COALESCE($1, status),
              affected_device = CASE WHEN $2 THEN $3 ELSE affected_device END,
              updated_at = NOW()
        WHERE id = $4 AND user_id = $5
        RETURNING *`,
      [status || null, deviceSent, encryptOrNull(req.body.affectedDevice), req.params.id, req.userId],
    );
    if (!rows[0]) return res.status(404).json({ error: 'Watchlist item not found' });
    return res.json(toItem(rows[0]));
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/watchlist/:id  (its notes are deleted with it)
router.delete('/:id', validate([idParam('id')]), async (req, res, next) => {
  try {
    const { rowCount } = await db.query('DELETE FROM watchlist_items WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.userId,
    ]);
    if (!rowCount) return res.status(404).json({ error: 'Watchlist item not found' });
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
