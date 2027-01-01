/**
 * Feature 92 FR-018 and FR-020: who may draft, decide and read placement
 * records. A stored grant or the school's named approver decides, each with the
 * session's proven second factor, at the acting school only. No role label.
 */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { beforeAnyWrite } from '../common/errors/no-effect.helper';
import {
  releaseOnStepUp,
  StepUpRefusal,
} from '../common/errors/step-up-refusal.exception';
import {
  isImpersonatedRequest,
  requestGrantPrincipalId,
} from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { NamedProducerApprovers } from './competency/tvet-producer-governance.helper';

export const PLACEMENT_DRAFT_CAPABILITY = 'placement.record.draft';

export type PlacementRecordRequest = AuthenticatedRequest & {
  user?: { sessionId?: string | null };
  /** Set by the guard: the caller is the school's named approver. */
  placementApprover?: boolean;
  method?: string;
  authorizedRoleRows?: ActorRoleRow[];
  organizationScope?: ActorOrganizationScope;
};

export interface PlacementActor {
  tenantId: string;
  schoolId: string;
  personId: string;
  sessionId: string | null;
}

type Client = PrismaService | Prisma.TransactionClient;

const refused = (code: string) =>
  beforeAnyWrite(new ForbiddenException({ code }));

/** The request must name the acting school; any other school is not found. */
export async function placementActor(
  prisma: PrismaService,
  request: PlacementRecordRequest,
  organizationId: unknown,
): Promise<PlacementActor> {
  if (isImpersonatedRequest(request))
    throw refused('PLACEMENT.RECORD.SUPPORT_SESSION');
  const snapshot = await requestAuthorizationSnapshot(prisma, request);
  const schoolId = snapshot?.leafSchoolId;
  if (!schoolId || organizationId !== schoolId)
    throw beforeAnyWrite(new NotFoundException('Not found'));
  return {
    tenantId: requireTenantId(request.user?.tenant_id),
    schoolId,
    personId: requestGrantPrincipalId(request),
    sessionId: request.user?.sessionId ?? null,
  };
}

const factorProven = async (client: Client, actor: PlacementActor) =>
  Boolean(await loadSessionElevation(client, actor.personId, actor.sessionId));

export async function holdsDraftRight(
  client: Client,
  actor: PlacementActor,
): Promise<boolean> {
  const now = await databaseNow(client);
  if (!now) return false;
  try {
    return await holdsCapability(
      actor.tenantId,
      actor.schoolId,
      PLACEMENT_DRAFT_CAPABILITY,
      actor.personId,
      now,
      client,
      await factorProven(client, actor),
    );
  } catch (error) {
    return releaseOnStepUp(error);
  }
}

/** With `tx`, read after the school lock, in the writing transaction. */
export async function requireDrafter(
  client: Client,
  actor: PlacementActor,
): Promise<void> {
  if (!(await holdsDraftRight(client, actor)))
    throw refused('PLACEMENT.RECORD.NOT_GRANTED');
}

export async function isPlacementApprover(
  approvers: NamedProducerApprovers,
  actor: PlacementActor,
  tx?: Prisma.TransactionClient,
) {
  return approvers.isNamedApprover(
    actor.schoolId,
    'placement_records',
    actor.personId,
    tx,
  );
}

export async function requireSecondFactor(
  client: Client,
  actor: PlacementActor,
): Promise<void> {
  if (!(await factorProven(client, actor)))
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Confirm your second factor. Nothing was written.',
    );
}

export async function requireApprover(
  client: Client,
  approvers: NamedProducerApprovers,
  actor: PlacementActor,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  if (!(await isPlacementApprover(approvers, actor, tx)))
    throw refused('PRODUCER.NAMED_APPROVER.REQUIRED');
  await requireSecondFactor(client, actor);
}

export const lockDrafterGrants = (
  tx: Prisma.TransactionClient,
  actor: PlacementActor,
) => lockSchoolGrants(tx, actor.tenantId, actor.schoolId);
