import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { AlumniOecGrantResolver } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  principalId,
  resolveStaffActor,
} from './alumni-onboarding-events-contribution.helper';
import {
  issueInvitation,
  UNCONFIGURED_ONBOARDING_PORTS,
} from './alumni-onboarding-invitation.helper';
import {
  acceptInvitation,
  putFieldPublication,
  UNCONFIGURED_PROFILE_CONSENT_PORTS,
} from './alumni-onboarding-binding.helper';
import type {
  AlumniOnboardAcceptInvitationDto,
  AlumniOnboardFieldParamDto,
  AlumniOnboardFieldPublicationDto,
  AlumniOnboardIssueInvitationDto,
} from './dto/alumni-onboarding-events-contribution.dto';
import { requireTenantId } from '../common/require-tenant-id';

/** Bodies of the AlumniOnboardingEventsContributionController routes, kept out of the capped controller. */

export async function issueRoute(
  prisma: PrismaService,
  audit: AuditService,
  grants: AlumniOecGrantResolver,
  body: AlumniOnboardIssueInvitationDto,
  req: RoleScopedRequest,
) {
  const actor = await resolveStaffActor(req, body.organization_id, grants);
  return issueInvitation(
    { prisma: prisma, audit: audit },
    UNCONFIGURED_ONBOARDING_PORTS,
    actor,
    body,
  );
}

export function acceptRoute(
  prisma: PrismaService,
  audit: AuditService,
  body: AlumniOnboardAcceptInvitationDto,
  req: RoleScopedRequest,
) {
  return acceptInvitation(
    { prisma: prisma, audit: audit },
    UNCONFIGURED_ONBOARDING_PORTS,
    {
      tenantId: requireTenantId(req.user?.tenant_id),
      principalId: principalId(req),
      secret: body.invitation_secret,
      ceremonyEvidenceRef: body.ceremony_evidence_ref,
      intentId: body.intent_id,
    },
  );
}

export function putFieldRoute(
  prisma: PrismaService,
  audit: AuditService,
  params: AlumniOnboardFieldParamDto,
  body: AlumniOnboardFieldPublicationDto,
  req: RoleScopedRequest,
) {
  return putFieldPublication(
    { prisma: prisma, audit: audit },
    UNCONFIGURED_PROFILE_CONSENT_PORTS,
    {
      tenantId: requireTenantId(req.user?.tenant_id),
      organizationId: body.organization_id,
      principalId: principalId(req),
      field: params.field,
      value: body.value,
      audience: body.audience,
      purposes: body.purposes,
      intentId: body.intent_id,
      expectedVersion: body.expected_version ?? 0,
    },
  );
}
