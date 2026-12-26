import { Router } from 'express';
import { authenticateJwt, requireOrgContext, requireRole } from '../../middleware/auth';
import { listAuditLogs } from './audit.service';

export const auditRouter = Router();

auditRouter.get(
  '/',
  authenticateJwt,
  requireOrgContext,
  requireRole('OWNER', 'ADMIN'),
  async (req, res, next) => {
    try {
      const limit = Number(req.query.limit ?? 50);
      const logs = await listAuditLogs(req.orgContext!.organizationId, Number.isNaN(limit) ? 50 : limit);
      res.json({ items: logs });
    } catch (err) {
      next(err);
    }
  },
);
