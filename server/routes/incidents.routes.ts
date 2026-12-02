import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { dbQueries } from '../db/database.js';
import { requireRole, type AuthenticatedRequest } from '../middleware/auth.js';

export const incidentsRouter = Router();

const createIncidentSchema = z.object({
  title: z.string().trim().min(3).max(160),
  severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  status: z.enum(['TRIAGE', 'CONTAINMENT', 'ERADICATION', 'RESOLVED']).optional(),
  assigned_analyst: z.string().trim().min(1).max(80).optional(),
  summary: z.string().trim().max(2000).optional(),
  affected_assets: z
    .array(
      z.object({
        hostname: z.string().trim().min(1).max(120),
        ip_address: z.string().trim().min(1).max(64),
        is_isolated: z.boolean().optional(),
      }),
    )
    .max(25)
    .optional(),
  linked_alert_ids: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(['TRIAGE', 'CONTAINMENT', 'ERADICATION', 'RESOLVED']),
});

const addNoteSchema = z.object({
  author: z.string().trim().min(1).max(80).optional(),
  text: z.string().trim().min(1).max(2000),
});

// GET /api/incidents (Public read-only)
incidentsRouter.get('/', (_req, res) => {
  try {
    const incidents = dbQueries.getIncidents();
    return res.json({ success: true, count: incidents.length, data: incidents });
  } catch (error) {
    console.error('GET /api/incidents error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve incidents' });
  }
});

// GET /api/incidents/:id (Public read-only)
incidentsRouter.get('/:id', (req, res) => {
  try {
    const incident = dbQueries.getIncidentById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }
    return res.json({ success: true, data: incident });
  } catch (error) {
    console.error('GET /api/incidents/:id error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve incident' });
  }
});

// POST /api/incidents (Requires Analyst or Admin)
incidentsRouter.post('/', requireRole('analyst', 'admin'), (req: AuthenticatedRequest, res) => {
  try {
    const parsed = createIncidentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: 'Invalid incident payload. Provide valid title and severity.',
      });
    }

    const { title, severity, status, assigned_analyst, summary, affected_assets, linked_alert_ids } = parsed.data;
    const id = `INC-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

    const createdId = dbQueries.createIncident({
      id,
      title,
      severity,
      status: status ?? 'TRIAGE',
      assigned_analyst: assigned_analyst ?? req.user!.name,
      summary: summary ?? '',
      affected_assets: affected_assets ?? [],
      linked_alert_ids: linked_alert_ids ?? [],
    });

    dbQueries.recordAuditLog({
      actor_email: req.user!.email,
      actor_role: req.user!.role,
      action: 'INCIDENT_CREATED',
      resource: `incident:${createdId}`,
      status: 'ALLOWED',
      details: `Created ${severity} incident "${title}"`,
    });

    return res.status(201).json({ success: true, incidentId: createdId, message: 'Incident created successfully' });
  } catch (error) {
    console.error('POST /api/incidents error:', error);
    return res.status(500).json({ success: false, error: 'Failed to create incident' });
  }
});

// PATCH /api/incidents/:id/status (Requires Analyst or Admin)
incidentsRouter.patch('/:id/status', requireRole('analyst', 'admin'), (req: AuthenticatedRequest, res) => {
  try {
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: 'Status must be one of: TRIAGE, CONTAINMENT, ERADICATION, RESOLVED',
      });
    }

    const incidentId = String(req.params.id);
    const updated = dbQueries.updateIncidentStatus(incidentId, parsed.data.status);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    dbQueries.recordAuditLog({
      actor_email: req.user!.email,
      actor_role: req.user!.role,
      action: 'INCIDENT_STATUS_UPDATED',
      resource: `incident:${incidentId}`,
      status: 'ALLOWED',
      details: `Lifecycle moved to ${parsed.data.status}`,
    });

    return res.json({ success: true, message: `Incident lifecycle status advanced to ${parsed.data.status}` });
  } catch (error) {
    console.error('PATCH /api/incidents/:id/status error:', error);
    return res.status(500).json({ success: false, error: 'Failed to update incident status' });
  }
});

// POST /api/incidents/:id/notes (Requires Analyst or Admin)
incidentsRouter.post('/:id/notes', requireRole('analyst', 'admin'), (req: AuthenticatedRequest, res) => {
  try {
    const parsed = addNoteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Valid note text (1-2000 chars) is required' });
    }

    const incidentId = String(req.params.id);
    const existing = dbQueries.getIncidentById(incidentId);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Incident not found' });
    }

    const note = dbQueries.addIncidentNote(incidentId, req.user!.name, parsed.data.text);

    dbQueries.recordAuditLog({
      actor_email: req.user!.email,
      actor_role: req.user!.role,
      action: 'INCIDENT_NOTE_ADDED',
      resource: `incident:${incidentId}`,
      status: 'ALLOWED',
      details: `Appended investigation note ${note.id}`,
    });

    return res.status(201).json({ success: true, data: note });
  } catch (error) {
    console.error('POST /api/incidents/:id/notes error:', error);
    return res.status(500).json({ success: false, error: 'Failed to add incident note' });
  }
});

// POST /api/incidents/:id/assets/:hostname/isolate (Requires SOC Admin only)
incidentsRouter.post('/:id/assets/:hostname/isolate', requireRole('admin'), (req: AuthenticatedRequest, res) => {
  try {
    const incidentId = String(req.params.id);
    const hostname = String(req.params.hostname);
    const toggled = dbQueries.toggleAssetIsolation(incidentId, hostname);
    if (!toggled) {
      return res.status(404).json({ success: false, error: 'Asset or incident not found' });
    }

    dbQueries.recordAuditLog({
      actor_email: req.user!.email,
      actor_role: req.user!.role,
      action: 'HOST_ISOLATION_TOGGLED',
      resource: `host:${hostname}`,
      status: 'ALLOWED',
      details: `Toggled containment state within incident ${incidentId}`,
    });

    return res.json({ success: true, message: `Isolation status toggled for host ${hostname}` });
  } catch (error) {
    console.error('POST /api/incidents/:id/assets/:hostname/isolate error:', error);
    return res.status(500).json({ success: false, error: 'Failed to toggle asset isolation' });
  }
});
