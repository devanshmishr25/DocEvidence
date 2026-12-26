import { Router } from 'express';
import { CreateWebhookSchema, UpdateWebhookSchema } from '@documind/contracts';
import { getRouteParam } from '../../common/params';
import { authenticateJwt, requireOrgContext, requireRole } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { WebhooksService } from './webhooks.service';

const service = new WebhooksService();

export const webhooksRouter = Router();

webhooksRouter.use(authenticateJwt, requireOrgContext, requireRole('OWNER', 'ADMIN'));

webhooksRouter.get('/', async (req, res, next) => {
  try {
    const items = await service.list(req.orgContext!.organizationId);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

webhooksRouter.post('/', validateBody(CreateWebhookSchema), async (req, res, next) => {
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

webhooksRouter.patch('/:id', validateBody(UpdateWebhookSchema), async (req, res, next) => {
  try {
    const endpoint = await service.update(
      req.orgContext!.organizationId,
      getRouteParam(req, 'id'),
      req.body,
    );
    res.json({ endpoint });
  } catch (err) {
    next(err);
  }
});

webhooksRouter.delete('/:id', async (req, res, next) => {
  try {
    await service.remove(
      req.orgContext!.organizationId,
      getRouteParam(req, 'id'),
      req.auth!.userId,
      req.ip,
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

webhooksRouter.get('/:id/deliveries', async (req, res, next) => {
  try {
    const items = await service.listDeliveries(
      req.orgContext!.organizationId,
      getRouteParam(req, 'id'),
    );
    res.json({ items });
  } catch (err) {
    next(err);
  }
});
