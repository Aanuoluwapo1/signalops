import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { attachAuth } from './middleware/auth.js';
import { createRateLimiter } from './middleware/rate-limit.js';
import { authRouter } from './routes/auth.routes.js';
import { alertsRouter } from './routes/alerts.routes.js';
import { incidentsRouter } from './routes/incidents.routes.js';
import { endpointsRouter } from './routes/endpoints.routes.js';
import { eventsRouter } from './routes/events.routes.js';
import { rulesRouter } from './routes/rules.routes.js';
import { kpiRouter } from './routes/kpi.routes.js';

export const app = express();

app.disable('x-powered-by');

// Strict HTTP Security Headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  next();
});

// Strict CORS Allowlist
const defaultOrigins = [
  'http://localhost:5173',
  'http://localhost:3001',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3001',
  'https://signalops-iota.vercel.app',
  'https://signalops-dra-e50e.vercel.app',
];

const extraOrigins = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = new Set([...defaultOrigins, ...extraOrigins]);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / non-browser requests (no Origin header) or explicitly allowlisted origins
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

// Bounded JSON body parser to prevent memory exhaustion
app.use(express.json({ limit: '16kb' }));

// Attach verified JWT user (if present) on every request
app.use(attachAuth);

// Rate limiter for API mutations
const apiWriteRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 60,
  message: 'Write rate limit exceeded. Please slow down.',
});

app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    return apiWriteRateLimit(req, res, next);
  }
  return next();
});

// Request logger for auditability
app.use((req, _res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.url}`);
  next();
});

// Health & System status (trimmed to avoid exposing internal runtime/memory details)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'online',
    service: 'SignalOps SOC Backend API',
    version: '1.1.0',
    database: 'SQLite (WAL mode)',
    auth: 'JWT HS256 + RBAC',
    timestamp: new Date().toISOString(),
  });
});

// Mount modular feature routes
app.use('/api/auth', authRouter);
app.use('/api/alerts', alertsRouter);
app.use('/api/incidents', incidentsRouter);
app.use('/api/endpoints', endpointsRouter);
app.use('/api/events', eventsRouter);
app.use('/api/rules', rulesRouter);
app.use('/api/kpi', kpiRouter);

// API 404 Handler
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, error: `Endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Serve built Vite SPA when running inside Docker or unified production server
const distDir = path.resolve(process.cwd(), 'dist');
if (process.env.SERVE_STATIC === 'true' && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.use((req, res) => {
    res.status(404).json({ success: false, error: `Endpoint not found: ${req.method} ${req.url}` });
  });
}

// Centralized error handler (sanitized for clients)
app.use((err: Error, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  void next;
  console.error('Unhandled server error:', err);
  res.status(500).json({ success: false, error: 'Internal server error' });
});
