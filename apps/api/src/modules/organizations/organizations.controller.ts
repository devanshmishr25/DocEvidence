import type { NextFunction, Request, Response } from 'express';
import { getRouteParam } from '../../common/params';
import { OrganizationsService } from './organizations.service';

export class OrganizationsController {
  constructor(private readonly service = new OrganizationsService()) {}

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const items = await this.service.listForUser(req.auth!.userId);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await this.service.create(req.auth!.userId, req.body, req.ip);
      res.status(201).json({ organization: org });
    } catch (err) {
      next(err);
    }
  };

  getOne = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await this.service.getOne(getRouteParam(req, 'orgId'), req.auth!.userId);
      res.json({ organization: org });
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const org = await this.service.update(
        getRouteParam(req, 'orgId'),
        req.auth!.userId,
        req.body,
        req.ip,
      );
      res.json({ organization: org });
    } catch (err) {
      next(err);
    }
  };

  switchOrg = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.switchOrganization(
        getRouteParam(req, 'orgId'),
        req.auth!.userId,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  };
}
