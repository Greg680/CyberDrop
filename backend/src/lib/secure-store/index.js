// secure-store: the one place the app touches cryptography
// The rest of the app only calls these functions.
const { encrypt, decrypt } = require('./encryption');
const { hashPassword, verifyPassword } = require('./passwords');

module.exports = { encrypt, decrypt, hashPassword, verifyPassword };
