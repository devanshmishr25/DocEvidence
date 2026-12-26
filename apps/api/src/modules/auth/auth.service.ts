import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type {
  AuthResponse,
  ChangePasswordInput,
  LoginInput,
  MembershipSummary,
  RegisterInput,
  UpdateProfileInput,
} from '@documind/contracts';
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from '../../common/crypto';
import { BadRequestError, ConflictError, UnauthorizedError } from '../../common/errors';
import { env } from '../../config/env';
import { recordAuditLog } from '../audit/audit.service';
import { AuthRepository } from './auth.repository';

function slugifyOrgName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 44);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'org'}-${suffix}`;
}

function mapMemberships(
  rows: Array<{
    role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'REVIEWER';
    organization: { id: string; name: string; slug: string };
  }>,
): MembershipSummary[] {
  return rows.map((m) => ({
    organizationId: m.organization.id,
    organizationName: m.organization.name,
    organizationSlug: m.organization.slug,
    role: m.role,
  }));
}

export class AuthService {
  constructor(private readonly repo = new AuthRepository()) {}

  private signAccessToken(user: { id: string; email: string }): string {
    return jwt.sign(
      { sub: user.id, email: user.email, type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] },
    );
  }

  private async issueRefreshToken(
    userId: string,
    meta: { userAgent?: string | null; ipAddress?: string | null },
  ): Promise<{ refreshToken: string; expiresAt: Date }> {
    const refreshToken = generateOpaqueToken(40);
    const tokenHash = sha256Hex(refreshToken);
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
    await this.repo.createRefreshSession({
      userId,
      tokenHash,
      expiresAt,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });
    return { refreshToken, expiresAt };
  }

  async register(
    input: RegisterInput,
    meta: { userAgent?: string | null; ipAddress?: string | null },
  ): Promise<{ auth: AuthResponse; refreshToken: string; refreshExpiresAt: Date }> {
    const existing = await this.repo.findUserByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
    }

    const passwordHash = await hashPassword(input.password);
    const orgName = input.organizationName?.trim();
    const user = await this.repo.createUserWithOptionalOrg({
      email: input.email,
      fullName: input.fullName,
      passwordHash,
      organizationName: orgName,
      organizationSlug: orgName ? slugifyOrgName(orgName) : undefined,
    });

    const memberships = mapMemberships(user.memberships);
    const activeOrgId = memberships[0]?.organizationId ?? null;
    const accessToken = this.signAccessToken(user);
    const { refreshToken, expiresAt } = await this.issueRefreshToken(user.id, meta);

    await recordAuditLog({
      organizationId: activeOrgId,
      actorUserId: user.id,
      action: 'auth.register',
      resourceType: 'User',
      resourceId: user.id,
      ipAddress: meta.ipAddress,
    });

    return {
      auth: {
        accessToken,
        user: { id: user.id, email: user.email, fullName: user.fullName },
        memberships,
        activeOrganizationId: activeOrgId,
      },
      refreshToken,
      refreshExpiresAt: expiresAt,
    };
  }

  async login(
    input: LoginInput,
    meta: { userAgent?: string | null; ipAddress?: string | null },
  ): Promise<{ auth: AuthResponse; refreshToken: string; refreshExpiresAt: Date }> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      await recordAuditLog({
        actorUserId: user.id,
        action: 'auth.login_failed',
        resourceType: 'User',
        resourceId: user.id,
        ipAddress: meta.ipAddress,
      });
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const memberships = mapMemberships(user.memberships);
    const activeOrgId = memberships[0]?.organizationId ?? null;
    const accessToken = this.signAccessToken(user);
    const { refreshToken, expiresAt } = await this.issueRefreshToken(user.id, meta);

    await recordAuditLog({
      organizationId: activeOrgId,
      actorUserId: user.id,
      action: 'auth.login_success',
      resourceType: 'User',
      resourceId: user.id,
      ipAddress: meta.ipAddress,
    });

    return {
      auth: {
        accessToken,
        user: { id: user.id, email: user.email, fullName: user.fullName },
        memberships,
        activeOrganizationId: activeOrgId,
      },
      refreshToken,
      refreshExpiresAt: expiresAt,
    };
  }

  async refresh(
    rawRefreshToken: string | undefined,
    meta: { userAgent?: string | null; ipAddress?: string | null },
  ): Promise<{ auth: AuthResponse; refreshToken: string; refreshExpiresAt: Date }> {
    if (!rawRefreshToken) {
      throw new UnauthorizedError('Refresh token is missing');
    }
    const tokenHash = sha256Hex(rawRefreshToken);
    const session = await this.repo.findValidRefreshSession(tokenHash);
    if (!session) {
      throw new UnauthorizedError('Refresh session is invalid or expired');
    }

    const user = await this.repo.findUserById(session.userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Account inactive or missing');
    }

    // Rotate refresh token
    await this.repo.revokeRefreshSession(tokenHash);
    const { refreshToken, expiresAt } = await this.issueRefreshToken(user.id, meta);
    const memberships = mapMemberships(user.memberships);
    const accessToken = this.signAccessToken(user);

    return {
      auth: {
        accessToken,
        user: { id: user.id, email: user.email, fullName: user.fullName },
        memberships,
        activeOrganizationId: memberships[0]?.organizationId ?? null,
      },
      refreshToken,
      refreshExpiresAt: expiresAt,
    };
  }

  async logout(rawRefreshToken: string | undefined, userId?: string): Promise<void> {
    if (rawRefreshToken) {
      await this.repo.revokeRefreshSession(sha256Hex(rawRefreshToken));
    }
    if (userId) {
      await recordAuditLog({
        actorUserId: userId,
        action: 'auth.logout',
        resourceType: 'User',
        resourceId: userId,
      });
    }
  }

  async getMe(userId: string) {
    const user = await this.repo.findUserById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('User not found');
    }
    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        createdAt: user.createdAt,
      },
      memberships: mapMemberships(user.memberships),
    };
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    return this.repo.updateUserProfile(userId, input.fullName);
  }

  async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await this.repo.findUserById(userId);
    if (!user) throw new UnauthorizedError();
    const ok = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!ok) {
      throw new BadRequestError('Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
    }
    const newHash = await hashPassword(input.newPassword);
    await this.repo.updatePassword(userId, newHash);
    await this.repo.revokeAllUserSessions(userId);
  }
}
