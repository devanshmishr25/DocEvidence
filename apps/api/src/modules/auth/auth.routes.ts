import { Router } from 'express';
import {
  ChangePasswordSchema,
  LoginSchema,
  RegisterSchema,
  UpdateProfileSchema,
} from '@documind/contracts';
import { authenticateJwt } from '../../middleware/auth';
import { createRateLimiter } from '../../middleware/rate-limit';
import { validateBody } from '../../middleware/validate';
import { AuthController } from './auth.controller';

const controller = new AuthController();
const authRateLimiter = createRateLimiter({
  keyPrefix: 'auth',
  windowSeconds: 60,
  maxRequests: 25,
});

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, validateBody(RegisterSchema), controller.register);
authRouter.post('/login', authRateLimiter, validateBody(LoginSchema), controller.login);
authRouter.post('/refresh', controller.refresh);
authRouter.post('/logout', controller.logout);
authRouter.get('/me', authenticateJwt, controller.me);
authRouter.patch(
  '/me',
  authenticateJwt,
  validateBody(UpdateProfileSchema),
  controller.updateProfile,
);
authRouter.post(
  '/change-password',
  authenticateJwt,
  validateBody(ChangePasswordSchema),
  controller.changePassword,
);
