// Unit tests for the secure-store library.

const crypto = require('crypto');
const {
  encrypt,
  decrypt,
  hashPassword,
  verifyPassword,
} = require('../../src/lib/secure-store');

// A random 256-bit test key, written as 64 hex characters.
const TEST_KEY = crypto.randomBytes(32).toString('hex');

beforeEach(() => {
  process.env.ENCRYPTION_KEY = TEST_KEY;
});

describe('encrypt / decrypt (AES-256-GCM)', () => {
  test('decrypt returns the original text', () => {
    const secret = 'Firmware update scheduled for Friday';
    expect(decrypt(encrypt(secret))).toBe(secret);
  });

  test('the encrypted value does not contain the original text', () => {
    const secret = 'Reception printer is affected';
    expect(encrypt(secret)).not.toContain(secret);
  });

  test('encrypting the same text twice gives different output (random IV)', () => {
    const secret = 'same text';
    expect(encrypt(secret)).not.toBe(encrypt(secret));
  });

  test('works with non-English characters', () => {
    const secret = 'Zóż 🔐';
    expect(decrypt(encrypt(secret))).toBe(secret);
  });

  test('tampered ciphertext is rejected', () => {
    const parts = encrypt('do not change me').split(':');
    // Flip the first character of the ciphertext part.
    const data = Buffer.from(parts[3], 'base64');
    data[0] = data[0] ^ 0xff;
    parts[3] = data.toString('base64');
    expect(() => decrypt(parts.join(':'))).toThrow();
  });

  test('decrypting with a different key fails', () => {
    const encrypted = encrypt('key-specific');
    process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
    expect(() => decrypt(encrypted)).toThrow();
  });

  test('a missing or wrong-length key gives a clear error', () => {
    delete process.env.ENCRYPTION_KEY;
    expect(() => encrypt('x')).toThrow(/ENCRYPTION_KEY/);
    process.env.ENCRYPTION_KEY = 'too-short';
    expect(() => encrypt('x')).toThrow(/ENCRYPTION_KEY/);
  });

  test('malformed encrypted values are rejected', () => {
    expect(() => decrypt('not-a-valid-value')).toThrow();
  });
});

describe('hashPassword / verifyPassword (Argon2id)', () => {
  test('produces an Argon2id hash, not the password itself', async () => {
    const hash = await hashPassword('CorrectHorse9!');
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain('CorrectHorse9!');
  });

  test('the correct password verifies', async () => {
    const hash = await hashPassword('CorrectHorse9!');
    await expect(verifyPassword('CorrectHorse9!', hash)).resolves.toBe(true);
  });

  test('a wrong password does not verify', async () => {
    const hash = await hashPassword('CorrectHorse9!');
    await expect(verifyPassword('WrongHorse9!', hash)).resolves.toBe(false);
  });

  test('a malformed hash returns false instead of crashing', async () => {
    await expect(verifyPassword('anything', 'not-a-hash')).resolves.toBe(false);
  });
});
