import type { NextFunction, Request, Response } from 'express';
import { getRouteParam } from '../../common/params';
import { ProcessingService } from './processing.service';

export class ProcessingController {
  constructor(private readonly service = new ProcessingService()) {}

  startForDocument = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const job = await this.service.startProcessing({
        organizationId: req.orgContext!.organizationId,
        documentId: getRouteParam(req, 'id'),
        actorUserId: req.auth!.userId,
      });
      res.status(202).json({ job });
    } catch (err) {
      next(err);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.listJobs(
        req.orgContext!.organizationId,
        req.query as never,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  };

  getOne = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const job = await this.service.getJob(
        req.orgContext!.organizationId,
        getRouteParam(req, 'jobId'),
      );
      res.json({ job });
    } catch (err) {
      next(err);
    }
  };

  retry = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const job = await this.service.retryJob(
        req.orgContext!.organizationId,
        getRouteParam(req, 'jobId'),
        req.auth!.userId,
      );
      res.status(202).json({ job });
    } catch (err) {
      next(err);
    }
  };
}
