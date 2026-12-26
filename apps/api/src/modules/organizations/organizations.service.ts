import crypto from 'node:crypto';
import type { CreateOrganizationInput, UpdateOrganizationInput } from '@documind/contracts';
import { ConflictError, ForbiddenError, NotFoundError } from '../../common/errors';
import { recordAuditLog } from '../audit/audit.service';
import { OrganizationsRepository } from './organizations.repository';

function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 44);
  return `${base || 'org'}-${crypto.randomBytes(2).toString('hex')}`;
}

export class OrganizationsService {
  constructor(private readonly repo = new OrganizationsRepository()) {}

  async listForUser(userId: string) {
    const memberships = await this.repo.findUserOrganizations(userId);
    return memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      settings: m.organization.settings,
      role: m.role,
      createdAt: m.organization.createdAt,
    }));
  }

  async create(userId: string, input: CreateOrganizationInput, ipAddress?: string) {
    const slug = input.slug?.trim() || toSlug(input.name);
    const existing = await this.repo.findBySlug(slug);
    if (existing) {
      throw new ConflictError('Organization slug is already taken', 'ORG_SLUG_EXISTS');
    }

    const org = await this.repo.createWithOwner({
      name: input.name,
      slug,
      ownerUserId: userId,
    });

    await recordAuditLog({
      organizationId: org.id,
      actorUserId: userId,
      action: 'org.created',
      resourceType: 'Organization',
      resourceId: org.id,
      ipAddress,
    });

    return {
      ...org,
      role: 'OWNER' as const,
    };
  }

  async getOne(organizationId: string, userId: string) {
    const membership = await this.repo.findByIdForUser(organizationId, userId);
    if (!membership) {
      throw new NotFoundError('Organization not found');
    }
    return {
      ...membership.organization,
      role: membership.role,
    };
  }

  async update(
    organizationId: string,
    userId: string,
    input: UpdateOrganizationInput,
    ipAddress?: string,
  ) {
    const membership = await this.repo.findByIdForUser(organizationId, userId);
    if (!membership) {
      throw new NotFoundError('Organization not found');
    }
    if (membership.role !== 'OWNER' && membership.role !== 'ADMIN') {
      throw new ForbiddenError('Only OWNER or ADMIN can update organization settings');
    }

    const currentSettings =
      (membership.organization.settings as Record<string, unknown> | null) ?? {};
    const mergedSettings = input.settings
      ? { ...currentSettings, ...input.settings }
      : undefined;

    const updated = await this.repo.update(organizationId, {
      ...(input.name ? { name: input.name } : {}),
      ...(mergedSettings ? { settings: mergedSettings } : {}),
    });

    await recordAuditLog({
      organizationId,
      actorUserId: userId,
      action: 'org.updated',
      resourceType: 'Organization',
      resourceId: organizationId,
      ipAddress,
    });

    return { ...updated, role: membership.role };
  }

  async switchOrganization(organizationId: string, userId: string) {
    const membership = await this.repo.findByIdForUser(organizationId, userId);
    if (!membership) {
      throw new ForbiddenError('You are not a member of the requested organization');
    }
    return {
      activeOrganizationId: membership.organization.id,
      organizationName: membership.organization.name,
      organizationSlug: membership.organization.slug,
      role: membership.role,
    };
  }
}
