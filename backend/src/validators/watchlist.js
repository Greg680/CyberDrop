// Validation rules for search, watchlist items and notes.

const { body, param, query } = require('express-validator');

const STATUSES = ['Open', 'In progress', 'Patched', 'Accepted risk'];
const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'NONE', 'Not yet rated'];

const idParam = (name) => param(name).isInt({ min: 1 }).withMessage('Invalid id').toInt();

const searchRules = [
  query('q').trim().isLength({ min: 2, max: 100 }).withMessage('Search must be 2-100 characters'),
];

const listRules = [
  query('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  query('severity').optional().isIn(SEVERITIES).withMessage(`Severity must be one of: ${SEVERITIES.join(', ')}`),
];

const device = () =>
  body('affectedDevice')
    .optional({ values: 'null' })
    .isString()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Affected device must be at most 200 characters');

const addRules = [
  body('cveId')
    .trim()
    .matches(/^CVE-\d{4}-\d{4,}$/i)
    .withMessage('cveId must look like CVE-2024-12345')
    .customSanitizer((v) => v.toUpperCase()),
  body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  device(),
];

const updateRules = [
  idParam('id'),
  body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  device(),
];

const noteContent = () =>
  body('content').isString().trim().isLength({ min: 1, max: 2000 }).withMessage('Note must be 1-2000 characters');

module.exports = { STATUSES, idParam, searchRules, listRules, addRules, updateRules, noteContent };
