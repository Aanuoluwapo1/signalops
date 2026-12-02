import { Router } from 'express';
import { z } from 'zod';
import { dbQueries } from '../db/database.js';
import { verifyPassword, signJwt } from '../lib/crypto-auth.js';
import { AUTH_COOKIE_NAME, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rate-limit.js';

export const authRouter = Router();

const loginRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  message: 'Too many login attempts. Please wait 60 seconds before retrying.',
});

const loginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

// POST /api/auth/login
authRouter.post('/login', loginRateLimit, (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: 'Valid email and password are required.',
      });
    }

    const { email, password } = parsed.data;
    const user = dbQueries.getUserByEmail(email.toLowerCase());

    if (!user || !verifyPassword(password, user.password_hash)) {
      dbQueries.recordAuditLog({
        actor_email: email.toLowerCase(),
        actor_role: 'anonymous',
        action: 'AUTH_LOGIN_FAILED',
        resource: '/api/auth/login',
        status: 'DENIED',
        details: 'Invalid credentials',
      });
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password.',
      });
    }

    const token = signJwt({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      title: user.title,
    });

    const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      maxAge: 8 * 60 * 60 * 1000,
      path: '/',
    });

    dbQueries.recordAuditLog({
      actor_email: user.email,
      actor_role: user.role,
      action: 'AUTH_LOGIN_SUCCESS',
      resource: '/api/auth/login',
      status: 'ALLOWED',
      details: `Issued 8h HS256 JWT for role=${user.role}`,
    });

    return res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        title: user.title,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, error: 'Authentication service error' });
  }
});

// POST /api/auth/logout
authRouter.post('/logout', (req: AuthenticatedRequest, res) => {
  if (req.user) {
    dbQueries.recordAuditLog({
      actor_email: req.user.email,
      actor_role: req.user.role,
      action: 'AUTH_LOGOUT',
      resource: '/api/auth/logout',
      status: 'ALLOWED',
      details: 'Session terminated by user',
    });
  }
  res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
  return res.json({ success: true, message: 'Signed out successfully' });
});

// GET /api/auth/me
authRouter.get('/me', (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    return res.json({
      success: true,
      authenticated: false,
      user: null,
    });
  }

  return res.json({
    success: true,
    authenticated: true,
    user: {
      id: req.user.sub,
      email: req.user.email,
      name: req.user.name,
      role: req.user.role,
      title: req.user.title,
    },
  });
});

// GET /api/auth/audit (SOC Admin only)
authRouter.get('/audit', requireRole('admin'), (req, res) => {
  try {
    const rawLimit = req.query.limit ? Number(req.query.limit) : 50;
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 200) : 50;
    const logs = dbQueries.getAuditLogs(limit);
    return res.json({ success: true, count: logs.length, data: logs });
  } catch (error) {
    console.error('Audit log error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve audit logs' });
  }
});
