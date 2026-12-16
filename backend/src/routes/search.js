// Vulnerability search (FR2, FR3).

const express = require('express');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const nvd = require('../services/nvd');
const { searchRules } = require('../validators/watchlist');

const router = express.Router();
router.use(requireAuth);

// GET /api/search?q=cisco rv340   or   ?q=CVE-2020-3357
router.get('/', validate(searchRules), async (req, res, next) => {
  try {
    const results = await nvd.search(req.query.q);
    res.json({ query: req.query.q, results });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
