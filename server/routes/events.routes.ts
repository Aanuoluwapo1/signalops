import { Router } from 'express';
import { dbQueries } from '../db/database.js';

export const eventsRouter = Router();

// GET /api/events (Public read-only, strictly clamped limit)
eventsRouter.get('/', (req, res) => {
  try {
    const rawLimit = req.query.limit !== undefined ? Number(req.query.limit) : 50;
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 200) : 50;
    const events = dbQueries.getEvents(limit);
    return res.json({ success: true, count: events.length, data: events });
  } catch (error) {
    console.error('GET /api/events error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve SIEM events' });
  }
});
