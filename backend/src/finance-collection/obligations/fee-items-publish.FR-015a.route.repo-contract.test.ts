import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  randomUUID,
  sign as signBytes,
} from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { mkdtempSync } from '../../../test/temp-root';
import { configureApp } from '../../app-setup';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import { PrismaService } from '../../prisma/prisma.service';
import { canonicalJson } from '../../release-authority/staging-boot-policy.loader';
import {
  type ReleaseAuthorityDb,
  startReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../../search/search.service';
import { updateLegacyFeeStructure } from '../../financial/financial-fee-structure-ops.helper';
import { createFinanceFeeStructureSerialized } from '../../finance/fee-structure-create.helper';
import { updateFinanceFeeStructureSerialized } from '../../finance/fee-structure-update.helper';

/**
 * features/feature-19 FR-015.a and FR-019.a through the shipped wiring: the
 * complete AppModule, every global and route guard, the validation pipe and the
 * real Prisma client over the whole migration chain (PGlite). The preparers and
 * the approver hold access_grants rows only. One further principal holds a
 * user_roles label alone, used for negative controls. The
 * finance rows are admitted by the real staging boot policy loader reading a
 * manifest signed with a key generated for this run (ADR-007 section 2a). The
 * only override is the external search service (no Meilisearch here).
 */
jest.setTimeout(300_000);

const saved = { ...process.env };
const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );
const generated = () => randomBytes(32).toString('base64url');
const SECRET = generated();

const ADMITTED = [
  'BP-FEE-ITEM-001',
  'BP-FEE-POLICY-DRAFT-001',
  'BP-FEE-POLICY-PUBLISH-001',
  'BP-INVOICE-ISSUE-001',
];

/** Writes a locally signed staging boot policy and returns its environment. */
function stagingPolicy(dir: string) {
  const keys = generateKeyPairSync('ed25519');
  const cells = Object.fromEntries(
    Array.from({ length: 13 }, (_, i) => [
      String(i + 1).padStart(3, '0'),
      'APPLIES',
    ]),
  );
  const payload = {
    schema: 'bp.profile-manifest.v1',
    profile_id: 'local-profile',
    environment_id: 'local-test',
    admitted_requirements: ADMITTED,
    cells: Object.fromEntries(ADMITTED.map((id) => [id, cells])),
    not_after: new Date(Date.now() + 86_400_000).toISOString(),
  };
  const policy = JSON.stringify({
    schema: 'bp.boot-policy.staging.v1',
    environment_id: 'local-test',
    keys: [
      {
        kid: 'root',
        alg: 'Ed25519',
        public_key_spki_b64: keys.publicKey
          .export({ type: 'spki', format: 'der' })
          .toString('base64'),
      },
    ],
  });
  const manifest = {
    payload,
    kid: 'root',
    signature_b64: signBytes(
      null,
      Buffer.from(canonicalJson(payload)),
      keys.privateKey,
    ).toString('base64'),
  };
  writeFileSync(join(dir, 'policy.json'), policy);
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
  return {
    RELEASE_BOOT_POLICY_FILE: join(dir, 'policy.json'),
    RELEASE_BOOT_POLICY_SHA256: createHash('sha256')
      .update(policy)
      .digest('hex'),
    RELEASE_PROFILE_MANIFEST_FILE: join(dir, 'manifest.json'),
    RELEASE_ENVIRONMENT_ID: 'local-test',
  };
}

const testEnvironment = {
  NODE_ENV: 'test',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_ANON_KEY: generated(),
  SUPABASE_SERVICE_ROLE_KEY: generated(),
  SUPABASE_JWT_SECRET: SECRET,
  AUTH_JWKS_VALIDATION: 'dual',
  AUTH_HOOK_SECRET: generated(),
  ENCRYPTION_KEY: generated(),
  EVENT_FEED_CURSOR_SECRET: generated(),
  FRONTEND_URL: 'http://localhost:8080',
  CRON_SECRET: generated(),
  // The journey sends many requests a second; the limits are configuration.
  THROTTLE_SHORT: '1000',
  THROTTLE_MEDIUM: '1000',
  THROTTLE_LONG: '1000',
};

const tenant = randomUUID();
const school = randomUUID();
const sibling = randomUUID();
const preparer = randomUUID();
const approver = randomUUID();
/** The batch route allows five issues a principal in ten minutes. */
const secondPreparer = randomUUID();
/** A label alone must not admit a bulk writer. */
const labelBursar = randomUUID();
const withoutGrant = randomUUID();
const foreignHolder = randomUUID();
const foreignTenant = randomUUID();
const foreignSchool = randomUUID();
/** A third issuer, for the same batch limit. */
const thirdPreparer = randomUUID();
/** Holds both the drafting and the publishing permission. */
const linker = randomUUID();
const twoSchools = randomUUID();
const siblingOnly = randomUUID();
const mixedHolder = randomUUID();
/** The role label of the structure route, with the publishing permission. */
const labelPublisher = randomUUID();
/** Enrolled in grade 1 only after the first run has billed the others. */
const lateLearner = randomUUID();
/** An issuer for each year-wide case, for the same batch limit. */
const yearIssuers = [randomUUID(), randomUUID(), randomUUID()];
/** Enrolled in grade 3 by the two-term case, for term 1 and then term 2. */
const termLearner = randomUUID();
/** Issuers for the billing period cases, for the same batch limit. */
const periodIssuers = Array.from({ length: 22 }, () => randomUUID());
/** One structure per declared billing frequency. */
const [termFee, yearFee, monthFee] = [randomUUID(), randomUUID(), randomUUID()];
/** One structure per policy of the legacy bulk cases. */
const [mixedLater, droppedLater, keptLater, untouched] = [
  randomUUID(),
  randomUUID(),
  randomUUID(),
  randomUUID(),
];
const year = randomUUID();
const otherYear = randomUUID();
const term1 = randomUUID();
const term2 = randomUUID();
const grade1 = randomUUID();
const grade2 = randomUUID();
const grade3 = randomUUID();
const siblingGrade = randomUUID();
/** One learner per grade of the school, enrolled for the year in term 1. */
const learner1 = randomUUID();
const learner2 = randomUUID();
const learner3 = randomUUID();
const structure = randomUUID();
const levyStructure = randomUUID();
/** A current item of the sibling school: never joinable to this school. */
const siblingItem = randomUUID();

let db: ReleaseAuthorityDb;
let app: INestApplication;
let store: PrismaService;
let policyDir: string;

beforeAll(async () => {
  policyDir = mkdtempSync(join(tmpdir(), 'bp-fee-items-policy-'));
  Object.assign(process.env, testEnvironment, stagingPolicy(policyDir));
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  process.env.RELEASE_AUTHORITY_PGLITE_MAX_CONNECTIONS = '10';
  db = await startReleaseAuthorityDb('boot-sign-in');
  await seed(db.prisma);
  await db.prisma.$disconnect();

  const { AppModule } =
    jest.requireActual<typeof import('../../app.module')>('../../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(SearchService)
    .useValue({})
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
  store = app.get(PrismaService);
});

/**
 * These tests are about fees, not rate limits: without this, a fast machine
 * fits more than a route allows one principal into one window.
 */
beforeEach(async () => {
  await store.$executeRaw`DELETE FROM public.rate_limit`;
  // The learners and the year are shared: each case starts with nothing billed,
  // or one case's bill would be another's doubt (FR-019.a across policies).
  await nothingBilled();
});

function nothingBilled() {
  return store.invoices.updateMany({
    where: { tenant_id: tenant, status: { not: 'cancelled' } },
    data: { status: 'cancelled' },
  });
}

afterAll(async () => {
  await app?.close();
  await db?.stop();
  if (policyDir) rmSync(policyDir, { recursive: true, force: true });
  process.env = { ...saved };
});

async function seed(sql: ReleaseAuthorityDb['prisma']) {
  await sql.$executeRaw`INSERT INTO public.tenants
    (id, name, type, slug, country_code, currency, timezone)
    VALUES (${tenant}::uuid, 'Fee items', 'school', 'finance-fee-items',
      'KE', 'KES', 'Africa/Nairobi')`;
  for (const [id, name] of [
    [school, 'Leaf one'],
    [sibling, 'Leaf two'],
  ]) {
    await sql.$transaction(async (tx) => {
      await tx.$executeRaw`INSERT INTO public.organizations
        (id, tenant_id, name, type)
        VALUES (${id}::uuid, ${tenant}::uuid, ${name}, 'school')`;
      await tx.$executeRaw`INSERT INTO public.schools
        (tenant_id, organization_id, name, type, level)
        VALUES (${tenant}::uuid, ${id}::uuid, ${name}, 'k12', 'primary')`;
    });
  }
  const staff = [
    withoutGrant,
    foreignHolder,
    preparer,
    approver,
    secondPreparer,
    thirdPreparer,
    labelBursar,
    linker,
    labelPublisher,
    twoSchools,
    siblingOnly,
    mixedHolder,
    ...yearIssuers,
    ...periodIssuers,
  ];
  for (const id of staff) {
    await sql.$executeRaw`INSERT INTO auth.users (id) VALUES (${id}::uuid)`;
    await sql.$executeRaw`INSERT INTO public.bff_session_principals (user_id) VALUES (${id}::uuid) ON CONFLICT DO NOTHING`;
    await sql.$executeRaw`INSERT INTO public.auth_mfa_elevations
      (subject_user_id, provider_session_id, factor_id, principal_epoch, elevated_at)
      VALUES (${id}::uuid, ${id}, 'factor-1', 0, clock_timestamp()),
        (${id}::uuid, ${expiredSession}, 'factor-1', 0, clock_timestamp() - interval '1 day')`;
    await sql.$executeRaw`INSERT INTO public.users
      (id, tenant_id, email, first_name, last_name)
      VALUES (${id}::uuid, ${tenant}::uuid, ${`${id}@example.test`},
        'Synthetic', 'Staff')
      ON CONFLICT (id) DO NOTHING`;
    await sql.$executeRaw`INSERT INTO public.profiles
      (id, tenant_id, organization_id)
      VALUES (${id}::uuid, ${tenant}::uuid, ${school}::uuid)
      ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id,
        organization_id = EXCLUDED.organization_id`;
  }
  await sql.$executeRaw`INSERT INTO public.tenants
    (id, name, type, slug, country_code, currency, timezone)
    VALUES (${foreignTenant}::uuid, 'Other', 'school', 'finance-other', 'KE', 'KES', 'Africa/Nairobi')`;
  await sql.$transaction(async (tx) => {
    await tx.$executeRaw`INSERT INTO public.organizations (id, tenant_id, name, type)
      VALUES (${foreignSchool}::uuid, ${foreignTenant}::uuid, 'Other', 'school')`;
    await tx.$executeRaw`INSERT INTO public.schools (tenant_id, organization_id, name, type, level)
      VALUES (${foreignTenant}::uuid, ${foreignSchool}::uuid, 'Other', 'k12', 'primary')`;
  });
  for (const [principal, role, at = school] of [
    [foreignHolder, 'finance_preparer', foreignSchool],
    [preparer, 'finance_preparer'],
    [approver, 'finance_approver'],
    [secondPreparer, 'finance_preparer'],
    [thirdPreparer, 'finance_preparer'],
    [linker, 'finance_preparer'],
    [linker, 'finance_approver'],
    [labelPublisher, 'finance_approver'],
    [twoSchools, 'finance_preparer'],
    [twoSchools, 'finance_preparer', sibling],
    [siblingOnly, 'finance_preparer', sibling],
    [mixedHolder, 'finance_preparer', sibling],
    [mixedHolder, 'finance_approver'],
    ...yearIssuers.map((id) => [id, 'finance_preparer'] as const),
    ...periodIssuers.map((id) => [id, 'finance_preparer'] as const),
  ] as const) {
    await sql.access_grants.create({
      data: {
        tenant_id: principal === foreignHolder ? foreignTenant : tenant,
        scope_kind: 'SCHOOL',
        organization_id: at,
        principal_id: principal,
        role,
        operations: [...ROLE_CAPABILITIES[role]],
        effective_from: new Date(Date.now() - 60_000),
        status: 'ACTIVE',
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: randomBytes(32).toString('hex'),
        grant_key: randomBytes(32).toString('hex'),
      },
    });
  }
  await sql.$executeRaw`INSERT INTO public.user_roles
    (user_id, tenant_id, organization_id, role)
    VALUES (${labelBursar}::uuid, ${tenant}::uuid, ${school}::uuid, 'finance'),
      (${labelPublisher}::uuid, ${tenant}::uuid, ${school}::uuid, 'finance')`;
  await sql.$executeRaw`INSERT INTO public.tenant_subscription
    (tenant_id, status) VALUES (${tenant}::uuid, 'active')`;
  for (const [id, name, from, to] of [
    [year, '2026', '2026-01-01', '2026-12-31'],
    [otherYear, '2027', '2027-01-01', '2027-12-31'],
  ]) {
    await sql.$executeRaw`INSERT INTO public.academic_years
      (id, tenant_id, name, start_date, end_date, is_current, status)
      VALUES (${id}::uuid, ${tenant}::uuid, ${name}, ${from}::date, ${to}::date,
        ${id === year}, 'active')`;
  }
  for (const [id, number] of [
    [term1, 1],
    [term2, 2],
  ] as const) {
    await sql.terms.create({
      data: {
        id,
        tenant_id: tenant,
        academic_year_id: year,
        name: `Term ${number}`,
        number,
        start_date: new Date(`2026-0${number * 4}-01`),
        end_date: new Date(`2026-0${number * 4}-28`),
      },
    });
  }
  for (const [id, organization, level] of [
    [grade1, school, 1],
    [grade2, school, 2],
    [grade3, school, 3],
    [siblingGrade, sibling, 1],
  ] as const) {
    await sql.grade_levels.create({
      data: {
        id,
        tenant_id: tenant,
        organization_id: organization,
        name: `Grade ${level}`,
        code: `G${level}`,
        level,
        education_level: 'primary',
      },
    });
  }
  for (const [student, grade, level] of [
    [learner1, grade1, 1],
    [learner2, grade2, 2],
    [learner3, grade3, 3],
  ] as const) {
    await sql.$executeRaw`INSERT INTO public.students
      (id, tenant_id, organization_id, admission_number, first_name, last_name)
      VALUES (${student}::uuid, ${tenant}::uuid, ${school}::uuid,
        ${`FI-${level}`}, 'Synthetic', ${`Learner ${level}`})`;
    const section = await sql.class_sections.create({
      data: {
        tenant_id: tenant,
        grade_level_id: grade,
        academic_year_id: year,
        name: `Section ${level}`,
        code: `S${level}`,
      },
    });
    await sql.student_enrollments.create({
      data: {
        tenant_id: tenant,
        student_id: student,
        academic_year_id: year,
        term_id: term1,
        grade_level_id: grade,
        class_section_id: section.id,
        status: 'enrolled',
        enrollment_date: new Date('2026-01-10'),
      },
    });
  }
  for (const [id, name, amount] of [
    [structure, 'Activity levy', '50.00'],
    [levyStructure, 'Building levy', '40.00'],
    [mixedLater, 'Mixed later', '11.00'],
    [droppedLater, 'Dropped later', '12.00'],
    [keptLater, 'Kept later', '13.00'],
    [untouched, 'Untouched', '14.00'],
  ]) {
    await sql.fee_structures.create({
      data: {
        id,
        tenant_id: tenant,
        organization_id: school,
        academic_year_id: year,
        name,
        category: 'levy',
        amount,
        billing_frequency: 'annual',
        is_active: true,
      },
    });
  }
  for (const [id, name, billing_frequency] of [
    [termFee, 'Term tuition', 'per_term'],
    [yearFee, 'Annual levy', 'Annual'],
    [monthFee, 'Monthly bus', 'monthly'],
  ]) {
    await sql.fee_structures.create({
      data: {
        id,
        tenant_id: tenant,
        organization_id: school,
        academic_year_id: year,
        name,
        category: 'levy',
        amount: '25.00',
        billing_frequency,
        is_active: true,
      },
    });
  }
  await sql.finance_fee_items.create({
    data: {
      id: siblingItem,
      tenant_id: tenant,
      organization_id: sibling,
      item_key: randomUUID(),
      version: 1,
      academic_year_id: year,
      cohort_grade_level_id: siblingGrade,
      name: 'Sibling tuition',
      category: 'tuition',
      amount: '5.00',
      currency: 'KES',
      due_rule: 'days_after_issue',
      due_offset: 14,
      intent_id: randomUUID(),
      semantic_digest: randomBytes(32).toString('hex'),
      created_by: preparer,
    },
  });
}

const expiredSession = randomUUID();
let testSession: string | undefined;
const bearer = (principal: string) =>
  `Bearer ${sign(
    {
      sub: principal,
      role: 'authenticated',
      email: `${principal}@example.test`,
      session_id: testSession ?? principal,
    },
    SECRET,
    {
      algorithm: 'HS256',
      audience: 'authenticated',
      issuer: `${testEnvironment.SUPABASE_URL}/auth/v1`,
      expiresIn: 600,
    },
  )}`;

const server = () => app.getHttpServer() as Parameters<typeof request>[0];
const post = (principal: string, path: string, body: object) =>
  request(server())
    .post(`/api/v1/finance/${path}`)
    .set('Authorization', bearer(principal))
    .set('Idempotency-Key', randomUUID())
    .send(body);

type Body<T> = { data: T };
const data = <T>(response: request.Response) => (response.body as Body<T>).data;

/** A fee item created by the preparer on the real route. */
async function item(
  name: string,
  amount: string,
  overrides: Record<string, string> = {},
) {
  const response = await post(preparer, 'fee-items', {
    intent_id: randomUUID(),
    organization_id: school,
    academic_year_id: year,
    cohort_grade_level_id: grade1,
    currency: 'KES',
    name,
    category: 'tuition',
    amount,
    due_rule: 'days_after_issue',
    due_offset: 14,
    ...overrides,
  });
  expect([response.status, response.body]).toMatchObject([201, {}]);
  return data<{ id: string }>(response).id;
}

const draftBody = (overrides: object) => ({
  name: `Policy ${randomUUID()}`,
  academic_year_id: year,
  organization_id: school,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'days_after_issue',
  due_offset: 30,
  discount_precedence: ['sibling'],
  ...overrides,
});

type Version = {
  id: string;
  name: string;
  revision: number;
  fee_item_ids: string[];
  fee_structure_ids: string[];
  lines: Record<string, unknown>[];
};

async function draft(overrides: object) {
  const response = await post(
    preparer,
    'fee-policy-drafts',
    draftBody(overrides),
  );
  expect([response.status, response.body]).toMatchObject([201, {}]);
  return data<Version>(response);
}

const publish = (version: Version, principal = approver) =>
  post(principal, `fee-policy-drafts/${version.id}/publish`, {
    expected_revision: version.revision,
  });

async function published(overrides: object) {
  const response = await publish(await draft(overrides));
  expect([response.status, response.body]).toMatchObject([201, {}]);
  return data<Version>(response);
}

const issue = (
  version: Version,
  term?: string,
  principal = preparer,
  intent: string = randomUUID(),
) =>
  post(principal, 'obligation-batches', {
    intent_id: intent,
    fee_policy_version_id: version.id,
    ...(term ? { term_id: term } : {}),
  });

/** What one version billed: per learner the invoice total and its item lines. */
async function billed(version: Version) {
  const invoices = await store.invoices.findMany({
    where: { tenant_id: tenant, fee_policy_version_id: version.id },
    include: { invoiceItems: true },
  });
  return Object.fromEntries(
    invoices.map((invoice) => [
      invoice.student_id,
      {
        total: invoice.total_amount.toFixed(2),
        lines: invoice.invoiceItems
          .map((line) => [
            line.source_fee_item_id ?? line.fee_structure_id,
            line.amount?.toFixed(2),
          ])
          .sort(),
      },
    ]),
  );
}

async function batchItems(batchId: string) {
  const rows = await store.finance_obligation_batch_items.findMany({
    where: { tenant_id: tenant, batch_id: batchId },
  });
  return Object.fromEntries(
    rows.map((row) => [
      row.student_id,
      {
        outcome: row.outcome,
        reason: row.refusal_reason,
        items: row.source_fee_item_ids,
      },
    ]),
  );
}

const draftCount = () =>
  store.fee_policy_versions.count({ where: { tenant_id: tenant } });
const publishedCount = () =>
  store.fee_policy_versions.count({
    where: { tenant_id: tenant, status: 'published' },
  });

it('FR-015.a BP-FEE-POLICY-DRAFT-001 BP-FEE-POLICY-PUBLISH-001 a grant-only preparer drafts from fee items alone and a different approver publishes exact frozen lines', async () => {
  const one = await item('Tuition G1', '100.00');
  const two = await item('Tuition G2', '200.50', {
    cohort_grade_level_id: grade2,
  });
  const working = await draft({ fee_item_ids: [one, two] });
  expect([working.fee_item_ids.sort(), working.fee_structure_ids]).toEqual([
    [one, two].sort(),
    [],
  ]);
  await publish(working, preparer).expect(403);

  const response = await publish(working);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  const version = data<Version>(response);
  expect(version.fee_item_ids.sort()).toEqual([one, two].sort());
  expect(
    version.lines.sort((a, b) => String(a.name).localeCompare(String(b.name))),
  ).toEqual([
    {
      fee_item_id: one,
      name: 'Tuition G1',
      category: 'tuition',
      amount: '100.00',
    },
    {
      fee_item_id: two,
      name: 'Tuition G2',
      category: 'tuition',
      amount: '200.50',
    },
  ]);
});

it('FR-019.a BP-INVOICE-ISSUE-001 each item line is charged only to learners of its grade, a learner with no line is visibly refused, and each invoice line names its item', async () => {
  const one = await item('Lab G1', '10.00', { name: 'Lab G1' });
  const two = await item('Lab G2', '20.00', { cohort_grade_level_id: grade2 });
  const version = await published({ fee_item_ids: [one, two] });

  const response = await issue(version);
  expect([response.status, response.body]).toMatchObject([
    201,
    { data: { counts: { issued: 2, refused: 1, pending: 0 } } },
  ]);
  expect(await billed(version)).toEqual({
    [learner1]: { total: '10.00', lines: [[one, '10.00']] },
    [learner2]: { total: '20.00', lines: [[two, '20.00']] },
  });
  expect(await batchItems(data<{ id: string }>(response).id)).toEqual({
    [learner1]: { outcome: 'issued', reason: null, items: [one] },
    [learner2]: { outcome: 'issued', reason: null, items: [two] },
    [learner3]: { outcome: 'refused', reason: 'no_applicable_fee', items: [] },
  });
});

it('FR-015.a BP-FEE-POLICY-DRAFT-001 a draft with a fee item of another school, currency, year or grade, a superseded item, or no currency is refused whole', async () => {
  const good = await item('Good G1', '5.00', { name: 'Good G1' });
  const dollars = await item('Dollar G1', '5.00', { currency: 'USD' });
  const nextYear = await item('Next year G1', '5.00', {
    academic_year_id: otherYear,
  });
  const otherGrade = await item('Other grade', '5.00', {
    cohort_grade_level_id: grade2,
  });
  const retired = await item('Retired G1', '6.00', { name: 'Retired G1' });
  await post(preparer, `fee-items/${retired}/supersede`, {
    intent_id: randomUUID(),
    expected_version: 1,
    organization_id: school,
    cohort_grade_level_id: grade1,
    currency: 'KES',
    name: 'Retired G1',
    category: 'tuition',
    amount: '7.00',
    due_rule: 'days_after_issue',
    due_offset: 14,
  }).expect(201);

  // Control: the good item alone joins, so each refusal below is about its partner.
  await draft({ fee_item_ids: [good] });
  const before = await draftCount();
  const refused = [
    { fee_item_ids: [good, siblingItem] },
    { fee_item_ids: [good, dollars] },
    { fee_item_ids: [good, nextYear] },
    { fee_item_ids: [good, retired] },
    { fee_item_ids: [good, randomUUID()] },
    {
      fee_item_ids: [good, otherGrade],
      cohort_all_grades: false,
      cohort_grade_level_id: grade1,
    },
    { fee_item_ids: [good], currency: null },
    { fee_item_ids: [good], cohort_all_grades: false },
  ];
  for (const overrides of refused) {
    const response = await post(
      preparer,
      'fee-policy-drafts',
      draftBody(overrides),
    );
    expect([overrides, response.status]).toEqual([overrides, 400]);
  }
  expect(await draftCount()).toBe(before);
});

it('FR-015.a BP-FEE-POLICY-PUBLISH-001 an item superseded after drafting refuses the publication, which freezes nothing', async () => {
  const id = await item('Trip G1', '3.00', { name: 'Trip G1' });
  const working = await draft({ fee_item_ids: [id] });
  await post(preparer, `fee-items/${id}/supersede`, {
    intent_id: randomUUID(),
    expected_version: 1,
    organization_id: school,
    cohort_grade_level_id: grade1,
    currency: 'KES',
    name: 'Trip G1',
    category: 'tuition',
    amount: '4.00',
    due_rule: 'days_after_issue',
    due_offset: 14,
  }).expect(201);
  const before = await publishedCount();
  await publish(working).expect(400);
  expect(await publishedCount()).toBe(before);
});

it('FR-019.a BP-INVOICE-ISSUE-001 a term-bound item line is charged only by a batch for that term', async () => {
  const id = await item('Exam G1 term 1', '8.00', { term_id: term1 });
  const version = await published({ fee_item_ids: [id] });
  await issue(version, undefined, secondPreparer).expect(422);
  await issue(version, term2, secondPreparer).expect(422);
  expect(await billed(version)).toEqual({});

  const response = await issue(version, term1, secondPreparer);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  expect(await billed(version)).toEqual({
    [learner1]: { total: '8.00', lines: [[id, '8.00']] },
  });
});

it('FR-015.a BP-FEE-POLICY-PUBLISH-001 a legacy draft of fee structures still publishes and charges the whole cohort', async () => {
  const version = await published({ fee_structure_ids: [structure] });
  expect(version.fee_item_ids).toEqual([]);
  await issue(version).expect(201);
  const line = { total: '50.00', lines: [[structure, '50.00']] };
  expect(await billed(version)).toEqual({
    [learner1]: line,
    [learner2]: line,
    [learner3]: line,
  });
});

it('FR-019.a BP-INVOICE-ISSUE-001 a mixed version charges the structure to everyone and the item to its grade', async () => {
  const id = await item('Mixed G1', '100.25', { name: 'Mixed G1' });
  const version = await published({
    fee_structure_ids: [levyStructure],
    fee_item_ids: [id],
  });
  await issue(version).expect(201);
  const levy = { total: '40.00', lines: [[levyStructure, '40.00']] };
  expect(await billed(version)).toEqual({
    [learner1]: {
      total: '140.25',
      lines: [
        [id, '100.25'],
        [levyStructure, '40.00'],
      ].sort(),
    },
    [learner2]: levy,
    [learner3]: levy,
  });
});

/** Edits the policy's working draft and publishes it as the next version. */
async function republish(working: Version, patch: object) {
  const response = await request(server())
    .patch(`/api/v1/finance/fee-policy-drafts/${working.id}`)
    .set('Authorization', bearer(preparer))
    .set('Idempotency-Key', randomUUID())
    .send({ expected_revision: working.revision, ...patch });
  expect([response.status, response.body]).toMatchObject([200, {}]);
  const revised = data<Version>(response);
  const next = await publish(revised);
  expect([next.status, next.body]).toMatchObject([201, {}]);
  return data<Version & { policy_id: string }>(next);
}

/** One policy, published once from a draft holding these structures. */
async function policyOf(structures: string[], named: object = {}) {
  const working = await draft({ fee_structure_ids: structures, ...named });
  const first = await publish(working);
  expect([first.status, first.body]).toMatchObject([201, {}]);
  return { working, first: data<Version & { policy_id: string }>(first) };
}

const bulk = (feeStructureId: string, actor = preparer) =>
  post(actor, 'invoices/bulk', {
    studentIds: [learner1],
    academicYearId: year,
    feeStructureIds: [feeStructureId],
    dueDate: '2026-12-31',
  });

const billedFrom = (versionId: string) =>
  store.invoices.count({
    where: { tenant_id: tenant, fee_policy_version_id: versionId },
  });

it('FR-019.a BP-INVOICE-ISSUE-001 the legacy bulk route refuses a policy whose latest version holds fee items, and never falls back to its older one', async () => {
  const { working, first } = await policyOf([mixedLater], {
    name: 'Grade one fees',
  });
  const id = await item('Later item', '2.00', { name: 'Later item' });
  const latest = await republish(working, { fee_item_ids: [id] });

  const response = await bulk(mixedLater);
  expect(response.status).toBe(409);
  expect(JSON.stringify(response.body)).toContain('Grade one fees');
  expect([await billedFrom(first.id), await billedFrom(latest.id)]).toEqual([
    0, 0,
  ]);
});

it('FR-019.a BP-INVOICE-ISSUE-001 the legacy bulk route bills only the latest version of a policy: a fee it dropped is refused', async () => {
  const { working, first } = await policyOf([droppedLater]);
  const latest = await republish(working, { fee_structure_ids: [keptLater] });

  await bulk(droppedLater).expect(400);
  expect(await billedFrom(first.id)).toBe(0);

  const response = await bulk(keptLater);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  expect(await billedFrom(latest.id)).toBe(1);
});

it('FR-019.a BP-INVOICE-ISSUE-001 the legacy bulk route still bills a structures-only policy', async () => {
  const { first } = await policyOf([untouched]);
  const response = await bulk(untouched);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  expect(await billedFrom(first.id)).toBe(1);
});

it('FR-019.a BP-INVOICE-ISSUE-001 a new batch is issued only from the latest published version of its policy', async () => {
  const id = await item('Versioned G1', '9.00', { name: 'Versioned G1' });
  const working = await draft({ fee_item_ids: [id] });
  const response = await publish(working);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  const first = data<Version>(response);
  const latest = await republish(working, { due_offset: 45 });

  await issue(first, undefined, secondPreparer).expect(409);
  expect(await billedFrom(first.id)).toBe(0);
  await issue(latest, undefined, secondPreparer).expect(201);
  expect(await billedFrom(latest.id)).toBe(1);
});

/** A grade 1 learner who joins the school after a run. */
async function enrolLateLearner() {
  const section = await store.class_sections.findFirstOrThrow({
    where: { tenant_id: tenant, grade_level_id: grade1 },
    select: { id: true },
  });
  await store.students.create({
    data: {
      id: lateLearner,
      tenant_id: tenant,
      organization_id: school,
      admission_number: 'FI-LATE',
      first_name: 'Synthetic',
      last_name: 'Late learner',
    },
  });
  await store.student_enrollments.create({
    data: {
      tenant_id: tenant,
      student_id: lateLearner,
      academic_year_id: year,
      term_id: term1,
      grade_level_id: grade1,
      class_section_id: section.id,
      status: 'enrolled',
      enrollment_date: new Date('2026-02-02'),
    },
  });
}

/** How many charges a learner holds from any version of one policy. */
const chargedByPolicy = (student: string, policyId: string) =>
  store.invoices.count({
    where: {
      tenant_id: tenant,
      student_id: student,
      fee_policy_versions: { is: { policy_id: policyId } },
    },
  });

it('FR-019.a BP-INVOICE-ISSUE-001 after a republish a learner already billed from the policy is refused, and only the late learner is billed, from the latest version', async () => {
  const id = await item('Sports G1', '6.00', { name: 'Sports G1' });
  const { working, first } = await policyOfItems([id]);
  await issue(first, undefined, thirdPreparer).expect(201);
  expect(await chargedByPolicy(learner1, first.policy_id)).toBe(1);

  await enrolLateLearner();
  const latest = await republish(working, { due_offset: 50 });
  const intent = randomUUID();
  const run = await issue(latest, undefined, thirdPreparer, intent);
  expect([run.status, run.body]).toMatchObject([
    201,
    { data: { counts: { issued: 1, refused: 3, pending: 0 } } },
  ]);
  expect(await batchItems(data<{ id: string }>(run).id)).toMatchObject({
    [learner1]: { outcome: 'refused', reason: 'existing_obligation' },
    [lateLearner]: { outcome: 'issued', reason: null },
  });
  expect([
    await chargedByPolicy(learner1, first.policy_id),
    await chargedByPolicy(lateLearner, first.policy_id),
    await billedFrom(latest.id),
  ]).toEqual([1, 1, 1]);

  // A replay of the same intent writes nothing.
  const before = await store.invoices.count({ where: { tenant_id: tenant } });
  await issue(latest, undefined, thirdPreparer, intent).expect(201);
  expect(await store.invoices.count({ where: { tenant_id: tenant } })).toBe(
    before,
  );

  // A term batch of the same policy does not bill the year-wide fee again
  // (BM-142); another policy is unaffected.
  const termRun = await issue(latest, term1, thirdPreparer);
  expect(await batchItems(data<{ id: string }>(termRun).id)).toMatchObject({
    [learner1]: { outcome: 'refused', reason: 'existing_obligation' },
  });
  expect(await chargedByPolicy(learner1, first.policy_id)).toBe(1);
  const other = await item('Trip G1 other', '4.00', {
    name: 'Trip G1 other',
    // Another category: the same one from two policies is a doubt (FR-019.a).
    category: 'transport',
  });
  const another = await policyOfItems([other]);
  await issue(another.first, undefined, thirdPreparer).expect(201);
  expect(await chargedByPolicy(learner1, another.first.policy_id)).toBe(1);
});

it('FR-015.a BP-FEE-POLICY-DRAFT-001 BP-FEE-POLICY-PUBLISH-001 items of two terms are refused at draft write and at publication, naming the terms', async () => {
  const early = await item('Books T1', '1.00', { term_id: term1 });
  const late = await item('Books T2', '2.00', { term_id: term2 });
  const before = await draftCount();
  const refused = await post(
    preparer,
    'fee-policy-drafts',
    draftBody({ fee_item_ids: [early, late] }),
  );
  expect(refused.status).toBe(400);
  expect(JSON.stringify(refused.body)).toContain(
    'FINANCE.FEE_POLICY.AMBIGUOUS',
  );
  expect(JSON.stringify(refused.body)).toContain('Term 1, Term 2');
  expect(await draftCount()).toBe(before);

  const working = await draft({ fee_item_ids: [early] });
  await request(server())
    .patch(`/api/v1/finance/fee-policy-drafts/${working.id}`)
    .set('Authorization', bearer(preparer))
    .set('Idempotency-Key', randomUUID())
    .send({
      expected_revision: working.revision,
      fee_item_ids: [early, late],
    })
    .expect(400);

  // A draft stored before this rule cannot be published either.
  await store.fee_policy_versions.update({
    where: { id: working.id },
    data: { fee_item_ids: [early, late] },
  });
  const published = await publishedCount();
  const response = await publish(working);
  expect(response.status).toBe(400);
  expect(JSON.stringify(response.body)).toContain('Term 1, Term 2');
  expect(await publishedCount()).toBe(published);
});

/** One policy, published once from a draft holding these items. */
async function policyOfItems(items: string[]) {
  const working = await draft({ fee_item_ids: items });
  const response = await publish(working);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  return { working, first: data<Version & { policy_id: string }>(response) };
}

/** A grade 3 item, and a grade 3 policy of the given items. */
const gradeThreeItem = (name: string, amount: string, term?: string) =>
  item(name, amount, {
    cohort_grade_level_id: grade3,
    name,
    ...(term ? { term_id: term } : {}),
  });

async function gradeThreePolicy(items: string[]) {
  const working = await draft({
    fee_item_ids: items,
    cohort_all_grades: false,
    cohort_grade_level_id: grade3,
  });
  const response = await publish(working);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  return { working, first: data<Version & { policy_id: string }>(response) };
}

/** What one batch did for one learner: outcome, billed lines and lines already billed. */
async function result(run: request.Response, student: string) {
  const row = await store.finance_obligation_batch_items.findFirstOrThrow({
    where: {
      tenant_id: tenant,
      batch_id: data<{ id: string }>(run).id,
      student_id: student,
    },
  });
  const lines = row.invoice_id
    ? await store.invoice_items.findMany({
        where: { tenant_id: tenant, invoice_id: row.invoice_id },
        select: { description: true },
      })
    : [];
  return {
    outcome: row.outcome,
    reason: row.refusal_reason,
    billed: lines.map((line) => line.description).sort(),
    already: row.already_billed_lines,
  };
}

const chargedLines = (student: string, itemId: string) =>
  store.invoice_items.count({
    where: {
      tenant_id: tenant,
      source_fee_item_id: itemId,
      invoices: { is: { student_id: student } },
    },
  });

it('FR-019.a BP-INVOICE-ISSUE-001 a year-wide line billed by a year batch is not billed again by a term batch, which bills only its own term line', async () => {
  const issuer = yearIssuers[0];
  const yearly = await gradeThreeItem('Yearly A', '30.00');
  const { working, first } = await gradeThreePolicy([yearly]);
  await issue(first, undefined, issuer).expect(201);
  expect(await chargedLines(learner3, yearly)).toBe(1);

  const termly = await gradeThreeItem('Term one A', '7.00', term1);
  const latest = await republish(working, {
    fee_item_ids: [yearly, termly],
  });
  const run = await issue(latest, term1, issuer);
  expect(run.status).toBe(201);
  expect(await result(run, learner3)).toEqual({
    outcome: 'issued',
    reason: null,
    billed: ['Term one A'],
    already: ['Yearly A'],
  });
  expect(await chargedLines(learner3, yearly)).toBe(1);
});

it('FR-019.a BP-INVOICE-ISSUE-001 a year-wide line billed by a term batch is not billed again by a year batch, and a replay writes nothing', async () => {
  const issuer = yearIssuers[1];
  const yearly = await gradeThreeItem('Yearly B', '31.00');
  const { first } = await gradeThreePolicy([yearly]);
  const intent = randomUUID();
  await issue(first, term1, issuer, intent).expect(201);
  const count = () => store.invoices.count({ where: { tenant_id: tenant } });
  const before = await count();
  await issue(first, term1, issuer, intent).expect(201);
  expect(await count()).toBe(before);

  const run = await issue(first, undefined, issuer);
  expect(run.status).toBe(201);
  expect(await result(run, learner3)).toEqual({
    outcome: 'refused',
    reason: 'existing_obligation',
    billed: [],
    already: ['Yearly B'],
  });
  expect(await chargedLines(learner3, yearly)).toBe(1);
});

it('FR-019.a BP-INVOICE-ISSUE-001 two term batches bill each term line once and the year-wide line once in total; another policy is unaffected', async () => {
  const issuer = yearIssuers[2];
  const section = await store.class_sections.findFirstOrThrow({
    where: { tenant_id: tenant, grade_level_id: grade3 },
    select: { id: true },
  });
  await store.students.create({
    data: {
      id: termLearner,
      tenant_id: tenant,
      organization_id: school,
      admission_number: 'FI-TERM',
      first_name: 'Synthetic',
      last_name: 'Term learner',
    },
  });
  // One active enrolment a year: the school moves its term as the year goes.
  const enrolment = await store.student_enrollments.create({
    data: {
      tenant_id: tenant,
      student_id: termLearner,
      academic_year_id: year,
      term_id: term1,
      grade_level_id: grade3,
      class_section_id: section.id,
      status: 'enrolled',
      enrollment_date: new Date('2026-01-12'),
    },
  });
  const yearly = await gradeThreeItem('Yearly C', '32.00');
  const one = await gradeThreeItem('Term one C', '8.00', term1);
  const { working, first } = await gradeThreePolicy([yearly, one]);
  const firstRun = await issue(first, term1, issuer);
  expect(await result(firstRun, termLearner)).toEqual({
    outcome: 'issued',
    reason: null,
    billed: ['Term one C', 'Yearly C'],
    already: [],
  });

  const two = await gradeThreeItem('Term two C', '9.00', term2);
  const latest = await republish(working, { fee_item_ids: [yearly, two] });
  await store.student_enrollments.update({
    where: { id: enrolment.id },
    data: { term_id: term2 },
  });
  const secondRun = await issue(latest, term2, issuer);
  expect(await result(secondRun, termLearner)).toEqual({
    outcome: 'issued',
    reason: null,
    billed: ['Term two C'],
    already: ['Yearly C'],
  });
  expect([
    await chargedLines(termLearner, yearly),
    await chargedLines(termLearner, one),
    await chargedLines(termLearner, two),
  ]).toEqual([1, 1, 1]);

  // Another category: the same one from two policies is a doubt (FR-019.a).
  const other = await item('Yearly other', '2.00', {
    cohort_grade_level_id: grade3,
    name: 'Yearly other',
    category: 'transport',
  });
  const another = await gradeThreePolicy([other]);
  const otherRun = await issue(another.first, term2, issuer);
  expect(await result(otherRun, termLearner)).toMatchObject({
    outcome: 'issued',
    billed: ['Yearly other'],
    already: [],
  });
});

type Preview = Version & {
  preview_incomplete?: boolean;
  missing_fees?: string[];
};

/** The approver's read of one draft, and its entry in the draft list. */
async function preview(draftId: string) {
  const get = (path: string) =>
    request(server())
      .get(`/api/v1/finance/${path}`)
      .set('Authorization', bearer(approver));
  const one = await get(`fee-policy-drafts/${draftId}`);
  expect([one.status, one.status === 200 ? null : one.body]).toEqual([
    200,
    null,
  ]);
  const list = await get(
    `fee-policy-drafts?academic_year_id=${year}&status=draft&limit=100`,
  );
  expect([list.status, list.status === 200 ? null : list.body]).toEqual([
    200,
    null,
  ]);
  const listed = data<{ data: Preview[] }>(list).data.find(
    (row) => row.id === draftId,
  );
  const single = data<Preview>(one);
  const shown = (row?: Preview) => [
    row?.lines,
    row?.preview_incomplete,
    row?.missing_fees,
  ];
  expect(shown(listed)).toEqual(shown(single));
  return single;
}

it('FR-015.b BP-FEE-POLICY-DRAFT-001 BP-FEE-POLICY-PUBLISH-001 the preview of a draft of structures and items is line for line what publication freezes', async () => {
  const id = await item('Preview item', '42.05', { name: 'Preview item' });
  const working = await draft({
    fee_structure_ids: [levyStructure, structure],
    fee_item_ids: [id],
  });
  const shown = await preview(working.id);
  expect([shown.preview_incomplete, shown.missing_fees]).toEqual([false, []]);
  expect(shown.lines.map((line) => line.amount).sort()).toEqual([
    '40.00',
    '42.05',
    '50.00',
  ]);

  const response = await publish(working);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  expect(data<Version>(response).lines).toEqual(shown.lines);
});

it('FR-015.b BP-FEE-POLICY-DRAFT-001 a draft of structures only is previewed', async () => {
  const working = await draft({ fee_structure_ids: [structure] });
  const shown = await preview(working.id);
  expect([shown.lines, shown.preview_incomplete]).toEqual([
    [
      {
        fee_structure_id: structure,
        billing_frequency: 'annual',
        name: 'Activity levy',
        category: 'levy',
        amount: '50.00',
      },
    ],
    false,
  ]);
});

it('FR-015.b BP-FEE-POLICY-DRAFT-001 BP-FEE-POLICY-PUBLISH-001 a fee that cannot be resolved marks the preview incomplete and refuses publication, naming the same fees', async () => {
  const gone = randomUUID();
  await store.fee_structures.create({
    data: {
      id: gone,
      tenant_id: tenant,
      organization_id: school,
      academic_year_id: year,
      name: 'Withdrawn levy',
      category: 'levy',
      amount: '15.00',
      billing_frequency: 'annual',
      is_active: true,
    },
  });
  const id = await item('Replaced item', '3.00', { name: 'Replaced item' });
  const working = await draft({
    fee_structure_ids: [structure, gone],
    fee_item_ids: [id],
  });
  await store.fee_structures.update({
    where: { id: gone },
    data: { is_active: false },
  });
  await post(preparer, `fee-items/${id}/supersede`, {
    intent_id: randomUUID(),
    expected_version: 1,
    organization_id: school,
    cohort_grade_level_id: grade1,
    currency: 'KES',
    name: 'Replaced item',
    category: 'tuition',
    amount: '4.00',
    due_rule: 'days_after_issue',
    due_offset: 14,
  }).expect(201);

  const shown = await preview(working.id);
  expect([shown.preview_incomplete, shown.missing_fees?.sort()]).toEqual([
    true,
    ['Replaced item', 'Withdrawn levy'],
  ]);
  expect(shown.lines.map((line) => line.name)).toEqual(['Activity levy']);

  const before = await publishedCount();
  const response = await publish(working);
  expect(response.status).toBe(400);
  expect(JSON.stringify(response.body)).toContain('Withdrawn levy');
  expect(JSON.stringify(response.body)).toContain('Replaced item');
  expect(await publishedCount()).toBe(before);
});

/** Moves the grade 3 learner's one active enrolment to a term. */
const moveToTerm = (term: string) =>
  store.student_enrollments.updateMany({
    where: { tenant_id: tenant, student_id: learner3 },
    data: { term_id: term },
  });

async function structurePolicy(structure: string) {
  const working = await draft({
    fee_structure_ids: [structure],
    cohort_all_grades: false,
    cohort_grade_level_id: grade3,
  });
  const response = await publish(working);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  return { working, first: data<Version & { policy_id: string }>(response) };
}

it('FR-019.a BP-INVOICE-ISSUE-001 an item superseded before its first bill is still billed once: the lineage, not the row, is what was billed', async () => {
  const issuer = periodIssuers[0];
  const firstRow = await gradeThreeItem('Lineage levy', '40.00');
  const { working, first } = await gradeThreePolicy([firstRow]);
  const replaced = await post(preparer, `fee-items/${firstRow}/supersede`, {
    intent_id: randomUUID(),
    expected_version: 1,
    organization_id: school,
    cohort_grade_level_id: grade3,
    currency: 'KES',
    name: 'Lineage levy',
    category: 'tuition',
    amount: '45.00',
    due_rule: 'days_after_issue',
    due_offset: 14,
  });
  expect([replaced.status, replaced.body]).toMatchObject([201, {}]);
  const secondRow = data<{ id: string }>(replaced).id;
  await moveToTerm(term1);
  await issue(first, undefined, issuer).expect(201);
  expect(await chargedLines(learner3, firstRow)).toBe(1);

  const latest = await republish(working, { fee_item_ids: [secondRow] });
  const run = await issue(latest, term1, issuer);
  expect(await result(run, learner3)).toEqual({
    outcome: 'refused',
    reason: 'existing_obligation',
    billed: [],
    already: ['Lineage levy'],
  });
  expect(await chargedLines(learner3, secondRow)).toBe(0);

  // Once the lineage is billed the item can no longer be replaced.
  const late = await supersede(secondRow, 2, 'Lineage levy', '50.00');
  expect(late.status).toBe(409);
});

const supersede = (id: string, version: number, name: string, amount: string) =>
  post(preparer, `fee-items/${id}/supersede`, {
    intent_id: randomUUID(),
    expected_version: version,
    organization_id: school,
    cohort_grade_level_id: grade3,
    currency: 'KES',
    name,
    category: 'tuition',
    amount,
    due_rule: 'days_after_issue',
    due_offset: 14,
  });

it('FR-019.a BP-INVOICE-ISSUE-001 a per-term structure is billed once in each term, never twice in a term, and only by a term batch', async () => {
  const issuer = periodIssuers[1];
  const { working, first } = await structurePolicy(termFee);
  await moveToTerm(term1);
  await issue(first, undefined, periodIssuers[3]).expect(422);
  const one = await issue(first, term1, issuer);
  expect(await result(one, learner3)).toMatchObject({
    outcome: 'issued',
    billed: ['Term tuition'],
  });

  const latest = await republish(working, { due_offset: 41 });
  const again = await issue(latest, term1, issuer);
  expect(await result(again, learner3)).toMatchObject({
    outcome: 'refused',
    reason: 'existing_obligation',
  });
  await moveToTerm(term2);
  // The replaced version never issues again.
  await issue(first, term2, periodIssuers[3]).expect(409);
  const intent = randomUUID();
  const two = await issue(latest, term2, issuer, intent);
  const charged = () =>
    store.invoices.count({
      where: { tenant_id: tenant, student_id: learner3 },
    });
  const after = await charged();
  const replay = await issue(latest, term2, issuer, intent).expect(201);
  expect(data<{ id: string }>(replay).id).toBe(data<{ id: string }>(two).id);
  expect(await charged()).toBe(after);
  expect(await result(two, learner3)).toEqual({
    outcome: 'issued',
    reason: null,
    billed: ['Term tuition'],
    already: [],
  });
  const terms = await store.invoices.findMany({
    where: {
      tenant_id: tenant,
      student_id: learner3,
      fee_policy_versions: { is: { policy_id: first.policy_id } },
    },
    select: { term_id: true },
  });
  expect(terms.map((invoice) => invoice.term_id).sort()).toEqual(
    [term1, term2].sort(),
  );
});

it('FR-019.a BP-INVOICE-ISSUE-001 an annual structure is billed once across both terms', async () => {
  const issuer = periodIssuers[2];
  const { first } = await structurePolicy(yearFee);
  await moveToTerm(term1);
  const one = await issue(first, term1, issuer);
  expect(await result(one, learner3)).toMatchObject({
    outcome: 'issued',
    billed: ['Annual levy'],
  });
  await moveToTerm(term2);
  const two = await issue(first, term2, issuer);
  expect(await result(two, learner3)).toEqual({
    outcome: 'refused',
    reason: 'existing_obligation',
    billed: [],
    already: ['Annual levy'],
  });
});

it('FR-019.a BP-INVOICE-ISSUE-001 a per-term line and a yearly line of one version are each billed at their own frequency', async () => {
  const issuer = periodIssuers[4];
  // Its own two fees: the shared ones are billed to this learner by other
  // policies above, and a fee is billed once over all of them.
  const own = [
    await ownStructure('Own tuition', 'per_term'),
    await ownStructure('Own levy', 'annual'),
  ];
  const { first } = await policyOf(own, {
    cohort_all_grades: false,
    cohort_grade_level_id: grade3,
  });
  await moveToTerm(term1);
  const one = await issue(first, term1, issuer);
  expect(await result(one, learner3)).toMatchObject({
    outcome: 'issued',
    billed: ['Own levy', 'Own tuition'],
  });
  await moveToTerm(term2);
  const two = await issue(first, term2, issuer);
  expect(await result(two, learner3)).toEqual({
    outcome: 'issued',
    reason: null,
    billed: ['Own tuition'],
    already: ['Own levy'],
  });
});

it('FR-019.a BP-INVOICE-ISSUE-001 a learner withdrawn before the run is not billed', async () => {
  const issuer = periodIssuers[5];
  const { first } = await structurePolicy(yearFee);
  await moveToTerm(term1);
  const enrolment = (status: string) =>
    store.student_enrollments.updateMany({
      where: { tenant_id: tenant, student_id: learner3 },
      data: { status },
    });
  await enrolment('withdrawn');
  const run = await issue(first, term1, issuer);
  await enrolment('enrolled');
  expect([run.status, run.body]).toMatchObject([201, {}]);
  expect(
    await store.finance_obligation_batch_items.count({
      where: {
        tenant_id: tenant,
        batch_id: data<{ id: string }>(run).id,
        student_id: learner3,
      },
    }),
  ).toBe(0);
  expect(
    await store.invoices.count({
      where: {
        tenant_id: tenant,
        student_id: learner3,
        fee_policy_versions: { is: { policy_id: first.policy_id } },
      },
    }),
  ).toBe(0);
});

it('FR-019.a BP-INVOICE-ISSUE-001 a published version holding a frequency with no billing period is refused at the batch and bills nobody', async () => {
  const issuer = periodIssuers[5];
  const { first } = await structurePolicy(yearFee);
  const row = await store.fee_policy_versions.findFirstOrThrow({
    where: { tenant_id: tenant, id: first.id },
  });
  const odd = await store.fee_policy_versions.create({
    data: {
      ...row,
      id: randomUUID(),
      version_no: Number(row.version_no) + 1,
      revision: row.revision + 1,
      lines: (row.lines as Array<Record<string, unknown>>).map((line) => ({
        ...line,
        billing_frequency: 'per_semester',
      })) as never,
    },
  });
  await moveToTerm(term1);
  const refused = await issue({ ...first, id: odd.id }, term1, issuer);
  expect(refused.status).toBe(422);
  expect(JSON.stringify(refused.body)).toContain('Annual levy (per_semester)');
  expect(await billed({ ...first, id: odd.id })).toEqual({});
});

/** A structure of this school that no other case touches. */
async function ownStructure(name: string, billing_frequency: string) {
  const row = await store.fee_structures.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      academic_year_id: year,
      name,
      category: 'levy',
      amount: '25.00',
      billing_frequency,
      is_active: true,
    },
  });
  return row.id;
}

const liveFrequency = (id: string, billing_frequency: string) =>
  store.fee_structures.update({ where: { id }, data: { billing_frequency } });

it('FR-019.a BP-INVOICE-ISSUE-001 BP-FEE-POLICY-PUBLISH-001 the frequency is frozen at publication: a later change of the live row changes nothing', async () => {
  const issuer = periodIssuers[6];
  const id = await ownStructure('Frozen tuition', 'per_term');
  const { first } = await structurePolicy(id);
  expect(first.lines).toEqual([
    expect.objectContaining({ billing_frequency: 'per_term' }),
  ]);
  await liveFrequency(id, 'annual');
  for (const term of [term1, term2]) {
    await moveToTerm(term);
    const run = await issue(first, term, issuer);
    expect(await result(run, learner3)).toMatchObject({
      outcome: 'issued',
      billed: ['Frozen tuition'],
    });
  }
});

it('FR-019.a BP-INVOICE-ISSUE-001 a version published without a frozen frequency is refused by name and writes nothing', async () => {
  const issuer = periodIssuers[7];
  const { first } = await structurePolicy(
    await ownStructure('Old levy', 'annual'),
  );
  const row = await store.fee_policy_versions.findFirstOrThrow({
    where: { tenant_id: tenant, id: first.id },
  });
  const old = await store.fee_policy_versions.create({
    data: {
      ...row,
      id: randomUUID(),
      version_no: Number(row.version_no) + 1,
      revision: row.revision + 1,
      fee_structure_ids: row.fee_structure_ids,
      lines: (row.lines as Array<Record<string, unknown>>).map((line) => ({
        fee_structure_id: line.fee_structure_id,
        name: line.name,
        category: line.category,
        amount: line.amount,
      })) as never,
    },
  });
  await moveToTerm(term1);
  const batches = () =>
    store.finance_obligation_batches.count({ where: { tenant_id: tenant } });
  const before = await batches();
  const response = await issue({ ...first, id: old.id }, term1, issuer);
  expect(response.status).toBe(422);
  expect(JSON.stringify(response.body)).toContain(
    `Version ${old.version_no} of the fee policy`,
  );
  expect(JSON.stringify(response.body)).toContain('publish it again');
  expect(await batches()).toBe(before);
});

/** A structure that a published version holds. */
async function heldStructure(name: string) {
  const id = await ownStructure(name, 'annual');
  await structurePolicy(id);
  return id;
}

const storedTerms = async (id: string) => {
  const row = await store.fee_structures.findFirstOrThrow({
    where: { id, tenant_id: tenant },
  });
  return [row.billing_frequency, row.is_active];
};

it('FR-014 BP-FEE-ITEM-AC-001 the legacy update path does not change a structure held by a published version', async () => {
  const id = await heldStructure('Held levy');
  await expect(
    updateLegacyFeeStructure(store as never, tenant, id, {
      billing_frequency: 'per_term',
    }),
  ).rejects.toMatchObject({ status: 409 });
  expect(await storedTerms(id)).toEqual(['annual', true]);
});

it('FR-014 BP-FEE-ITEM-AC-001 a structure held by a published version is not reactivated by a create', async () => {
  const id = await heldStructure('Retired levy');
  await store.fee_structures.update({
    where: { id },
    data: { is_active: false },
  });
  await expect(
    createFinanceFeeStructureSerialized(store as never, tenant, {
      name: 'Retired levy',
      category: 'levy',
      amount: '25.00',
      billing_frequency: 'per_term',
      academic_year_id: year,
      organization_id: school,
    } as never),
  ).rejects.toMatchObject({ status: 409 });
  expect(await storedTerms(id)).toEqual(['annual', false]);
});

it('FR-019.a BP-INVOICE-ISSUE-001 BP-FEE-POLICY-PUBLISH-001 a monthly structure marks the preview incomplete by name and frequency and is refused at publication', async () => {
  const working = await draft({ fee_structure_ids: [structure, monthFee] });
  const shown = await preview(working.id);
  expect([shown.preview_incomplete, shown.missing_fees]).toEqual([
    true,
    ['Monthly bus (monthly)'],
  ]);
  expect(shown.lines.map((line) => line.name)).toEqual(['Activity levy']);
  const before = await publishedCount();
  const response = await publish(working);
  expect(response.status).toBe(400);
  expect(JSON.stringify(response.body)).toContain('Monthly bus (monthly)');
  expect(await publishedCount()).toBe(before);
});

const replaces = (id: string, replaced: string) =>
  updateFinanceFeeStructureSerialized(
    store as never,
    tenant,
    id,
    { replaces_fee_structure_id: replaced },
    undefined,
    approver,
  );

const refusedAs = (reason: string, name: string) => ({
  outcome: 'refused',
  reason,
  billed: [],
  already: [name],
});

it('FR-019.a BP-INVOICE-ISSUE-001 a replaced annual structure is not billed again: unrecorded it is refused by name, recorded it is billed by lineage', async () => {
  const issuer = periodIssuers[8];
  const old = await ownStructure('Probe levy', 'annual');
  const { working, first } = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(first, undefined, issuer).expect(201);
  const corrected = await ownStructure('Probe levy revised', 'annual');
  const latest = await republish(working, { fee_structure_ids: [corrected] });
  await moveToTerm(term2);
  const unrecorded = await issue(latest, term2, issuer);
  expect(await result(unrecorded, learner3)).toEqual(
    refusedAs('unrecorded_fee_replacement', 'Probe levy revised'),
  );
  await replaces(corrected, old);
  const recorded = await issue(latest, term2, issuer);
  expect(await result(recorded, learner3)).toEqual(
    refusedAs(
      'existing_obligation',
      'Probe levy revised (already billed as Probe levy)',
    ),
  );
  // The relation is recorded once.
  const other = await ownStructure('Another levy', 'annual');
  await expect(replaces(corrected, other)).rejects.toMatchObject({
    status: 409,
  });
});

it('FR-019.a BP-INVOICE-ISSUE-001 BP-FEE-POLICY-PUBLISH-001 a replacement carries the lineage of its chain, and one lineage is never published twice', async () => {
  const first = await ownStructure('Chain levy', 'annual');
  const create = (name: string, replaced: string) =>
    createFinanceFeeStructureSerialized(store as never, tenant, {
      name,
      category: 'levy',
      amount: '30.00',
      billing_frequency: 'annual',
      academic_year_id: year,
      organization_id: school,
      replaces_fee_structure_id: replaced,
    } as never);
  const second = await create('Chain levy two', first);
  const third = await create('Chain levy three', second.id);
  expect([second.lineage_id, third.lineage_id]).toEqual([first, first]);
  await expect(create('Chain levy four', randomUUID())).rejects.toMatchObject({
    status: 404,
  });
  const response = await publish(
    await draft({ fee_structure_ids: [first, third.id] }),
  );
  expect(response.status).toBe(400);
  expect(JSON.stringify(response.body)).toContain(
    '(replaces another fee listed)',
  );
});

it('FR-019.a BP-INVOICE-ISSUE-001 a term batch does not bill a per-term structure again after an invoice without a term', async () => {
  const issuer = periodIssuers[9];
  const { first } = await structurePolicy(
    await ownStructure('Untermed tuition', 'per_term'),
  );
  await moveToTerm(term1);
  await issue(first, term1, issuer).expect(201);
  await store.invoices.updateMany({
    where: { tenant_id: tenant, fee_policy_version_id: first.id },
    data: { term_id: null },
  });
  await moveToTerm(term2);
  const run = await issue(first, term2, issuer);
  expect(await result(run, learner3)).toEqual(
    refusedAs('existing_obligation', 'Untermed tuition'),
  );
});

it('FR-016 BP-FEE-POLICY-PUBLISH-001 publishing an unchanged draft again replaces a version that has no frozen frequency', async () => {
  const working = await draft({ fee_structure_ids: [structure] });
  const row = await store.fee_policy_versions.findFirstOrThrow({
    where: { tenant_id: tenant, id: working.id },
  });
  const old = await store.fee_policy_versions.create({
    data: {
      ...row,
      id: randomUUID(),
      status: 'published',
      version_no: 1,
      published_by: approver,
      published_at: new Date(),
      lines: [
        {
          fee_structure_id: structure,
          name: 'Activity levy',
          category: 'levy',
          amount: '50.00',
        },
      ],
    },
  });
  await publish(working, preparer).expect(403);
  const response = await publish(working);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  const next = data<Version & { version_no: number }>(response);
  expect([next.id === old.id, next.version_no]).toEqual([false, 2]);
  expect(next.lines).toEqual([
    expect.objectContaining({ billing_frequency: 'annual' }),
  ]);
});

async function termNeed(version: Version) {
  const shown = await request(server())
    .get(`/api/v1/finance/fee-policy-drafts/${version.id}`)
    .set('Authorization', bearer(preparer))
    .expect(200);
  const read = data<{
    requires_term: boolean;
    term_choices: { name: string }[];
  }>(shown);
  return [read.requires_term, read.term_choices.map((term) => term.name)];
}

it('FR-019 BP-INVOICE-ISSUE-001 the version read offers the year terms only when a line needs one', async () => {
  const both = ['Term 1', 'Term 2'];
  const perTerm = await ownStructure('Choice tuition', 'per_term');
  const bound = await item('Choice bound', '10.00', { term_id: term1 });
  expect(await termNeed((await policyOf([perTerm])).first as Version)).toEqual([
    true,
    both,
  ]);
  expect(await termNeed(await published({ fee_item_ids: [bound] }))).toEqual([
    true,
    both,
  ]);
  expect(
    await termNeed((await policyOf([structure])).first as Version),
  ).toEqual([false, []]);
});

it.each(['term first', 'year first', 'overlap'])(
  'FR-019.a unrelated periods: %s',
  async (order) => {
    await moveToTerm(term1);
    const term = await gradeThreeItem(`Term ${order}`, '13.00', term1);
    const annual = await gradeThreeItem(`Year ${order}`, '25.00');
    const one = await gradeThreePolicy([term]);
    const two = await gradeThreePolicy([annual]);
    const byTerm = () => issue(one.first, term1).expect(201);
    const byYear = () => issue(two.first).expect(201);
    if (order === 'overlap') await Promise.all([byTerm(), byYear()]);
    else if (order === 'term first') {
      await byTerm();
      await byYear();
    } else {
      await byYear();
      await byTerm();
    }
    for (const id of [term, annual])
      expect(await chargedLines(learner3, id)).toBe(1);
    const totals = await store.invoices.aggregate({
      where: {
        tenant_id: tenant,
        organization_id: school,
        student_id: learner3,
        status: 'pending',
      },
      _sum: { balance: true },
    });
    expect(totals._sum.balance?.toFixed(2)).toBe('38.00');
  },
);

const choices = (principal: string, query: object) =>
  request(server())
    .get('/api/v1/finance/fee-policy-choices')
    .query(query)
    .set('Authorization', bearer(principal));

type Choices = Record<
  'schools' | 'academic_years' | 'terms' | 'grade_levels' | 'fee_structures',
  Array<{ id: string; currency?: string | null }>
>;

it('FR-015 mixed grants never expose another school’s drafting choices', async () => {
  const fee = await item('Private tuition', '10.00');
  await store.terms.update({
    where: { id: term1 },
    data: { source_calendar_organization_id: school },
  });
  const ask = { academic_year_id: year };
  const read = async (who: string) =>
    data<Choices & { fee_items: { id: string }[] }>(
      await choices(who, ask).expect(200),
    );
  const mixed = await read(mixedHolder);
  const own = await read(preparer);
  expect(own.terms.map((row) => row.id)).toContain(term1);
  expect(own.fee_items.map((row) => row.id)).toContain(fee);
  expect(mixed.terms.map((row) => row.id)).not.toContain(term1);
  expect(mixed.fee_items.map((row) => row.id)).not.toContain(fee);
});

it('FR-015 the fee screens read their choices under the stored grant: school-scoped, no terms for a publisher, refused otherwise', async () => {
  const ask = { academic_year_id: year };
  const drafter = await choices(preparer, ask).expect(200);
  const seen = data<Choices>(drafter);
  const ids = (rows: Array<{ id: string }>) => rows.map((row) => row.id);
  expect(ids(seen.schools)).toEqual([school]);
  expect(ids(seen.academic_years)).toContain(year);
  expect(ids(seen.terms)).toEqual(expect.arrayContaining([term1, term2]));
  expect(ids(seen.grade_levels)).toContain(grade1);
  expect(ids(seen.grade_levels)).not.toContain(siblingGrade);
  expect(ids(seen.fee_structures)).toContain(structure);
  const publisher = data<Choices>(await choices(approver, ask).expect(200));
  expect(publisher.terms).toEqual([]);
  await choices(labelBursar, ask).expect(403);
  await choices(preparer, { organization_id: sibling }).expect(400);
  await choices(preparer, { limit: 101 }).expect(400);
});

it('FR-019.a recording the replacement on the real route leaves the refused learner billed exactly once', async () => {
  const issuer = periodIssuers[10];
  const old = await ownStructure('Exam levy', 'annual');
  const { working, first } = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(first, undefined, issuer).expect(201);
  const corrected = await ownStructure('Exam levy revised', 'annual');
  const latest = await republish(working, { fee_structure_ids: [corrected] });
  await moveToTerm(term2);
  const refused = await issue(latest, term2, issuer);
  expect(await result(refused, learner3)).toEqual(
    refusedAs('unrecorded_fee_replacement', 'Exam levy revised'),
  );
  await request(server())
    .patch(`/api/v1/finance/fee-structures/${corrected}`)
    .set('Authorization', bearer(labelPublisher))
    .set('Idempotency-Key', randomUUID())
    .send({ replaces_fee_structure_id: old })
    .expect(200);
  await issue(latest, term2, issuer).expect(201);
  const lines = await store.invoice_items.findMany({
    where: {
      tenant_id: tenant,
      fee_structure_id: { in: [old, corrected] },
      invoices: { student_id: learner3 },
    },
  });
  expect(lines).toHaveLength(1);
});

/** FR-019.a: a fee billed in term 1, then another put in its place for term 2. */
async function billedThenSwapped(
  issuer: string,
  old: { fee_structure_ids?: string[]; fee_item_ids?: string[] },
  next: { fee_structure_ids?: string[]; fee_item_ids?: string[] },
) {
  const { working, first } = await structureOrItemPolicy(old);
  await moveToTerm(term1);
  await issue(first, undefined, issuer).expect(201);
  const latest = await republish(working, {
    fee_structure_ids: [],
    fee_item_ids: [],
    ...next,
  });
  await moveToTerm(term2);
  return async () => result(await issue(latest, term2, issuer), learner3);
}

async function structureOrItemPolicy(fees: object) {
  const working = await draft({
    fee_structure_ids: [],
    cohort_all_grades: false,
    cohort_grade_level_id: grade3,
    ...fees,
  });
  const response = await publish(working);
  expect([response.status, response.body]).toMatchObject([201, {}]);
  return { working, first: data<Version & { policy_id: string }>(response) };
}

const gradeItem = (name: string, replaced: Record<string, string> = {}) =>
  item(name, '30.00', {
    cohort_grade_level_id: grade3,
    category: 'levy',
    ...replaced,
  });

const patchStructure = (id: string, body: object) =>
  request(server())
    .patch(`/api/v1/finance/fee-structures/${id}`)
    .set('Authorization', bearer(labelPublisher))
    .set('Idempotency-Key', randomUUID())
    .send(body);

it('FR-019.a a billed structure replaced by a fee item is refused until recorded, then billed once', async () => {
  const issuer = periodIssuers[11];
  const old = await ownStructure('Swap levy', 'annual');
  const run = await billedThenSwapped(
    issuer,
    { fee_structure_ids: [old] },
    { fee_item_ids: [await gradeItem('Swap levy item')] },
  );
  expect(await run()).toEqual(
    refusedAs('unrecorded_fee_replacement', 'Swap levy item'),
  );
  // The second half starts unbilled: 'Swap levy' would else be its doubt.
  await nothingBilled();
  const recorded = await billedThenSwapped(
    issuer,
    {
      fee_structure_ids: [await ownStructure('Swap levy two', 'annual')],
    },
    {
      fee_item_ids: [
        await gradeItem('Swap levy recorded', {
          replaces_fee_structure_id: await store.fee_structures
            .findFirstOrThrow({
              where: { tenant_id: tenant, name: 'Swap levy two' },
            })
            .then((row) => row.id),
        }),
      ],
    },
  );
  expect(await recorded()).toEqual(
    refusedAs(
      'existing_obligation',
      'Swap levy recorded (already billed as Swap levy two)',
    ),
  );
});

it('FR-019.a a billed fee item replaced by a structure is refused until recorded on the structure route', async () => {
  const issuer = periodIssuers[12];
  const old = await gradeItem('Reverse levy');
  const next = await ownStructure('Reverse levy structure', 'annual');
  const run = await billedThenSwapped(
    issuer,
    { fee_item_ids: [old] },
    { fee_structure_ids: [next] },
  );
  expect(await run()).toEqual(
    refusedAs('unrecorded_fee_replacement', 'Reverse levy structure'),
  );
  await patchStructure(next, { replaces_fee_item_id: old }).expect(200);
  expect(await run()).toEqual(
    refusedAs(
      'existing_obligation',
      'Reverse levy structure (already billed as Reverse levy)',
    ),
  );
});

it('FR-019.a A billed, B unrecorded, C replacing B is still refused; linking B to A closes the gap', async () => {
  const issuer = periodIssuers[13];
  const a = await ownStructure('Hole levy A', 'annual');
  const b = await ownStructure('Hole levy B', 'annual');
  const c = await ownStructure('Hole levy C', 'annual');
  await patchStructure(c, { replaces_fee_structure_id: b }).expect(200);
  const run = await billedThenSwapped(
    issuer,
    { fee_structure_ids: [a] },
    { fee_structure_ids: [c] },
  );
  expect(await run()).toEqual(
    refusedAs('unrecorded_fee_replacement', 'Hole levy C'),
  );
  await patchStructure(b, { replaces_fee_structure_id: a }).expect(200);
  expect(await run()).toEqual(
    refusedAs(
      'existing_obligation',
      'Hole levy C (already billed as Hole levy A)',
    ),
  );
});

it('FR-019.a a recorded target that was never billed lifts nothing', async () => {
  const issuer = periodIssuers[14];
  const a = await ownStructure('Target levy A', 'annual');
  const never = await ownStructure('Target levy never billed', 'annual');
  const next = await ownStructure('Target levy next', 'annual');
  await patchStructure(next, { replaces_fee_structure_id: never }).expect(200);
  const run = await billedThenSwapped(
    issuer,
    { fee_structure_ids: [a] },
    { fee_structure_ids: [next] },
  );
  expect(await run()).toEqual(
    refusedAs('unrecorded_fee_replacement', 'Target levy next'),
  );
});

it('FR-019.a a year-wide fee billed on a term-1 invoice still counts in term 2, though its replacement is per term', async () => {
  const issuer = periodIssuers[15];
  const old = await ownStructure('Year then term', 'annual');
  const { working, first } = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(first, term1, issuer).expect(201);
  const next = await ownStructure('Year then term revised', 'per_term');
  await patchStructure(next, { replaces_fee_structure_id: old }).expect(200);
  const latest = await republish(working, { fee_structure_ids: [next] });
  await moveToTerm(term2);
  expect(await result(await issue(latest, term2, issuer), learner3)).toEqual(
    refusedAs(
      'existing_obligation',
      'Year then term revised (already billed as Year then term for the year)',
    ),
  );
});

it('FR-019.a an item recorded before its target was itself linked still follows the chain to the billed fee', async () => {
  const issuer = periodIssuers[16];
  const a = await ownStructure('Late link A', 'annual');
  const b = await ownStructure('Late link B', 'annual');
  const via = await gradeItem('Late link item', {
    replaces_fee_structure_id: b,
  });
  await patchStructure(b, { replaces_fee_structure_id: a }).expect(200);
  const run = await billedThenSwapped(
    issuer,
    { fee_structure_ids: [a] },
    { fee_item_ids: [via] },
  );
  expect(await run()).toEqual(
    refusedAs(
      'existing_obligation',
      'Late link item (already billed as Late link A)',
    ),
  );
});

it('FR-019.a a retry with the same intent and another replaced fee is not the same request', async () => {
  const [a, b] = [
    await ownStructure('Intent levy A', 'annual'),
    await ownStructure('Intent levy B', 'annual'),
  ];
  const body = {
    intent_id: randomUUID(),
    organization_id: school,
    academic_year_id: year,
    cohort_grade_level_id: grade3,
    currency: 'KES',
    name: 'Intent item',
    category: 'levy',
    amount: '30.00',
    due_rule: 'days_after_issue',
    due_offset: 14,
    replaces_fee_structure_id: a,
  };
  await post(preparer, 'fee-items', body).expect(201);
  await post(preparer, 'fee-items', body).expect(201);
  await post(preparer, 'fee-items', {
    ...body,
    replaces_fee_structure_id: b,
  }).expect(409);
});

it('FR-019.a two fees of one published version cannot be recorded as replacing each other', async () => {
  const [a, b] = [
    await ownStructure('Together A', 'annual'),
    await ownStructure('Together B', 'annual'),
  ];
  await structureOrItemPolicy({ fee_structure_ids: [a, b] });
  await patchStructure(b, { replaces_fee_structure_id: a }).expect(409);
});

const replace = (principal: string, body: object) =>
  post(principal, 'fee-replacements', { reason: 'Price correction', ...body });

it('FR-019.b BP-FEE-POLICY-DRAFT-001 a grant-only drafter records what a structure replaces, with a reason, and the refused learner is billed once', async () => {
  const issuer = periodIssuers[17];
  const old = await ownStructure('Grant levy', 'annual');
  const next = await ownStructure('Grant levy revised', 'annual');
  const run = await billedThenSwapped(
    issuer,
    { fee_structure_ids: [old] },
    { fee_structure_ids: [next] },
  );
  const act = {
    fee_kind: 'structure',
    fee_id: next,
    replaces_fee_structure_id: old,
  };
  await replace(labelBursar, act).expect(403);
  await replace(preparer, { ...act, reason: '  ' }).expect(400);
  // The new fee is published: the draft permission alone is not enough.
  await replace(preparer, act).expect(403);
  await replace(linker, act).expect(201);
  await replace(linker, act).expect(201);
  const row = await store.fee_structures.findFirstOrThrow({
    where: { tenant_id: tenant, id: next },
  });
  expect([row.lineage_id, row.lineage_reason, row.lineage_recorded_by]).toEqual(
    [old, 'Price correction', linker],
  );
  expect(
    await store.audit_logs.count({
      where: {
        tenant_id: tenant,
        resource_id: next,
        action: 'finance.fee.replacement_recorded',
      },
    }),
  ).toBe(1);
  await replace(preparer, {
    ...act,
    replaces_fee_structure_id: levyStructure,
  }).expect(409);
  expect(await run()).toEqual(
    refusedAs(
      'existing_obligation',
      'Grant levy revised (already billed as Grant levy)',
    ),
  );
});

it('FR-019.b BP-FEE-POLICY-DRAFT-001 a published fee item is linked afterwards; a fee of another school is not found', async () => {
  const old = await ownStructure('Item link old', 'annual');
  const linked = await gradeItem('Item link new');
  await structureOrItemPolicy({ fee_item_ids: [linked] });
  await replace(preparer, {
    fee_kind: 'item',
    fee_id: siblingItem,
    replaces_fee_structure_id: old,
  }).expect(404);
  await replace(preparer, {
    fee_kind: 'item',
    fee_id: linked,
    replaces_fee_item_id: siblingItem,
  }).expect(404);
  await replace(linker, {
    fee_kind: 'item',
    fee_id: linked,
    replaces_fee_structure_id: old,
  }).expect(201);
  const row = await store.finance_fee_items.findFirstOrThrow({
    where: { tenant_id: tenant, id: linked },
  });
  expect([row.lineage_id, row.lineage_reason, row.amount.toFixed(2)]).toEqual([
    old,
    'Price correction',
    '30.00',
  ]);
});

it('FR-019.c BP-FEE-POLICY-DRAFT-001 the choices are paged and hold the fee items of the school', async () => {
  const ask = { academic_year_id: year };
  type Page = Choices & {
    fee_items: Array<{ id: string }>;
    has_more: boolean;
    next_cursor: string;
  };
  const one = data<Page>(
    await choices(preparer, { ...ask, limit: 1 }).expect(200),
  );
  const two = data<Page>(
    await choices(preparer, {
      ...ask,
      limit: 1,
      cursor: one.next_cursor,
    }).expect(200),
  );
  expect(one.has_more).toBe(true);
  expect(two.fee_structures[0].id).not.toBe(one.fee_structures[0].id);
  const all = data<Page>(await choices(preparer, ask).expect(200));
  expect(all.fee_items.length).toBeGreaterThan(0);
  expect(all.fee_items.map((row) => row.id)).not.toContain(siblingItem);
});

it('FR-019.d BP-INVOICE-ISSUE-001 the refusal list names the billed old fee and the new one', async () => {
  const issuer = periodIssuers[18];
  const old = await ownStructure('Shown levy', 'annual');
  const next = await ownStructure('Shown levy revised', 'annual');
  const { working, first } = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(first, undefined, issuer).expect(201);
  const latest = await republish(working, { fee_structure_ids: [next] });
  await moveToTerm(term2);
  const batch = data<{ id: string }>(await issue(latest, term2, issuer));
  const read = (principal: string, id: string) =>
    request(server())
      .get('/api/v1/finance/fee-replacements/refusals')
      .query({ batch_id: id })
      .set('Authorization', bearer(principal));
  const shown = data<{ rows: unknown[] }>(
    await read(preparer, batch.id).expect(200),
  );
  expect(shown.rows).toContainEqual(
    expect.objectContaining({
      new_fees: [{ kind: 'structure', id: next, name: 'Shown levy revised' }],
      old_fees: [{ kind: 'structure', id: old, name: 'Shown levy' }],
    }),
  );
  await read(labelBursar, batch.id).expect(403);
  await read(preparer, randomUUID()).expect(404);
});

const levy = (name: string) => ownStructure(name, 'annual');
const link = (who: string, id: string, replaced: string) =>
  replace(who, {
    fee_kind: 'structure',
    fee_id: id,
    replaces_fee_structure_id: replaced,
  });
const lineageOf = async (id: string) =>
  (await store.fee_structures.findFirstOrThrow({ where: { id } })).lineage_id;

it('FR-019.e BP-FEE-POLICY-DRAFT-001 two fees of one version are not joined through a third, in either order', async () => {
  for (const [name, order] of [
    ['Chain one', 'lower first'],
    ['Chain two', 'upper first'],
  ]) {
    const [a, b, c] = [
      await levy(`${name} A`),
      await levy(`${name} B`),
      await levy(`${name} C`),
    ];
    await structureOrItemPolicy({ fee_structure_ids: [a, c] });
    const [first, second] =
      order === 'lower first'
        ? [
            [b, a],
            [c, b],
          ]
        : [
            [c, b],
            [b, a],
          ];
    await link(linker, first[0], first[1]).expect(201);
    const refused = await link(linker, second[0], second[1]).expect(409);
    expect(JSON.stringify(refused.body)).toContain(`${name} A`);
    expect(JSON.stringify(refused.body)).toContain(`${name} C`);
  }
});

it('FR-019.e BP-FEE-POLICY-PUBLISH-001 a version cannot hold a structure and an item joined through a third fee', async () => {
  const [a, b] = [await levy('Mixed A'), await levy('Mixed B')];
  const x = await gradeItem('Mixed X', { replaces_fee_structure_id: b });
  await link(linker, b, a).expect(201);
  const working = await draft({
    fee_structure_ids: [a],
    fee_item_ids: [x],
    cohort_all_grades: false,
    cohort_grade_level_id: grade3,
  });
  const response = await publish(working);
  expect(response.status).toBe(400);
  expect(JSON.stringify(response.body)).toContain(
    'keep only one of them in this version',
  );
  // A is an ancestor of X: it cannot be recorded as replacing X.
  await replace(linker, {
    fee_kind: 'structure',
    fee_id: a,
    replaces_fee_item_id: x,
  }).expect(409);
});

it('FR-019.e BP-FEE-POLICY-DRAFT-001 two recordings sent at once cannot join two fees of one version', async () => {
  // One PGlite connection: this shows the outcome, not the database locking.
  const [a, b, c] = [
    await levy('Race A'),
    await levy('Race B'),
    await levy('Race C'),
  ];
  await structureOrItemPolicy({ fee_structure_ids: [a, c] });
  const answers = await Promise.all([link(linker, c, b), link(linker, b, a)]);
  expect(answers.map((answer) => answer.status).sort()).toEqual([201, 409]);
});

it('FR-019.f BP-FEE-POLICY-DRAFT-001 a fee replaces only one of its category, currency and grade', async () => {
  const old = await levy('Kind old');
  const change = (id: string, data: object) =>
    store.fee_structures.update({ where: { id }, data });
  for (const data of [
    { category: 'transport' },
    { currency: 'USD' },
    { grade_level_id: grade1 },
  ]) {
    const next = await levy(`Kind ${JSON.stringify(data)}`);
    await change(old, { currency: 'KES', grade_level_id: grade3 });
    await change(next, data);
    await link(linker, next, old).expect(409);
    expect(await lineageOf(next)).toBeNull();
  }
  await expect(
    gradeItem('Kind item', { replaces_fee_structure_id: old, currency: 'USD' }),
  ).rejects.toThrow();
});

it('FR-019.g BP-FEE-POLICY-PUBLISH-001 recording on a published fee needs the publishing permission too', async () => {
  const [old, next] = [await levy('Right old'), await levy('Right new')];
  await structureOrItemPolicy({ fee_structure_ids: [next] });
  await link(preparer, next, old).expect(403);
  await patchStructure(next, { replaces_fee_structure_id: old }).expect(200);
});

it('FR-019.h BP-FEE-POLICY-PUBLISH-001 a yearly fee cannot take the place of a per-term fee already billed this year', async () => {
  const issuer = periodIssuers[19];
  const old = await ownStructure('Termly levy', 'per_term');
  const { working, first } = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(first, term1, issuer).expect(201);
  const next = await levy('Termly levy now yearly');
  await link(linker, next, old).expect(201);
  const revised = await request(server())
    .patch(`/api/v1/finance/fee-policy-drafts/${working.id}`)
    .set('Authorization', bearer(preparer))
    .set('Idempotency-Key', randomUUID())
    .send({
      expected_revision: working.revision,
      fee_structure_ids: [next],
    });
  const response = await publish(data<Version>(revised));
  expect(response.status).toBe(400);
  expect(JSON.stringify(response.body)).toContain('billed per term');
});

it('FR-019.i BP-FEE-POLICY-PUBLISH-001 a draft that adds a fee says who would be billed the fee already billed', async () => {
  const issuer = periodIssuers[7];
  const old = await ownStructure('Told levy', 'per_term');
  const { working, first } = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(first, term1, issuer).expect(201);
  const next = await levy('Told levy extra');
  const revised = await request(server())
    .patch(`/api/v1/finance/fee-policy-drafts/${working.id}`)
    .set('Authorization', bearer(preparer))
    .set('Idempotency-Key', randomUUID())
    .send({
      expected_revision: working.revision,
      fee_structure_ids: [old, next],
    })
    .expect(200);
  const read = await request(server())
    .get(`/api/v1/finance/fee-policy-drafts/${data<Version>(revised).id}`)
    .set('Authorization', bearer(preparer))
    .expect(200);
  const notes = data<{ billing_notes: string[] }>(read).billing_notes;
  expect(notes).toEqual([expect.stringMatching(/'Told levy'.*\d+ learner/)]);
  expect(notes[0]).toContain('charges it again next term');
});

it('FR-019.g BP-FEE-POLICY-PUBLISH-001 a published member of the component needs the publishing permission', async () => {
  const [old, next] = [await levy('Member old'), await levy('Member new')];
  const child = await levy('Member child');
  await link(preparer, child, next).expect(201);
  await structureOrItemPolicy({ fee_structure_ids: [child] });
  await link(preparer, next, old).expect(403);
  await link(linker, next, old).expect(201);
});

it('FR-019.a BP-FEE-POLICY-DRAFT-001 bringing back an inactive structure records only what may be recorded', async () => {
  const old = await levy('Revived old');
  const revived = await levy('Revived new');
  await store.fee_structures.update({
    where: { id: old },
    data: { currency: 'KES' },
  });
  await store.fee_structures.update({
    where: { id: revived },
    data: { currency: 'USD', is_active: false },
  });
  await expect(
    createFinanceFeeStructureSerialized(store as never, tenant, {
      name: 'Revived new',
      category: 'levy',
      amount: '25.00',
      billing_frequency: 'annual',
      academic_year_id: year,
      organization_id: school,
      replaces_fee_structure_id: old,
    } as never),
  ).rejects.toMatchObject({ status: 409 });
  expect(await lineageOf(revived)).toBeNull();
});

it('FR-019.f BP-FEE-POLICY-DRAFT-001 the kind of a fee with a recorded replacement cannot change', async () => {
  const [old, next] = [await levy('Fixed old'), await levy('Fixed new')];
  await link(preparer, next, old).expect(201);
  for (const id of [next, old]) {
    for (const body of [
      { category: 'transport' },
      { grade_level_id: grade1 },
    ]) {
      const refused = await patchStructure(id, body).expect(409);
      expect(JSON.stringify(refused.body)).toContain('Create a new fee');
    }
  }
  const linked = await gradeItem('Fixed item', {
    replaces_fee_structure_id: await levy('Fixed item old'),
  });
  await post(preparer, `fee-items/${linked}/supersede`, {
    intent_id: randomUUID(),
    expected_version: 1,
    organization_id: school,
    cohort_grade_level_id: grade3,
    currency: 'KES',
    name: 'Fixed item',
    category: 'transport',
    amount: '30.00',
    due_rule: 'days_after_issue',
    due_offset: 14,
  }).expect(409);
});

it('FR-019.f BP-FEE-POLICY-DRAFT-001 a fee with a recorded replacement cannot move to another school or year', async () => {
  const [old, next] = [await levy('Placed old'), await levy('Placed new')];
  await link(preparer, next, old).expect(201);
  for (const id of [next, old]) {
    for (const [patch, field] of [
      [{ organization_id: sibling }, 'school'],
      [{ organization_id: null }, 'school'],
      [{ academic_year_id: otherYear }, 'academic year'],
    ] as const) {
      await expect(
        updateFinanceFeeStructureSerialized(
          store as never,
          tenant,
          id,
          patch as never,
        ),
      ).rejects.toMatchObject({
        status: 409,
        message: expect.stringContaining(`its ${field} cannot change`),
      });
    }
  }
});

it('FR-019.f BP-FEE-POLICY-DRAFT-001 the older fee-structure update cannot move a linked fee either', async () => {
  const [old, next] = [await levy('Legacy old'), await levy('Legacy new')];
  await link(preparer, next, old).expect(201);
  for (const [patch, field] of [
    [{ academic_year_id: otherYear }, 'academic year'],
    [{ category: 'other' }, 'category'],
  ] as const) {
    await expect(
      updateLegacyFeeStructure(store as never, tenant, old, patch),
    ).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining(`its ${field} cannot change`),
    });
  }
});

it('FR-019.g BP-FEE-POLICY-DRAFT-001 the draft permission alone records that a new fee replaces a published one', async () => {
  const [old, next] = [await levy('Drafted old'), await levy('Drafted new')];
  await structureOrItemPolicy({ fee_structure_ids: [old] });
  await link(preparer, next, old).expect(201);
  expect(await lineageOf(next)).toBe(old);
});

const additions = (who: string, path: string, body: object = {}) =>
  post(who, `fee-additions${path}`, body);
it('FR-019.g separate holders draft and publish a replacement for a billed version', async () => {
  const old = await levy('Superseded charge');
  const next = await levy('Corrected charge');
  const { first, working } = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(first, term1).expect(201);
  await link(preparer, next, old).expect(201);
  const revised = await republish(working, { fee_structure_ids: [next] });
  await moveToTerm(term2);
  const answer = await issue(revised, term2).expect(201);
  expect(await result(answer, learner3)).toMatchObject({
    reason: 'existing_obligation',
  });
  const sum = await store.invoices.aggregate({
    where: {
      tenant_id: tenant,
      organization_id: school,
      student_id: learner3,
      status: 'pending',
    },
    _sum: { balance: true },
  });
  expect(sum._sum.balance?.toFixed(2)).toBe('25.00');
});

it('FR-019 school duties reject no grant, labels, foreign grants and support', async () => {
  const old = await levy('Guard old');
  const next = await levy('Guard next');
  const batch = await refusePair(old, next);
  const body = await additionOf(next, old);
  const made = data<Version>(await additions(preparer, '', body).expect(201));
  const read = (who: string) =>
    request(server())
      .get(`/api/v1/finance/obligation-batches/${batch}`)
      .set('Authorization', bearer(who));
  const calls = [
    (who: string) => choices(who, { academic_year_id: year }),
    read,
    (who: string) => additions(who, '', body),
    (who: string) => additions(who, `/${made.id}/approve`),
    (who: string) => link(who, next, old),
    (who: string) => bulk(next, who),
    (who: string) => post(who, 'obligation-batches', {}),
    (who: string) => post(who, `fee-policy-drafts/${next}/publish`, {}),
  ];
  for (const call of calls) {
    for (const who of [withoutGrant, labelBursar, foreignHolder])
      await call(who).expect(403);
    await call(preparer)
      .set('x-impersonation-token', `impersonation_${randomUUID()}`)
      .expect(401);
  }
  await read(siblingOnly).expect(404);
  await link(siblingOnly, next, old).expect(404);
});

it('FR-019 SCHOOL_DUTY refuses missing and expired proof before money effects', async () => {
  async function retry(send: () => request.Test) {
    const intent = randomUUID();
    const attempt = () => send().set('Idempotency-Key', intent);
    try {
      for (testSession of [randomUUID(), expiredSession]) {
        const denied = await attempt().expect(403);
        expect(JSON.stringify(denied.body)).toContain(
          'SECURITY.STEP_UP.REQUIRED',
        );
      }
    } finally {
      testSession = undefined;
    }
    const done = await attempt().expect(201);
    expect(data(await attempt().expect(201))).toEqual(data(done));
    return done;
  }
  const old = await levy('Duty old');
  const next = await levy('Duty new');
  await refusePair(old, next);
  const added = data<Version>(
    await additions(preparer, '', await additionOf(next, old)).expect(201),
  );
  await retry(() => additions(approver, `/${added.id}/approve`));
  const fresh = await levy('Duty fresh');
  await retry(() => link(preparer, fresh, old));
  const working = await draft({ fee_structure_ids: [fresh] });
  const version = data<Version>(await retry(() => publish(working)));
  const intent = randomUUID();
  await retry(() => issue(version, term2, secondPreparer, intent));
  expect(
    await store.finance_obligation_batches.count({
      where: { tenant_id: tenant, fee_policy_version_id: version.id },
    }),
  ).toBe(1);
  await bulk(fresh, labelBursar).expect(403);
});

it('FR-019.j an issued row cannot leave an unrelated fee waiting', async () => {
  const old = await levy('Initial charge');
  const next = await levy('Unrelated charge');
  const { first } = await structurePolicy(old);
  await moveToTerm(term1);
  const batch = await issue(first, term1).expect(201);
  const row = await store.finance_obligation_batch_items.findFirstOrThrow({
    where: {
      tenant_id: tenant,
      batch_id: data<Version>(batch).id,
      outcome: 'issued',
    },
  });
  await additions(preparer, '', {
    ...(await additionOf(next, old)),
    batch_item_id: row.id,
  }).expect(404);
  await request(server())
    .get(`/api/v1/finance/obligation-batches/${row.batch_id}`)
    .set('Authorization', bearer(approver))
    .expect(200);
  await issue(first, term1, approver).expect(403);
});

const refusedRow = async () =>
  (
    await store.finance_obligation_batch_items.findFirstOrThrow({
      where: {
        tenant_id: tenant,
        organization_id: school,
        student_id: learner3,
      },
      orderBy: { created_at: 'desc' },
      select: { id: true },
    })
  ).id;
async function refusePair(old: string, next: string) {
  const { working, first } = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(first).expect(201);
  const latest = await republish(working, { fee_structure_ids: [next] });
  await moveToTerm(term2);
  const batch = await issue(latest, term2).expect(201);
  expect(await result(batch, learner3)).toMatchObject({
    reason: 'unrecorded_fee_replacement',
  });
  return data<Version>(batch).id;
}
const additionOf = async (next: string, old: string, academicYear = year) => ({
  batch_item_id: await refusedRow(),
  academic_year_id: academicYear,
  new_fee_kind: 'structure',
  new_fee_id: next,
  old_fee_kind: 'structure',
  old_fee_id: old,
  reason: 'A new levy beside the old one',
});

it('FR-019.j BP-INVOICE-ISSUE-001 an additional fee is billed only after a second person approves, once, and covers that one fee only', async () => {
  const issuer = periodIssuers[20];
  const old = await ownStructure('Added old', 'annual');
  const next = await ownStructure('Added new', 'annual');
  const third = await ownStructure('Added third', 'annual');
  const { working, first } = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(first, undefined, issuer).expect(201);
  const latest = await republish(working, { fee_structure_ids: [next] });
  await moveToTerm(term2);
  const run = async (version = latest) =>
    result(await issue(version, term2, issuer), learner3);
  const refused = refusedAs('unrecorded_fee_replacement', 'Added new');

  expect(await run()).toEqual(refused);
  await additions(preparer, '', await additionOf(third, old)).expect(409);
  await additions(preparer, '', await additionOf(next, third)).expect(409);
  // Another year is not a place where these fees are real.
  await additions(linker, '', await additionOf(next, old, otherYear)).expect(
    404,
  );
  await additions(labelBursar, '', await additionOf(next, old)).expect(403);
  const made = data<{ id: string; status: string }>(
    await additions(preparer, '', await additionOf(next, old)).expect(201),
  );
  expect(made.status).toBe('waiting');
  expect(await run()).toEqual(refused);
  // Draft alone does not approve, and nobody approves their own record.
  await additions(preparer, `/${made.id}/approve`).expect(403);
  await additions(approver, `/${made.id}/approve`).expect(201);
  expect(await run()).toMatchObject({ outcome: 'issued' });
  expect(await run()).toMatchObject({ reason: 'existing_obligation' });
  const billedNew = () =>
    store.invoice_items.count({
      where: {
        fee_structure_id: next,
        invoices: { is: { student_id: learner3 } },
      },
    });
  expect(await billedNew()).toBe(1);
  await additions(preparer, `/${made.id}/withdraw`).expect(409);
});

it('FR-019.j BP-INVOICE-ISSUE-001 a third fee of the category still refuses beside an approved additional fee', async () => {
  const issuer = periodIssuers[21];
  const old = await ownStructure('Trio old', 'annual');
  const next = await ownStructure('Trio new', 'annual');
  const third = await ownStructure('Trio third', 'annual');
  const { working, first } = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(first, undefined, issuer).expect(201);
  const latest = await republish(working, {
    fee_structure_ids: [next, third],
  });
  await moveToTerm(term2);
  await issue(latest, term2, issuer).expect(201);
  const made = data<{ id: string }>(
    await additions(preparer, '', await additionOf(next, old)).expect(201),
  );
  await additions(approver, `/${made.id}/approve`).expect(201);
  await moveToTerm(term2);
  expect(
    await result(await issue(latest, term2, issuer), learner3),
  ).toMatchObject({ reason: 'unrecorded_fee_replacement' });
  expect(
    await store.invoice_items.count({
      where: {
        fee_structure_id: third,
        invoices: { is: { student_id: learner3 } },
      },
    }),
  ).toBe(0);
});

it('FR-019.j BP-FEE-POLICY-DRAFT-001 the drafter cannot approve, and a withdrawn record changes nothing', async () => {
  const [old, next] = [await levy('Own old'), await levy('Own new')];
  const batch = await refusePair(old, next);
  for (const suffix of ['', '/items']) {
    await request(server())
      .get(`/api/v1/finance/obligation-batches/${batch}${suffix}`)
      .set('Authorization', bearer(approver))
      .expect(200);
  }
  await post(approver, `obligation-batches/${batch}/resume`, {}).expect(403);
  const made = data<{ id: string }>(
    await additions(linker, '', await additionOf(next, old)).expect(201),
  );
  await additions(linker, `/${made.id}/approve`).expect(403);
  const listed = await request(server())
    .get('/api/v1/finance/fee-additions')
    .set('Authorization', bearer(approver))
    .expect(200);
  expect(data<{ rows: unknown[] }>(listed).rows).toContainEqual(
    expect.objectContaining({ id: made.id, status: 'waiting', mine: false }),
  );
  await additions(preparer, `/${made.id}/withdraw`).expect(201);
  await additions(approver, `/${made.id}/approve`).expect(409);
});

it('FR-019.a BP-INVOICE-ISSUE-001 one linked group is billed once per learner and period over all policies, and the result names who billed it', async () => {
  const issuer = periodIssuers[19];
  const [old, next] = [await levy('Cross old'), await levy('Cross new')];
  const one = await structurePolicy(old);
  await moveToTerm(term1);
  await issue(one.first, term1, issuer).expect(201);
  await link(preparer, next, old).expect(201);
  const two = await structurePolicy(next);
  await moveToTerm(term1);
  expect(await result(await issue(two.first, term1, issuer), learner3)).toEqual(
    refusedAs(
      'existing_obligation',
      expect.stringMatching(
        /^Cross new \(already billed as Cross old by policy .+\)$/,
      ) as never,
    ),
  );
  // The linked pair's bill would be a doubt for this unlinked third fee.
  await nothingBilled();
  const same = await levy('Cross same');
  const [a, b] = [await structurePolicy(same), await structurePolicy(same)];
  await moveToTerm(term1);
  // One PGlite connection: this shows the outcome, not the database locking.
  await Promise.all([
    issue(a.first, term1, issuer).expect(201),
    issue(b.first, term1, issuer).expect(201),
  ]);
  expect(
    await store.invoice_items.count({
      where: {
        fee_structure_id: same,
        invoices: { is: { student_id: learner3 } },
      },
    }),
  ).toBe(1);
});

it.each([
  ['per_term', 'per_term', 'after', null],
  ['per_term', 'per_term', 'before', null],
  ['per_term', 'annual', 'after', ''],
  ['annual', 'annual', 'after', ''],
  ['annual', 'annual', 'before', ''],
  ['annual', 'per_term', 'after', ' for the year'],
  ['annual', 'per_term', 'before', ' for the year'],
])(
  'FR-019.a BP-INVOICE-ISSUE-001 a %s fee billed in term 1, replaced by a %s fee linked %s publication: term 2 is billed or names the old fee',
  async (was, is, when, suffix) => {
    const issuer = periodIssuers[19];
    const name = `${was} ${is} ${when}`;
    const old = await ownStructure(`${name} old`, was);
    const { working, first } = await structurePolicy(old);
    await moveToTerm(term1);
    await issue(first, term1, issuer).expect(201);
    const next = await ownStructure(`${name} new`, is);
    if (when === 'before') await link(linker, next, old).expect(201);
    const latest = await republish(working, { fee_structure_ids: [next] });
    if (when === 'after') await link(linker, next, old).expect(201);
    await moveToTerm(term2);
    const got = await result(await issue(latest, term2, issuer), learner3);
    if (suffix === null) {
      expect(got).toMatchObject({ outcome: 'issued' });
    } else {
      expect(got).toEqual(
        refusedAs(
          'existing_obligation',
          `${name} new (already billed as ${name} old${suffix})`,
        ),
      );
    }
  },
);

it('FR-015 FR-019.j BP-FEE-POLICY-DRAFT-001 a holder at two schools sees both, each row naming its school; the school of an addition is that of the refused row', async () => {
  type Row = {
    id: string;
    organization_id: string | null;
    school_name: string;
  };
  const read = async (who: string) =>
    data<{ schools: Row[]; fee_items: Row[] }>(
      await choices(who, { academic_year_id: year }).expect(200),
    );
  const both = await read(twoSchools);
  expect(both.schools.map((row) => row.id).sort()).toEqual(
    [school, sibling].sort(),
  );
  expect(both.fee_items).toContainEqual(
    expect.objectContaining({
      id: siblingItem,
      organization_id: sibling,
      school_name: expect.any(String),
    }),
  );
  expect(both.fee_items.some((row) => row.organization_id === school)).toBe(
    true,
  );
  const one = await read(preparer);
  expect(one.fee_items.every((row) => row.organization_id === school)).toBe(
    true,
  );

  const [old, next] = [await levy('Two old'), await levy('Two new')];
  await refusePair(old, next);
  const body = await additionOf(next, old);
  // Another school's row is as unknown as one that does not exist.
  await additions(siblingOnly, '', body).expect(404);
  await additions(twoSchools, '', {
    ...body,
    batch_item_id: randomUUID(),
  }).expect(404);
  await additions(twoSchools, '', body).expect(201);
});

it.each(['batch then bulk', 'bulk then batch', 'both at once', 'bulk twice'])(
  'FR-019.a BP-INVOICE-ISSUE-001 the legacy bulk route and a batch bill a fee once (%s)',
  async (order) => {
    const fee = await levy(`Once ${order}`);
    const { first } = await policyOf([fee]);
    await moveToTerm(term1);
    const batch = () => issue(first, undefined, periodIssuers[19]).expect(201);
    const legacy = async () =>
      data<{ created: number; errors: Array<{ error: string }> }>(
        await bulk(fee).expect(201),
      );
    const skipped = {
      created: 0,
      errors: [
        { error: expect.stringContaining('existing_obligation') as never },
      ],
    };
    if (order === 'batch then bulk') {
      await batch();
      expect(await legacy()).toMatchObject(skipped);
    } else if (order === 'bulk then batch') {
      expect(await legacy()).toMatchObject({ created: 1 });
      expect(await result(await batch(), learner1)).toMatchObject({
        reason: 'existing_obligation',
      });
    } else if (order === 'both at once') {
      // One PGlite connection: this shows the outcome, not the database lock.
      await Promise.all([batch(), legacy()]);
    } else {
      await Promise.all([legacy(), legacy()]);
    }
    expect(
      await store.invoice_items.count({
        where: {
          fee_structure_id: fee,
          invoices: {
            is: { student_id: learner1, status: { not: 'cancelled' } },
          },
        },
      }),
    ).toBe(1);
  },
);

it('FR-019.a BP-INVOICE-ISSUE-001 two policies with unlinked yearly fees of one category refuse the learner and name both', async () => {
  const [old, next] = [await levy('Twin fee A'), await levy('Twin fee B')];
  const { first: billing } = await policyOf([old], { name: 'Cross policy A' });
  const { first: other } = await policyOf([next], { name: 'Cross policy B' });
  await moveToTerm(term1);
  await issue(billing, undefined, periodIssuers[19]).expect(201);
  const batch = await issue(other, undefined, periodIssuers[19]).expect(201);
  expect(await result(batch, learner1)).toMatchObject({
    reason: 'unrecorded_fee_replacement',
    already: [
      'Twin fee B (under policy Cross policy B, but already billed as Twin fee A by policy Cross policy A; give one fee another category, link the two fees, or approve this one as an additional fee)',
    ],
  });
  expect(
    await store.invoice_items.count({
      where: {
        fee_structure_id: next,
        invoices: { is: { student_id: learner1 } },
      },
    }),
  ).toBe(0);
});
