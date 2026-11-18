import type { PrismaService } from '../prisma/prisma.service';
import type { TertiaryEvidenceRef } from './tertiary-admission-rules.helper';
import {
  scopeWhere,
  tertiaryNotFound,
  type TertiaryCtx,
} from './tertiary-scope.helper';

type CaseReader = Pick<PrismaService, 'tertiary_admission_cases'>;

export const CASE_SELECT = {
  id: true,
  offering_id: true,
  applicant_ref: true,
  applicant_user_id: true,
  declared_conflict_user_ids: true,
  status: true,
  version: true,
  evidence: true,
  evidence_status: true,
} as const;

/** Tenant + school + id predicate; a foreign case is indistinguishable from a missing one. */
export async function loadCase(db: CaseReader, ctx: TertiaryCtx, id: string) {
  const row = await db.tertiary_admission_cases.findFirst({
    where: { id, ...scopeWhere(ctx) },
    select: CASE_SELECT,
  });
  if (!row) throw tertiaryNotFound('Application');
  return row;
}

export function caseEvidence(row: {
  evidence: unknown;
}): TertiaryEvidenceRef[] {
  return Array.isArray(row.evidence)
    ? (row.evidence as TertiaryEvidenceRef[])
    : [];
}

export function addDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * 86_400_000);
}

export function addMinutes(from: Date, minutes: number): Date {
  return new Date(from.getTime() + minutes * 60_000);
}

/** The case as returned to staff: no applicant principal, no conflict list. */
export function caseView(row: {
  id: string;
  offering_id: string;
  applicant_ref: string;
  status: string;
  version: number;
  evidence_status: string;
}) {
  return {
    id: row.id,
    offering_id: row.offering_id,
    applicant_ref: row.applicant_ref,
    status: row.status,
    version: row.version,
    evidence_status: row.evidence_status,
  };
}
