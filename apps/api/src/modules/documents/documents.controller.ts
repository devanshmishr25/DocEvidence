import type { NextFunction, Request, Response } from 'express';
import { getRouteParam } from '../../common/params';
import { DocumentsService } from './documents.service';

export class DocumentsController {
  constructor(private readonly service = new DocumentsService()) {}

  upload = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      const autoProcessHeader = req.header('x-auto-process');
      const autoProcessOverride =
        autoProcessHeader === 'false' ? false : autoProcessHeader === 'true' ? true : undefined;

      const uploaded = await this.service.uploadDocuments({
        organizationId: req.orgContext!.organizationId,
        userId: req.auth!.userId,
        files,
        ipAddress: req.ip,
        autoProcessOverride,
      });

      res.status(202).json({ documents: uploaded });
    } catch (err) {
      next(err);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.listDocuments(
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
      const doc = await this.service.getDocument(
        req.orgContext!.organizationId,
        getRouteParam(req, 'id'),
      );
      res.json({ document: doc });
    } catch (err) {
      next(err);
    }
  };

  preview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const file = await this.service.getDocumentStreamPayload(
        req.orgContext!.organizationId,
        getRouteParam(req, 'id'),
      );
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${file.filename}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(file.buffer);
    } catch (err) {
      next(err);
    }
  };

  download = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const file = await this.service.getDocumentStreamPayload(
        req.orgContext!.organizationId,
        getRouteParam(req, 'id'),
      );
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(file.buffer);
    } catch (err) {
      next(err);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.service.deleteDocument(
        req.orgContext!.organizationId,
        getRouteParam(req, 'id'),
        req.auth!.userId,
        req.ip,
      );
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  };
}
