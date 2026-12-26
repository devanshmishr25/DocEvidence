import { Router } from 'express';
import { SubmitReviewSchema } from '@documind/contracts';
import {
  authenticateJwtOrApiKey,
  requireOrgContext,
  requireRole,
} from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { ReviewsController } from './reviews.controller';

const controller = new ReviewsController();

export const reviewsRouter = Router();

reviewsRouter.use(authenticateJwtOrApiKey, requireOrgContext);

reviewsRouter.get(
  '/reviews/queue',
  requireRole('OWNER', 'ADMIN', 'REVIEWER'),
  controller.queue,
);
reviewsRouter.post(
  '/extractions/:extractionId/reviews',
  requireRole('OWNER', 'ADMIN', 'REVIEWER'),
  validateBody(SubmitReviewSchema),
  controller.submit,
);
reviewsRouter.get('/documents/:id/reviews', controller.history);
