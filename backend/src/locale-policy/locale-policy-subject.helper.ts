import { Prisma } from '@prisma/client';
import { mapUniqueRace } from './locale-policy-intent.helper';
import { normaliseLabel } from '../common/graph-locale-policy-policy-helper';
import { toPage } from './dto/locale-policy-common.dto';
import type {
  LocalePolicySubjectDto,
  LocalePolicySubjectPageDto,
} from './dto/locale-policy-subject.dto';
import {
  writeLocalePolicyAudit,
  type LocalePolicyAuditEvent,
} from './locale-policy-audit.helper';
import {
  calendarDayUtc,
  isoDate,
} from './locale-policy-level-structure.helper';
import {
  localePolicyNotFound,
  LocalePolicyRefusalException,
} from './locale-policy-request';

type Tx = Prisma.TransactionClient;
type SubjectRow = Prisma.academic_subject_versionsGetPayload<
  Record<string, never>
>;

export function toSubjectDto(row: SubjectRow): LocalePolicySubjectDto {
  return {
    id: row.id,
    subject_key: row.subject_key,
    organization_id: row.organization_id,
    code: row.code,
    name: row.name,
    curriculum_version: row.curriculum_version,
    schema_variant_id: row.schema_variant_id,
    status: row.status,
    version_no: row.version_no,
    prior_version_id: row.prior_version_id,
    effective_from: isoDate(row.effective_from) as string,
    effective_to: isoDate(row.effective_to),
  };
}

/**
 * FR-013: one active subject per normalised code and per normalised name in a
 * school. The check runs in the transaction; the partial unique indexes are the
 * race backstop, and their violation maps to the same refusal.
 */
export async function assertNoActiveDuplicate(
  tx: Pick<Tx, 'academic_subject_versions'>,
  scope: { tenantId: string; organizationId: string },
  codeNormalized: string,
  nameNormalized: string,
  exceptSubjectKey: string | null,
): Promise<void> {
  const clash = await tx.academic_subject_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      status: 'active',
      OR: [
        { code_normalized: codeNormalized },
        { name_normalized: nameNormalized },
      ],
      ...(exceptSubjectKey ? { NOT: { subject_key: exceptSubjectKey } } : {}),
    },
    select: { id: true },
  });
  if (clash) throw new LocalePolicyRefusalException('SUBJECT_DUPLICATE');
}

/** Maps a unique-index race on the active code/name indexes to the duplicate refusal. */
export function duplicateAsRefusal<T>(work: () => Promise<T>): Promise<T> {
  return mapUniqueRace(work, 'SUBJECT_DUPLICATE');
}

/** The active version under tenant AND school predicates; else the uniform not-found. */
export async function findSubjectVersion(
  tx: Pick<Tx, 'academic_subject_versions'>,
  scope: { tenantId: string; organizationId: string },
  id: string,
): Promise<SubjectRow> {
  const row = await tx.academic_subject_versions.findFirst({
    where: {
      id,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
  });
  if (!row) throw localePolicyNotFound();
  return row;
}

/**
 * Compare-and-set close of the active version: status and end date together,
 * so the version stops being in force on `effectiveTo` (BP-GLOBAL-AC-006).
 */
export async function closeActiveVersion(
  tx: Pick<Tx, 'academic_subject_versions'>,
  scope: { tenantId: string; organizationId: string },
  id: string,
  baseVersionNo: number,
  close: { status: 'superseded' | 'archived'; effectiveTo: string },
): Promise<void> {
  const closed = await tx.academic_subject_versions.updateMany({
    where: {
      id,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      status: 'active',
      version_no: baseVersionNo,
    },
    data: {
      status: close.status,
      effective_to: calendarDayUtc(close.effectiveTo),
    },
  });
  if (closed.count !== 1)
    throw new LocalePolicyRefusalException('STALE_BASE_VERSION');
}

export function subjectAudit(
  tx: Pick<Tx, 'audit_logs'>,
  scope: { tenantId: string; organizationId: string; actorId: string },
  event: LocalePolicyAuditEvent,
  row: SubjectRow,
): Promise<void> {
  return writeLocalePolicyAudit(tx, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    actorId: scope.actorId,
    event,
    resourceType: 'academic_subject_version',
    resourceId: row.id,
    changes: {
      version_no: row.version_no,
      status: row.status,
      subject_key: row.subject_key,
    },
  });
}

export const normalisedName = (name: string): string => normaliseLabel(name);

/** Keyset list (FR-002): current versions by default; history on request. */
export async function listSubjects(
  db: Pick<Tx, 'academic_subject_versions'>,
  scope: { tenantId: string; organizationId: string },
  limit: number,
  after: string | undefined,
  includeHistory: boolean,
): Promise<LocalePolicySubjectPageDto> {
  const take = Math.min(limit, 100);
  const rows = await db.academic_subject_versions.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      ...(includeHistory ? {} : { status: 'active' }),
      ...(after ? { id: { gt: after } } : {}),
    },
    orderBy: { id: 'asc' },
    take: take + 1,
  });
  const page = toPage(rows, take);
  return {
    data: page.data.map(toSubjectDto),
    meta: page.meta,
    pagination: 'LIVE_KEYSET' as const,
  };
}
