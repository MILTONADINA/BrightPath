import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  type JourneyAssignmentScope,
  enrolledInClassWhere,
  journeyDigest,
  requireBoundedAudience,
  JOURNEY_AUDIENCE_MAX,
} from '../lms-assignment-journey.helper';
import { deliveryEffectKey } from './lms-assignment-notification.helper';
import { journeyAuditInTx } from './lms-assignment-journey-audit.helper';

export interface AudienceMember {
  studentId: string;
  principalId: string;
}

export interface PublicationBody {
  publicationId: string;
  version: number;
  audienceCount: number;
}

/**
 * FR-001: the audience is derived on the server from the class roster inside tenant and
 * leaf. Learners without a principal cannot hold an in-app record and are not addressable.
 */
export async function deriveAudience(
  prisma: PrismaService,
  scope: JourneyAssignmentScope,
): Promise<AudienceMember[]> {
  const rows = await prisma.students.findMany({
    where: { ...enrolledInClassWhere(scope), profile_id: { not: null } },
    select: { id: true, profile_id: true },
    orderBy: { id: 'asc' },
    take: JOURNEY_AUDIENCE_MAX + 1,
  });
  return requireBoundedAudience(rows).flatMap((row) =>
    row.profile_id ? [{ studentId: row.id, principalId: row.profile_id }] : [],
  );
}

export async function latestVersionNo(
  prisma: PrismaService,
  scope: JourneyAssignmentScope,
): Promise<number> {
  const latest = await prisma.assignment_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      assignment_id: scope.assignmentId,
    },
    orderBy: { version_no: 'desc' },
    select: { version_no: true },
  });
  return latest?.version_no ?? 0;
}

/** Immutable version payload; a missing or non-positive maximum cannot be published. */
export function versionPayload(scope: JourneyAssignmentScope) {
  if (!scope.maxScore || scope.maxScore.lte(0)) {
    throw new DomainException(
      ErrorCode.LMS_ASSIGNMENT_SCORE_OUT_OF_RANGE,
      'The assignment has no positive maximum score.',
    );
  }
  return {
    title: scope.title,
    instructions: scope.instructions ?? scope.description,
    max_score: scope.maxScore,
    due_at: scope.dueAt,
    resource_refs: [] as Prisma.InputJsonValue,
  };
}

export interface WritePublicationInput {
  scope: JourneyAssignmentScope;
  actorId: string;
  intentId: string;
  idempotencyKey: string;
  effectDigest: string;
  versionNo: number;
  audience: AudienceMember[];
  now: Date;
}

/**
 * FR-002: version, publication, audience snapshot and every per-recipient in-app delivery
 * record commit in ONE transaction. A rollback leaves nothing audience-visible and nothing
 * dispatchable. The legacy is_published flag is dual-written in the same transaction.
 */
export async function writePublication(
  tx: Prisma.TransactionClient,
  input: WritePublicationInput,
): Promise<PublicationBody> {
  const { scope } = input;
  const payload = versionPayload(scope);
  const scopeCols = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const version = await tx.assignment_versions.create({
    data: {
      ...scopeCols,
      assignment_id: scope.assignmentId,
      class_id: scope.classId,
      version_no: input.versionNo,
      ...payload,
      payload_hash: journeyDigest({
        ...payload,
        max_score: payload.max_score.toString(),
      }),
      created_by: input.actorId,
      created_at: input.now,
    },
    select: { id: true },
  });
  const studentIds = input.audience.map((m) => m.studentId).sort();
  const publication = await tx.assignment_publications.create({
    data: {
      ...scopeCols,
      assignment_id: scope.assignmentId,
      version_id: version.id,
      intent_id: input.intentId,
      idempotency_key: input.idempotencyKey,
      effect_digest: input.effectDigest,
      published_by: input.actorId,
      published_at: input.now,
      audience_hash: journeyDigest(studentIds),
      audience_count: input.audience.length,
    },
    select: { id: true },
  });
  await tx.assignment_audience_members.createMany({
    data: input.audience.map((m) => ({
      ...scopeCols,
      publication_id: publication.id,
      version_id: version.id,
      student_id: m.studentId,
      recipient_principal_id: m.principalId,
    })),
  });
  await tx.assignment_deliveries.createMany({
    data: input.audience.map((m) => ({
      ...scopeCols,
      publication_id: publication.id,
      recipient_principal_id: m.principalId,
      channel: 'IN_APP',
      state: 'DELIVERED',
      idempotency_key: deliveryEffectKey(
        publication.id,
        m.principalId,
        'IN_APP',
      ),
      updated_at: input.now,
    })),
  });
  await tx.lms_assignments.updateMany({
    where: { id: scope.assignmentId, tenant_id: scope.tenantId },
    data: { is_published: true, updated_at: input.now },
  });
  await journeyAuditInTx(tx, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    actorId: input.actorId,
    action: 'LMS_ASSIGNMENT_PUBLISH',
    resourceType: 'assignment_publication',
    resourceId: publication.id,
    changes: {
      version_no: input.versionNo,
      audience_count: input.audience.length,
    },
  });
  return {
    publicationId: publication.id,
    version: input.versionNo,
    audienceCount: input.audience.length,
  };
}

/** Replay body of a stored publication, scoped to tenant/leaf/assignment. */
export async function publicationBody(
  prisma: PrismaService,
  scope: JourneyAssignmentScope,
  row: { id: string; version_id: string; audience_count: number },
): Promise<PublicationBody> {
  const version = await prisma.assignment_versions.findFirst({
    where: {
      id: row.version_id,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: { version_no: true },
  });
  return {
    publicationId: row.id,
    version: version?.version_no ?? 0,
    audienceCount: row.audience_count,
  };
}
