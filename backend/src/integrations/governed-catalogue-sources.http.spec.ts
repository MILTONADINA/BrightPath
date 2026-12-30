import { randomUUID } from 'node:crypto';
import {
  Logger,
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  at,
} from '../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { catalogueDatabase } from '../wiring/wave-l.catalogue-db.spec-helper';
import { GovernedCatalogueSourcesModule } from './governed-catalogue-sources.module';

/** CS-AC-1..4 (feature 55) and VE-AC-1..4 (feature 72) over the real routes and
 * the real guards; only the session is supplied, and only the database is in
 * memory. Every admitted holder has access_grants rows and no role label. */
const OPERATOR = '50000000-0000-4000-8000-000000000001';
const SECOND = '50000000-0000-4000-8000-000000000002';
const CONTRACTS = '/platform/provider-contracts/sources';
const evidence = (school: string = SCHOOL) =>
  `/integrations/video/schools/${school}/evidence-sources`;
const FAMILY = 'lms.video_provider_evidence';

type Caller = {
  sub: string;
  tenant_id?: string;
  impersonationSessionId?: string;
  actorSub?: string;
};
let app: INestApplication;
let db: ReturnType<typeof catalogueDatabase>;
let caller: Caller;
const operator = (sub = OPERATOR): Caller => ({ sub });
const staff = (sub = PERSON): Caller => ({ sub, tenant_id: TENANT });

function grant(over: Record<string, unknown>) {
  return db.w.seed({ effective_from: at(-1), effective_to: null, ...over });
}
function operatorGrant(principal: string, over: Record<string, unknown> = {}) {
  return grant({
    tenant_id: null,
    organization_id: null,
    scope_kind: 'PLATFORM',
    role: 'platform_operator',
    principal_id: principal,
    ...over,
  });
}

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  db = catalogueDatabase();
  for (const id of [OPERATOR, SECOND])
    db.w.db.profiles.rows.push({ id, tenant_id: null, status: 'active' });
  operatorGrant(OPERATOR);
  operatorGrant(SECOND);
  // Grant-only school people: no user_roles row, a stored staff grant each.
  db.w.db.user_roles.rows.length = 0;
  for (const principal of [PERSON, OTHER, ADMIN]) {
    grant({ role: 'teacher', principal_id: principal });
    db.w.nominated({
      principal_id: principal,
      operations: [approverOperation('exchange.external_identifiers')],
    });
  }
  Object.assign(db.w.db.profiles, {
    findUnique: ({ where }: { where: { id: string } }) =>
      Promise.resolve(
        db.w.db.profiles.rows.find((row) => row.id === where.id) ?? null,
      ),
  });
  caller = operator();
  const moduleRef = await Test.createTestingModule({
    imports: [GovernedCatalogueSourcesModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Caller }>().user = caller;
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});
afterEach(() => app.close());

const nameVideoApprovers = (...people: string[]) =>
  people.map((principal) =>
    db.w.nominated({
      principal_id: principal,
      operations: [approverOperation(FAMILY)],
    }),
  );
const post = (path: string, body: object) =>
  request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', randomUUID())
    .send({ intent_id: randomUUID(), ...body });
const get = (path: string) => request(app.getHttpServer()).get(path);

const envelope = {
  sourceRef: 'source-a',
  sourceVersion: 1,
  publicationVersion: 1,
  provenanceRef: 'provenance-a',
  reason: 'Imported for review',
  effectiveFrom: '2000-01-01T00:00:00.000Z',
  effectiveTo: '2100-01-01T00:00:00.000Z',
};
const contract = (over: Record<string, unknown> = {}) => ({
  ...envelope,
  providerOperation: 'test.payment',
  callbackClass: 'payment',
  algorithm: 'hmac-sha256',
  replayWindowSeconds: 300,
  payloadMaxBytes: 1024,
  ...over,
});
const video = (over: Record<string, unknown> = {}) => ({
  ...envelope,
  operation: 'schedule',
  providerRef: 'provider-a',
  countryCode: 'KE',
  killSwitchTripped: false,
  ...over,
});
const one = (base: string) => `${base}/source-a/versions/1`;
const decision = (over: Record<string, unknown> = {}) => ({
  decision: 'reviewed',
  reviewRef: 'review-a',
  reason: 'Checked against the record',
  ...over,
});
const stored = () => db.writes.map((write) => write.text);

describe('provider operation contract sources (J138)', () => {
  it('CS-AC-1..3: two operators publish a contract that is stored disabled', async () => {
    await post(CONTRACTS, contract()).expect(201);
    caller = operator(SECOND);
    await post(`${one(CONTRACTS)}/decisions`, decision()).expect(201);
    caller = operator();
    const published = await post(`${one(CONTRACTS)}/publications`, {}).expect(
      201,
    );
    expect(published.body).toMatchObject({
      family: 'provider_operation_contracts',
      publication_version: 1,
    });
    expect(stored()).toHaveLength(1);
    expect(stored()[0]).toContain('public.provider_operation_contracts');
    expect(stored()[0]).toMatch(/payload_max_bytes, enabled\)[\s\S]*false\)/);
  });

  it('CS-AC-4: a second operator reads the exact version and its decision', async () => {
    await post(CONTRACTS, contract()).expect(201);
    caller = operator(SECOND);
    await post(`${one(CONTRACTS)}/decisions`, decision()).expect(201);
    const read = await get(one(CONTRACTS)).expect(200);
    expect(read.body).toMatchObject({
      sourceRef: 'source-a',
      sourceVersion: 1,
      authorId: OPERATOR,
      projection: { providerOperation: 'test.payment' },
      decision: { decision: 'reviewed', actor_id: SECOND },
    });
    await get(`${CONTRACTS}/absent/versions/1`).expect(409);
  });

  it('CS-AC-2: the author cannot review their own source', async () => {
    await post(CONTRACTS, contract()).expect(201);
    const own = await post(`${one(CONTRACTS)}/decisions`, decision()).expect(
      409,
    );
    expect(own.body.code).toBe('CATALOGUE_SEPARATION_REQUIRED');
  });

  it('CS-AC-3: an unreviewed or revoked source is not published', async () => {
    await post(CONTRACTS, contract()).expect(201);
    await post(`${one(CONTRACTS)}/publications`, {}).expect(409);
    caller = operator(SECOND);
    await post(`${one(CONTRACTS)}/decisions`, decision()).expect(201);
    await post(
      `${one(CONTRACTS)}/decisions`,
      decision({ decision: 'revoked' }),
    ).expect(201);
    caller = operator();
    await post(`${one(CONTRACTS)}/publications`, {}).expect(409);
    expect(stored()).toHaveLength(0);
  });

  it('CS-AC-3: a reviewer whose grant was revoked no longer supports publication', async () => {
    await post(CONTRACTS, contract()).expect(201);
    caller = operator(SECOND);
    await post(`${one(CONTRACTS)}/decisions`, decision()).expect(201);
    for (const row of db.w.db.access_grants.rows)
      if (row.principal_id === SECOND)
        db.w.db.platform_grant_revocations.rows.push({ grant_id: row.id });
    caller = operator();
    const refused = await post(`${one(CONTRACTS)}/publications`, {}).expect(
      409,
    );
    expect(refused.body.code).toBe('CATALOGUE_REVIEWER_REQUIRED');
    expect(stored()).toHaveLength(0);
  });

  it.each<[string, Caller]>([
    ['a school person with no platform grant', staff()],
    ['a tenantless person with no grant', operator(randomUUID())],
    [
      'an impersonating session',
      { sub: OPERATOR, impersonationSessionId: 'support', actorSub: SECOND },
    ],
  ])('CS-AC-1/4: %s is refused on every route', async (_name, who) => {
    caller = who;
    await post(CONTRACTS, contract()).expect(403);
    await get(one(CONTRACTS)).expect(403);
    await post(`${one(CONTRACTS)}/decisions`, decision()).expect(403);
    await post(`${one(CONTRACTS)}/publications`, {}).expect(403);
  });

  it('refuses a body that names an author, a scope or an enabled flag', async () => {
    for (const extra of [
      { authorId: SECOND },
      { tenantId: TENANT },
      { enabled: true },
    ])
      await post(CONTRACTS, contract(extra)).expect(400);
  });
});

describe('video provider evidence sources (J192)', () => {
  it('VE-AC-1..4: two named approvers publish one evidence row for their school', async () => {
    nameVideoApprovers(PERSON, OTHER);
    caller = staff();
    await post(evidence(), video()).expect(201);
    caller = staff(OTHER);
    await post(`${one(evidence())}/decisions`, decision()).expect(201);
    const read = await get(one(evidence())).expect(200);
    expect(read.body).toMatchObject({
      authorId: PERSON,
      projection: {
        operation: 'schedule',
        providerRef: 'provider-a',
        scope: { organizationId: SCHOOL },
      },
    });
    caller = staff();
    await post(`${one(evidence())}/publications`, {}).expect(201);
    expect(stored()).toHaveLength(1);
    expect(stored()[0]).toContain('public.lms_video_provider_profiles');
    expect(db.writes[0].values).toEqual(
      expect.arrayContaining([TENANT, SCHOOL]),
    );
  });

  it('VE-AC-1: a person not named for this family is refused, even if named for another', async () => {
    caller = staff();
    const refused = await post(evidence(), video()).expect(409);
    expect(refused.body.code).toBe('CATALOGUE_NAMED_APPROVER_REQUIRED');
  });

  it('VE-AC-2: the author cannot review their own source', async () => {
    nameVideoApprovers(PERSON);
    caller = staff();
    await post(evidence(), video()).expect(201);
    await post(`${one(evidence())}/decisions`, decision()).expect(409);
  });

  it('VE-AC-3: a withdrawn reviewer nomination stops publication', async () => {
    const [, reviewer] = nameVideoApprovers(PERSON, OTHER);
    caller = staff();
    await post(evidence(), video()).expect(201);
    caller = staff(OTHER);
    await post(`${one(evidence())}/decisions`, decision()).expect(201);
    db.w.db.access_grant_revocations.rows.push({
      grant_id: reviewer.id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    caller = staff();
    await post(`${one(evidence())}/publications`, {}).expect(409);
    expect(stored()).toHaveLength(0);
  });

  it('VE-AC-4: a sibling school path does not reach this school source', async () => {
    nameVideoApprovers(PERSON, OTHER);
    for (const principal of [PERSON, OTHER]) {
      grant({
        role: 'teacher',
        principal_id: principal,
        organization_id: SIBLING,
      });
      db.w.nominated({
        principal_id: principal,
        organization_id: SIBLING,
        operations: [approverOperation(FAMILY)],
      });
    }
    caller = staff();
    await post(evidence(), video()).expect(201);
    await get(one(evidence(SIBLING))).expect(409);
    caller = staff(OTHER);
    await post(`${one(evidence(SIBLING))}/decisions`, decision()).expect(409);
    await post(`${one(evidence())}/decisions`, decision()).expect(201);
    caller = staff();
    await post(`${one(evidence(SIBLING))}/publications`, {}).expect(409);
    expect(stored()).toHaveLength(0);
  });

  it('VE-AC-1/4: another tenant reaches nothing', async () => {
    nameVideoApprovers(PERSON);
    caller = staff();
    await post(evidence(), video()).expect(201);
    caller = { sub: PERSON, tenant_id: FOREIGN };
    await get(one(evidence())).expect(409);
    await post(evidence(), video({ sourceRef: 'source-b' })).expect(409);
  });

  it('refuses a URL reference and a school in the body', async () => {
    nameVideoApprovers(PERSON);
    caller = staff();
    await post(evidence(), video({ custodyRef: 'https://x' })).expect(400);
    await post(evidence(), video({ organizationId: SIBLING })).expect(400);
  });
});
