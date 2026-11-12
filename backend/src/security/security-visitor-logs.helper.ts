import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { VisitorEntryProcedure } from '../common/graph-security-operations-policy-helper';
import { latestVisitorProcedure } from '../security-ops/security-visitor-entries.helper';
import type { SecurityActor } from '../security-ops/security-operations.helper';

/**
 * Legacy `visitor_logs` read path, minimised (feature 33 FR-007, FR-013).
 *
 * - Every query predicates tenant AND the ADR-006 leaf `organization_id`. A
 *   legacy row with a NULL `organization_id` is never a wildcard: it is not
 *   returned until it is attributed to a school.
 * - The identity columns (document number and type, phone, email) are neither
 *   selected nor returned unless the school's configured entry procedure names
 *   the matching field. The procedure is read through the one lookup the new
 *   visitor register uses (`latestVisitorProcedure`), never duplicated here.
 * - `vehicle_registration`, `badge_number`, `notes`, `company_name` and
 *   `escorted_by` are not part of the minimum entry (name, purpose, host) and
 *   are never returned.
 */

/** Hard bound for one legacy list read (spec scale: 500 entries/day/school). */
export const LEGACY_VISITOR_LIST_MAX = 100;

type LegacyIdentityField = VisitorEntryProcedure['requiredFields'][number];

/** Procedure field -> legacy columns that hold it. */
const LEGACY_IDENTITY_COLUMNS: Readonly<
  Record<LegacyIdentityField, readonly (keyof Prisma.visitor_logsSelect)[]>
> = {
  id_document_number: ['visitor_id_type', 'visitor_id_number'],
  phone: ['visitor_phone'],
  email: ['visitor_email'],
};

/** Columns every legacy read may select: the minimum entry and its timing. */
const MINIMUM_SELECT = {
  id: true,
  visitor_name: true,
  purpose: true,
  visiting: true,
  check_in_time: true,
  check_out_time: true,
  status: true,
  created_at: true,
} as const;

export type LegacyVisitorLogRow = {
  id: string;
  visitor_name: string;
  purpose: string;
  visiting: string;
  check_in_time: Date;
  check_out_time: Date | null;
  status: string;
  created_at: Date;
  visitor_id_type?: string | null;
  visitor_id_number?: string | null;
  visitor_phone?: string | null;
  visitor_email?: string | null;
};

/** The select for a read: minimum columns plus only procedure-named ones. */
export function legacyVisitorSelect(
  procedure: VisitorEntryProcedure | null,
): Prisma.visitor_logsSelect {
  const select: Prisma.visitor_logsSelect = { ...MINIMUM_SELECT };
  for (const field of procedure?.requiredFields ?? []) {
    for (const column of LEGACY_IDENTITY_COLUMNS[field]) select[column] = true;
  }
  return select;
}

/**
 * Project one legacy row. Identity keys appear only when the procedure names
 * them; a row that still carries an un-named value never leaks it (the
 * projection re-checks the procedure instead of trusting the select).
 */
export function projectLegacyVisitorLog(
  row: LegacyVisitorLogRow,
  procedure: VisitorEntryProcedure | null,
) {
  const named = new Set(procedure?.requiredFields ?? []);
  const view: Record<string, unknown> = {
    id: row.id,
    visitor_name: row.visitor_name,
    purpose: row.purpose,
    visiting: row.visiting || null,
    check_in_time: row.check_in_time,
    check_out_time: row.check_out_time ?? null,
    status: row.status,
    created_at: row.created_at,
    // FR-014: a legacy log is a record of a staff procedure, never a clearance.
    cleared: false,
  };
  if (named.has('id_document_number')) {
    view.id_type = row.visitor_id_type ?? null;
    view.id_number = row.visitor_id_number ?? null;
  }
  if (named.has('phone')) view.visitor_phone = row.visitor_phone ?? null;
  if (named.has('email')) view.visitor_email = row.visitor_email ?? null;
  return view;
}

export interface LegacyVisitorListOptions {
  search?: string;
  limit?: number;
  currentOnly?: boolean;
}

/** Bounded, school-scoped, minimised legacy visitor-log list. */
export async function listLegacyVisitorLogs(
  prisma: Pick<PrismaService, 'visitor_logs' | 'security_entry_procedures'>,
  actor: SecurityActor,
  options: LegacyVisitorListOptions = {},
) {
  const procedure = await latestVisitorProcedure(prisma, actor);
  const where: Prisma.visitor_logsWhereInput = {
    tenant_id: actor.tenantId,
    organization_id: actor.schoolId,
  };
  if (options.currentOnly) where.status = 'checked_in';
  const search = options.search?.trim();
  if (search) where.visitor_name = { contains: search, mode: 'insensitive' };
  const take = Math.min(
    Math.max(Math.trunc(options.limit ?? 50), 1),
    LEGACY_VISITOR_LIST_MAX,
  );
  const rows = (await prisma.visitor_logs.findMany({
    where,
    select: legacyVisitorSelect(procedure),
    orderBy: [{ check_in_time: 'desc' }, { id: 'desc' }],
    take,
  })) as LegacyVisitorLogRow[];
  return rows.map((row) => projectLegacyVisitorLog(row, procedure));
}

/**
 * FR-015 / FR-014: the legacy writer cannot keep append-only history (check-out
 * rewrites the row, corrections have no event table, no school scope), so it is
 * retired deny-by-default. `/security-ops/visitor-entries` is the only writer.
 */
export function legacyVisitorWriteRetired(): DomainException {
  return new DomainException(
    ErrorCode.SECURITY_VISITOR_LEGACY_WRITE_RETIRED,
    'The legacy visitor log is read-only; record visitors through /security-ops/visitor-entries',
  );
}
