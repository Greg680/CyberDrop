// The Express app: middleware, API routes, and the built React front-end.
// Kept separate from server.js so tests can load the app without starting a server.
const path = require('path');
const fs = require('fs');
const express = require('express');
const app = express();

app.use(express.json({ limit: '100kb' }));

// Simple request log
app.use((req, res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  }
  next();
});

// API routes 
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/search', require('./routes/search'));

const { itemNotes, notes } = require('./routes/notes');

app.use('/api/watchlist/:itemId/notes', itemNotes);
app.use('/api/watchlist', require('./routes/watchlist'));
app.use('/api/notes', notes);

// Any other /api path is an unknown endpoint
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Front-end
// Serves the built React app
const frontendDir = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(frontendDir)) {
  app.use(express.static(frontendDir));
  // Any other path returns index.html so React Router can handle it
  app.use((req, res) => {
    res.sendFile(path.join(frontendDir, 'index.html'));
  });
}

// Error handler  
// Hides internal details from the user; logs them on the server.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Internal server error' });
});

module.exports = app;
