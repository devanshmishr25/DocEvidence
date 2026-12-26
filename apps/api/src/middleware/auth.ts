import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { OrganizationRole } from '@documind/contracts';
import { sha256Hex } from '../common/crypto';
import { ForbiddenError, UnauthorizedError } from '../common/errors';
import { env } from '../config/env';
import { prisma } from '../database/prisma';

export interface AuthPrincipal {
  userId: string;
  email: string;
  authType: 'jwt' | 'api_key';
  apiKeyId?: string;
  apiKeyOrganizationId?: string;
}

export interface OrgContext {
  organizationId: string;
  role: OrganizationRole;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPrincipal;
      orgContext?: OrgContext;
    }
  }
}

interface JwtAccessPayload {
  sub: string;
  email: string;
  type: 'access';
}

export function verifyAccessJwt(token: string): JwtAccessPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtAccessPayload;
  if (!decoded || decoded.type !== 'access' || !decoded.sub) {
    throw new UnauthorizedError('Invalid access token');
  }
  return decoded;
}

export async function authenticateJwt(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.header('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing Bearer access token');
    }
    const token = authHeader.slice(7).trim();
    const payload = verifyAccessJwt(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, isActive: true },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Account is inactive or not found');
    }

    req.auth = {
      userId: user.id,
      email: user.email,
      authType: 'jwt',
    };
    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
      return;
    }
    next(new UnauthorizedError('Invalid or expired access token'));
  }
}

export async function authenticateJwtOrApiKey(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const apiKeyHeader = req.header('x-api-key');
  if (apiKeyHeader) {
    try {
      const startMs = Date.now();
      const keyHash = sha256Hex(apiKeyHeader.trim());
      const apiKey = await prisma.apiKey.findUnique({
        where: { keyHash },
        include: {
          createdBy: { select: { id: true, email: true, isActive: true } },
        },
      });

      if (!apiKey || apiKey.revokedAt || (apiKey.expiresAt && apiKey.expiresAt < new Date())) {
        throw new UnauthorizedError('Invalid or revoked API key');
      }
      if (!apiKey.createdBy.isActive) {
        throw new UnauthorizedError('API key owner account is inactive');
      }

      req.auth = {
        userId: apiKey.createdById,
        email: apiKey.createdBy.email,
        authType: 'api_key',
        apiKeyId: apiKey.id,
        apiKeyOrganizationId: apiKey.organizationId,
      };
      req.orgContext = {
        organizationId: apiKey.organizationId,
        role: 'ADMIN',
      };

      void prisma.apiKey
        .update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } })
        .catch(() => {});

      res.on('finish', () => {
        void prisma.apiUsageLog
          .create({
            data: {
              organizationId: apiKey.organizationId,
              apiKeyId: apiKey.id,
              method: req.method,
              path: req.originalUrl.slice(0, 200),
              statusCode: res.statusCode,
              durationMs: Date.now() - startMs,
              ipAddress: req.ip ?? null,
            },
          })
          .catch(() => {});
      });

      next();
      return;
    } catch (err) {
      next(err instanceof UnauthorizedError ? err : new UnauthorizedError('API key check failed'));
      return;
    }
  }

  await authenticateJwt(req, res, next);
}

export async function requireOrgContext(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new UnauthorizedError();
    }

    const orgParam = req.params.orgId;
    const requestedOrgId =
      req.header('x-organization-id') ?? (Array.isArray(orgParam) ? orgParam[0] : orgParam);

    if (req.auth.authType === 'api_key') {
      if (requestedOrgId && requestedOrgId !== req.auth.apiKeyOrganizationId) {
        throw new ForbiddenError('API key is not authorized for the requested organization');
      }
      next();
      return;
    }

    if (!requestedOrgId) {
      throw new ForbiddenError('X-Organization-Id header is required', 'ORG_CONTEXT_REQUIRED');
    }

    const membership = await prisma.membership.findUnique({
      where: {
        organizationId_userId: {
          organizationId: requestedOrgId,
          userId: req.auth.userId,
        },
      },
      select: { organizationId: true, role: true },
    });

    if (!membership) {
      throw new ForbiddenError('You do not have access to this organization');
    }

    req.orgContext = {
      organizationId: membership.organizationId,
      role: membership.role,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles: OrganizationRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.orgContext) {
      next(new ForbiddenError('Organization context missing'));
      return;
    }
    if (!allowedRoles.includes(req.orgContext.role)) {
      next(
        new ForbiddenError(
          `Role ${req.orgContext.role} is not permitted for this action`,
          'INSUFFICIENT_ROLE',
        ),
      );
      return;
    }
    next();
  };
}
