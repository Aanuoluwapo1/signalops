import { Router } from 'express';
import { dbQueries } from '../db/database.js';

export const kpiRouter = Router();

// GET /api/kpi (Public read-only)
kpiRouter.get('/', (_req, res) => {
  try {
    const kpi = dbQueries.getKpiMetrics();
    return res.json({ success: true, data: kpi });
  } catch (error) {
    console.error('GET /api/kpi error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve KPI metrics' });
  }
});
