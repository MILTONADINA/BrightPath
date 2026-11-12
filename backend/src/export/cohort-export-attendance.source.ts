import { Inject, Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { attendanceRegisterLabel } from './cohort-export-issuance.helper';
import {
  CohortTooLargeError,
  type CohortExportSource,
} from './cohort-export-ports';
import type {
  CohortSnapshotMember,
  SourceRowVersion,
} from './cohort-export-snapshot.helper';

/**
 * BPB-API-COHORT-EXPORT FR-010 (BP-BLUEPRINT-0534-R02): an attendance register export
 * over ONE committed attendance session in ONE school, as of its commit.
 *
 * - Cohort: the commit's marks; denominator is the session roster (attendance_session_marks
 *   count), recorded rows are the committed marks; both are exact and carried on every row.
 * - Source version per learner: commit id, latest correction version and effective
 *   status, so a correction during generation is a typed SOURCE_CONFLICT, never mixed bytes.
 * - Label: attendanceRegisterLabel decides COMPLETE_REGISTER; anything else (no commit,
 *   missing marks, roster changed since commit) is refused at bind and at render, so a
 *   partial or stale page can never be exported as a complete register.
 * - Suppression/redaction: comes only from the AttendanceSuppressionPolicy port. The spec
 *   and BLUEPRINT.md require "approved suppression and redaction" but name no rule, so the
 *   default binding has none and the source refuses (OPEN QUESTION O-52-GEN-3).
 *
 * Every query predicates tenant_id AND organization_id. session_date is @db.Date and is
 * written as its UTC calendar date; committed_at is @db.Timestamptz and written as ISO.
 */

export const COHORT_EXPORT_ATTENDANCE_SUPPRESSION = Symbol(
  'COHORT_EXPORT_ATTENDANCE_SUPPRESSION',
);
export const ATTENDANCE_MEMBER_READ_CEILING = 20_000;
export const ATTENDANCE_CORRECTION_READ_CEILING = 50_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ATTENDANCE_REGISTER_COLUMNS = [
  'admission_number',
  'session_date',
  'status',
  'register_label',
  'denominator',
  'recorded',
  'as_of',
  'policy_version_id',
] as const;
export type AttendanceRegisterColumn =
  (typeof ATTENDANCE_REGISTER_COLUMNS)[number];
/** Only these columns may be redacted; the counts and label are never hidden. */
const REDACTABLE: ReadonlySet<AttendanceRegisterColumn> = new Set([
  'admission_number',
  'status',
]);

export interface AttendanceSuppressionPolicy {
  policy_version: string;
  /** A register with fewer roster members than this is suppressed (refused). */
  min_denominator: number;
  redacted_columns: readonly AttendanceRegisterColumn[];
}

export interface AttendanceSuppressionPolicySource {
  forOrganization(
    tenantId: string,
    organizationId: string,
  ): Promise<AttendanceSuppressionPolicy | null>;
}

/** Default: no approved suppression/redaction rule exists, so every register refuses. */
export class UndecidedAttendanceSuppressionPolicy implements AttendanceSuppressionPolicySource {
  forOrganization(): Promise<AttendanceSuppressionPolicy | null> {
    return Promise.resolve(null);
  }
}

export function attendanceFilters(filters: Record<string, string>): string {
  let sessionId: string | null = null;
  for (const [key, value] of Object.entries(filters)) {
    if (key === 'session_id' && UUID.test(value)) sessionId = value;
    else throw new Error(`filter ${key} is not allowed`);
  }
  if (!sessionId) throw new Error('session_id is required');
  return sessionId;
}

interface RegisterMark {
  learner_id: string;
  tenant_id: string;
  organization_id: string;
  status: string;
  source_version: string;
}

export interface AttendanceRegister {
  session_date: string;
  policy_version_id: string;
  as_of: string;
  denominator: number;
  marks: RegisterMark[];
}

@Injectable()
export class CohortExportAttendanceSource implements CohortExportSource {
  readonly purpose = 'ATTENDANCE_REGISTER' as const;
  readonly columns = ATTENDANCE_REGISTER_COLUMNS;
  readonly format = 'csv' as const;
  readonly template_id = 'attendance-register';
  readonly template_version = '1';

  constructor(
    private readonly prisma: PrismaService,
    @Inject(COHORT_EXPORT_ATTENDANCE_SUPPRESSION)
    private readonly suppression: AttendanceSuppressionPolicySource,
  ) {}

  /** Load one committed session as a complete register, or refuse. */
  async loadRegister(
    tenantId: string,
    organizationId: string,
    sessionId: string,
  ): Promise<AttendanceRegister> {
    const scope = { tenant_id: tenantId, organization_id: organizationId };
    const session = await this.prisma.attendance_sessions.findFirst({
      where: { ...scope, id: sessionId },
      select: { id: true, session_date: true, roster_version: true },
    });
    if (!session) throw new Error('attendance session not found');
    const commit = await this.prisma.attendance_commits.findFirst({
      where: { ...scope, session_id: session.id },
      select: {
        id: true,
        entry_count: true,
        base_roster_version: true,
        policy_version_id: true,
        committed_at: true,
      },
    });
    if (!commit) throw new Error('attendance session is not committed');
    const denominator = await this.prisma.attendance_session_marks.count({
      where: { ...scope, session_id: session.id },
    });
    const marks = await this.prisma.attendance_commit_marks.findMany({
      where: { ...scope, commit_id: commit.id },
      select: {
        learner_id: true,
        tenant_id: true,
        organization_id: true,
        status: true,
      },
      orderBy: { learner_id: 'asc' },
      take: ATTENDANCE_MEMBER_READ_CEILING + 1,
    });
    if (marks.length > ATTENDANCE_MEMBER_READ_CEILING)
      throw new CohortTooLargeError();
    const corrections = await this.prisma.attendance_corrections.findMany({
      where: { ...scope, commit_id: commit.id },
      select: { learner_id: true, version_no: true, status: true },
      orderBy: [{ learner_id: 'asc' }, { version_no: 'desc' }],
      take: ATTENDANCE_CORRECTION_READ_CEILING + 1,
    });
    if (corrections.length > ATTENDANCE_CORRECTION_READ_CEILING)
      throw new CohortTooLargeError();
    const latest = new Map<string, { version_no: number; status: string }>();
    for (const c of corrections) {
      if (!latest.has(c.learner_id)) latest.set(c.learner_id, c);
    }
    const label = attendanceRegisterLabel({
      page_is_partial: marks.length !== commit.entry_count,
      page_is_stale: session.roster_version !== commit.base_roster_version,
      cohort_as_of: commit.committed_at,
      denominator,
      recorded_rows: marks.length,
      source_versions_bound: true,
    });
    if (label !== 'COMPLETE_REGISTER')
      throw new Error('attendance page is partial or stale, not a register');
    return {
      session_date: session.session_date.toISOString().slice(0, 10),
      policy_version_id: commit.policy_version_id,
      as_of: commit.committed_at.toISOString(),
      denominator,
      marks: marks.map((m) => {
        const c = latest.get(m.learner_id);
        const status = c ? c.status : m.status;
        return {
          learner_id: m.learner_id,
          tenant_id: m.tenant_id,
          organization_id: m.organization_id,
          status,
          source_version: `${commit.id}:${c ? c.version_no : 0}:${status}`,
        };
      }),
    };
  }

  private async policyFor(
    tenantId: string,
    organizationId: string,
    denominator: number,
  ): Promise<AttendanceSuppressionPolicy> {
    const policy = await this.suppression.forOrganization(
      tenantId,
      organizationId,
    );
    if (!policy) throw new Error('no approved attendance suppression policy');
    if (denominator < policy.min_denominator)
      throw new Error(
        'attendance register is suppressed below the minimum cohort',
      );
    return policy;
  }

  async resolveMembers(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters: Record<string, string>,
  ): Promise<CohortSnapshotMember[]> {
    if (scope.tenantWide || scope.organizationIds.length !== 1)
      throw new Error('attendance register needs exactly one school');
    const organizationId = scope.organizationIds[0];
    const register = await this.loadRegister(
      tenantId,
      organizationId,
      attendanceFilters(filters),
    );
    await this.policyFor(tenantId, organizationId, register.denominator);
    return register.marks.map((m) => ({
      source_id: m.learner_id,
      organization_id: m.organization_id,
      source_version: m.source_version,
    }));
  }

  async readRows(
    tenantId: string,
    organizationIds: readonly string[],
    sourceIds: readonly string[],
    filters: Record<string, string>,
  ): Promise<{
    versions: SourceRowVersion[];
    rows: Record<string, unknown>[];
  }> {
    if (organizationIds.length !== 1) throw new Error('one school required');
    const organizationId = organizationIds[0];
    const register = await this.loadRegister(
      tenantId,
      organizationId,
      attendanceFilters(filters),
    );
    const policy = await this.policyFor(
      tenantId,
      organizationId,
      register.denominator,
    );
    const wanted = new Set(sourceIds);
    const marks = register.marks.filter((m) => wanted.has(m.learner_id));
    const students = await this.prisma.students.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        id: { in: marks.map((m) => m.learner_id) },
      },
      select: { id: true, admission_number: true },
      take: marks.length,
    });
    const admission = new Map(students.map((s) => [s.id, s.admission_number]));
    const redacted = new Set(
      policy.redacted_columns.filter((c) => REDACTABLE.has(c)),
    );
    return {
      versions: marks.map((m) => ({
        source_id: m.learner_id,
        tenant_id: m.tenant_id,
        organization_id: m.organization_id,
        source_version: m.source_version,
      })),
      rows: marks.map((m) => {
        const row: Record<AttendanceRegisterColumn, unknown> = {
          admission_number: admission.get(m.learner_id) ?? null,
          session_date: register.session_date,
          status: m.status,
          register_label: 'COMPLETE_REGISTER',
          denominator: register.denominator,
          recorded: register.marks.length,
          as_of: register.as_of,
          policy_version_id: register.policy_version_id,
        };
        for (const c of redacted) row[c] = null;
        return row;
      }),
    };
  }
}
