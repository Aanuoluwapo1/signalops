import { Router } from 'express';
import { z } from 'zod';
import { dbQueries } from '../db/database.js';
import { requireRole, type AuthenticatedRequest } from '../middleware/auth.js';

export const alertsRouter = Router();

const alertStatusSchema = z.object({
  status: z.enum(['OPEN', 'INVESTIGATING', 'RESOLVED', 'FALSE_POSITIVE']),
});

const alertsQuerySchema = z.object({
  severity: z.enum(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW']).optional(),
  status: z.enum(['ALL', 'OPEN', 'INVESTIGATING', 'RESOLVED', 'FALSE_POSITIVE']).optional(),
  search: z.string().max(120).optional(),
});

// GET /api/alerts (Public read-only)
alertsRouter.get('/', (req, res) => {
  try {
    const parsed = alertsQuerySchema.safeParse({
      severity: typeof req.query.severity === 'string' ? req.query.severity.toUpperCase() : undefined,
      status: typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined,
      search: typeof req.query.search === 'string' ? req.query.search.trim() : undefined,
    });
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Invalid query parameters' });
    }
    const alerts = dbQueries.getAlerts(parsed.data);
    return res.json({ success: true, count: alerts.length, data: alerts });
  } catch (error) {
    console.error('GET /api/alerts error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve alerts' });
  }
});

// GET /api/alerts/:id (Public read-only)
alertsRouter.get('/:id', (req, res) => {
  try {
    const alert = dbQueries.getAlertById(req.params.id);
    if (!alert) {
      return res.status(404).json({ success: false, error: 'Alert not found' });
    }
    return res.json({ success: true, data: alert });
  } catch (error) {
    console.error('GET /api/alerts/:id error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve alert' });
  }
});

// PATCH /api/alerts/:id/status (Requires Analyst or Admin)
alertsRouter.patch('/:id/status', requireRole('analyst', 'admin'), (req: AuthenticatedRequest, res) => {
  try {
    const parsed = alertStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: 'Status must be one of: OPEN, INVESTIGATING, RESOLVED, FALSE_POSITIVE',
      });
    }

    const alertId = String(req.params.id);
    const updated = dbQueries.updateAlertStatus(alertId, parsed.data.status);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Alert not found' });
    }

    dbQueries.recordAuditLog({
      actor_email: req.user!.email,
      actor_role: req.user!.role,
      action: 'ALERT_STATUS_UPDATED',
      resource: `alert:${alertId}`,
      status: 'ALLOWED',
      details: `Updated status to ${parsed.data.status}`,
    });

    return res.json({ success: true, message: `Alert status updated to ${parsed.data.status}` });
  } catch (error) {
    console.error('PATCH /api/alerts/:id/status error:', error);
    return res.status(500).json({ success: false, error: 'Failed to update alert status' });
  }
});
