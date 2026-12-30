import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { AlumniOecGrantResolver } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import {
  AlumniEventThanksComposeResponseDto,
  AlumniEventThanksDispatchResponseDto,
  type AlumniEventThanksPorts,
  composeEventThanks,
  dispatchEventThanks,
  UNCONFIGURED_THANKS_CONTENT_PORTS,
} from './alumni-event-thanks.helper';
import type {
  AlumniEventOpsChildParamDto,
  AlumniEventOpsEventParamDto,
  AlumniEventOpsIntentDto,
  AlumniEventOpsThanksDto,
} from './dto/alumni-event-operations.dto';

/** Bodies of the AlumniEventThanksController routes, kept out of the capped controller. */

function thanksPorts(
  events: AlumniEventOpsPorts,
  grants: AlumniOecGrantResolver,
): AlumniEventThanksPorts {
  return {
    events: events,
    content: UNCONFIGURED_THANKS_CONTENT_PORTS,
    grants: grants,
  };
}

export async function composeThanksRoute(
  prisma: PrismaService,
  audit: AuditService,
  grants: AlumniOecGrantResolver,
  events: AlumniEventOpsPorts,
  params: AlumniEventOpsEventParamDto,
  body: AlumniEventOpsThanksDto,
  req: RoleScopedRequest,
): Promise<AlumniEventThanksComposeResponseDto> {
  const actor = await resolveStaffActor(req, body.organization_id, grants);
  return composeEventThanks(
    { prisma: prisma, audit: audit },
    thanksPorts(events, grants),
    actor,
    params.id,
    body,
  );
}

export async function dispatchThanksRoute(
  prisma: PrismaService,
  audit: AuditService,
  grants: AlumniOecGrantResolver,
  events: AlumniEventOpsPorts,
  params: AlumniEventOpsChildParamDto,
  body: AlumniEventOpsIntentDto,
  req: RoleScopedRequest,
): Promise<AlumniEventThanksDispatchResponseDto> {
  const actor = await resolveStaffActor(req, body.organization_id, grants);
  return dispatchEventThanks(
    { prisma: prisma, audit: audit },
    thanksPorts(events, grants),
    actor,
    params.id,
    params.childId,
    body,
  );
}
