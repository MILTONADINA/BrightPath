import { findRecentInvoices } from '../../finance/invoice-recent-read.helper';
import { findRecentPayments } from '../../finance/payments-scoped-read.helper';
import { AttendanceBulkService } from '../../attendance/attendance-bulk.service';
import { roleGrantInvitationPorts } from '../../auth/role-grants/role-grant-invitation.ports';
import { ErrorCode } from '../errors/error-codes';
import {
  A1,
  A2,
  B1,
  TENANT_A,
  TENANT_B,
  USER_A1,
  fakePrisma,
  type Row,
  type Where,
} from './g6-3-fake-prisma.spec-helper';

/**
 * PREFLIGHT G6.3, second slice (INV-TENANCY-001/002/013): the SERVICE-level
 * invoice/payment reads, the attendance bulk write pre-check and the grant
 * acceptance write. The helper's fake applies the real `where` to seeded
 * tenant-A/A1, sibling A2 and tenant-B rows (Prisma bypasses RLS).
 */

const scopeA1 = { tenantWide: false, organizationIds: [A1] };

describe('G6.3 service paths: invoice and payment reads (Prisma where applied to seeded rows)', () => {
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
    profiles: [
      { id: USER_A1, tenant_id: TENANT_A },
      { id: 'user-b', tenant_id: TENANT_B },
    ],
    invoices: [
      invoice('inv-a1', TENANT_A, A1),
      invoice('inv-a2', TENANT_A, A2),
      invoice('inv-b1', TENANT_B, B1),
    ],
    payments: [
      payment('p-a1', TENANT_A, A1),
      payment('p-a2', TENANT_A, A2),
      payment('p-b1', TENANT_B, B1),
    ],
    $queryRaw: [{ poisoned: false }],
  });
  const ids = (rows: unknown) => (rows as Row[]).map((r) => r.id);

  it('G6.3 invoices (service): an A1-scoped reader of the recent-invoice list gets only the A1 invoice', async () => {
    const f = fakePrisma(tables());
    const rows = await findRecentInvoices(f.prisma, USER_A1, 10, scopeA1);
    expect(ids(rows)).toEqual(['inv-a1']);
  });

  it('G6.3 invoices (service): the list read carries the profile tenant, never a request-supplied one, and the school relation predicate', async () => {
    const f = fakePrisma(tables());
    await findRecentInvoices(f.prisma, USER_A1, 10, scopeA1);
    const where = f.seen.find(
      (s) => s.table === 'invoices' && s.op === 'findMany',
    )?.where as Where;
    expect(where).toMatchObject({ tenant_id: TENANT_A, deleted_at: null });
    expect(JSON.stringify(where)).toContain(A1);
    expect(JSON.stringify(where)).not.toContain(A2);
    expect(JSON.stringify(where)).not.toContain(TENANT_B);
  });

  it('G6.3 invoices (service): a caller whose profile has no tenant reads nothing and touches no invoice row', async () => {
    const f = fakePrisma({ ...tables(), profiles: [{ id: USER_A1 }] });
    await expect(
      findRecentInvoices(f.prisma, USER_A1, 10, scopeA1),
    ).resolves.toEqual([]);
    expect(f.seen.some((s) => s.table === 'invoices')).toBe(false);
  });

  it('G6.3 payments (service): an A1-scoped reader of the recent-payment list gets only the A1 payment', async () => {
    const f = fakePrisma(tables());
    const rows = await findRecentPayments(f.prisma, USER_A1, 10, scopeA1);
    expect(ids(rows)).toEqual(['p-a1']);
  });

  it('G6.3 payments (service): the list read carries the profile tenant and the school relation predicate', async () => {
    const f = fakePrisma(tables());
    await findRecentPayments(f.prisma, USER_A1, 10, scopeA1);
    const where = f.seen.find(
      (s) => s.table === 'payments' && s.op === 'findMany',
    )?.where as Where;
    expect(where).toMatchObject({ tenant_id: TENANT_A, deleted_at: null });
    expect(JSON.stringify(where)).toContain(A1);
    expect(JSON.stringify(where)).not.toContain(A2);
  });

  it('G6.3 payments (service): a caller whose profile has no tenant reads nothing and touches no payment row', async () => {
    const f = fakePrisma({ ...tables(), profiles: [{ id: USER_A1 }] });
    await expect(
      findRecentPayments(f.prisma, USER_A1, 10, scopeA1),
    ).resolves.toEqual([]);
    expect(f.seen.some((s) => s.table === 'payments')).toBe(false);
  });
});

describe('G6.3 service paths: attendance bulk write (POST /attendance/entries/bulk)', () => {
  const tables = () => ({
    attendance_records: [
      { id: 'rec-a1', tenant_id: TENANT_A, organization_id: A1 },
      { id: 'rec-b1', tenant_id: TENANT_B, organization_id: B1 },
    ],
    students: [
      { id: 'stu-a1', tenant_id: TENANT_A, deleted_at: null },
      { id: 'stu-b1', tenant_id: TENANT_B, deleted_at: null },
    ],
  });
  const entry = (record: string, student: string) =>
    ({
      attendance_record_id: record,
      student_id: student,
      status: 'present',
      tenant_id: TENANT_A,
    }) as never;
  const writes = (f: ReturnType<typeof fakePrisma>) =>
    f.seen.filter((s) => ['create', 'updateMany', 'raw'].includes(s.op));

  it('G6.3 attendance write: tenant-A register and learner ids pass the reference check (control)', async () => {
    const f = fakePrisma(tables());
    await expect(
      new AttendanceBulkService(f.prisma).assertEntryRefsInTenant(
        [entry('rec-a1', 'stu-a1')],
        TENANT_A,
      ),
    ).resolves.toBeUndefined();
  });

  it('G6.3 attendance write: a tenant-B register id is refused with the tenant mismatch code and no row is written', async () => {
    const f = fakePrisma(tables());
    await expect(
      new AttendanceBulkService(f.prisma).bulkUpsertEntries(
        [entry('rec-b1', 'stu-a1')],
        TENANT_A,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_TENANT_MISMATCH });
    expect(writes(f)).toEqual([]);
  });

  it('G6.3 attendance write: a tenant-B learner id on a tenant-A register is refused and no row is written', async () => {
    const f = fakePrisma(tables());
    await expect(
      new AttendanceBulkService(f.prisma).bulkUpsertEntries(
        [entry('rec-a1', 'stu-b1')],
        TENANT_A,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.AUTH_TENANT_MISMATCH });
    expect(writes(f)).toEqual([]);
  });

  it('G6.3 attendance write: every reference read carries the caller tenant_id', async () => {
    const f = fakePrisma(tables());
    await new AttendanceBulkService(f.prisma)
      .assertEntryRefsInTenant([entry('rec-b1', 'stu-b1')], TENANT_A)
      .catch(() => undefined);
    const reads = f.seen.filter(
      (s) => s.table === 'attendance_records' || s.table === 'students',
    );
    expect(reads.length).toBeGreaterThan(0);
    for (const s of reads)
      expect(s.where).toMatchObject({ tenant_id: TENANT_A });
  });
});

describe('G6.3 service paths: grant acceptance (invitation -> role grant write)', () => {
  const NOW = new Date('2026-11-28T12:00:00Z');
  const TEACHER_A = 'user-teacher-a';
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
    profiles: [{ id: TEACHER_A, tenant_id: TENANT_A }],
  });
  const accept = (
    f: ReturnType<typeof fakePrisma>,
    args: { tenantId: string; organizationId: string },
  ) =>
    roleGrantInvitationPorts(f.prisma, () => NOW).grantOnAcceptance(f.prisma, {
      invitationId: 'invitation-1',
      inviterId: USER_A1,
      subjectId: TEACHER_A,
      capabilityCeilingRef: 'ceiling:teacher',
      ...args,
    } as never);
  const grantWrites = (f: ReturnType<typeof fakePrisma>) =>
    f.seen.filter((s) => s.table === 'access_grants' && s.op === 'create');

  it('G6.3 grant accept: an invitation by an A1 administrator for A1 writes the teacher grant in tenant A at A1 (control)', async () => {
    const f = fakePrisma(tables());
    await expect(
      accept(f, { tenantId: TENANT_A, organizationId: A1 }),
    ).resolves.not.toBeNull();
    expect(grantWrites(f)).toHaveLength(1);
  });

  it('G6.3 grant accept: an invitation naming sibling school A2 answers null (rolled back) and writes no grant', async () => {
    const f = fakePrisma(tables());
    await expect(
      accept(f, { tenantId: TENANT_A, organizationId: A2 }),
    ).resolves.toBeNull();
    expect(grantWrites(f)).toEqual([]);
  });

  it('G6.3 grant accept: an invitation naming tenant B, where the inviter administers no tenant-B school, answers null; every grantor read is tenant-B scoped', async () => {
    const seeded = tables();
    seeded.access_grants = [adminGrant(TENANT_A, A1)];
    const f = fakePrisma(seeded);
    await expect(
      accept(f, { tenantId: TENANT_B, organizationId: B1 }),
    ).resolves.toBeNull();
    expect(grantWrites(f)).toEqual([]);
    const reads = f.seen.filter((s) => s.table === 'access_grants');
    expect(reads.length).toBeGreaterThan(0);
    for (const s of reads) expect((s.where as Row).tenant_id).toBe(TENANT_B);
  });

  it('G6.3 grant accept: an inviter whose administrator grant was revoked before acceptance writes no grant', async () => {
    const f = fakePrisma(tables(true));
    await expect(
      accept(f, { tenantId: TENANT_A, organizationId: A1 }),
    ).resolves.toBeNull();
    expect(grantWrites(f)).toEqual([]);
  });

  it('G6.3 grant accept (retry): accepting the same invitation twice yields one grant, the second answer is a refusal (null), not a duplicate', async () => {
    const f = fakePrisma(tables());
    const first = await accept(f, {
      tenantId: TENANT_A,
      organizationId: A1,
    });
    const second = await accept(f, {
      tenantId: TENANT_A,
      organizationId: A1,
    });
    expect(first).not.toBeNull();
    expect(second).toBeNull();
    expect(grantWrites(f)).toHaveLength(1);
  });
});
