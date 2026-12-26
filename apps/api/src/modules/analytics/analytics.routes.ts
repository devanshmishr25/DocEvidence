import { Router } from 'express';
import { authenticateJwtOrApiKey, requireOrgContext } from '../../middleware/auth';
import { AnalyticsService } from './analytics.service';

const service = new AnalyticsService();

export const analyticsRouter = Router();

analyticsRouter.use(authenticateJwtOrApiKey, requireOrgContext);

analyticsRouter.get('/overview', async (req, res, next) => {
  try {
    const data = await service.getOverview(req.orgContext!.organizationId);
    res.json(data);
  } catch (err) {
    next(err);
  }
});
