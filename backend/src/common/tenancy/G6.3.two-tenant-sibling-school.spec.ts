import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StudentsCoreService } from '../../students/students-core.service';
import { EnrollmentsQueryService } from '../../enrollments/enrollments-query.service';
import { GradesReadsService } from '../../grades/grades-reads.service';
import { AuditSearchService } from '../../audit/audit-search.service';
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

type Seen = { table: string; op: string; where: Where | undefined };

function fakePrisma(tables: Record<string, Row[]>) {
  const seen: Seen[] = [];
  const prisma: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, table: string) => {
        if (table === '$transaction')
          return async (arg: unknown) =>
            typeof arg === 'function' ? arg(prisma) : arg;
        if (table === '$executeRaw')
          return async () => {
            seen.push({ table, op: 'raw', where: undefined });
            return 0;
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
      const page = await new AuditSearchService(f.prisma).search(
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
      const err = await new AuditSearchService(f.prisma)
        .search(caller, { school_id: A2 } as never)
        .catch((e: Error) => e);
      expect(err).toBeInstanceOf(ForbiddenException);
      expect((err as Error).message).not.toContain(A2);
      expect(f.seen.some((s) => s.table === 'audit_logs')).toBe(false);
    });
  });
});
