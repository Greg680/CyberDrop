// Validation rules for accounts
const { body } = require('express-validator');
const name = () => body('name').trim().isLength({ min: 1, max: 100 }).withMessage('Name is required (max 100 characters)');
const email = () => body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail();
const strongPassword = (field) =>
  body(field)
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be 8-128 characters')
    .matches(/[A-Za-z]/)
    .withMessage('Password must contain a letter')
    .matches(/[0-9]/)
    .withMessage('Password must contain a number');

const registerRules = [name(), email(), strongPassword('password')];
const loginRules = [
  email(), body('password').isString().notEmpty().withMessage('Password is required'),
];

const updateProfileRules = [
  name().optional(),
  email().optional(),
  body('currentPassword').optional().isString(),
  strongPassword('newPassword').optional(),
  body('newPassword')
    .if(body('newPassword').exists())
    .custom((value, { req }) => Boolean(req.body.currentPassword))
    .withMessage('Current password is required to set a new one'),
];
module.exports = { registerRules, loginRules, updateProfileRules };
