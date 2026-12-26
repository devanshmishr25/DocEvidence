import type { NextFunction, Request, Response } from 'express';
import { getRouteParam } from '../../common/params';
import { ExtractionService } from './extraction.service';

export class ExtractionController {
  constructor(private readonly service = new ExtractionService()) {}

  getCurrent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.getCurrentForDocument(
        req.orgContext!.organizationId,
        getRouteParam(req, 'id'),
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  };

  listVersions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const items = await this.service.listVersionsForDocument(
        req.orgContext!.organizationId,
        getRouteParam(req, 'id'),
      );
      res.json({ items });
    } catch (err) {
      next(err);
    }
  };

  updateFields = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const extraction = await this.service.updateFields(
        req.orgContext!.organizationId,
        getRouteParam(req, 'extractionId'),
        req.auth!.userId,
        req.body,
        req.ip,
      );
      res.json({ extraction });
    } catch (err) {
      next(err);
    }
  };

  exportJson = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const docId = getRouteParam(req, 'id');
      const format = String(req.query.format ?? 'json').toLowerCase();
      if (format === 'csv') {
        const csv = await this.service.exportCsv(req.orgContext!.organizationId, docId);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="invoice-${docId}.csv"`,
        );
        res.send(csv);
        return;
      }

      const exported = await this.service.exportJson(
        req.orgContext!.organizationId,
        docId,
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="invoice-${docId}.json"`,
      );
      res.json(exported);
    } catch (err) {
      next(err);
    }
  };

  exportCsv = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const docId = getRouteParam(req, 'id');
      const csv = await this.service.exportCsv(req.orgContext!.organizationId, docId);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="invoice-${docId}.csv"`,
      );
      res.send(csv);
    } catch (err) {
      next(err);
    }
  };
}
