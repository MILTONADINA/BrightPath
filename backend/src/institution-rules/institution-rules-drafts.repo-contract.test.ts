/**
 * J160 (feature 91 J160-AUTHORITY-DATA, J160-CERTIFICATION-SOURCE): regulator
 * authority, accreditor vocabulary and certification rule versions are drafted
 * by one person and published by another, over the real routes and every global
 * guard, on the replayed migration chain. The people hold stored grants only.
 * Replaced: credential intake (SupabaseGuard), search, the throttle store and
 * the provider's second-factor ceremony (its stored rows are written directly).
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../app-setup';
import {
  accept,
  platformInvite,
  provision,
  PROVISIONING_ENV,
  provisioningWorld,
} from '../auth/role-grants/testing/provisioned-owner.spec-helper';
import { startWholeChain } from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import {
  grantCapability,
  withdrawCapability,
} from '../school-capability-grants/school-capability-grants.lifecycle.helper';
import { SearchService } from '../search/search.service';
import { InstitutionRulesDraftDecisionsService } from './institution-rules-draft-decisions.service';

jest.setTimeout(300_000);

const env = {
  NODE_ENV: 'test',
  EVENT_FEED_CURSOR_SECRET: 'x'.repeat(40),
  FRONTEND_URL: 'https://portal.brightpath.example',
  ENCRYPTION_KEY: 'x'.repeat(40),
  SUPABASE_URL: 'https://identity.fixture.example',
  SUPABASE_ANON_KEY: 'x'.repeat(40),
  SUPABASE_SERVICE_ROLE_KEY: 'x'.repeat(40),
  SUPABASE_JWT_SECRET: 'x'.repeat(40),
};
const saved = { ...process.env };

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let inviteTo: (organizationId: string) => Promise<string>;
let app: INestApplication;
let tenantId = '';
let school = '';
let secondSchool = '';
let foreignSchool = '';
let admin = '';
let plain = '';
let drafter = '';
let publisher = '';
let programmeId = '';

interface Caller {
  sub: string;
  sessionId: string;
  actorSub?: string;
}
let caller: Caller = { sub: '', sessionId: '' };
const elevated = new Map<string, string>();

function as(person: string, secondFactor = true): void {
  caller = {
    sub: person,
    sessionId: secondFactor ? elevated.get(person)! : randomUUID(),
  };
}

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
  const value = body as { data?: unknown };
  return (value.data ?? value) as T;
};
const answer = (res: request.Response) => [
  res.status,
  (res.body as { error?: { code?: string }; code?: string }).error?.code ??
    (res.body as { code?: string }).code,
];
const NO_GRANT = [403, 'INSTITUTION.RULES_CAPABILITY.REQUIRED'];
const STEP_UP = [403, 'SECURITY.STEP_UP.REQUIRED'];
const OWN = [403, 'OPERATION.NOT_PERMITTED'];
const STALE = [409, 'INSTITUTION.RULE_VERSION.CONFLICT'];
const OTHER_CONTENT = [409, 'INSTITUTION.RULE_INTENT.CONFLICT'];

const CAPABILITIES = [
  'tvet.regulator_authority.read',
  'tvet.regulator_authority.version',
  'tvet.accreditor_vocabulary.read',
  'tvet.accreditor_vocabulary.version',
  'tvet.certification_rule.read',
  'tvet.certification_rule.version',
];

/** An administrator of a school, fresh from the role-grant step-up. */
async function administrator(by: string) {
  const sessionId = randomUUID();
  await prisma.session_elevations.create({
    data: {
      tenant_id: tenantId,
      user_id: by,
      session_id: sessionId,
      purpose: 'ROLE_GRANT',
      factor_id: randomUUID(),
      factor_version: 1,
      session_generation: 1,
      method: 'PASSWORD_TOTP',
      granted_at: new Date(),
      expires_at: new Date(Date.now() + 600_000),
    },
  });
  const actor = {
    tenantId,
    principalId: by,
    impersonated: false,
    mfaVerified: true,
  };
  return { actor, sessionId };
}

/** The school's administrator gives every capability at one school. */
async function grant(
  organizationId: string,
  people: string[],
  by: string = admin,
  capabilities: string[] = CAPABILITIES,
): Promise<void> {
  const { actor, sessionId } = await administrator(by);
  for (const personId of people)
    for (const capability of capabilities)
      await grantCapability(prisma, actor, {
        organizationId,
        sessionId,
        capability,
        personId,
        intentId: randomUUID(),
        effectiveTo: new Date(Date.now() + 30 * 86_400_000),
        reason: 'appointed by the head of school',
      });
}

/** Ends one capability of one person, by the product's own withdrawal. */
async function revoke(personId: string, capability: string): Promise<void> {
  const ended = await prisma.access_grant_revocations.findMany({
    where: { tenant_id: tenantId },
    select: { grant_id: true },
  });
  const row = await prisma.access_grants.findFirstOrThrow({
    where: {
      id: { notIn: ended.map((r) => r.grant_id) },
      tenant_id: tenantId,
      organization_id: school,
      principal_id: personId,
      operations: { has: capability },
      status: 'ACTIVE',
    },
  });
  const { actor, sessionId } = await administrator(admin);
  await withdrawCapability(prisma, actor, {
    organizationId: school,
    sessionId,
    grantId: row.id,
    intentId: randomUUID(),
    reason: 'the appointment ended',
  });
}

/** A revocation stays: the administrator gives the capability anew. */
async function restore(personId: string, capability: string): Promise<void> {
  await grant(school, [personId], admin, [capability]);
  await stepUp(personId);
}

/** Runs `change` after the guards, just before the writing transaction. */
function whileWaiting(change: () => Promise<unknown>): void {
  const client = prisma as unknown as {
    $transaction: (...args: unknown[]) => Promise<unknown>;
  };
  const original = client.$transaction;
  client.$transaction = async (...args: unknown[]) => {
    client.$transaction = original;
    await change();
    return original.apply(client, args);
  };
}

/**
 * The embedded database's socket closes the connection after a unique
 * violation, so a repeated Idempotency-Key answers 503 there and only there
 * (PostgreSQL keeps the connection; see the report). The duplicate is answered
 * here as PostgreSQL answers it, before the embedded database sees it.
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
  Object.assign(process.env, PROVISIONING_ENV, env);
  db = await startWholeChain();
  prisma = db.prisma;
  keepConnectionOnRepeatedKey();
  const world = await provisioningWorld(prisma);
  const tenant = await provision(
    world,
    `owner-${randomUUID()}@fixture.example`,
  );
  tenantId = tenant.tenantId;
  school = tenant.organizationId;
  foreignSchool = (
    await provision(world, `owner-${randomUUID()}@fixture.example`)
  ).organizationId;
  inviteTo = async (organizationId: string) => {
    const email = `staff-${randomUUID()}@fixture.example`;
    const target = { tenantId, organizationId };
    return accept(world, await platformInvite(world, target, email), email);
  };
  const join = () => inviteTo(school);
  admin = await join();
  plain = await join();
  drafter = await join();
  publisher = await join();
  await grant(school, [drafter, publisher]);
  // A second school of the same tenant where the same people hold nothing yet.
  secondSchool = randomUUID();
  await prisma.organizations.create({
    data: {
      id: secondSchool,
      tenant_id: tenantId,
      name: 'Second school',
      type: 'school',
      schools: { create: { tenant_id: tenantId, name: 'Second school' } },
    },
  });
  programmeId = (
    await prisma.programs.create({
      data: {
        tenant_id: tenantId,
        organization_id: school,
        program_name: 'Welding',
        program_code: 'WLD',
        duration_years: 1,
        program_type: 'certificate',
      },
    })
  ).id;
  // After the grants: a grant change ends the person's sessions.
  for (const person of [admin, plain, drafter, publisher]) await stepUp(person);
  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(ThrottlerStorage)
    .useValue({
      increment: () =>
        Promise.resolve({
          totalHits: 1,
          timeToExpire: 60,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
    })
    .overrideGuard(SupabaseGuard)
    .useValue({
      async canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest<{ user: object }>();
        req.user = {
          ...caller,
          id: caller.sub,
          userId: caller.sub,
          tenant_id: tenantId,
        };
        await requestAuthorizationSnapshot(prisma, req, {
          subjectId: caller.sub,
          sessionId: caller.sessionId,
        });
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  process.env = saved;
  jest.restoreAllMocks();
});

interface Draft {
  id: string;
  draft_digest: string;
}
interface Row extends Draft {
  current: boolean;
  authored_by_caller: boolean;
  content: Record<string, unknown>;
}

const base = (extra: object = {}) => ({
  organization_id: school,
  intent_id: randomUUID(),
  base_version_no: 0,
  source_document_ref: 'Gazette notice 12',
  source_document_date: '2025-11-30',
  ...extra,
});
const regulatorBody = (extra: object = {}) =>
  base({
    regulator_name: 'Training authority',
    jurisdiction_country: 'KE',
    effective_from: '2026-01-01',
    ...extra,
  });
const vocabularyBody = () =>
  base({
    accreditor_name: 'Accreditor',
    competencies: [{ code: 'W1', title: 'Welding', status: 'active' }],
    result_terms: [
      { term: 'C', label: 'Competent' },
      { term: 'NYC', label: 'Not yet competent' },
    ],
  });
const certificationBody = (regulator: string, vocabulary: string) =>
  base({
    regulator_authority_version_id: regulator,
    accreditor_vocabulary_version_id: vocabulary,
    composition_rule: {
      operator: 'all_of',
      components: [{ evidence: 'practical', satisfying_terms: ['C'] }],
      award_term: 'C',
      not_awarded_term: 'NYC',
    },
  });

const draftsPath = (family: string) =>
  `tvet/${family}-drafts?organization_id=${school}`;
const pending = async (family: string) =>
  data<{ items: Row[] }>((await get(draftsPath(family))).body).items;
const publishBody = (draft: Draft, extra: object = {}) => ({
  organization_id: school,
  intent_id: randomUUID(),
  draft_digest: draft.draft_digest,
  ...extra,
});
const publishPath = (family: string, draft: Draft) =>
  `tvet/${family}-drafts/${draft.id}/publications`;
const endPath = (family: string, draft: Draft) =>
  `tvet/${family}-drafts/${draft.id}/endings`;
const endBody = (draft: Draft, outcome: string, extra: object = {}) =>
  publishBody(draft, { outcome, reason: 'wrong notice', ...extra });

async function drafted(path: string, body: object): Promise<Draft> {
  as(drafter);
  const res = await post(path, body);
  expect([res.status, res.status === 201 ? '' : res.body]).toEqual([201, '']);
  return data<Draft>(res.body);
}
const regulatorPath = (subject: string = randomUUID()) =>
  `tvet/regulators/${subject}/authority-drafts`;
const drafts = () => prisma.tvet_rule_drafts.count();

describe('J160 two-person rule versions', () => {
  let regulatorVersion = '';
  let vocabularyVersion = '';

  async function publishNew(
    family: string,
    path: string,
    body: object,
  ): Promise<string> {
    const draft = await drafted(path, body);
    expect(
      answer(await post(publishPath(family, draft), publishBody(draft))),
    ).toEqual(OWN);
    as(publisher);
    expect(
      (await pending(family)).find((row) => row.id === draft.id),
    ).toMatchObject({
      authored_by_caller: false,
      current: true,
      source_document_date: '2025-11-30',
    });
    expect(
      answer(
        await post(
          publishPath(family, draft),
          publishBody(draft, { draft_digest: '0'.repeat(64) }),
        ),
      ),
    ).toEqual(STALE);
    const published = await post(
      publishPath(family, draft),
      publishBody(draft),
    );
    expect([published.status, published.body]).toEqual([
      201,
      expect.anything(),
    ]);
    const result = data<{ version_id: string; version_no: number }>(
      published.body,
    );
    expect(result).toMatchObject({ version_no: 1, replayed: false });
    expect((await pending(family)).map((row) => row.id)).not.toContain(
      draft.id,
    );
    return result.version_id;
  }

  it('publishes all three families through two people and lists them', async () => {
    const regulator = randomUUID();
    regulatorVersion = await publishNew(
      'regulator-authority',
      regulatorPath(regulator),
      regulatorBody(),
    );
    vocabularyVersion = await publishNew(
      'accreditor-vocabulary',
      `tvet/accreditors/${randomUUID()}/vocabulary-drafts`,
      vocabularyBody(),
    );
    as(drafter);
    const programmes = await get(
      `tvet/certification-rule-programmes?organization_id=${school}`,
    );
    expect(data(programmes.body)).toMatchObject({
      items: [{ id: programmeId, name: 'Welding' }],
      next_cursor: null,
    });
    const certification = await publishNew(
      'certification-rule',
      `tvet/programmes/${programmeId}/certification-rule-drafts`,
      certificationBody(regulatorVersion, vocabularyVersion),
    );
    const stored = await prisma.certification_rule_versions.findFirstOrThrow({
      where: { id: certification },
    });
    expect(stored.created_by).toBe(drafter);
    expect(stored.source_document_date?.toISOString().slice(0, 10)).toBe(
      '2025-11-30',
    );
    as(publisher);
    const listed = await get(
      `tvet/programmes/${programmeId}/certification-rule-versions?organization_id=${school}`,
    );
    expect(data(listed.body)).toMatchObject({
      items: [{ id: certification, source_document_date: '2025-11-30' }],
      pagination: 'LIVE_KEYSET',
    });
    const regulators = await get(
      `tvet/regulator-authority-versions?organization_id=${school}`,
    );
    expect(data(regulators.body)).toMatchObject({
      items: [{ id: regulatorVersion, source_document_date: '2025-11-30' }],
    });
  });

  it('refuses the three single-person version writes', async () => {
    as(drafter);
    const regulator: Record<string, unknown> = { ...regulatorBody() };
    const vocabulary: Record<string, unknown> = { ...vocabularyBody() };
    const certification: Record<string, unknown> = {
      ...certificationBody(regulatorVersion, vocabularyVersion),
      base_version_no: 1,
    };
    for (const body of [regulator, vocabulary, certification])
      delete body.source_document_date;
    const before = await prisma.certification_rule_versions.count();
    for (const [path, body] of [
      [`tvet/regulators/${randomUUID()}/authority-versions`, regulator],
      [`tvet/accreditors/${randomUUID()}/vocabulary-versions`, vocabulary],
      [
        `tvet/programmes/${programmeId}/certification-rule-versions`,
        certification,
      ],
    ] as const)
      expect(answer(await post(path, body))).toEqual(OWN);
    expect(await prisma.certification_rule_versions.count()).toBe(before);
  });

  /** Each write, refused for each kind of wrong caller. */
  describe.each(['draft', 'publish', 'end'] as const)('%s', (act) => {
    let target: Draft;
    beforeAll(async () => {
      target = await drafted(regulatorPath(), regulatorBody());
    });
    const attempt = (organization: string) =>
      act === 'draft'
        ? post(
            regulatorPath(),
            regulatorBody({ organization_id: organization }),
          )
        : act === 'publish'
          ? post(
              publishPath('regulator-authority', target),
              publishBody(target, { organization_id: organization }),
            )
          : post(
              endPath('regulator-authority', target),
              endBody(target, 'rejected', { organization_id: organization }),
            );
    const counts = async () => [
      await drafts(),
      await prisma.tvet_rule_draft_endings.count(),
      await prisma.regulator_authority_versions.count(),
    ];

    it('refuses no grant, a role label, other school, other tenant, support and no step-up', async () => {
      const before = await counts();
      as(plain);
      expect(answer(await attempt(school))).toEqual(NO_GRANT);
      as(admin);
      expect(answer(await attempt(school))).toEqual(NO_GRANT);
      as(publisher);
      expect((await attempt(secondSchool)).status).toBe(404);
      expect((await attempt(foreignSchool)).status).toBe(404);
      caller.actorSub = admin;
      expect((await attempt(school)).status).toBe(403);
      as(publisher, false);
      expect(answer(await attempt(school))).toEqual(STEP_UP);
      expect(await counts()).toEqual(before);
    });

    it('reads the grant and the second factor again in the writing transaction', async () => {
      const capability = 'tvet.regulator_authority.version';
      const before = await counts();
      const key = randomUUID();
      const send = () =>
        act === 'draft'
          ? post(regulatorPath(target.id), fixed, key)
          : act === 'publish'
            ? post(publishPath('regulator-authority', target), fixed, key)
            : post(endPath('regulator-authority', target), fixed, key);
      const fixed =
        act === 'draft'
          ? regulatorBody()
          : act === 'publish'
            ? publishBody(target)
            : endBody(target, 'rejected');
      as(publisher);
      let revocation = '';
      whileWaiting(async () => {
        revocation = await revoke(
          publisher,
          'tvet.regulator_authority.version',
        );
      });
      expect(answer(await send())).toEqual(NO_GRANT);
      expect(await counts()).toEqual(before);
      await restore(publisher, capability);
      as(publisher);
      whileWaiting(
        () => prisma.$executeRaw`UPDATE public.auth_mfa_elevations
          SET revoked_at = now() WHERE subject_user_id = ${publisher}::uuid`,
      );
      expect(answer(await send())).toEqual(STEP_UP);
      expect(await counts()).toEqual(before);
      // The refusals had no effect: the same key now carries the act.
      await stepUp(publisher);
      as(publisher);
      expect((await send()).status).toBe(201);
      // A stored answer passes the same live read.
      await revoke(publisher, capability);
      expect(answer(await send())).toEqual(NO_GRANT);
      await restore(publisher, capability);
      as(publisher);
      expect((await send()).status).toBe(201);
    });
  });

  it('stores one intent per act: same content answers, other content is refused', async () => {
    const path = regulatorPath();
    const body = regulatorBody();
    const first = await drafted(path, body);
    const count = await drafts();
    // Another header key: the body's intent still answers the stored draft.
    expect(data<Draft>((await post(path, body)).body).id).toBe(first.id);
    expect(await drafts()).toBe(count);
    expect(
      answer(await post(path, { ...body, regulator_name: 'Another' })),
    ).toEqual(OTHER_CONTENT);
    as(publisher);
    const publication = publishBody(first);
    const key = randomUUID();
    const route = publishPath('regulator-authority', first);
    const published = await post(route, publication, key);
    expect(published.status).toBe(201);
    // The same header key: the stored answer. Another key: the stored intent.
    for (const again of [key, randomUUID()]) {
      const res = await post(route, publication, again);
      expect([res.status, data(res.body)]).toEqual([
        201,
        { ...data<object>(published.body), replayed: true },
      ]);
    }
    expect(
      answer(
        await post(route, { ...publication, draft_digest: '1'.repeat(64) }),
      ),
    ).toEqual(OTHER_CONTENT);
    as(drafter);
    expect(answer(await post(route, publication))).toEqual(OTHER_CONTENT);
  });

  it('service level: the second publication call returns the stored answer', async () => {
    const draft = await drafted(regulatorPath(), regulatorBody());
    const service = new InstitutionRulesDraftDecisionsService(prisma);
    const ctx = {
      tenantId,
      organizationId: school,
      userId: publisher,
      sessionId: elevated.get(publisher)!,
    };
    const dto = publishBody(draft);
    const first = await service.publish(
      ctx,
      'regulator_authority',
      draft.id,
      dto,
    );
    const second = await service.publish(
      ctx,
      'regulator_authority',
      draft.id,
      dto,
    );
    expect(second).toEqual({ ...first, replayed: true });
    expect(
      await prisma.regulator_authority_versions.count({
        where: { intent_id: draft.id },
      }),
    ).toBe(1);
  });

  it('publishes only the newest draft; an older or stale one can only be withdrawn', async () => {
    const path = regulatorPath();
    const older = await drafted(path, regulatorBody());
    const newer = await drafted(path, regulatorBody());
    as(publisher);
    const rows = await pending('regulator-authority');
    expect(rows.find((row) => row.id === older.id)?.current).toBe(false);
    expect(rows.find((row) => row.id === newer.id)?.current).toBe(true);
    const family = 'regulator-authority';
    expect(
      answer(await post(publishPath(family, older), publishBody(older))),
    ).toEqual(STALE);
    expect(
      answer(await post(endPath(family, older), endBody(older, 'rejected'))),
    ).toEqual(STALE);
    expect(
      (await post(publishPath(family, newer), publishBody(newer))).status,
    ).toBe(201);
    as(drafter);
    expect(
      (await post(endPath(family, older), endBody(older, 'withdrawn'))).status,
    ).toBe(201);
    expect((await pending(family)).map((row) => row.id)).not.toContain(
      older.id,
    );
  });

  it('a second person rejects with a reason; only the author withdraws', async () => {
    const family = 'regulator-authority';
    const path = regulatorPath();
    const draft = await drafted(path, regulatorBody());
    const reject = endPath(family, draft);
    expect(answer(await post(reject, endBody(draft, 'rejected')))).toEqual(OWN);
    as(publisher);
    expect(answer(await post(reject, endBody(draft, 'withdrawn')))).toEqual(
      OWN,
    );
    expect(
      (await post(reject, endBody(draft, 'rejected', { reason: '  ' }))).status,
    ).toBe(400);
    expect((await post(reject, endBody(draft, 'rejected'))).status).toBe(201);
    expect((await pending(family)).map((row) => row.id)).not.toContain(
      draft.id,
    );
    expect(
      answer(await post(publishPath(family, draft), publishBody(draft))),
    ).toEqual(STALE);
    // History stays.
    await expect(
      prisma.tvet_rule_draft_endings.findFirst({
        where: { draft_id: draft.id },
      }),
    ).resolves.toMatchObject({
      outcome: 'rejected',
      reason: 'wrong notice',
      ended_by: publisher,
    });
    // A new draft may follow.
    const next = await drafted(path, regulatorBody());
    as(publisher);
    expect(
      (await post(publishPath(family, next), publishBody(next))).status,
    ).toBe(201);
  });

  it('narrows to the acting school for a person with grants at two schools', async () => {
    // The second school's own administrator appoints the same person there.
    const otherAdmin = await inviteTo(secondSchool);
    // Their staff membership there: a copy of the one they have here.
    const membership = await prisma.access_grants.findFirstOrThrow({
      where: {
        tenant_id: tenantId,
        organization_id: school,
        principal_id: publisher,
        role: { not: null },
      },
    });
    await prisma.access_grants.create({
      data: {
        ...membership,
        id: randomUUID(),
        organization_id: secondSchool,
        grant_key: 'b'.repeat(64),
        intent_id: randomUUID(),
      } as never,
    });
    await grant(secondSchool, [publisher], otherAdmin);
    await stepUp(publisher);
    const draft = await drafted(regulatorPath(), regulatorBody());
    as(publisher);
    const other = await get(
      `tvet/regulator-authority-drafts?organization_id=${secondSchool}`,
    );
    expect(data<{ items: Row[] }>(other.body).items).toEqual([]);
    expect(
      (
        await post(
          publishPath('regulator-authority', draft),
          publishBody(draft, { organization_id: secondSchool }),
        )
      ).status,
    ).toBe(404);
  });
});
