// Password hashing with Argon2id (OWASP).
const argon2 = require('argon2');

async function hashPassword(password) {
  return argon2.hash(password, { type: argon2.argon2id });
}

// Returns true or false; never throws, so a corrupted hash just fails the login.
async function verifyPassword(password, hash) {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

module.exports = { hashPassword, verifyPassword };
