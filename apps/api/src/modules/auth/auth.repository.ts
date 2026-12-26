import { OrganizationRole, Prisma } from '@prisma/client';
import { prisma } from '../../database/prisma';

export class AuthRepository {
  async findUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          include: {
            organization: { select: { id: true, name: true, slug: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async findUserById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          include: {
            organization: { select: { id: true, name: true, slug: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async createUserWithOptionalOrg(params: {
    email: string;
    fullName: string;
    passwordHash: string;
    organizationName?: string;
    organizationSlug?: string;
  }) {
    return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const user = await tx.user.create({
        data: {
          email: params.email,
          fullName: params.fullName,
          passwordHash: params.passwordHash,
        },
      });

      if (params.organizationName && params.organizationSlug) {
        const org = await tx.organization.create({
          data: {
            name: params.organizationName,
            slug: params.organizationSlug,
            settings: {
              autoProcessOnUpload: true,
              requireReviewOnLowConfidence: true,
              notifyOnJobFailure: true,
              notifyOnReviewRequired: true,
              defaultCurrency: 'INR',
            },
          },
        });
        await tx.membership.create({
          data: {
            organizationId: org.id,
            userId: user.id,
            role: OrganizationRole.OWNER,
          },
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: {
          memberships: {
            include: {
              organization: { select: { id: true, name: true, slug: true } },
            },
          },
        },
      });
    });
  }

  async createRefreshSession(params: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    userAgent?: string | null;
    ipAddress?: string | null;
  }) {
    return prisma.refreshSession.create({
      data: {
        userId: params.userId,
        tokenHash: params.tokenHash,
        expiresAt: params.expiresAt,
        userAgent: params.userAgent ?? null,
        ipAddress: params.ipAddress ?? null,
      },
    });
  }

  async findValidRefreshSession(tokenHash: string) {
    return prisma.refreshSession.findFirst({
      where: {
        tokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
  }

  async revokeRefreshSession(tokenHash: string) {
    return prisma.refreshSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string) {
    return prisma.refreshSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async createPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date) {
    return prisma.passwordResetToken.create({
      data: { userId, tokenHash, expiresAt },
    });
  }

  async findValidResetToken(tokenHash: string) {
    return prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
  }

  async consumeResetTokenAndUpdatePassword(resetId: string, userId: string, passwordHash: string) {
    return prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.update({
        where: { id: resetId },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash },
      });
      await tx.refreshSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  async updateUserProfile(userId: string, fullName: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { fullName },
      select: { id: true, email: true, fullName: true },
    });
  }

  async updatePassword(userId: string, passwordHash: string) {
    return prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }
}
