import { Router } from 'express';
import multer from 'multer';
import { DocumentListQuerySchema } from '@documind/contracts';
import { env } from '../../config/env';
import {
  authenticateJwtOrApiKey,
  requireOrgContext,
  requireRole,
} from '../../middleware/auth';
import { validateQuery } from '../../middleware/validate';
import { ProcessingController } from '../processing/processing.controller';
import { DocumentsController } from './documents.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_FILE_SIZE_BYTES,
    files: env.MAX_FILES_PER_UPLOAD,
  },
});

const controller = new DocumentsController();
const processingController = new ProcessingController();

export const documentsRouter = Router();

documentsRouter.use(authenticateJwtOrApiKey, requireOrgContext);

documentsRouter.post(
  '/',
  requireRole('OWNER', 'ADMIN', 'MEMBER'),
  upload.array('files', env.MAX_FILES_PER_UPLOAD),
  controller.upload,
);
documentsRouter.get('/', validateQuery(DocumentListQuerySchema), controller.list);
documentsRouter.get('/:id', controller.getOne);
documentsRouter.get('/:id/preview', controller.preview);
documentsRouter.get('/:id/download', controller.download);
documentsRouter.delete('/:id', requireRole('OWNER', 'ADMIN'), controller.remove);

documentsRouter.post(
  '/:id/process',
  requireRole('OWNER', 'ADMIN', 'MEMBER'),
  processingController.startForDocument,
);
