import { Router } from 'express';
import { z } from 'zod';
import { CreateApiKeySchema } from '@documind/contracts';
import { getRouteParam } from '../../common/params';
import { authenticateJwt, requireOrgContext, requireRole } from '../../middleware/auth';
import { validateBody, validateParams } from '../../middleware/validate';
import { ApiKeysService } from './api-keys.service';

const service = new ApiKeysService();
const ApiKeyIdParamSchema = z.object({
  id: z.string().uuid('Invalid API key identifier'),
});

export const apiKeysRouter = Router();

apiKeysRouter.use(authenticateJwt, requireOrgContext, requireRole('OWNER', 'ADMIN'));

apiKeysRouter.get('/', async (req, res, next) => {
  try {
    const items = await service.list(req.orgContext!.organizationId);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

apiKeysRouter.get('/logs', async (req, res, next) => {
  try {
    const items = await service.listUsageLogs(req.orgContext!.organizationId);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

apiKeysRouter.post('/', validateBody(CreateApiKeySchema), async (req, res, next) => {
  try {
    const result = await service.create(
      req.orgContext!.organizationId,
      req.auth!.userId,
      req.body,
      req.ip,
    );
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

apiKeysRouter.delete('/:id', validateParams(ApiKeyIdParamSchema), async (req, res, next) => {
  try {
    const result = await service.revoke(
      req.orgContext!.organizationId,
      getRouteParam(req, 'id'),
      req.auth!.userId,
      req.ip,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});
