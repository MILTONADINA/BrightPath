import { checkAcademicWrite } from './academic-write-authority.helper';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import type {
  GradeVersionSource,
  GradeVersionState,
} from './grade-version-states';

type Db = Prisma.TransactionClient;

export type GradeVersionRow = Prisma.grade_versionsGetPayload<object>;

/** Every grade_versions predicate carries the tenant AND the leaf school. */
export function versionScope(actor: AcademicActor) {
  return {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
}

export function versionNotFound(): DomainException {
  return new DomainException(
    ErrorCode.GRADE_VERSION_NOT_FOUND,
    'Grade version not found',
  );
}

/** Withdrawal of a version that is not the current publication (FR-011). */
export function notCurrentPublication(): DomainException {
  return new DomainException(
    ErrorCode.GRADE_INVALID_TRANSITION,
    'This grade is not the current publication',
  );
}

/** Load one version by id inside the actor's tenant and school, or 404. */
export async function loadScopedVersion(
  db: Db,
  actor: AcademicActor,
  versionId: string,
): Promise<GradeVersionRow> {
  const row = await db.grade_versions.findFirst({
    where: { id: versionId, ...versionScope(actor) },
  });
  if (!row) throw versionNotFound();
  return row;
}

/** The newest version of one learner's assessment grade, or null. */
export function loadLatestVersion(
  db: Db,
  actor: AcademicActor,
  assessmentId: string,
  learnerId: string,
): Promise<GradeVersionRow | null> {
  return db.grade_versions.findFirst({
    where: {
      ...versionScope(actor),
      assessment_id: assessmentId,
      learner_id: learnerId,
    },
    orderBy: { version: 'desc' },
  });
}

/** Refuse unless `row` is still the newest version (compare-and-set base). */
export async function assertLatest(
  db: Db,
  actor: AcademicActor,
  row: GradeVersionRow,
): Promise<void> {
  const latest = await loadLatestVersion(
    db,
    actor,
    row.assessment_id,
    row.learner_id,
  );
  if (!latest || latest.id !== row.id) {
    throw new DomainException(
      ErrorCode.GRADE_STALE_BASE_VERSION,
      'This grade version is no longer current',
      { current_version: latest?.version ?? null },
    );
  }
}

export interface AppendVersionInput {
  state: GradeVersionState;
  source: GradeVersionSource;
  value?: Prisma.Decimal | null;
  maxValue?: Prisma.Decimal;
  reason?: string | null;
  policyVersionId?: string | null;
  correctionOfVersionId?: string | null;
  appealId?: string | null;
  intentId: string;
}

/**
 * Append the next immutable version after `prior` (or version 1). The unique
 * (tenant, assessment, learner, version) key turns a concurrent append into a
 * conflict instead of a silent overwrite.
 */
export function appendVersion(
  db: Db,
  actor: AcademicActor,
  target: { assessmentId: string; learnerId: string },
  prior: GradeVersionRow | null,
  input: AppendVersionInput,
): Promise<GradeVersionRow> {
  const value =
    input.value === undefined ? (prior?.value ?? null) : input.value;
  const maxValue = input.maxValue ?? prior?.max_value;
  if (!maxValue) throw versionNotFound();
  return db.grade_versions.create({
    data: {
      ...versionScope(actor),
      assessment_id: target.assessmentId,
      learner_id: target.learnerId,
      version: (prior?.version ?? 0) + 1,
      state: input.state,
      source: input.source,
      value,
      max_value: maxValue,
      base_version: prior?.version ?? null,
      supersedes_version_id: prior?.id ?? null,
      policy_version_id:
        input.policyVersionId ?? prior?.policy_version_id ?? null,
      correction_of_version_id:
        input.correctionOfVersionId ?? prior?.correction_of_version_id ?? null,
      appeal_id: input.appealId ?? null,
      reason: input.reason ?? null,
      acted_by: actor.actorId,
      intent_id: input.intentId,
    },
  });
}

/**
 * FR-017 conflict evidence: retain the authored intent next to the current
 * authoritative version so the authorized resolution path sees both. Written
 * outside the refused transaction so the refusal cannot roll it back.
 */
export async function recordGradeConflict(
  prisma: PrismaService,
  actor: AcademicActor,
  input: {
    assessmentId: string;
    learnerId: string;
    intentId: string;
    authored: Prisma.InputJsonValue;
    baseVersion: number | null;
    current: GradeVersionRow | null;
    kind: string;
  },
): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      await checkAcademicWrite(tx, actor);
      await tx.grade_conflicts.create({
        data: {
          ...versionScope(actor),
          assessment_id: input.assessmentId,
          learner_id: input.learnerId,
          operation_id: actor.operation,
          actor_id: actor.actorId,
          intent_id: input.intentId,
          kind: input.kind,
          authored_payload: input.authored,
          base_version: input.baseVersion,
          current_version_id: input.current?.id ?? null,
          current_version: input.current?.version ?? null,
        },
      });
    },
    { isolationLevel: 'ReadCommitted' },
  );
}

/** Every actor who authored a draft or submission in this grade's chain. */
export async function loadPreparers(
  db: Db,
  actor: AcademicActor,
  assessmentId: string,
  learnerId: string,
): Promise<Set<string>> {
  const rows = await db.grade_versions.findMany({
    where: {
      ...versionScope(actor),
      assessment_id: assessmentId,
      learner_id: learnerId,
      state: { in: ['DRAFT', 'SUBMITTED'] },
    },
    select: { acted_by: true },
    distinct: ['acted_by'],
    take: 100,
  });
  return new Set(rows.map((row) => row.acted_by));
}
