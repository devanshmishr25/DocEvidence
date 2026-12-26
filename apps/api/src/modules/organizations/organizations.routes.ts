import { Router } from 'express';
import {
  CreateOrganizationSchema,
  InviteMemberSchema,
  UpdateMemberRoleSchema,
  UpdateOrganizationSchema,
} from '@documind/contracts';
import { authenticateJwt, requireOrgContext, requireRole } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { MembershipsController } from '../memberships/memberships.controller';
import { OrganizationsController } from './organizations.controller';

const orgController = new OrganizationsController();
const memberController = new MembershipsController();

export const organizationsRouter = Router();

organizationsRouter.use(authenticateJwt);

organizationsRouter.get('/', orgController.list);
organizationsRouter.post('/', validateBody(CreateOrganizationSchema), orgController.create);
organizationsRouter.get('/:orgId', orgController.getOne);
organizationsRouter.patch('/:orgId', validateBody(UpdateOrganizationSchema), orgController.update);
organizationsRouter.post('/:orgId/switch', orgController.switchOrg);

// Team members within organization
organizationsRouter.get('/:orgId/members', requireOrgContext, memberController.list);
organizationsRouter.post(
  '/:orgId/members',
  requireOrgContext,
  requireRole('OWNER', 'ADMIN'),
  validateBody(InviteMemberSchema),
  memberController.addMember,
);
organizationsRouter.patch(
  '/:orgId/members/:memberId',
  requireOrgContext,
  requireRole('OWNER', 'ADMIN'),
  validateBody(UpdateMemberRoleSchema),
  memberController.updateRole,
);
organizationsRouter.delete(
  '/:orgId/members/:memberId',
  requireOrgContext,
  requireRole('OWNER', 'ADMIN'),
  memberController.removeMember,
);
