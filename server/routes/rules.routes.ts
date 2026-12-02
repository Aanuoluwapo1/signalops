import { Router } from 'express';
import { z } from 'zod';
import { dbQueries } from '../db/database.js';
import { requireRole, type AuthenticatedRequest } from '../middleware/auth.js';

export const rulesRouter = Router();

const toggleRuleSchema = z.object({
  enabled: z.boolean(),
});

// GET /api/rules (Public read-only)
rulesRouter.get('/', (_req, res) => {
  try {
    const rules = dbQueries.getDetectionRules();
    return res.json({ success: true, count: rules.length, data: rules });
  } catch (error) {
    console.error('GET /api/rules error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve detection rules' });
  }
});

// PATCH /api/rules/:id/toggle (Requires SOC Admin only)
rulesRouter.patch('/:id/toggle', requireRole('admin'), (req: AuthenticatedRequest, res) => {
  try {
    const parsed = toggleRuleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Boolean "enabled" field is required' });
    }

    const ruleId = String(req.params.id);
    const toggled = dbQueries.toggleDetectionRule(ruleId, parsed.data.enabled);
    if (!toggled) {
      return res.status(404).json({ success: false, error: 'Detection rule not found' });
    }

    dbQueries.recordAuditLog({
      actor_email: req.user!.email,
      actor_role: req.user!.role,
      action: 'DETECTION_RULE_TOGGLED',
      resource: `rule:${ruleId}`,
      status: 'ALLOWED',
      details: `Set rule enabled=${String(parsed.data.enabled)}`,
    });

    return res.json({ success: true, message: `Detection rule ${ruleId} updated` });
  } catch (error) {
    console.error('PATCH /api/rules/:id/toggle error:', error);
    return res.status(500).json({ success: false, error: 'Failed to update detection rule' });
  }
});
