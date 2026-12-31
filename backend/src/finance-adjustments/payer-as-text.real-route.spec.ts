/**
 * PAYER-TEXT-1..5 (feature 19, ledger BM-084) through the REAL routes and the
 * REAL guard chain: bearer token, SupabaseGuard + SupabaseStrategy, the
 * operation-contract, applicability and capability guards and the feature-18
 * admission guard. No guard is overridden. The admitted people hold
 * access_grants rows only, never a user_roles row. The only stand-ins are
 * Prisma (payer-as-text.spec-helper.ts) and the signed release admission, which
 * is deployment configuration rather than a guard.
 */
import type { INestApplication } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SupabaseStrategy } from '../auth/supabase.strategy';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { buildFinanceReleaseAdmission } from '../finance-collection/applicability/finance-collection-release-admission.helper';
import { FinanceLedgerModule } from '../finance-collection/ledger/finance-ledger.module';
import { FinanceStudentStatementGuard } from '../finance/finance-student-statement.guard';
import { FinanceStudentsController } from '../finance/finance-students.controller';
import { FinanceStudentsService } from '../finance/finance-students.service';
import { GLOBAL_CRITERIA } from '../identity/identity-requirement-gate';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import { FinanceAdjustmentsModule } from './finance-adjustments.module';
import { payerTextPrisma, type Row } from './payer-as-text.spec-helper';

const SECRET = 'payer-as-text-test-secret-0123456789abcdef';
const PROJECT = 'https://payer-text.supabase.co';
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const TENANT = id(1);
const OTHER_TENANT = id(2);
const SCHOOL = id(11);
const SIBLING = id(12);
const FOREIGN = id(13);
const PREPARER = id(21);
const APPROVER = id(22);
const SIBLING_PREPARER = id(23);
const FOREIGN_PREPARER = id(24);
const SUPPORT = id(25);
const STAFF = id(31);
const LEARNER = id(41);
const INVOICE = id(51);
const GUARDIAN_ONE = id(61);
const GUARDIAN_TWO = id(62);
const IMPERSONATION = id(71);

const store = payerTextPrisma();
let app: INestApplication;

function person(
  userId: string,
  tenantId: string,
  schoolId: string | null,
  role: 'finance_preparer' | 'finance_approver' | null,
) {
  store.rows('profiles').push({
    id: userId,
    tenant_id: tenantId,
    organization_id: schoolId,
    status: 'active',
    updated_at: new Date('2026-01-01T00:00:00Z'),
    must_change_password: false,
    email: `${userId}@example.test`,
  });
  store.rows('public_users').push({
    id: userId,
    tenant_id: tenantId,
    status: 'active',
    deleted_at: null,
  });
  store.rows('authority_generations').push({
    tenant_id: tenantId,
    subject_kind: 'principal',
    subject_id: userId,
    generation: 1n,
  });
  if (role && schoolId)
    store.rows('access_grants').push({
      id: randomUUID(),
      tenant_id: tenantId,
      organization_id: schoolId,
      principal_id: userId,
      role,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
    });
}

function seed() {
  store.reset();
  for (const tenantId of [TENANT, OTHER_TENANT]) {
    store.rows('tenants').push({
      id: tenantId,
      status: 'active',
      is_active: true,
      subscription_status: 'active',
    });
    store.rows('authority_generations').push({
      tenant_id: tenantId,
      subject_kind: 'tenant',
      subject_id: tenantId,
      generation: 1n,
    });
  }
  for (const [schoolId, tenantId] of [
    [SCHOOL, TENANT],
    [SIBLING, TENANT],
    [FOREIGN, OTHER_TENANT],
  ])
    store.rows('organizations').push({
      id: schoolId,
      tenant_id: tenantId,
      type: 'school',
      is_active: true,
      archived_at: null,
    });
  person(PREPARER, TENANT, SCHOOL, 'finance_preparer');
  person(APPROVER, TENANT, SCHOOL, 'finance_approver');
  person(SIBLING_PREPARER, TENANT, SIBLING, 'finance_preparer');
  person(FOREIGN_PREPARER, OTHER_TENANT, FOREIGN, 'finance_preparer');
  person(SUPPORT, TENANT, null, null);
  for (const [staffId, userId, tenantId, schoolId] of [
    [STAFF, PREPARER, TENANT, SCHOOL],
    [id(32), SIBLING_PREPARER, TENANT, SIBLING],
    [id(33), FOREIGN_PREPARER, OTHER_TENANT, FOREIGN],
  ])
    store.rows('staff').push({
      id: staffId,
      user_id: userId,
      tenant_id: tenantId,
      organization_id: schoolId,
      deleted_at: null,
      employment_status: 'active',
    });
  store.rows('students').push({
    id: LEARNER,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    deleted_at: null,
    admission_number: 'ADM-001',
    first_name: 'Ada',
    last_name: 'Learner',
    created_at: new Date('2026-01-02T00:00:00Z'),
    organizations: { tenant_id: TENANT },
    profile_id: null,
    profiles: null,
  });
  store.rows('invoices').push({
    id: INVOICE,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    student_id: LEARNER,
    total_amount: new Prisma.Decimal('500.00'),
    amount_paid: new Prisma.Decimal('0.00'),
    currency: 'KES',
    status: 'sent',
    deleted_at: null,
    term_id: null,
    students: {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      organizations: { tenant_id: TENANT },
      profile_id: null,
    },
    academic_years: { tenant_id: TENANT },
    organizations: { tenant_id: TENANT },
    invoiceItems: [],
    payments: [],
  });
  for (const guardianId of [GUARDIAN_ONE, GUARDIAN_TWO])
    store.rows('student_guardians').push({
      id: randomUUID(),
      tenant_id: TENANT,
      student_id: LEARNER,
      guardian_id: guardianId,
    });
}

/** A written school policy: one approver may decide up to KES 100.00 a month. */
function seedApprovalPolicy() {
  store.rows('finance_approval_policies').push({
    id: id(81),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    currency: 'KES',
    version: 1,
    single_approver_limit_minor: 10_000n,
    aggregation_window_days: 30,
    effective_from: new Date('2026-01-01T00:00:00Z'),
    approval: { id: id(82) },
  });
}

function bearer(userId: string): string {
  const token = jwt.sign(
    {
      sub: userId,
      role: 'authenticated',
      aud: 'authenticated',
      iss: `${PROJECT}/auth/v1`,
      session_id: userId,
      email: `${userId}@example.test`,
    },
    SECRET,
    { expiresIn: '1h' },
  );
  return `Bearer ${token}`;
}

const http = () => request(app.getHttpServer());

function post(userId: string, path: string, body: Row) {
  return http()
    .post(path)
    .set('Authorization', bearer(userId))
    .set('Idempotency-Key', String(body.intent_id))
    .send(body);
}

let references = 0;
/** A valid cash settlement body carrying payer text and no custody holder. */
function settlement(overrides: Row = {}): Row {
  references += 1;
  return {
    intent_id: randomUUID(),
    kind: 'cash',
    reference_namespace: 'cash_receipt',
    reference: `RCPT-${references}`,
    student_id: LEARNER,
    payer_text: 'Amina Otieno',
    captured_on: '2026-03-03',
    amount: '80.00',
    currency: 'KES',
    custody_evidence_ref: 'receipt-book-1/1',
    ...overrides,
  };
}

async function record(overrides: Row = {}): Promise<string> {
  const res = await post(
    PREPARER,
    '/finance/settlements/manual',
    settlement(overrides),
  );
  expect({ status: res.status, body: res.body as Row }).toMatchObject({
    status: 201,
  });
  return (res.body as { id: string }).id;
}

const allocation = () => ({
  intent_id: randomUUID(),
  currency: 'KES',
  lines: [{ obligation_id: INVOICE, amount: '50.00' }],
});

async function correction(sourceId: string, amount: string, extra: Row = {}) {
  const res = await post(PREPARER, '/finance/corrections', {
    intent_id: randomUUID(),
    source_id: sourceId,
    kind: 'reversal',
    amount,
    currency: 'KES',
    base_version: 0,
    reason: 'Paid twice',
    evidence_ref: 'note-1',
    ...extra,
  });
  expect({ status: res.status, body: res.body as Row }).toMatchObject({
    status: 201,
  });
  return (res.body as { id: string }).id;
}

const approve = (correctionId: string) =>
  post(APPROVER, `/finance/corrections/${correctionId}/approve`, {
    intent_id: randomUUID(),
    decision: 'approved',
  });

const stored = (name: string, rowId: string) =>
  store.rows(name).find((r) => r.id === rowId) as Row;

describe('payer as text through the real routes (BM-084)', () => {
  const environment = { ...process.env };

  beforeAll(async () => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    process.env.SUPABASE_URL = PROJECT;
    const rows = [
      'BP-FIN-MANUAL-SETTLEMENT-001',
      'BP-FIN-CORRECTION-001',
      'BP-FIN-VIEW-001',
      'BP-PAYMENT-ALLOCATE-001',
    ];
    const applies = Object.fromEntries(
      GLOBAL_CRITERIA.map((criterion) => [criterion, 'APPLIES']),
    );
    const moduleRef = await Test.createTestingModule({
      imports: [
        PassportModule.register({ defaultStrategy: 'jwt' }),
        FinanceAdjustmentsModule,
        FinanceLedgerModule,
      ],
      controllers: [FinanceStudentsController],
      providers: [
        SupabaseStrategy,
        FinanceStudentsService,
        FinanceStudentStatementGuard,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(store.client)
      .overrideProvider(RELEASE_ADMISSION_SET)
      .useValue({
        ...EMPTY_RELEASE_ADMISSION,
        finance: buildFinanceReleaseAdmission(
          rows,
          Object.fromEntries(rows.map((row) => [row, applies])),
        ),
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    process.env = environment;
  });

  beforeEach(seed);

  it('a grant-only preparer picks the learner, records payer text and allocates it', async () => {
    const list = await http()
      .get(`/finance/students/list-for-statements?school_id=${SCHOOL}`)
      .set('Authorization', bearer(PREPARER));
    expect(list.status).toBe(200);
    const picked = (list.body as { data: Array<{ id: string }> }).data[0].id;

    const res = await post(
      PREPARER,
      '/finance/settlements/manual',
      settlement({ student_id: picked, payer_text: '  Amina Otieno  ' }),
    );

    expect({ status: res.status, body: res.body as Row }).toMatchObject({
      status: 201,
      body: { payer_text: 'Amina Otieno', payer_ref: null },
    });
    const settlementId = (res.body as { id: string }).id;
    expect(stored('ledger_settlements', settlementId)).toMatchObject({
      payer_text: 'Amina Otieno',
      payer_ref: null,
      student_id: LEARNER,
      custody_holder_id: STAFF,
      amount_minor: 8000n,
    });
    const allocated = await post(
      PREPARER,
      `/finance/settlements/${settlementId}/allocations`,
      allocation(),
    );
    expect({
      status: allocated.status,
      body: allocated.body as Row,
    }).toMatchObject({
      status: 201,
      body: { settlement: { allocated: '50.00', unallocated: '30.00' } },
    });
    expect(store.rows('user_roles')).toEqual([]);
  });

  it.each([
    ['a sibling school', SIBLING_PREPARER],
    ['another tenant', FOREIGN_PREPARER],
  ])('%s can neither record for nor allocate this school', async (_, actor) => {
    const settlementId = await record();

    const recorded = await post(
      actor,
      '/finance/settlements/manual',
      settlement(),
    );
    const allocated = await post(
      actor,
      `/finance/settlements/${settlementId}/allocations`,
      allocation(),
    );

    expect([recorded.status, allocated.status]).toEqual([404, 404]);
    expect(store.rows('ledger_settlements')).toHaveLength(1);
    expect(store.rows('ledger_allocations')).toEqual([]);
  });

  it('an impersonated session records and allocates nothing', async () => {
    const settlementId = await record();
    // The support actor's own admin row is what lets a session start; the
    // impersonated preparer still holds grants only.
    store.rows('user_roles').push({
      user_id: SUPPORT,
      tenant_id: TENANT,
      organization_id: null,
      role: 'admin',
    });
    store.rows('impersonation_logs').push({
      id: IMPERSONATION,
      admin_id: SUPPORT,
      tenant_id: TENANT,
      target_user_id: PREPARER,
      email: 'target@example.test',
      status: 'active',
      target_organization_id: SCHOOL,
      expires_at: new Date(Date.now() + 30 * 60_000),
    });
    const impersonate = (path: string, body: Row) =>
      post(SUPPORT, path, body).set(
        'x-impersonation-token',
        `impersonation_${IMPERSONATION}`,
      );

    const recorded = await impersonate(
      '/finance/settlements/manual',
      settlement(),
    );
    const allocated = await impersonate(
      `/finance/settlements/${settlementId}/allocations`,
      allocation(),
    );

    expect([recorded.status, allocated.status]).toEqual([403, 403]);
    expect(store.rows('ledger_settlements')).toHaveLength(1);
    expect(store.rows('ledger_allocations')).toEqual([]);
  });

  it.each([
    ['no payer at all', { payer_text: undefined }],
    ['both a text and a reference', { payer_ref: GUARDIAN_ONE }],
    ['a blank text', { payer_text: '   ' }],
    ['a text over 120 characters', { payer_text: 'a'.repeat(121) }],
    ['a control character', { payer_text: 'Amina\nOtieno' }],
    ['a null text beside no reference', { payer_text: null }],
  ])('refuses %s with 400 and stores nothing', async (_, overrides) => {
    const res = await post(
      PREPARER,
      '/finance/settlements/manual',
      settlement(overrides),
    );

    expect(res.status).toBe(400);
    expect(store.rows('ledger_settlements')).toEqual([]);
    // The same caller, with one valid payer text, is admitted.
    await record();
    expect(store.rows('ledger_settlements')).toHaveLength(1);
  });

  it('refuses a custody default for a preparer with no staff record', async () => {
    store.rows('staff').length = 0;

    const res = await post(
      PREPARER,
      '/finance/settlements/manual',
      settlement(),
    );

    expect(res.status).toBe(404);
    expect(store.rows('ledger_settlements')).toEqual([]);
  });

  it('two payer spellings for one learner count as one approval sum', async () => {
    seedApprovalPolicy();
    const first = await record({ payer_text: 'Amina Otieno' });
    const second = await record({ payer_text: 'A. Otieno' });
    const one = await correction(first, '60.00');
    const two = await correction(second, '60.00');

    expect((await approve(one)).status).toBe(200);
    const refused = await approve(two);

    expect(refused.body).toMatchObject({
      code: 'FINANCE.APPROVAL.LIMIT_EXCEEDED',
    });
    expect(store.rows('ledger_correction_decisions')).toHaveLength(1);
  });

  it('two guardians of one learner count as one approval sum', async () => {
    seedApprovalPolicy();
    const legacy = (guardianId: string) =>
      record({
        payer_text: undefined,
        payer_ref: guardianId,
        custody_holder_id: STAFF,
      });
    const one = await correction(await legacy(GUARDIAN_ONE), '60.00');
    const two = await correction(await legacy(GUARDIAN_TWO), '60.00');

    expect((await approve(one)).status).toBe(200);
    const refused = await approve(two);

    expect(refused.body).toMatchObject({
      code: 'FINANCE.APPROVAL.LIMIT_EXCEEDED',
    });
    expect(store.rows('ledger_correction_decisions')).toHaveLength(1);
  });

  it('a correction keeps the source payer unless a new payer text is written', async () => {
    const source = await record({ payer_text: 'Amina Otieno' });
    const other = await record({ payer_text: 'Baraka' });

    const kept = await correction(source, '10.00');
    const rewritten = await correction(other, '10.00', {
      payer_text: '  Baraka Mwangi ',
    });

    expect(stored('ledger_corrections', kept)).toMatchObject({
      payer_text: 'Amina Otieno',
      payer_ref: null,
    });
    expect(stored('ledger_corrections', rewritten)).toMatchObject({
      payer_text: 'Baraka Mwangi',
      payer_ref: null,
    });
  });

  it('filters a report by the exact payer text, corrections following their source', async () => {
    const amina = await record({ payer_text: 'Amina Otieno' });
    await record({ payer_text: 'Baraka' });
    const refund = await correction(amina, '20.00', {
      payer_text: 'Mrs A. Otieno',
    });
    expect((await approve(refund)).status).toBe(200);

    const res = await http()
      .get(
        '/finance/ledger-reports/settlements?payer_text=%20Amina%20Otieno%20',
      )
      .set('Authorization', bearer(PREPARER));

    expect({ status: res.status, body: res.body as Row }).toMatchObject({
      status: 200,
      body: {
        settlement_count: 1,
        rows: [{ settlement_id: amina, payer_text: 'Amina Otieno' }],
        currency_groups: [
          {
            currency: 'KES',
            settled: { amount_minor: '8000' },
            approved_adjustments: { amount_minor: '2000' },
            net_settled: { amount_minor: '6000' },
          },
        ],
      },
    });
  });

  it('filters a report by the legacy payer reference, rewritten corrections following their source', async () => {
    const legacy = (guardianId: string) =>
      record({
        payer_text: undefined,
        payer_ref: guardianId,
        custody_holder_id: STAFF,
      });
    const reversed = await legacy(GUARDIAN_ONE);
    const awaiting = await legacy(GUARDIAN_ONE);
    const another = await legacy(GUARDIAN_TWO);
    const approved = await correction(reversed, '20.00', {
      payer_text: 'Mrs A. Otieno',
    });
    await correction(awaiting, '10.00', { payer_text: 'Mrs A. Otieno' });
    const unrelated = await correction(another, '5.00');
    expect((await approve(approved)).status).toBe(200);
    expect((await approve(unrelated)).status).toBe(200);

    const report = (query: string) =>
      http()
        .get(`/finance/ledger-reports/settlements?${query}`)
        .set('Authorization', bearer(PREPARER));
    const res = await report(`payer_ref=${GUARDIAN_ONE}`);

    expect({ status: res.status, body: res.body as Row }).toMatchObject({
      status: 200,
      body: {
        settlement_count: 2,
        currency_groups: [
          {
            currency: 'KES',
            settled: { amount_minor: '16000' },
            approved_adjustments: { amount_minor: '2000' },
            net_settled: { amount_minor: '14000' },
            pending_adjustments: { amount_minor: '1000' },
          },
        ],
      },
    });
    // No settlement holds both forms, so both filters together match nothing.
    const both = await report(
      `payer_ref=${GUARDIAN_ONE}&payer_text=Mrs%20A.%20Otieno`,
    );
    expect(both.body).toMatchObject({
      settlement_count: 0,
      currency_groups: [],
    });
  });
});
