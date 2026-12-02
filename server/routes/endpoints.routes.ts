import { Router } from 'express';
import { z } from 'zod';
import { dbQueries } from '../db/database.js';
import { requireRole, type AuthenticatedRequest } from '../middleware/auth.js';

export const endpointsRouter = Router();

const endpointStatusSchema = z.object({
  status: z.enum(['active', 'disconnected', 'isolated']),
});

// GET /api/endpoints (Public read-only)
endpointsRouter.get('/', (_req, res) => {
  try {
    const endpoints = dbQueries.getEndpoints();
    return res.json({ success: true, count: endpoints.length, data: endpoints });
  } catch (error) {
    console.error('GET /api/endpoints error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve endpoints' });
  }
});

// PATCH /api/endpoints/:id/status (Requires SOC Admin only)
endpointsRouter.patch('/:id/status', requireRole('admin'), (req: AuthenticatedRequest, res) => {
  try {
    const parsed = endpointStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: 'Status must be one of: active, disconnected, isolated',
      });
    }

    const endpointId = String(req.params.id);
    const updated = dbQueries.updateEndpointStatus(endpointId, parsed.data.status);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Endpoint not found' });
    }

    dbQueries.recordAuditLog({
      actor_email: req.user!.email,
      actor_role: req.user!.role,
      action: 'ENDPOINT_STATUS_UPDATED',
      resource: `endpoint:${endpointId}`,
      status: 'ALLOWED',
      details: `Updated agent status to ${parsed.data.status}`,
    });

    return res.json({ success: true, message: `Endpoint status updated to ${parsed.data.status}` });
  } catch (error) {
    console.error('PATCH /api/endpoints/:id/status error:', error);
    return res.status(500).json({ success: false, error: 'Failed to update endpoint status' });
  }
});
