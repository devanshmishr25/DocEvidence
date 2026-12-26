import type { InviteMemberInput, OrganizationRole } from '@documind/contracts';
import { ConflictError, ForbiddenError, NotFoundError } from '../../common/errors';
import { prisma } from '../../database/prisma';
import { recordAuditLog } from '../audit/audit.service';

export class MembershipsService {
  async listMembers(organizationId: string) {
    const rows = await prisma.membership.findMany({
      where: { organizationId },
      include: {
        user: { select: { id: true, email: true, fullName: true, isActive: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((m) => ({
      id: m.id,
      userId: m.userId,
      email: m.user.email,
      fullName: m.user.fullName,
      isActive: m.user.isActive,
      role: m.role,
      joinedAt: m.createdAt,
    }));
  }

  async addMemberByEmail(
    organizationId: string,
    actorUserId: string,
    input: InviteMemberInput,
    ipAddress?: string,
  ) {
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user) {
      throw new NotFoundError(
        'No registered user found with this email. Ask the team member to register first.',
        'USER_NOT_FOUND',
      );
    }

    const existing = await prisma.membership.findUnique({
      where: { organizationId_userId: { organizationId, userId: user.id } },
    });
    if (existing) {
      throw new ConflictError('User is already a member of this organization', 'ALREADY_MEMBER');
    }

    const created = await prisma.membership.create({
      data: {
        organizationId,
        userId: user.id,
        role: input.role,
      },
      include: {
        user: { select: { id: true, email: true, fullName: true } },
      },
    });

    await recordAuditLog({
      organizationId,
      actorUserId,
      action: 'member.added',
      resourceType: 'Membership',
      resourceId: created.id,
      metadata: { targetUserId: user.id, role: input.role },
      ipAddress,
    });

    return {
      id: created.id,
      userId: created.userId,
      email: created.user.email,
      fullName: created.user.fullName,
      role: created.role,
      joinedAt: created.createdAt,
    };
  }

  async updateRole(
    organizationId: string,
    memberId: string,
    newRole: OrganizationRole,
    actorUserId: string,
    ipAddress?: string,
  ) {
    const target = await prisma.membership.findFirst({
      where: { id: memberId, organizationId },
    });
    if (!target) {
      throw new NotFoundError('Membership not found');
    }
    if (target.role === 'OWNER') {
      throw new ForbiddenError('Organization owner role cannot be modified');
    }

    const updated = await prisma.membership.update({
      where: { id: target.id },
      data: { role: newRole },
      include: {
        user: { select: { id: true, email: true, fullName: true } },
      },
    });

    await recordAuditLog({
      organizationId,
      actorUserId,
      action: 'member.role_updated',
      resourceType: 'Membership',
      resourceId: updated.id,
      metadata: { previousRole: target.role, newRole },
      ipAddress,
    });

    return {
      id: updated.id,
      userId: updated.userId,
      email: updated.user.email,
      fullName: updated.user.fullName,
      role: updated.role,
    };
  }

  async removeMember(
    organizationId: string,
    memberId: string,
    actorUserId: string,
    ipAddress?: string,
  ) {
    const target = await prisma.membership.findFirst({
      where: { id: memberId, organizationId },
    });
    if (!target) {
      throw new NotFoundError('Membership not found');
    }
    if (target.role === 'OWNER') {
      throw new ForbiddenError('Cannot remove the organization owner');
    }

    await prisma.membership.delete({ where: { id: target.id } });

    await recordAuditLog({
      organizationId,
      actorUserId,
      action: 'member.removed',
      resourceType: 'Membership',
      resourceId: target.id,
      metadata: { removedUserId: target.userId },
      ipAddress,
    });
  }
}
