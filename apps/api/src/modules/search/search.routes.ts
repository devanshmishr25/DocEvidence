import { Router } from 'express';
import { RagQuestionSchema, SemanticSearchSchema } from '@documind/contracts';
import { authenticateJwtOrApiKey, requireOrgContext } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { SearchService } from './search.service';

const service = new SearchService();

export const searchRouter = Router();

searchRouter.use(authenticateJwtOrApiKey, requireOrgContext);

searchRouter.post('/semantic', validateBody(SemanticSearchSchema), async (req, res, next) => {
  try {
    const result = await service.semanticSearch(req.orgContext!.organizationId, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

searchRouter.post('/ask', validateBody(RagQuestionSchema), async (req, res, next) => {
  try {
    const result = await service.askQuestion(req.orgContext!.organizationId, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
