import { Router } from 'express';
import { UpdateExtractionFieldsSchema } from '@documind/contracts';
import {
  authenticateJwtOrApiKey,
  requireOrgContext,
  requireRole,
} from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { ExtractionController } from './extraction.controller';

const controller = new ExtractionController();

export const extractionRouter = Router();

extractionRouter.use(authenticateJwtOrApiKey, requireOrgContext);

extractionRouter.get('/documents/:id/extraction', controller.getCurrent);
extractionRouter.get('/documents/:id/extractions', controller.listVersions);
extractionRouter.get('/documents/:id/export', controller.exportJson);
extractionRouter.get('/documents/:id/export.csv', controller.exportCsv);
extractionRouter.patch(
  '/extractions/:extractionId',
  requireRole('OWNER', 'ADMIN', 'REVIEWER'),
  validateBody(UpdateExtractionFieldsSchema),
  controller.updateFields,
);
