/**
 * Feature 92 FR-018 and FR-020 (J085), the whole way: AppModule with every
 * global guard over the replayed migration chain, from a signed-up school to a
 * published placement record, by people who hold only the stored grant.
 * Replaced: the credential intake (SupabaseGuard) and the search engine.
 * no accepted review on file, ledger BM-402.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app-setup';
import {
  grantSchoolAdministrator,
  siblingSchool,
  signUpSchool,
  startWholeChain,
  tenantPerson,
} from '../common/testing/whole-chain-school.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../search/search.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import * as governance from './competency/tvet-producer-governance.helper';

jest.setTimeout(600_000);

const env = {
  NODE_ENV: 'test',
  EVENT_FEED_CURSOR_SECRET: 'fixture-event-feed-cursor-secret-32-ch',
  FRONTEND_URL: 'https://portal.brightpath.example',
  ENCRYPTION_KEY: 'x'.repeat(40),
  SUPABASE_URL: 'https://identity.fixture.example',
  SUPABASE_ANON_KEY: 'a'.repeat(32),
  SUPABASE_SERVICE_ROLE_KEY: 'fixture-service-role',
  SUPABASE_JWT_SECRET: 'fixture-user-jwt-secret-32-characters',
};
const DRAFT = 'placement.record.draft';
const PATH = 'tvet/placement-record-requests';

const saved = { ...process.env };
let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let tenant = '';
let school = '';
let sibling = '';
let founder = '';
let drafter = '';
let approver = '';
let both = '';
let checker = '';
let labelled = '';
let elsewhere = '';
let foreign = { person: '', tenant: '', school: '' };
let attachment = '';
let siblingAttachment = '';
let partner = '';
let evidence = '';
let siblingEvidence = '';

interface Caller {
  sub: string;
  tenant_id: string;
  sessionId: string;
  actorSub?: string;
}
let caller: Caller = { sub: '', tenant_id: '', sessionId: '' };
const elevated = new Map<string, string>();

function as(person: string, over: Partial<Caller> = {}): void {
  caller = {
    sub: person,
    tenant_id: person === foreign.person ? foreign.tenant : tenant,
    sessionId: elevated.get(person) ?? randomUUID(),
    ...over,
  };
}
/** The same person in a session that never proved a second factor. */
const unproven = (person: string) => as(person, { sessionId: randomUUID() });

async function stepUp(person: string): Promise<void> {
  const session = randomUUID();
  await prisma.$executeRaw`INSERT INTO public.bff_session_principals (user_id, epoch)
    VALUES (${person}::uuid, 0) ON CONFLICT DO NOTHING`;
  await prisma.$executeRaw`INSERT INTO public.auth_mfa_elevations
    (subject_user_id, provider_session_id, factor_id, principal_epoch)
    SELECT user_id, ${session}, ${randomUUID()}, epoch
      FROM public.bff_session_principals WHERE user_id = ${person}::uuid`;
  elevated.set(person, session);
}

const http = () => request(app.getHttpServer());
const post = (path: string, body: object, key: string = randomUUID()) =>
  http()
    .post(`/api/v1/${path}`)
    .set('Idempotency-Key', key)
    .send(body as Record<string, unknown>);
const get = (path: string) => http().get(`/api/v1/${path}`);
const data = <T = Record<string, unknown>>(body: unknown): T => {
  const value = body as { data?: unknown; success?: unknown };
  return ('success' in value ? value.data : value) as T;
};
const answer = (res: request.Response) => {
  const body = res.body as { error?: { code?: string }; code?: string };
  return [res.status, body.error?.code ?? body.code];
};

async function staffPerson(at: string): Promise<string> {
  const person = await tenantPerson(prisma, tenant, at);
  await prisma.staff.create({
    data: {
      tenant_id: tenant,
      organization_id: at,
      user_id: person,
      staff_number: person.slice(0, 12),
      employee_type: 'full_time',
      designation: 'Officer',
      gender: 'female',
      phone: '0000000000',
    },
  });
  await membership(person, at);
  return person;
}

/** What an accepted staff invitation leaves: one role grant, no drafting right. */
const membership = (person: string, at: string) =>
  prisma.access_grants.create({
    data: {
      tenant_id: tenant,
      scope_kind: 'SCHOOL',
      organization_id: at,
      principal_id: person,
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 172_800_000),
      granted_by: founder,
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: randomUUID().replaceAll('-', '').repeat(2),
    },
  });

const grant = (person: string, at: string) =>
  prisma.access_grants.create({
    data: {
      tenant_id: tenant,
      scope_kind: 'SCHOOL',
      organization_id: at,
      principal_id: person,
      operations: [DRAFT],
      mfa_condition: 'REQUIRED',
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 60_000),
      granted_by: founder,
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: randomUUID().replaceAll('-', '').repeat(2),
    },
  });

async function nominate(person: string): Promise<void> {
  await stepUp(founder);
  as(founder);
  await prisma.session_reauth_proofs.create({
    data: {
      tenant_id: tenant,
      user_id: founder,
      session_id: caller.sessionId,
      authenticated_at: new Date(),
      method: 'totp',
    },
  });
  const res = await post(`access/schools/${school}/approvers`, {
    intent_id: randomUUID(),
    family: 'placement_records',
    person_id: person,
    effective_to: new Date(Date.now() + 86_400_000).toISOString(),
    reason: 'Placement records are checked by this person',
  });
  expect(res.status).toBe(201);
}

/** A learner on attachment at one school, with one plan evidence record. */
async function placement(at: string, code: string) {
  const programme = await prisma.programs.create({
    data: {
      tenant_id: tenant,
      organization_id: at,
      program_code: code,
      program_name: 'Welding',
      program_type: 'certificate',
      duration_years: 2,
    },
  });
  const learner = await prisma.students.create({
    data: {
      tenant_id: tenant,
      organization_id: at,
      admission_number: code,
      first_name: 'Amani',
      last_name: code,
    },
  });
  const enrolment = await prisma.student_program_enrollments.create({
    data: {
      tenant_id: tenant,
      student_id: learner.id,
      program_id: programme.id,
      admission_year: 2026,
      expected_completion_year: 2028,
      registration_number: code,
    },
  });
  const row = await prisma.industry_attachments.create({
    data: {
      tenant_id: tenant,
      student_id: learner.id,
      enrollment_id: enrolment.id,
      company_name: 'Workshop',
      start_date: new Date('2026-03-01'),
      end_date: new Date('2026-08-01'),
      status: 'approved',
    },
  });
  const record = await prisma.placement_evidence_records.create({
    data: {
      tenant_id: tenant,
      organization_id: at,
      subject_kind: 'plan',
      subject_id: row.id,
      evidence_class: 'insurance',
      version: 1,
      owner_role: 'attachment_coordinator',
      valid_from: new Date('2026-01-01'),
      valid_until: new Date('2030-01-01'),
      digest: 'd'.repeat(64),
    },
  });
  return { attachment: row.id, evidence: `plan:${record.id}` };
}

/**
 * The embedded database's socket closes the connection after a unique
 * violation, so a repeated Idempotency-Key would answer 503 there only. The
 * duplicate is answered here as PostgreSQL answers it.
 */
function keepConnectionOnRepeatedKey(): void {
  const keys = prisma.idempotency_keys as unknown as {
    create: (args: { data: { key: string } }) => Promise<unknown>;
  };
  const create = keys.create.bind(keys);
  keys.create = async (args) => {
    const held = await prisma.idempotency_keys.count({
      where: { key: args.data.key },
    });
    if (held > 0) throw Object.assign(new Error('unique'), { code: 'P2002' });
    return create(args);
  };
}

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  Object.assign(process.env, env);
  db = await startWholeChain();
  prisma = db.prisma;
  keepConnectionOnRepeatedKey();
  ({ person: founder, tenant, school } = await signUpSchool(prisma));
  sibling = await siblingSchool(prisma, tenant);
  foreign = await signUpSchool(prisma);
  drafter = await staffPerson(school);
  approver = await staffPerson(school);
  both = await staffPerson(school);
  checker = await staffPerson(school);
  labelled = await staffPerson(school);
  elsewhere = await staffPerson(sibling);
  await grant(drafter, school);
  await grant(both, school);
  await grant(elsewhere, sibling);
  await grantSchoolAdministrator(prisma, {
    tenantId: tenant,
    schoolId: school,
    personId: founder,
    capability: 'academic.structure.read',
  });
  ({ attachment, evidence } = await placement(school, 'W1'));
  ({ attachment: siblingAttachment, evidence: siblingEvidence } =
    await placement(sibling, 'W2'));
  partner = (
    await prisma.industry_partners.create({
      data: { tenant_id: tenant, company_name: 'Acacia Works' },
    })
  ).id;

  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          ...caller,
          id: caller.sub,
          userId: caller.sub,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
  await nominate(approver);
  await nominate(both);
  await nominate(checker);
  for (const person of [drafter, approver, both, checker, labelled, elsewhere])
    await stepUp(person);
  await stepUp(foreign.person);
});

afterAll(async () => {
  jest.restoreAllMocks();
  await app?.close();
  await db?.stop();
  process.env = saved;
});

const draftBody = (over: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  organization_id: school,
  reason: 'The plan was checked',
  evidence_ref: evidence,
  effective_from: '2026-03-01T00:00:00.000Z',
  attachment_id: attachment,
  partner_id: partner,
  base_version: 0,
  withdrawn: false,
  ...over,
});
const reviewBody = (over: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  organization_id: school,
  reason: 'Checked against the register',
  evidence_ref: evidence,
  decision: 'approve',
  reviewed_version: 1,
  ...over,
});
const review = (id: string, body: object, key?: string) =>
  post(`${PATH}/${id}/review`, body, key);

const count = async (table: string): Promise<number> => {
  const rows = await prisma.$queryRawUnsafe<Array<{ n: number }>>(
    `SELECT count(*)::int AS n FROM public.${table} WHERE tenant_id='${tenant}'::uuid`,
  );
  return rows[0].n;
};
const drafts = () => count('tvet_producer_submissions');
const decisions = () => count('tvet_producer_reviews');
const published = () => count('tvet_placement_record_versions');

/** Runs `change` in the writing transaction, as a change committed during the lock wait. */
function duringLockWait(
  change: (
    tx: Parameters<typeof governance.lockProducer>[0],
  ) => Promise<unknown>,
) {
  const lock = governance.lockProducer;
  return jest
    .spyOn(governance, 'lockProducer')
    .mockImplementationOnce(async (tx, ctx, family) => {
      await lock(tx, ctx, family);
      await change(tx);
    });
}

describe('J085 placement record, from an empty school to the published record', () => {
  let first = '';
  let second = '';
  const key = randomUUID();
  const body = { intent_id: '' };

  it('offers the drafter the choices of the acting school only, paged', async () => {
    as(drafter);
    const attachments = await get(
      `${PATH}/choices?organization_id=${school}&kind=attachment&limit=1`,
    );
    expect(answer(attachments)).toEqual([200, undefined]);
    expect(data(attachments.body)).toEqual({
      data: [
        {
          id: attachment,
          label: expect.stringContaining('Amani W1') as string,
          record_version: 0,
        },
      ],
      next_cursor: null,
      pagination: 'LIVE_KEYSET',
    });
    expect(JSON.stringify(attachments.body)).not.toContain(siblingAttachment);
    const partners = await get(
      `${PATH}/choices?organization_id=${school}&kind=partner`,
    );
    expect(data<{ data: unknown[] }>(partners.body).data).toEqual([
      { id: partner, label: 'Acacia Works' },
    ]);
    const stored = await get(
      `${PATH}/choices?organization_id=${school}&kind=evidence&attachment_id=${attachment}`,
    );
    expect(data<{ data: Array<{ id: string }> }>(stored.body).data).toEqual([
      expect.objectContaining({ id: evidence }),
    ]);
  });

  it.each<[string, () => void, number, string | undefined]>([
    ['a role label only', () => as(labelled), 403, undefined],
    ['a grant at another school', () => as(elsewhere), 404, undefined],
    ['a person of another tenant', () => as(foreign.person), 403, undefined],
    [
      'a support session',
      () => as(drafter, { actorSub: randomUUID() }),
      403,
      undefined,
    ],
    [
      'a missing second factor',
      () => unproven(drafter),
      403,
      'SECURITY.STEP_UP.REQUIRED',
    ],
  ])('refuses a draft from %s and writes nothing', async (_, who, status) => {
    who();
    const res = await post(PATH, draftBody());
    expect(res.status).toBe(status);
    expect(await drafts()).toBe(0);
  });

  it('refuses typed or foreign evidence and frees the key', async () => {
    as(drafter);
    const sent = draftBody({ evidence_ref: 'typed by hand' });
    const typed = await post(PATH, sent, sent.intent_id);
    expect(answer(typed)).toEqual([422, 'PLACEMENT.RECORD.EVIDENCE_REQUIRED']);
    const other = await post(
      PATH,
      draftBody({ evidence_ref: siblingEvidence }),
    );
    expect(answer(other)).toEqual([422, 'PLACEMENT.RECORD.EVIDENCE_REQUIRED']);
    expect(await drafts()).toBe(0);
  });

  it('refuses a grant ended, and a proof that ran out, during the lock wait', async () => {
    as(drafter);
    const sent = draftBody();
    duringLockWait(
      (tx) => tx.$executeRaw`UPDATE public.access_grants
        SET effective_to = clock_timestamp() - interval '1 second'
        WHERE principal_id = ${drafter}::uuid AND role IS NULL`,
    );
    expect((await post(PATH, sent, sent.intent_id)).status).toBe(403);
    duringLockWait(
      (tx) => tx.$executeRaw`UPDATE public.auth_mfa_elevations
        SET revoked_at = clock_timestamp()
        WHERE subject_user_id = ${drafter}::uuid`,
    );
    expect(answer(await post(PATH, sent, sent.intent_id))).toEqual([
      403,
      'SECURITY.STEP_UP.REQUIRED',
    ]);
    expect(await drafts()).toBe(0);
    body.intent_id = sent.intent_id;
  });

  it('drafts with the freed key, and repeats the stored answer only while the grant holds', async () => {
    as(drafter);
    const sent = draftBody({ intent_id: body.intent_id });
    const made = await post(PATH, sent, key);
    expect(answer(made)).toEqual([201, undefined]);
    first = data<{ id: string }>(made.body).id;
    const again = await post(PATH, sent, key);
    expect(data(again.body)).toEqual(data(made.body));
    expect(await drafts()).toBe(1);

    as(both);
    expect((await post(PATH, sent)).status).toBe(409);

    await prisma.$executeRaw`UPDATE public.access_grants
      SET effective_to = clock_timestamp() - interval '1 second'
      WHERE principal_id = ${drafter}::uuid AND role IS NULL`;
    as(drafter);
    const ended = await post(PATH, sent, key);
    expect(ended.status).toBe(403);
    expect(JSON.stringify(ended.body)).not.toContain(first);
    await grant(drafter, school);
  });

  it('shows the draft time and version, and which draft is newest', async () => {
    as(drafter);
    const later = await post(PATH, draftBody({ reason: 'A later draft' }));
    second = data<{ id: string }>(later.body).id;
    as(approver);
    const page = await get(`${PATH}?organization_id=${school}`);
    const listed = data<{
      may_review: boolean;
      data: Array<Record<string, unknown>>;
    }>(page.body);
    expect(listed.may_review).toBe(true);
    expect(listed.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: first,
          version: 1,
          newest: false,
          drafted_at: expect.any(String) as string,
        }),
        expect.objectContaining({ id: second, version: 2, newest: true }),
      ]),
    );
    as(drafter);
    const own = await get(`${PATH}?organization_id=${school}`);
    expect(data<{ may_review: boolean }>(own.body).may_review).toBe(false);
  });

  it('refuses publication of an older draft or a version not reviewed', async () => {
    as(approver);
    expect(
      answer(await review(first, reviewBody({ reviewed_version: 1 }))),
    ).toEqual([409, 'PRODUCER.VERSION.CONFLICT']);
    expect(
      answer(await review(second, reviewBody({ reviewed_version: 1 }))),
    ).toEqual([409, 'PRODUCER.VERSION.CONFLICT']);
    expect([await decisions(), await published()]).toEqual([0, 0]);
  });

  it.each<[string, () => void, number]>([
    ['a role label only', () => as(labelled), 403],
    ['the drafting grant only', () => as(drafter), 403],
    ['a grant at another school', () => as(elsewhere), 404],
    ['a person of another tenant', () => as(foreign.person), 404],
    ['a support session', () => as(approver, { actorSub: randomUUID() }), 403],
    ['a missing second factor', () => unproven(approver), 403],
  ])(
    'refuses a decision from %s and writes nothing',
    async (_, who, status) => {
      who();
      const res = await review(second, reviewBody({ reviewed_version: 2 }));
      expect(res.status).toBe(status);
      expect([await decisions(), await published()]).toEqual([0, 0]);
    },
  );

  it('refuses the author deciding their own draft', async () => {
    as(both);
    const mine = await post(PATH, draftBody({ reason: 'My own draft' }));
    const res = await review(
      data<{ id: string }>(mine.body).id,
      reviewBody({ reviewed_version: 3 }),
    );
    expect(answer(res)).toEqual([403, 'PRODUCER.SELF_APPROVAL.REFUSED']);
    expect([await decisions(), await published()]).toEqual([0, 0]);
    second = data<{ id: string }>(mine.body).id;
  });

  it('refuses a nomination ended during the lock wait, then publishes once', async () => {
    as(approver);
    const sent = reviewBody({ reviewed_version: 3 });
    duringLockWait(
      (tx) => tx.$executeRaw`UPDATE public.auth_mfa_elevations
        SET revoked_at = clock_timestamp()
        WHERE subject_user_id = ${approver}::uuid`,
    );
    expect(answer(await review(second, sent, sent.intent_id))).toEqual([
      403,
      'SECURITY.STEP_UP.REQUIRED',
    ]);
    expect([await decisions(), await published()]).toEqual([0, 0]);
    await stepUp(approver);
    as(approver);
    const done = await review(second, sent, sent.intent_id);
    expect(answer(done)).toEqual([200, undefined]);
    const repeated = await review(second, sent, sent.intent_id);
    expect(data(repeated.body)).toEqual(data(done.body));
    expect([await decisions(), await published()]).toEqual([1, 1]);

    // Another named approver cannot take over the intent.
    as(checker);
    expect(answer(await review(second, sent))).toEqual([
      409,
      'PRODUCER.VERSION.CONFLICT',
    ]);
    as(approver);
    unproven(approver);
    const withheld = await review(second, sent, sent.intent_id);
    expect(withheld.status).toBe(403);
    expect([await decisions(), await published()]).toEqual([1, 1]);
  });
});
