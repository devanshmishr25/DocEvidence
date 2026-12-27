import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { AuthService } from './auth.service';

const REFRESH_COOKIE_NAME = 'documind_refresh_token';

function getRefreshCookieOptions() {
  const isHttpsFrontend = env.FRONTEND_URL.startsWith('https://');
  const secure = env.COOKIE_SECURE ?? (env.NODE_ENV === 'production' && isHttpsFrontend);
  const sameSite = env.COOKIE_SAME_SITE ?? (secure ? 'none' : 'lax');
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/api/v1/auth',
  } as const;
}

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...getRefreshCookieOptions(),
    expires: expiresAt,
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
}

export class AuthController {
  constructor(private readonly service = new AuthService()) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.register(req.body, {
        userAgent: req.header('user-agent'),
        ipAddress: req.ip,
      });
      setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
      res.status(201).json(result.auth);
    } catch (err) {
      next(err);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.login(req.body, {
        userAgent: req.header('user-agent'),
        ipAddress: req.ip,
      });
      setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
      res.status(200).json(result.auth);
    } catch (err) {
      next(err);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
      const result = await this.service.refresh(rawToken, {
        userAgent: req.header('user-agent'),
        ipAddress: req.ip,
      });
      setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
      res.status(200).json(result.auth);
    } catch (err) {
      clearRefreshCookie(res);
      next(err);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
      await this.service.logout(rawToken, req.auth?.userId);
      clearRefreshCookie(res);
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  };

  me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.getMe(req.auth!.userId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  updateProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await this.service.updateProfile(req.auth!.userId, req.body);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  };

  changePassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.service.changePassword(req.auth!.userId, req.body);
      clearRefreshCookie(res);
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  };
}
