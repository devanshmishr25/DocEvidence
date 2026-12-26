import type { NextFunction, Request, Response } from 'express';
import { getRouteParam } from '../../common/params';
import { ReviewsService } from './reviews.service';

export class ReviewsController {
  constructor(private readonly service = new ReviewsService()) {}

  queue = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const items = await this.service.getReviewQueue(req.orgContext!.organizationId);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  };

  submit = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.submitReview(
        req.orgContext!.organizationId,
        getRouteParam(req, 'extractionId'),
        req.auth!.userId,
        req.body,
        req.ip,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  history = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const items = await this.service.getDocumentReviews(
        req.orgContext!.organizationId,
        getRouteParam(req, 'id'),
      );
      res.json({ items });
    } catch (err) {
      next(err);
    }
  };
}
