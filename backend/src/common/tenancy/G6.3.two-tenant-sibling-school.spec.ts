import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StudentsCoreService } from '../../students/students-core.service';
import { EnrollmentsQueryService } from '../../enrollments/enrollments-query.service';
import { GradesReadsService } from '../../grades/grades-reads.service';
import { AuditSearchService } from '../../audit/audit-search.service';
import { AuditService } from '../../audit/audit.service';
import { AuditAccessGrantService } from '../../audit/audit-access-grant.service';
import { studentReadScopeWhere } from '../guards/school-scoped-resource.guards';
import { resolveAttendanceClassOrganizationFromSnapshot } from '../../attendance/attendance-class-ownership.helper';
import { assertInvitationQuota } from '../../identity/identity-invitation-issue-policy.helper';
import { issueIdentityInvitation } from '../../identity/identity-invitation-issue.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from '../../finance/finance-organization-scope.helper';
import { GradeDraftService } from '../../academic-publication/grade-draft.service';
import { loadScopedAssessment } from '../../academic-publication/grade-target.helper';
import type { AcademicActor } from '../../academic-publication/academic-publication-actor.helper';
import { ACADEMIC_PUBLICATION_OPERATIONS } from '../capabilities/academic-publication.capabilities';
import { issueRoleGrant } from '../../auth/role-grants/role-grant-issue.helper';
import { ErrorCode } from '../errors/error-codes';
import { AttendanceBulkService } from '../../attendance/attendance-bulk.service';
import { InvoicesQueryService } from '../../finance/invoices-query.service';
import { findScopedPayment } from '../../finance/payments-scoped-read.helper';
import { acceptIdentityInvitation } from '../../identity/identity-invitation-accept.helper';
import {
  digestInvitationContact,
  hashInvitationToken,
} from '../../identity/identity-invitation-token.helper';
import { roleGrantInvitationPorts } from '../../auth/role-grants/role-grant-invitation.ports';
import { listFeeItems } from '../../finance-collection/fee-policy/finance-fee-item-rules.helper';
import { resetPurposeKeysForTest } from '../purpose-keys.helper';
import {
  isDutyRuleRead,
  pairWithin,
} from '../../auth/duty-conflicts/duty-reads.spec-helper';

/**
 * PREFLIGHT G6.3 (INV-TENANCY-001/002/013): two tenants, two sibling schools.
 * Prisma runs as service_role and bypasses RLS, so isolation is the `where`
 * the backend sends. The fake below APPLIES the real where to seeded rows, so
 * a dropped tenant_id or school predicate returns another scope's row.
 */

const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';
const A1 = 'school-a1';
const A2 = 'school-a2';
const B1 = 'school-b1';
const USER_A1 = 'user-a1-admin';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const OPERATORS = ['in', 'not', 'is', 'none', 'some', 'gt', 'gte', 'lt', 'lte'];

function matchValue(actual: unknown, want: unknown): boolean {
  if (want === null) return actual === null || actual === undefined;
  if (want instanceof Date) return actual instanceof Date && +actual === +want;
  if (want && typeof want === 'object') {
    const w = want as Row;
    const keys = Object.keys(w);
    if (keys.some((k) => OPERATORS.includes(k))) {
      return keys.every((k) => {
        const v = w[k];
        if (k === 'in') return (v as unknown[]).includes(actual);
        if (k === 'not') return !matchValue(actual, v);
        if (k === 'is') return matches((actual as Row) ?? {}, v as Where);
        if (k === 'none')
          return !((actual as Row[]) ?? []).some((r) => matches(r, v as Where));
        if (k === 'some')
          return ((actual as Row[]) ?? []).some((r) => matches(r, v as Where));
        if (k === 'gt') return (actual as Date) > (v as Date);
        if (k === 'gte') return (actual as Date) >= (v as Date);
        if (k === 'lt') return (actual as Date) < (v as Date);
        return (actual as Date) <= (v as Date);
      });
    }
    return matches((actual as Row) ?? {}, w);
  }
  return actual === want;
}

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'AND')
      return [want as Where | Where[]].flat().every((w) => matches(row, w));
    if (key === 'OR') return (want as Where[]).some((w) => matches(row, w));
    if (key === 'NOT')
      return ![want as Where | Where[]].flat().some((w) => matches(row, w));
    return matchValue(row[key], want);
  });
}

type Seen = {
  table: string;
  op: string;
  where: Where | undefined;
  values?: unknown[];
};

/**
 * A failed interactive transaction rolls back: every row is restored in
 * place (same object, same fields) and rows the transaction added vanish.
 */
async function rollingBack<T>(
  tables: Record<string, Row[]>,
  run: () => Promise<T>,
): Promise<T> {
  const saved = Object.entries(tables).map(([name, rows]) => ({
    name,
    rows: [...rows],
    fields: rows.map((r) => ({ ...r })),
  }));
  try {
    return await run();
  } catch (error) {
    for (const name of Object.keys(tables))
      if (!saved.some((s) => s.name === name)) tables[name].length = 0;
    for (const s of saved) {
      s.rows.forEach((row, i) => {
        for (const key of Object.keys(row)) delete row[key];
        Object.assign(row, s.fields[i]);
      });
      tables[s.name].splice(0, tables[s.name].length, ...s.rows);
    }
    throw error;
  }
}

/** A denial-fact sink for AuditSearchService; the audit row write is not under test here. */
function auditStub(): AuditService {
  return Object.assign(Object.create(AuditService.prototype), {
    logAwait: jest.fn().mockResolvedValue(undefined),
  });
}

function fakePrisma(tables: Record<string, Row[]>) {
  const seen: Seen[] = [];
  const prisma: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, table: string) => {
        if (table === '$transaction')
          return async (arg: unknown) =>
            typeof arg === 'function'
              ? rollingBack(tables, () =>
                  (arg as (tx: unknown) => Promise<unknown>)(prisma),
                )
              : arg;
        if (table === '$executeRaw')
          return async () => {
            seen.push({ table, op: 'raw', where: undefined });
            return 0;
          };
        if (table === '$queryRaw')
          return async (sql: { sql?: string; values?: unknown[] }) => {
            // Feature 82 FR-017: no duty-rule version is published here.
            if (isDutyRuleRead(sql)) return [];
            seen.push({
              table,
              op: 'raw',
              where: undefined,
              values: sql.values,
            });
            if (sql.sql?.includes('auth.users')) {
              expect(sql.sql).toMatch(/email_confirmed_at\s+IS\s+NOT\s+NULL/i);
              return (tables.profiles ?? [])
                .filter((p) => sql.values?.includes(p.id))
                .map((p) => ({ email: p.email }));
            }
            if (sql.sql?.includes('AS net_allocated')) {
              return (tables.invoices ?? [])
                .filter((row) => sql.values?.includes(row.id))
                .map((row) => ({
                  obligation_id: row.id,
                  net_allocated: '0.00',
                }));
            }
            // The finance relation-integrity preflight: no poisoned relation.
            return [
              {
                poisoned_invoice_relation: false,
                poisoned_payment_relation: false,
              },
            ];
          };
        const rows = (tables[table] ??= []);
        const rec =
          (op: string, fn: (a?: { where?: Where }) => unknown) =>
          async (a?: { where?: Where }) => {
            seen.push({ table, op, where: a?.where });
            return fn(a);
          };
        const pick = (a?: { where?: Where }) =>
          rows.filter((r) => matches(r, a?.where));
        return {
          findFirst: rec('findFirst', (a) => pick(a)[0] ?? null),
          findUnique: rec('findUnique', (a) => pick(a)[0] ?? null),
          findMany: rec('findMany', (a) =>
            pick(a).slice(0, (a as { take?: number })?.take),
          ),
          count: rec('count', (a) => pick(a).length),
          create: rec('create', (a) => {
            const data = (a as { data?: Row })?.data ?? {};
            const row = { id: `${table}-${rows.length + 1}`, ...data };
            rows.push(row);
            return row;
          }),
          updateMany: rec('updateMany', (a) => {
            const hit = pick(a);
            const data = (a as { data?: Row })?.data ?? {};
            hit.forEach((r) => Object.assign(r, data));
            return { count: hit.length };
          }),
          createMany: rec('createMany', (a) => {
            const data = (a as { data?: Row | Row[] })?.data ?? [];
            const list = [data].flat();
            list.forEach((d) =>
              rows.push({ id: `${table}-${rows.length + 1}`, ...d }),
            );
            return { count: list.length };
          }),
          // Create-only upsert: every seeded entry table starts empty.
          upsert: rec('upsert', (a) => {
            const data = (a as { create?: Row })?.create ?? {};
            const row = { id: `${table}-${rows.length + 1}`, ...data };
            rows.push(row);
            return row;
          }),
        };
      },
    },
  );
  return { prisma: prisma as never, seen };
}

const roleRow = (
  user_id: string,
  tenant_id: string,
  role: string,
  org: string | null,
) => ({
  user_id,
  tenant_id,
  role,
  organization_id: org,
});

describe('G6.3 two tenants and two sibling schools (INV-TENANCY-001/002/013)', () => {
  describe('learners: GET /students/:id', () => {
    const students = [
      {
        id: 's-a1',
        tenant_id: TENANT_A,
        organization_id: A1,
        deleted_at: null,
      },
      {
        id: 's-a2',
        tenant_id: TENANT_A,
        organization_id: A2,
        deleted_at: null,
      },
      {
        id: 's-b1',
        tenant_id: TENANT_B,
        organization_id: B1,
        deleted_at: null,
      },
    ];
    const scopeA1 = studentReadScopeWhere({
      organizationScope: { tenantWide: false, organizationIds: [A1] },
      authorizedRoles: ['school_admin'],
    });
    const svc = () => {
      const f = fakePrisma({
        students: students.map((s) => ({ ...s })),
        profiles: [{ id: USER_A1, tenant_id: TENANT_A }],
      });
      return { service: new StudentsCoreService(f.prisma), ...f };
    };

    it('G6.3 learners: a school-A1 principal reads an A1 learner (control)', async () => {
      const { service } = svc();
      await expect(
        service.findOne('s-a1', USER_A1, scopeA1, TENANT_A),
      ).resolves.toMatchObject({ id: 's-a1' });
    });

    it('G6.3 learners: a sibling-school A2 learner id answers not-found, not forbidden (INV-TENANCY-013)', async () => {
      const { service } = svc();
      await expect(
        service.findOne('s-a2', USER_A1, scopeA1, TENANT_A),
      ).rejects.toMatchObject({ message: 'Student not found' });
    });

    it('G6.3 learners: a tenant-B learner id answers the same not-found and carries tenant_id plus the school predicate', async () => {
      const { service, seen } = svc();
      await expect(
        service.findOne('s-b1', USER_A1, scopeA1, TENANT_A),
      ).rejects.toMatchObject({ message: 'Student not found' });
      const where = seen.find((s) => s.table === 'students')?.where;
      expect(where).toMatchObject({
        tenant_id: TENANT_A,
        organization_id: { in: [A1] },
      });
    });

    it('G6.3 learners: a request tenant that differs from the profile tenant is refused before any student read', async () => {
      const { service, seen } = svc();
      await expect(
        service.findOne('s-b1', USER_A1, scopeA1, TENANT_B),
      ).rejects.toMatchObject({ message: 'User tenant not found' });
      expect(seen.some((s) => s.table === 'students')).toBe(false);
    });
  });

  describe('enrolment: GET /enrollments/:id', () => {
    const enrollments = [
      {
        id: 'e-a1',
        tenant_id: TENANT_A,
        deleted_at: null,
        students: {
          tenant_id: TENANT_A,
          deleted_at: null,
          organization_id: A1,
        },
      },
      {
        id: 'e-a2',
        tenant_id: TENANT_A,
        deleted_at: null,
        students: {
          tenant_id: TENANT_A,
          deleted_at: null,
          organization_id: A2,
        },
      },
      {
        id: 'e-b1',
        tenant_id: TENANT_B,
        deleted_at: null,
        students: {
          tenant_id: TENANT_B,
          deleted_at: null,
          organization_id: B1,
        },
      },
    ];
    const scopeA1 = studentReadScopeWhere({
      organizationScope: { tenantWide: false, organizationIds: [A1] },
      authorizedRoles: ['school_admin'],
    });
    const run = (id: string) => {
      const f = fakePrisma({
        student_enrollments: enrollments.map((e) => ({ ...e })),
      });
      return {
        ...f,
        result: new EnrollmentsQueryService(f.prisma).findOne(
          TENANT_A,
          scopeA1,
          id,
        ),
      };
    };

    it('G6.3 enrolment: A1 reads its own enrolment (control)', async () => {
      await expect(run('e-a1').result).resolves.toMatchObject({ id: 'e-a1' });
    });

    it('G6.3 enrolment: sibling A2 and tenant-B enrolment ids both answer 404 (INV-TENANCY-013)', async () => {
      await expect(run('e-a2').result).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(run('e-b1').result).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('G6.3 enrolment: the where carries tenant_id and the student school relation predicate', async () => {
      const r = run('e-a2');
      await r.result.catch(() => undefined);
      expect(r.seen[0].where).toMatchObject({
        tenant_id: TENANT_A,
        students: {
          is: { tenant_id: TENANT_A, organization_id: { in: [A1] } },
        },
      });
    });
  });

  describe('grades: GET /grades list', () => {
    const grades = [
      {
        id: 'g-a1',
        tenant_id: TENANT_A,
        organization_id: A1,
        deleted_at: null,
        students: { deleted_at: null },
      },
      {
        id: 'g-a2',
        tenant_id: TENANT_A,
        organization_id: A2,
        deleted_at: null,
        students: { deleted_at: null },
      },
      {
        id: 'g-b1',
        tenant_id: TENANT_B,
        organization_id: B1,
        deleted_at: null,
        students: { deleted_at: null },
      },
    ];
    const run = async () => {
      const f = fakePrisma({
        grades: grades.map((g) => ({ ...g })),
        user_roles: [
          roleRow(USER_A1, TENANT_A, 'school_admin', A1),
          roleRow(USER_A1, TENANT_B, 'school_admin', B1),
        ],
      });
      const out = await new GradesReadsService(f.prisma).findAll(
        TENANT_A,
        {},
        { userId: USER_A1, roles: ['school_admin'] },
      );
      return { ...f, out };
    };

    it('G6.3 grades: an A1 school admin lists only A1 grades, never A2 or tenant-B rows', async () => {
      const { out } = await run();
      expect(out.data.map((g: { id: string }) => g.id)).toEqual(['g-a1']);
      expect(out.meta.total).toBe(1);
    });

    it('G6.3 grades: the list where carries tenant_id and the school-leaf predicate', async () => {
      const { seen } = await run();
      const where = seen.find(
        (s) => s.table === 'grades' && s.op === 'findMany',
      )?.where;
      expect(where).toMatchObject({ tenant_id: TENANT_A });
      expect(JSON.stringify(where)).toContain(
        `"organization_id":{"in":["${A1}"]}`,
      );
    });
  });

  describe('attendance: POST /attendance/bulk class authority', () => {
    const classes = [
      {
        id: 'c-a1',
        tenant_id: TENANT_A,
        organization_id: A1,
        class_teacher_id: null,
      },
      {
        id: 'c-a2',
        tenant_id: TENANT_A,
        organization_id: A2,
        class_teacher_id: null,
      },
      {
        id: 'c-b1',
        tenant_id: TENANT_B,
        organization_id: B1,
        class_teacher_id: null,
      },
    ];
    const rows = [{ role: 'school_admin', organization_id: A1 }];
    const resolve = (classId: string) => {
      const f = fakePrisma({ classes: classes.map((c) => ({ ...c })) });
      return {
        ...f,
        result: resolveAttendanceClassOrganizationFromSnapshot(
          f.prisma,
          USER_A1,
          classId,
          TENANT_A,
          rows,
        ),
      };
    };

    it('G6.3 attendance: an A1 admin marks an A1 class (control)', async () => {
      await expect(resolve('c-a1').result).resolves.toBe(A1);
    });

    it('G6.3 attendance: a sibling A2 class is refused by school scope', async () => {
      await expect(resolve('c-a2').result).rejects.toThrow(
        'No role row authorizes attendance in this school',
      );
    });

    it('G6.3 attendance: a tenant-B class is unresolved (tenant_id in the class lookup) with no school confirmation', async () => {
      const r = resolve('c-b1');
      await expect(r.result).rejects.toThrow(
        'Attendance class scope cannot be resolved',
      );
      expect(r.seen[0].where).toMatchObject({
        id: 'c-b1',
        tenant_id: TENANT_A,
      });
    });
  });

  describe('invitations: POST /identity/invitations', () => {
    const ENV = {
      BFF_INVITATION_EXPIRY_SECONDS: '259200',
      BFF_SETUP_LINK_SECONDS: '259200',
      BFF_CEREMONY_ISSUE_LIMIT: '3',
      BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
      BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
      BFF_VERIFICATION_LIMIT: '3',
      BFF_VERIFICATION_WINDOW_SECONDS: '900',
    };
    const saved = { ...process.env };
    beforeEach(() => Object.assign(process.env, ENV));
    afterEach(() => {
      process.env = { ...saved };
    });

    it('G6.3 invitations: an A1-scoped inviter naming sibling school A2 is refused before any read or write', async () => {
      const f = fakePrisma({});
      await expect(
        issueIdentityInvitation(
          { prisma: f.prisma, ports: {} as never },
          {
            tenantId: TENANT_A,
            actorUserId: USER_A1,
            scope: { tenantWide: false, organizationIds: [A1] },
            now: new Date('2026-11-26T00:00:00Z'),
          },
          {
            intent_id: 'intent-1',
            organization_id: A2,
            contact_email: 'invitee@example.org',
            capability_ceiling_ref: 'ceiling:teacher',
          } as never,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(f.seen).toEqual([]);
    });

    it('G6.3 invitations: the quota counts carry tenant_id, so tenant-B invitations never consume tenant A budget', async () => {
      const invites = Array.from({ length: 150 }, (_v, i) => ({
        id: `i-${i}`,
        tenant_id: TENANT_B,
        organization_id: A1,
        state: 'pending',
        issued_by: USER_A1,
        created_at: new Date('2026-11-25T00:00:00Z'),
        expires_at: new Date('2026-12-30T00:00:00Z'),
      }));
      const f = fakePrisma({ identity_invitations: invites });
      await expect(
        assertInvitationQuota(f.prisma, {
          tenantId: TENANT_A,
          inviterId: USER_A1,
          organizationId: A1,
          now: new Date('2026-11-26T00:00:00Z'),
        }),
      ).resolves.toBeUndefined();
      expect(f.seen.every((s) => (s.where as Row).tenant_id === TENANT_A)).toBe(
        true,
      );
    });
  });

  describe('grants: audit exceptional grants approve/revoke', () => {
    const grant = () => ({
      id: 'grant-b',
      tenant_id: TENANT_B,
      requester_id: 'r',
      grantee_id: 'g',
      revoked_at: null,
      approved_at: null,
      purpose: 'p',
      expires_at: new Date('2099-01-01T00:00:00Z'),
    });

    it('G6.3 grants: revoking a tenant-B grant while acting in tenant A answers not-found and leaves the grant untouched', async () => {
      const row = grant();
      const f = fakePrisma({ audit_exceptional_grants: [row] });
      await expect(
        new AuditAccessGrantService(f.prisma).revoke(
          { userId: 'op' } as never,
          'grant-b',
          TENANT_A,
        ),
      ).rejects.toMatchObject({ message: 'Grant not found' });
      expect(row.revoked_at).toBeNull();
      expect(f.seen[0].where).toMatchObject({
        id: 'grant-b',
        tenant_id: TENANT_A,
      });
    });
  });

  describe('finance: invoice and payment reads', () => {
    const studentOf = (tenant: string, org: string) => ({
      tenant_id: tenant,
      organization_id: org,
      profile_id: null,
      organizations: { tenant_id: tenant },
    });
    const invoice = (id: string, tenant: string, org: string) => ({
      id,
      tenant_id: tenant,
      deleted_at: null,
      organization_id: null,
      term_id: null,
      students: studentOf(tenant, org),
      academic_years: { tenant_id: tenant },
      invoiceItems: [],
      payments: [],
    });
    const scopeA1 = { tenantWide: false, organizationIds: [A1] };
    const visible = (rows: Row[], where: Where) =>
      rows.filter((r) => matches(r, where)).map((r) => r.id);

    it('G6.3 finance invoices: A1 sees its own invoice but not sibling A2 or tenant-B invoices', () => {
      const rows = [
        invoice('inv-a1', TENANT_A, A1),
        invoice('inv-a2', TENANT_A, A2),
        invoice('inv-b1', TENANT_B, B1),
      ];
      const where = invoiceOrganizationWhere(scopeA1, TENANT_A) as Where;
      expect(visible(rows, where)).toEqual(['inv-a1']);
    });

    it('G6.3 finance payments: A1 sees its own payment but not sibling A2 or tenant-B payments', () => {
      const pay = (id: string, tenant: string, org: string) => ({
        id,
        tenant_id: tenant,
        organization_id: null,
        guardian_id: null,
        invoice_id: null,
        students: studentOf(tenant, org),
      });
      const rows = [
        pay('p-a1', TENANT_A, A1),
        pay('p-a2', TENANT_A, A2),
        pay('p-b1', TENANT_B, B1),
      ];
      const where = paymentOrganizationWhere(scopeA1, TENANT_A) as Where;
      expect(visible(rows, where)).toEqual(['p-a1']);
    });
  });

  describe('grade upsert: PUT /academic-publication/grades/drafts/:assessmentId/:learnerId', () => {
    const definition = (id: string, tenant: string, org: string) => ({
      id,
      tenant_id: tenant,
      organization_id: org,
      cohort_id: `cohort-${id}`,
      subject_id: `subject-${id}`,
    });
    const version = (id: string, tenant: string, org: string) => ({
      definition_id: id,
      tenant_id: tenant,
      organization_id: org,
      max_score: '100',
      version: 1,
    });
    const tables = () => ({
      assessment_definitions: [
        definition('ad-a1', TENANT_A, A1),
        definition('ad-a2', TENANT_A, A2),
        definition('ad-b1', TENANT_B, B1),
      ],
      assessment_definition_versions: [
        version('ad-a1', TENANT_A, A1),
        version('ad-a2', TENANT_A, A2),
        version('ad-b1', TENANT_B, B1),
      ],
      // Legacy gradable rows with the same ids: the fallback read must not
      // admit them across scope either.
      assessments: [
        {
          id: 'ad-a2',
          tenant_id: TENANT_A,
          organization_id: A2,
          deleted_at: null,
          class_section_id: 'c-a2',
          subject_id: 's',
          max_marks_exact: '100',
        },
        {
          id: 'ad-b1',
          tenant_id: TENANT_B,
          organization_id: B1,
          deleted_at: null,
          class_section_id: 'c-b1',
          subject_id: 's',
          max_marks_exact: '100',
        },
      ],
    });
    const actorA1: AcademicActor = {
      actorId: USER_A1,
      tenantId: TENANT_A,
      organizationId: A1,
      roles: ['teacher'],
      operation: ACADEMIC_PUBLICATION_OPERATIONS.GRADE_DRAFT_SAVE,
    };
    const draft = {
      intent_id: 'intent-grade-1',
      value: '50',
      drafted_max_value: '100',
    } as never;

    it('G6.3 grade upsert: the A1 teacher resolves its own A1 assessment as the gradable target (control)', async () => {
      const f = fakePrisma(tables());
      await expect(
        loadScopedAssessment(f.prisma, actorA1, 'ad-a1'),
      ).resolves.toMatchObject({ id: 'ad-a1', definitionVersion: 1 });
    });

    it('G6.3 grade upsert: a sibling A2 or tenant-B assessment id answers GRADE assessment not-found before any write', async () => {
      for (const id of ['ad-a2', 'ad-b1']) {
        const f = fakePrisma(tables());
        await expect(
          new GradeDraftService(f.prisma).saveDraft(
            actorA1,
            id,
            'learner-1',
            draft,
          ),
        ).rejects.toMatchObject({ code: ErrorCode.GRADE_ASSESSMENT_NOT_FOUND });
        expect(f.seen.every((s) => s.op === 'findFirst')).toBe(true);
        expect(JSON.stringify(f.seen)).not.toContain('grade_versions');
      }
    });

    it('G6.3 grade upsert: every target read carries tenant_id and the leaf-school predicate', async () => {
      const f = fakePrisma(tables());
      await new GradeDraftService(f.prisma)
        .saveDraft(actorA1, 'ad-b1', 'learner-1', draft)
        .catch(() => undefined);
      expect(f.seen.map((s) => s.table)).toEqual([
        'assessment_definitions',
        'assessments',
      ]);
      for (const s of f.seen)
        expect(s.where).toMatchObject({
          id: 'ad-b1',
          tenant_id: TENANT_A,
          organization_id: A1,
        });
    });
  });

  describe('grant issue: POST /access/role-grants', () => {
    const NOW = new Date('2026-11-28T12:00:00Z');
    const TEACHER_A = 'user-teacher-a';
    const PERSON_B = 'user-person-b';
    const adminGrant = (tenant: string, org: string) => ({
      id: `admin-${tenant}-${org}`,
      tenant_id: tenant,
      organization_id: org,
      scope_kind: 'SCHOOL',
      principal_id: USER_A1,
      role: 'school_administrator',
      status: 'ACTIVE',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
    });
    const tables = (revoked = false) => ({
      access_grants: [adminGrant(TENANT_A, A1), adminGrant(TENANT_B, B1)],
      access_grant_revocations: revoked
        ? [{ tenant_id: TENANT_A, grant_id: `admin-${TENANT_A}-${A1}` }]
        : [],
      access_grant_events: [],
      audit_logs: [],
      organizations: [
        { id: A1, tenant_id: TENANT_A, type: 'school', is_active: true },
        { id: A2, tenant_id: TENANT_A, type: 'school', is_active: true },
        { id: B1, tenant_id: TENANT_B, type: 'school', is_active: true },
      ],
      profiles: [
        { id: TEACHER_A, tenant_id: TENANT_A },
        { id: PERSON_B, tenant_id: TENANT_B },
      ],
    });
    const actor = {
      tenantId: TENANT_A,
      principalId: USER_A1,
      impersonated: false,
    };
    const issue = (
      f: ReturnType<typeof fakePrisma>,
      dto: Record<string, unknown>,
    ) =>
      issueRoleGrant(
        f.prisma,
        actor,
        {
          intent_id: 'intent-grant-1',
          principal_id: TEACHER_A,
          role: 'teacher',
          organization_id: A1,
          ...dto,
        } as never,
        NOW,
      );
    const writes = (f: ReturnType<typeof fakePrisma>) =>
      f.seen.filter((s) => s.op === 'create');

    it('G6.3 grant issue: an A1 school administrator grants a tenant-A teacher at A1 (control)', async () => {
      const f = fakePrisma(tables());
      await expect(issue(f, {})).resolves.toMatchObject({
        tenant_id: TENANT_A,
        organization_id: A1,
        principal_id: TEACHER_A,
        state: 'ACTIVE',
      });
      expect(writes(f).map((s) => s.table)).toEqual([
        'access_grants',
        'access_grant_events',
        'audit_logs',
      ]);
    });

    it("G6.3 grant issue (feature 82 FR-019): tenant A's recorded duty pair refuses the grant with no write, tenant B's does not", async () => {
      const pair = {
        ...pairWithin('teacher'),
        organization_id: null,
      };
      const own = fakePrisma({
        ...tables(),
        access_duty_conflicts: [{ ...pair, tenant_id: TENANT_A }],
      });
      await expect(issue(own, {})).rejects.toMatchObject({
        code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      });
      expect(writes(own)).toEqual([]);
      const foreign = fakePrisma({
        ...tables(),
        access_duty_conflicts: [{ ...pair, tenant_id: TENANT_B }],
      });
      await expect(issue(foreign, {})).resolves.toMatchObject({
        tenant_id: TENANT_A,
      });
    });

    it('G6.3 grant issue: the A1 administrator cannot grant at sibling school A2 (no write)', async () => {
      const f = fakePrisma(tables());
      await expect(issue(f, { organization_id: A2 })).rejects.toMatchObject({
        code: ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      });
      expect(writes(f)).toEqual([]);
    });

    it('G6.3 grant issue: naming tenant B (even where the same principal administers B1) is refused with no write', async () => {
      const f = fakePrisma(tables());
      await expect(
        issue(f, { tenant_id: TENANT_B, organization_id: B1 }),
      ).rejects.toMatchObject({
        code: ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      });
      expect(writes(f)).toEqual([]);
      const reads = f.seen.filter((s) => s.table === 'access_grants');
      expect(reads.every((s) => (s.where as Row).tenant_id !== TENANT_B)).toBe(
        true,
      );
    });

    it('G6.3 grant issue: a grantee from tenant B answers not-found and nothing is written', async () => {
      const f = fakePrisma(tables());
      await expect(issue(f, { principal_id: PERSON_B })).rejects.toMatchObject({
        code: ErrorCode.ACCESS_GRANT_NOT_FOUND,
      });
      expect(writes(f)).toEqual([]);
    });

    it('G6.3 grant issue: a revoked A1 administrator grant no longer authorizes issuing at A1', async () => {
      const f = fakePrisma(tables(true));
      await expect(issue(f, {})).rejects.toMatchObject({
        code: ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      });
      expect(writes(f)).toEqual([]);
    });
  });

  describe('audit search: GET /audit-logs/search', () => {
    const logs = [
      {
        id: 'l-a1',
        tenant_id: TENANT_A,
        school_id: A1,
        created_at: new Date('2026-11-01T00:00:00Z'),
      },
      {
        id: 'l-a2',
        tenant_id: TENANT_A,
        school_id: A2,
        created_at: new Date('2026-11-02T00:00:00Z'),
      },
      {
        id: 'l-b1',
        tenant_id: TENANT_B,
        school_id: B1,
        created_at: new Date('2026-11-03T00:00:00Z'),
      },
    ];
    const schools = [
      { id: A1, tenant_id: TENANT_A, organization_id: 'org-a1' },
      { id: A2, tenant_id: TENANT_A, organization_id: 'org-a2' },
    ];
    const caller = {
      tenantId: TENANT_A,
      operator: false,
      organizationIds: ['org-a1'],
    } as never;

    it('G6.3 audit search: an A1 school admin sees only A1 rows and the where carries tenant_id and school_id', async () => {
      const f = fakePrisma({
        audit_logs: logs.map((l) => ({ ...l })),
        schools: schools.map((s) => ({ ...s })),
      });
      const page = await new AuditSearchService(f.prisma, auditStub()).search(
        caller,
        {} as never,
      );
      expect(JSON.stringify(page)).toContain('l-a1');
      expect(JSON.stringify(page)).not.toMatch(/l-a2|l-b1/);
      const where = f.seen.find((s) => s.table === 'audit_logs')?.where;
      expect(where).toMatchObject({ tenant_id: TENANT_A, school_id: A1 });
    });

    it('G6.3 audit search: naming sibling school A2 is refused 403 without echoing the id', async () => {
      const f = fakePrisma({
        audit_logs: logs.map((l) => ({ ...l })),
        schools: schools.map((s) => ({ ...s })),
      });
      const err = await new AuditSearchService(f.prisma, auditStub())
        .search(caller, { school_id: A2 } as never)
        .catch((e: Error) => e);
      expect(err).toBeInstanceOf(ForbiddenException);
      expect((err as Error).message).not.toContain(A2);
      expect(f.seen.some((s) => s.table === 'audit_logs')).toBe(false);
    });
  });
  describe('attendance bulk write: POST /attendance/entries/bulk (AttendanceBulkService.bulkUpsertEntries)', () => {
    const TEACHER = 'user-teacher-a1';
    const DAY = new Date('2026-11-20T00:00:00Z');
    const record = (id: string, tenant: string, org: string, cls: string) => ({
      id,
      tenant_id: tenant,
      organization_id: org,
      class_id: cls,
      date: DAY,
      status: 'draft',
      updated_at: new Date('2026-11-20T08:00:00Z'),
    });
    const teacherGrant = (tenant: string, org: string) => ({
      id: `teach-${tenant}-${org}`,
      tenant_id: tenant,
      organization_id: org,
      scope_kind: 'SCHOOL',
      principal_id: TEACHER,
      role: 'teacher',
      status: 'ACTIVE',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
    });
    const tables = () => ({
      // The same principal teaches at A1 (tenant A) and at B1 (tenant B).
      access_grants: [teacherGrant(TENANT_A, A1), teacherGrant(TENANT_B, B1)],
      access_grant_revocations: [],
      organizations: [
        { id: A1, tenant_id: TENANT_A, type: 'school', is_active: true },
        { id: A2, tenant_id: TENANT_A, type: 'school', is_active: true },
        { id: B1, tenant_id: TENANT_B, type: 'school', is_active: true },
      ],
      user_roles: [
        roleRow(TEACHER, TENANT_A, 'teacher', A1),
        roleRow(TEACHER, TENANT_A, 'teacher', A2),
        roleRow(TEACHER, TENANT_B, 'teacher', B1),
      ],
      staff: [
        {
          id: 'staff-a',
          tenant_id: TENANT_A,
          organization_id: A1,
          user_id: TEACHER,
          deleted_at: null,
        },
        {
          id: 'staff-b',
          tenant_id: TENANT_B,
          organization_id: B1,
          user_id: TEACHER,
          deleted_at: null,
        },
      ],
      classes: [
        {
          id: 'c-a1',
          tenant_id: TENANT_A,
          organization_id: A1,
          class_teacher_id: 'staff-a',
        },
        {
          id: 'c-a2',
          tenant_id: TENANT_A,
          organization_id: A2,
          class_teacher_id: 'staff-a',
        },
        {
          id: 'c-b1',
          tenant_id: TENANT_B,
          organization_id: B1,
          class_teacher_id: 'staff-b',
        },
      ],
      attendance_records: [
        record('r-a1', TENANT_A, A1, 'c-a1'),
        record('r-a2', TENANT_A, A2, 'c-a2'),
        record('r-b1', TENANT_B, B1, 'c-b1'),
      ],
      students: [
        { id: 'st-a1', tenant_id: TENANT_A, deleted_at: null },
        { id: 'st-a2', tenant_id: TENANT_A, deleted_at: null },
        { id: 'st-b1', tenant_id: TENANT_B, deleted_at: null },
      ],
      student_enrollments: ['st-a1', 'st-a2'].map((student_id, i) => ({
        student_id,
        tenant_id: TENANT_A,
        class_sections: {
          class_id: i === 0 ? 'c-a1' : 'c-a2',
          tenant_id: TENANT_A,
        },
        enrollment_date: new Date('2026-01-10T00:00:00Z'),
        completion_date: null,
        deleted_at: null,
      })),
      attendance_entries: [] as Row[],
    });
    const entry = (recordId: string, studentId: string) =>
      ({
        attendance_record_id: recordId,
        student_id: studentId,
        status: 'present',
      }) as never;
    const write = (t: ReturnType<typeof tables>, entries: never[]) => {
      const f = fakePrisma(t);
      return {
        ...f,
        result: new AttendanceBulkService(f.prisma).bulkUpsertEntries(
          entries,
          TENANT_A,
          TEACHER,
          ['teacher'],
        ),
      };
    };
    const entryWrites = (f: { seen: Seen[] }) =>
      f.seen.filter(
        (s) => s.table === 'attendance_entries' && s.op !== 'findMany',
      );

    it('G6.3 attendance bulk write: the A1 class teacher writes an A1 entry stamped tenant A, school A1 (control)', async () => {
      const t = tables();
      const r = write(t, [entry('r-a1', 'st-a1')]);
      await expect(r.result).resolves.toHaveLength(1);
      expect(t.attendance_entries).toEqual([
        expect.objectContaining({
          attendance_record_id: 'r-a1',
          student_id: 'st-a1',
          tenant_id: TENANT_A,
          organization_id: A1,
        }),
      ]);
    });

    it('G6.3 attendance bulk write: a tenant-B register or learner id is refused AUTH_TENANT_MISMATCH before any entry write', async () => {
      expect(tables().attendance_records[2]).toMatchObject({
        id: 'r-b1',
        tenant_id: TENANT_B,
      });
      for (const bad of [entry('r-b1', 'st-a1'), entry('r-a1', 'st-b1')]) {
        const t = tables();
        const r = write(t, [entry('r-a1', 'st-a1'), bad]);
        await expect(r.result).rejects.toMatchObject({
          code: ErrorCode.AUTH_TENANT_MISMATCH,
        });
        expect(entryWrites(r)).toEqual([]);
        expect(t.attendance_entries).toEqual([]);
      }
    });

    it('G6.3 attendance bulk write: a sibling-school A2 register is refused by school scope (no capture grant at A2) and nothing is written', async () => {
      const t = tables();
      const r = write(t, [entry('r-a1', 'st-a1'), entry('r-a2', 'st-a2')]);
      await expect(r.result).rejects.toThrow(
        'No role row authorizes attendance in this school',
      );
      expect(entryWrites(r)).toEqual([]);
      expect(t.attendance_entries).toEqual([]);
    });
  });

  describe('finance service reads: GET /invoices/:id and GET /payments/:id', () => {
    const scopeA1 = { tenantWide: false, organizationIds: [A1] };
    const studentOf = (tenant: string, org: string) => ({
      tenant_id: tenant,
      organization_id: org,
      profile_id: null,
      organizations: { tenant_id: tenant },
    });
    const invoice = (id: string, tenant: string, org: string) => ({
      id,
      tenant_id: tenant,
      student_id: `st-${id}`,
      deleted_at: null,
      organization_id: null,
      term_id: null,
      students: studentOf(tenant, org),
      academic_years: { tenant_id: tenant },
      invoiceItems: [],
      payments: [],
    });
    const payment = (id: string, tenant: string, org: string) => ({
      id,
      tenant_id: tenant,
      deleted_at: null,
      organization_id: null,
      guardian_id: null,
      invoice_id: null,
      students: studentOf(tenant, org),
    });
    const tables = () => ({
      profiles: [{ id: USER_A1, tenant_id: TENANT_A }],
      invoices: [
        invoice('inv-a1', TENANT_A, A1),
        invoice('inv-a2', TENANT_A, A2),
        invoice('inv-b1', TENANT_B, B1),
      ],
      payments: [
        payment('pay-a1', TENANT_A, A1),
        payment('pay-a2', TENANT_A, A2),
        payment('pay-b1', TENANT_B, B1),
      ],
    });
    const invoiceRead = (id: string) => {
      const f = fakePrisma(tables());
      return {
        ...f,
        result: new InvoicesQueryService(f.prisma).findOne(
          USER_A1,
          id,
          scopeA1,
        ),
      };
    };
    const paymentRead = (id: string) => {
      const f = fakePrisma(tables());
      return {
        ...f,
        result: findScopedPayment(f.prisma, USER_A1, id, scopeA1),
      };
    };

    it('G6.3 finance invoice read: the service returns the A1 invoice and indistinguishable not-found for sibling A2, tenant-B and absent ids', async () => {
      await expect(invoiceRead('inv-a1').result).resolves.toMatchObject({
        id: 'inv-a1',
      });
      for (const id of ['inv-a2', 'inv-b1', 'inv-absent']) {
        await expect(invoiceRead(id).result).rejects.toMatchObject({
          status: 404,
          message: 'Invoice not found',
        });
      }
    });

    it('G6.3 finance payment read: the service returns the A1 payment and indistinguishable not-found for sibling A2, tenant-B and absent ids', async () => {
      await expect(paymentRead('pay-a1').result).resolves.toMatchObject({
        id: 'pay-a1',
      });
      for (const id of ['pay-a2', 'pay-b1', 'pay-absent']) {
        await expect(paymentRead(id).result).rejects.toMatchObject({
          status: 404,
          message: 'Payment not found',
        });
      }
    });

    it('G6.3 finance service reads: the raw-SQL cohort snapshot is bound to tenant A and school A1 only', async () => {
      expect(scopeA1.organizationIds).toEqual([A1]);
      // Create each promise only when its rejection handler is attached;
      // eagerly starting both reads left the payment rejection unhandled.
      for (const kind of ['invoice', 'payment']) {
        const r =
          kind === 'invoice' ? invoiceRead('inv-b1') : paymentRead('pay-b1');
        await expect(r.result).rejects.toMatchObject({
          status: 404,
          message:
            kind === 'invoice' ? 'Invoice not found' : 'Payment not found',
        });
        const raw = r.seen.filter((s) => s.table === '$queryRaw');
        expect(raw).toHaveLength(1);
        expect(raw[0].values).toEqual(expect.arrayContaining([TENANT_A, A1]));
        expect(raw[0].values).not.toEqual(expect.arrayContaining([TENANT_B]));
        expect(raw[0].values).not.toEqual(expect.arrayContaining([A2]));
      }
    });
  });

  describe('grant accept: POST /identity/invitations/accept (acceptIdentityInvitation + role-grant ports)', () => {
    const NOW = new Date('2026-11-28T12:00:00Z');
    const TEACHER_A = 'user-teacher-a';
    const EMAIL = 'teacher-a@example.org';
    const adminGrant = (tenant: string, org: string) => ({
      id: `admin-${tenant}-${org}`,
      tenant_id: tenant,
      organization_id: org,
      scope_kind: 'SCHOOL',
      principal_id: USER_A1,
      role: 'school_administrator',
      status: 'ACTIVE',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
    });
    const invite = (id: string, token: string, org: string) => ({
      id,
      token_hash: hashInvitationToken(token),
      tenant_id: TENANT_A,
      organization_id: org,
      state: 'pending',
      expires_at: new Date('2026-12-28T00:00:00Z'),
      issued_by: USER_A1,
      intended_contact_digest: digestInvitationContact(EMAIL),
      capability_ceiling_ref: 'ceiling:teacher',
      purpose: 'staff',
      relationship_id: null,
      consumed_by_subject: null,
      version: 1,
    });
    const tables = (profileTenant: string | null = TENANT_A) => ({
      identity_invitations: [
        invite('invite-a1', 'tok-a1', A1),
        invite('invite-a2', 'tok-a2', A2),
      ],
      tenants: [
        { id: TENANT_A, status: 'active', is_active: true },
        { id: TENANT_B, status: 'active', is_active: true },
      ],
      tenant_restrictions: [],
      entitlement_suspensions: [],
      tenant_cancellations: [],
      // The inviter administers A1 in tenant A and B1 in tenant B, never A2.
      access_grants: [adminGrant(TENANT_A, A1), adminGrant(TENANT_B, B1)],
      access_grant_revocations: [],
      access_grant_events: [],
      audit_logs: [],
      organizations: [
        { id: A1, tenant_id: TENANT_A, type: 'school', is_active: true },
        { id: A2, tenant_id: TENANT_A, type: 'school', is_active: true },
        { id: B1, tenant_id: TENANT_B, type: 'school', is_active: true },
      ],
      profiles: [{ id: TEACHER_A, tenant_id: profileTenant, email: EMAIL }],
      public_users: [{ id: TEACHER_A, tenant_id: TENANT_A }],
    });
    const session = (tenantId: string | null) => ({
      subjectId: TEACHER_A,
      tenantId,
      verifiedEmail: EMAIL,
      now: NOW,
    });
    const accept = (
      t: ReturnType<typeof tables>,
      token: string,
      tenantId: string | null,
    ) => {
      const f = fakePrisma(t);
      return acceptIdentityInvitation(
        {
          prisma: f.prisma,
          ports: roleGrantInvitationPorts(f.prisma, () => NOW),
          refusalFloorMs: 0,
        },
        session(tenantId),
        { token, intent_id: `accept-${token}-${tenantId}` } as never,
      );
    };
    const refused = { code: ErrorCode.IDENTITY_INVITATION_REFUSED };
    const issuedGrants = (t: ReturnType<typeof tables>) =>
      t.access_grants.filter((g) => g.principal_id === TEACHER_A);
    const saved = process.env.ENCRYPTION_KEY;
    beforeAll(() => {
      process.env.ENCRYPTION_KEY = 'g63-two-tenant-axes-root-0123456789';
      resetPurposeKeysForTest();
    });
    afterAll(() => {
      process.env.ENCRYPTION_KEY = saved;
      resetPurposeKeysForTest();
    });

    it('G6.3 grant accept: the tenant-A invitee accepts the A1 invitation and gets exactly one teacher grant at tenant A, school A1 (control)', async () => {
      const t = tables();
      await expect(accept(t, 'tok-a1', TENANT_A)).resolves.toMatchObject({
        invitation_id: 'invite-a1',
      });
      expect(issuedGrants(t)).toEqual([
        expect.objectContaining({
          tenant_id: TENANT_A,
          organization_id: A1,
          role: 'teacher',
        }),
      ]);
      expect(t.identity_invitations[0].state).toBe('consumed');
    });

    it('G6.3 grant accept: the same token from a session bound to tenant B is refused; the invitation stays pending and no grant is written', async () => {
      const t = tables();
      await expect(accept(t, 'tok-a1', TENANT_B)).rejects.toMatchObject(
        refused,
      );
      expect(t.identity_invitations[0].state).toBe('pending');
      expect(issuedGrants(t)).toEqual([]);
    });

    it('G6.3 grant accept: an invitation at sibling school A2, where the inviter holds no grantor authority, is refused with no grant', async () => {
      const t = tables();
      await expect(accept(t, 'tok-a2', TENANT_A)).rejects.toMatchObject(
        refused,
      );
      expect(t.identity_invitations[1].state).toBe('pending');
      expect(issuedGrants(t)).toEqual([]);
    });

    it('G6.3 axis concurrency: a tenant-B and a tenant-A acceptance of one token race; only the tenant-A one wins and exactly one grant exists', async () => {
      const t = tables();
      const [fromB, fromA] = await Promise.allSettled([
        accept(t, 'tok-a1', TENANT_B),
        accept(t, 'tok-a1', TENANT_A),
      ]);
      expect(fromB).toMatchObject({ status: 'rejected', reason: refused });
      expect(fromA).toMatchObject({ status: 'fulfilled' });
      expect(issuedGrants(t)).toHaveLength(1);
      expect(issuedGrants(t)[0]).toMatchObject({
        tenant_id: TENANT_A,
        organization_id: A1,
      });
      expect(t.identity_invitations[0].consumed_by_subject).toBe(TEACHER_A);
    });

    it('G6.3 axis failure: a tenant-less invitee whose profile now belongs to tenant B loses the membership bind mid-transaction; consumption and grant roll back', async () => {
      const t = tables(TENANT_B);
      await expect(accept(t, 'tok-a1', null)).rejects.toMatchObject(refused);
      expect(t.identity_invitations[0]).toMatchObject({
        state: 'pending',
        version: 1,
        consumed_by_subject: null,
      });
      expect(t.profiles[0].tenant_id).toBe(TENANT_B);
      expect(issuedGrants(t)).toEqual([]);
      expect(t.access_grant_events).toEqual([]);
    });

    it('G6.3 axis recovery: after the wrong-tenant attempt and the rolled-back attempt, the rightful tenant-A invitee still accepts and lands at A1 only', async () => {
      const t = tables();
      await expect(accept(t, 'tok-a1', TENANT_B)).rejects.toMatchObject(
        refused,
      );
      await expect(accept(t, 'tok-a1', TENANT_A)).resolves.toMatchObject({
        invitation_id: 'invite-a1',
      });
      expect(issuedGrants(t)).toEqual([
        expect.objectContaining({ tenant_id: TENANT_A, organization_id: A1 }),
      ]);
      // The consuming subject learns its own outcome, never a second grant.
      await expect(accept(t, 'tok-a1', TENANT_A)).rejects.toMatchObject({
        code: ErrorCode.IDENTITY_INVITATION_ALREADY_ACCEPTED,
      });
      expect(issuedGrants(t)).toHaveLength(1);
    });
  });

  describe('axis retry: POST /access/role-grants replays only within the tenant', () => {
    const NOW = new Date('2026-11-28T12:00:00Z');
    const TEACHER_A = 'user-teacher-a';
    const PERSON_B = 'user-person-b';
    const adminGrant = (tenant: string, org: string) => ({
      id: `admin-${tenant}-${org}`,
      tenant_id: tenant,
      organization_id: org,
      scope_kind: 'SCHOOL',
      principal_id: USER_A1,
      role: 'school_administrator',
      status: 'ACTIVE',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
    });
    const tables = () => ({
      access_grants: [adminGrant(TENANT_A, A1), adminGrant(TENANT_B, B1)],
      access_grant_revocations: [],
      access_grant_events: [],
      audit_logs: [],
      organizations: [
        { id: A1, tenant_id: TENANT_A, type: 'school', is_active: true },
        { id: A2, tenant_id: TENANT_A, type: 'school', is_active: true },
        { id: B1, tenant_id: TENANT_B, type: 'school', is_active: true },
      ],
      profiles: [
        { id: TEACHER_A, tenant_id: TENANT_A },
        { id: PERSON_B, tenant_id: TENANT_B },
      ],
    });
    const issue = (
      f: ReturnType<typeof fakePrisma>,
      tenantId: string,
      dto: Record<string, unknown>,
    ) =>
      issueRoleGrant(
        f.prisma,
        { tenantId, principalId: USER_A1, impersonated: false },
        { intent_id: 'intent-shared', role: 'teacher', ...dto } as never,
        NOW,
      );

    it('G6.3 axis retry: a tenant-A retry of the same intent replays its own grant; the same intent id in tenant B issues a separate tenant-B grant', async () => {
      const t = tables();
      const f = fakePrisma(t);
      const a = { principal_id: TEACHER_A, organization_id: A1 };
      const first = await issue(f, TENANT_A, a);
      expect(first).toMatchObject({ tenant_id: TENANT_A, replayed: false });
      await expect(issue(f, TENANT_A, a)).resolves.toMatchObject({
        id: first.id,
        replayed: true,
      });
      const b = await issue(f, TENANT_B, {
        principal_id: PERSON_B,
        organization_id: B1,
      });
      expect(b).toMatchObject({
        tenant_id: TENANT_B,
        organization_id: B1,
        replayed: false,
      });
      expect(b.id).not.toBe(first.id);
      const issued = t.access_grants.filter((g) => g.role === 'teacher');
      expect(issued.map((g) => [g.tenant_id, g.organization_id])).toEqual([
        [TENANT_A, A1],
        [TENANT_B, B1],
      ]);
    });
  });

  describe('axis old client: GET /finance/fee-items cursor across tenants and sibling schools', () => {
    const fee = (n: number, tenant: string, org: string) => ({
      id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
      tenant_id: tenant,
      organization_id: org,
      item_key: 'tuition',
      version: 1,
      status: 'published',
      supersedes_id: null,
      academic_year_id: 'ay',
      term_id: null,
      cohort_grade_level_id: 'g',
      name: 'Tuition',
      category: 'tuition',
      amount: '100',
      currency: 'KES',
      due_rule: 'days_after_issue',
      due_offset: 14,
    });
    const rows = () => [
      fee(1, TENANT_A, A1),
      fee(2, TENANT_A, A1),
      fee(3, TENANT_A, A1),
      fee(4, TENANT_A, A2),
      fee(5, TENANT_B, B1),
    ];
    const page = (tenant: string, schools: string[], cursor?: string) => {
      const f = fakePrisma({ finance_fee_items: rows() });
      return {
        ...f,
        result: listFeeItems(
          f.prisma,
          tenant,
          { tenantWide: false, organizationIds: schools },
          { limit: 2, cursor } as never,
        ),
      };
    };
    const saved = process.env.ENCRYPTION_KEY;
    beforeAll(() => {
      process.env.ENCRYPTION_KEY = 'g63-two-tenant-axes-root-0123456789';
      resetPurposeKeysForTest();
    });
    afterAll(() => {
      process.env.ENCRYPTION_KEY = saved;
      resetPurposeKeysForTest();
    });

    it('G6.3 axis old client: an A1 cursor continues only for A1 in tenant A; tenant B, sibling A2 and a pre-G4.2 bare key are refused PAGE.CURSOR.INVALID before any read', async () => {
      const first = await page(TENANT_A, [A1]).result;
      expect(first.next_cursor).toMatch(/^c1\./);
      const next = await page(TENANT_A, [A1], first.next_cursor!).result;
      expect(next.data.map((d) => d.id)).toEqual([fee(3, TENANT_A, A1).id]);
      for (const [tenant, schools, cursor] of [
        [TENANT_B, [B1], first.next_cursor!],
        [TENANT_A, [A2], first.next_cursor!],
        [TENANT_A, [A1, A2], first.next_cursor!],
        [TENANT_A, [A1], fee(2, TENANT_A, A1).id],
      ] as const) {
        const r = page(tenant, [...schools], cursor);
        await expect(r.result).rejects.toMatchObject({
          code: ErrorCode.PAGE_CURSOR_INVALID,
        });
        expect(r.seen).toEqual([]);
      }
    });
  });
});
