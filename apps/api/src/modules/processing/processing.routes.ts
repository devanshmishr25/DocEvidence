import { Router } from 'express';
import { JobListQuerySchema } from '@documind/contracts';
import {
  authenticateJwtOrApiKey,
  requireOrgContext,
  requireRole,
} from '../../middleware/auth';
import { validateQuery } from '../../middleware/validate';
import { ProcessingController } from './processing.controller';

const controller = new ProcessingController();

export const jobsRouter = Router();

jobsRouter.use(authenticateJwtOrApiKey, requireOrgContext);

jobsRouter.get('/', validateQuery(JobListQuerySchema), controller.list);
jobsRouter.get('/:jobId', controller.getOne);
jobsRouter.post('/:jobId/retry', requireRole('OWNER', 'ADMIN', 'MEMBER'), controller.retry);
