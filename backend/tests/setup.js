// Runs before each test file: loads backend/.env locally, falls back to test values so tests never need real secrets.
const fs = require('fs');
const os = require('os');
const path = require('path');
require('dotenv').config({ quiet: true });

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-jwt-secret';
process.env.ENCRYPTION_KEY =
process.env.ENCRYPTION_KEY || '0000000000000000000000000000000000000000000000000000000000000001';

// Each test file gets its own empty cache folder, tests never touch backend/cache/
process.env.CACHE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cyberdrop-cache-'));
delete process.env.NVD_API_KEY;
