const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const authMiddleware = require('./middleware/auth');
const applicationsRouter = require('./routes/applications');
const keysRouter = require('./routes/keys');
const contactsRouter = require('./routes/contacts');
const todayRouter = require('./routes/today');
const connectionsRouter = require('./routes/connections');
const settingsRouter = require('./routes/settings');
const profileRouter = require('./routes/profile');
const uploadsRouter = require('./routes/uploads');
const eventsRouter = require('./routes/events');
const carddav = require('./routes/carddav');

const app = express();

app.set('trust proxy', 1);

app.use(morgan('short'));

// The phone address book authenticates itself (Basic, a phone-only key) and
// answers its own OPTIONS, so it is mounted ahead of the dev-only CORS layer
// and the browser-auth middleware.
app.all('/.well-known/carddav', carddav.wellKnown);
app.use('/carddav', carddav.router);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      manifestSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameSrc: ["'none'"],
    },
  },
}));

if (process.env.NODE_ENV !== 'production') {
  app.use(cors({ origin: 'http://localhost:5173' }));
}

app.use(express.json({ limit: '100kb' }));

// The live-updates stream is one long-lived connection, not a request, so it
// has its own budget counted in connection opens. Sharing the per-request
// budget let a flapping stream's reopens, together with the refetches they
// trigger, use up the budget the board needs, and a refused stream ends
// in the reload-only state.
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_API ?? '100', 10),
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => /^\/events\/?$/.test(req.path),
});

const eventsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_EVENTS ?? '60', 10),
  standardHeaders: true,
  legacyHeaders: false,
});

const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_UPLOADS ?? '20', 10),
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', apiLimiter);
app.use('/api/events', eventsLimiter);
app.use('/api/applications/:id/attachments', uploadLimiter);
app.use('/api/applications/:id/cv', uploadLimiter);
app.use('/api/applications/:id/cover-letter', uploadLimiter);

// Token-authenticated file upload — must be mounted before authMiddleware
// since the upload token is the sole credential for this endpoint
app.use('/upload', uploadLimiter);
app.use('/upload', uploadsRouter);

app.use('/api', authMiddleware);

app.get('/api/me', (req, res) => {
  res.json({ email: req.userEmail, isAdmin: req.isAdmin });
});

app.use('/api/applications', applicationsRouter);
app.use('/api/keys', keysRouter);
app.use('/api/contacts', contactsRouter);
app.use('/api/today', todayRouter);
app.use('/api/connections', connectionsRouter);
app.use('/api', profileRouter);
app.use('/api', settingsRouter);
app.use('/api/events', eventsRouter);

// OAuth discovery endpoint — MCP clients may probe this before connecting.
// This server uses Bearer API keys, not OAuth, so return 404 per RFC 8414.
app.get('/.well-known/oauth-authorization-server', (req, res) => {
  res.status(404).json({ error: 'OAuth authorization server metadata not available' });
});

const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));
app.get('/*splat', (req, res) => {
  res.sendFile(path.join(clientDist, 'index.html'));
});

app.use((err, req, res, _next) => {
  console.error('[error]', err.message, err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
