import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlacementAppealAdmission,
  PlacementAppealOperation,
  PlacementAppealPolicyQuery,
  PlacementAppealPolicySource,
} from './tvet-placement-result-policy';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';

type Reader = Pick<
  Prisma.TransactionClient,
  | 'placement_result_versions'
  | 'placement_result_appeals'
  | 'placement_outcomes'
>;

/** The placement as this feature needs it: tenant + leaf school derived server-side. */
export interface ResultPlacement {
  id: string;
  tenantId: string;
  organizationId: string;
  studentId: string;
  programId: string;
}

/** The row predicate subset: tenant, leaf school, placement. */
export type ResultRowScope = Pick<
  ResultPlacement,
  'id' | 'tenantId' | 'organizationId'
>;

export interface ResultArgs<T> {
  placementId: string;
  tenantId: string;
  actorId: string;
  input: T;
  /** Required: a missing scope fails closed (no school matches). */
  organizationScope: ActorOrganizationScope | undefined;
}

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

/**
 * The shared IdempotencyInterceptor (registered globally) replays a keyed
 * request; this route requires the key so a retry always reaches it.
 */
export function requireResultIdempotencyKey(key?: string): string {
  if (!key || !IDEMPOTENCY_KEY.test(key)) {
    throw new BadRequestException('Idempotency-Key header is required');
  }
  return key;
}

/**
 * Loads the placement with explicit tenant and actor-school predicates
 * (Prisma bypasses RLS). A missing scope matches no school, never all.
 */
export async function loadResultPlacement(
  prisma: PrismaService,
  tenantId: string,
  placementId: string,
  organizationScope: ActorOrganizationScope | undefined,
): Promise<ResultPlacement> {
  const scope = attachmentOrganizationWhere(
    organizationScope ?? { tenantWide: false, organizationIds: [] },
  );
  const placement = await prisma.industry_attachments.findFirst({
    where: { id: placementId, tenant_id: tenantId, ...scope },
    select: {
      student_id: true,
      students: { select: { organization_id: true } },
      student_program_enrollments: { select: { program_id: true } },
    },
  });
  const organizationId = placement?.students?.organization_id;
  if (!placement || !organizationId) {
    throw new NotFoundException('Attachment not found');
  }
  return {
    id: placementId,
    tenantId,
    organizationId,
    studentId: placement.student_id,
    programId: placement.student_program_enrollments.program_id,
  };
}

/** tenant + leaf school + placement predicate for every result/appeal row. */
export function resultRowWhere(p: ResultRowScope) {
  return {
    tenant_id: p.tenantId,
    organization_id: p.organizationId,
    placement_id: p.id,
  };
}

/** The latest result version of the placement (highest version_no), or null. */
export function currentResultVersion(db: Reader, p: ResultRowScope) {
  return db.placement_result_versions.findFirst({
    where: resultRowWhere(p),
    orderBy: { version_no: 'desc' },
  });
}

/**
 * An appeal is pending while no version names it. Because a resolution
 * appends the next version, any appeal against the latest version is pending.
 */
export function pendingAppealOn(
  db: Reader,
  p: ResultRowScope,
  resultVersionId: string,
) {
  return db.placement_result_appeals.findFirst({
    where: { ...resultRowWhere(p), result_version_id: resultVersionId },
    select: { id: true },
  });
}

/** The most recently recorded FR-012 outcome of the placement, or null. */
export function latestOutcome(db: Reader, p: ResultRowScope) {
  return db.placement_outcomes.findFirst({
    where: resultRowWhere(p),
    orderBy: { created_at: 'desc' },
    select: { id: true, outcome_kind: true },
  });
}

export function staleResultVersion(currentVersion: number): DomainException {
  return new DomainException(
    ErrorCode.WORKFLOW_VERSION_STALE,
    'The placement result changed since the base version was read',
    { currentVersion },
  );
}

export function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
  );
}

/** Refuses an appeal act unless the configured appeal policy admits it. */
export async function assertAppealAdmitted(
  policy: PlacementAppealPolicySource,
  operation: PlacementAppealOperation,
  query: PlacementAppealPolicyQuery,
): Promise<void> {
  const admission: PlacementAppealAdmission = await policy.admits(
    operation,
    query,
  );
  if (admission === 'admitted') return;
  if (admission === 'window_closed') {
    throw new DomainException(
      ErrorCode.PLACEMENT_APPEAL_WINDOW_CLOSED,
      'The appeal window for this result has closed',
    );
  }
  throw new DomainException(
    ErrorCode.PLACEMENT_APPEAL_POLICY_UNCONFIGURED,
    'No appeal policy is configured for this programme',
    { operation },
  );
}
