import type { NextFunction, Request, Response } from 'express';
import { getRouteParam } from '../../common/params';
import { MembershipsService } from './memberships.service';

export class MembershipsController {
  constructor(private readonly service = new MembershipsService()) {}

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const items = await this.service.listMembers(req.orgContext!.organizationId);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  };

  addMember = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const member = await this.service.addMemberByEmail(
        req.orgContext!.organizationId,
        req.auth!.userId,
        req.body,
        req.ip,
      );
      res.status(201).json({ member });
    } catch (err) {
      next(err);
    }
  };

  updateRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const member = await this.service.updateRole(
        req.orgContext!.organizationId,
        getRouteParam(req, 'memberId'),
        req.body.role,
        req.auth!.userId,
        req.ip,
      );
      res.json({ member });
    } catch (err) {
      next(err);
    }
  };

  removeMember = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.service.removeMember(
        req.orgContext!.organizationId,
        getRouteParam(req, 'memberId'),
        req.auth!.userId,
        req.ip,
      );
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  };
}
