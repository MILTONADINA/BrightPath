/**
 * features/feature-24, "Schema variant routes", SV-AC1 to SV-AC4 (PROVISIONAL),
 * over HTTP: the real module's controller, admission guard, platform-operator
 * guard, authority port and service over stored grant rows. Only the identity
 * step is a stand-in.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { MFA_PROOF_MODE_KEY } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { variantsForInstitution } from '../settings/locale-policy.helper';
import { admittedVariant } from './locale-policy-level-structure.helper';
import { LocalePolicyLifecycleModule } from './locale-policy-lifecycle.module';
import { memoryDb, type Row } from './locale-policy-memory-db.spec-helper';

const BASE = '/platform/institution-schema-variants';

const operatorGrant = (principal: string, over: Row = {}): Row => ({
  id: randomUUID(),
  tenant_id: null,
  organization_id: null,
  scope_kind: 'PLATFORM',
  role: 'platform_operator',
  principal_id: principal,
  granted_by: randomUUID(),
  operations: [],
  purposes: [],
  mfa_condition: 'NONE',
  delegable: false,
  status: 'ACTIVE',
  effective_from: new Date(Date.now() - 3_600_000),
  effective_to: null,
  ...over,
});

const body = (over: Row = {}) => ({
  intent_id: `intent-${randomUUID()}`,
  kind: 'curriculum',
  code: `C${randomUUID().slice(0, 8)}`,
  name: 'Example schema',
  version: '1',
  institution_types: ['school'],
  availability: 'admitted',
  effective_from: '2026-01-01T00:00:00.000Z',
  reason: 'synthetic test record',
  ...over,
});
const approval = () => ({
  intent_id: `intent-${randomUUID()}`,
  decision_ref: 'DEC-TEST',
});

async function world() {
  const memory = memoryDb({
    institution_schema_variants: [['kind', 'code', 'version']],
    institution_schema_variant_publications: [
      ['draft_id'],
      ['supersedes_variant_id'],
    ],
    locale_policy_control_intents: [['actor_id', 'operation', 'intent_id']],
  });
  const prisma = await prismaStub(memory.db);
  const session: { user: Row } = { user: {} };
  const module = await Test.createTestingModule({
    imports: [LocalePolicyLifecycleModule],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = session.user;
        return true;
      },
    })
    .compile();
  const app: INestApplication = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();

  /** A tenant-less person with one stored operator grant. */
  const operator = async (over: Row = {}, tenant: string | null = null) => {
    const sub = randomUUID();
    await memory.db.profiles.create({ data: { id: sub, tenant_id: tenant } });
    await memory.db.access_grants.create({ data: operatorGrant(sub, over) });
    return sub;
  };
  return {
    app,
    prisma,
    memory,
    operator,
    as: (sub: string, extra: Row = {}) => (session.user = { sub, ...extra }),
    http: () => request(app.getHttpServer() as never),
  };
}

type World = Awaited<ReturnType<typeof world>>;

const calls = (w: World) => [
  () => w.http().post(`${BASE}/drafts`).send(body()),
  () =>
    w.http().post(`${BASE}/drafts/${randomUUID()}/publish`).send(approval()),
  () => w.http().get(`${BASE}/drafts`),
  () => w.http().get(BASE),
];

describe('schema variant routes (J049, J050)', () => {
  let w: World;
  beforeEach(async () => {
    w = await world();
  });
  afterEach(() => w.app.close());

  const written = async () =>
    (await w.memory.db.institution_schema_variant_drafts.findMany({})).length;

  it('[SV-AC1] one operator drafts, a second publishes, and schools of that type can select it', async () => {
    const drafter = await w.operator();
    const approver = await w.operator();
    w.as(drafter, { sessionId: 'session-1' });
    const draft = await w
      .http()
      .post(`${BASE}/drafts`)
      .send(body())
      .expect(201);
    expect(draft.body).toMatchObject({ drafted_by: drafter });
    const own = await w
      .http()
      .post(`${BASE}/drafts/${draft.body.id}/publish`)
      .send(approval())
      .expect(403);
    expect(JSON.stringify(own.body)).toContain('LOCALE.CONTROL.SAME_OPERATOR');

    w.as(drafter, { sessionId: 'session-2' });
    const secondSession = await w
      .http()
      .post(`${BASE}/drafts/${draft.body.id}/publish`)
      .send(approval())
      .expect(403);
    expect(JSON.stringify(secondSession.body)).toContain(
      'LOCALE.CONTROL.SAME_OPERATOR',
    );

    w.as(approver);
    const published = await w
      .http()
      .post(`${BASE}/drafts/${draft.body.id}/publish`)
      .send(approval())
      .expect(201);
    const id = published.body.variant_id as string;
    await expect(
      admittedVariant(w.prisma, id, 'school'),
    ).resolves.toMatchObject({ id });
    const offered = await variantsForInstitution(w.prisma, 'school');
    expect(offered.variants).toEqual([
      expect.objectContaining({ id, availability: 'available' }),
    ]);
    const drafts = await w.http().get(`${BASE}/drafts?limit=100`).expect(200);
    expect(drafts.body.data).toHaveLength(1);
    const list = await w.http().get(BASE).expect(200);
    expect(list.body.data).toEqual([
      expect.objectContaining({ variant_id: id, published_by: approver }),
    ]);
  });

  const refused: [string, () => Promise<[string, Row?]>][] = [
    [
      'a school administrator grant',
      async () => [
        await w.operator(
          {
            tenant_id: randomUUID(),
            organization_id: randomUUID(),
            scope_kind: 'SCHOOL',
            role: 'school_administrator',
          },
          randomUUID(),
        ),
      ],
    ],
    [
      'a platform_admin label with no grant (role-label case)',
      async () => {
        const sub = randomUUID();
        await w.memory.db.profiles.create({
          data: { id: sub, tenant_id: null },
        });
        await w.memory.db.user_roles.create({
          data: { user_id: sub, tenant_id: null, role: 'platform_admin' },
        });
        return [sub, { roles: ['platform_admin'] }];
      },
    ],
    [
      'an ended operator grant',
      async () => [
        await w.operator({ effective_to: new Date(Date.now() - 1000) }),
      ],
    ],
    [
      'a revoked operator grant',
      async () => {
        const sub = await w.operator();
        const [grant] = await w.memory.db.access_grants.findMany({
          where: { principal_id: sub },
        });
        await w.memory.db.platform_grant_revocations.create({
          data: { grant_id: grant.id },
        });
        return [sub];
      },
    ],
    ['a tenant-bound holder', async () => [await w.operator({}, randomUUID())]],
    [
      'an impersonated session',
      async () => [
        await w.operator(),
        { impersonationSessionId: randomUUID() },
      ],
    ],
  ];

  it.each(refused)(
    '[SV-AC2] %s is refused on all four routes and nothing is written',
    async (_name, person) => {
      const [sub, extra] = await person();
      w.as(sub, extra);
      for (const call of calls(w)) await call().expect(403);
      expect(await written()).toBe(0);
    },
  );

  it('[SV-AC3] refuses invalid bodies, an oversized page and a mismatched key', async () => {
    w.as(await w.operator());
    for (const bad of [
      body({ kind: 'syllabus' }),
      body({ institution_types: [] }),
      body({ effective_from: 'tomorrow' }),
      body({ extra: 1 }),
      body({ intent_id: 'short' }),
    ])
      await w.http().post(`${BASE}/drafts`).send(bad).expect(400);
    await w.http().get(`${BASE}/drafts?limit=101`).expect(400);
    await w.http().get(`${BASE}?limit=101`).expect(400);
    await w
      .http()
      .post(`${BASE}/drafts`)
      .set('Idempotency-Key', 'another-key-value')
      .send(body())
      .expect(400);
    expect(await written()).toBe(0);
  });

  it('[SV-AC4] every route answers not enabled in a release-restricted runtime', async () => {
    w.as(await w.operator());
    const previous = process.env.VERCEL;
    process.env.VERCEL = '1';
    try {
      for (const call of calls(w)) {
        const res = await call().expect(404);
        expect(res.body.code).toBe('RELEASE.OPERATION.DISABLED');
      }
    } finally {
      if (previous === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = previous;
    }
    expect(await written()).toBe(0);
  });

  it('[SV-AC1] the writes ask for a second factor', () => {
    const [controller] = (Reflect.getMetadata(
      'controllers',
      LocalePolicyLifecycleModule,
    ) ?? []) as { prototype: Record<string, object> }[];
    for (const handler of ['draft', 'publish'])
      expect(
        Reflect.getMetadata(
          MFA_PROOF_MODE_KEY,
          controller?.prototype[handler] ?? {},
        ),
      ).toBe('required');
  });
});
