/**
 * features/feature-24, SV-7 and SV-AC7 (PROVISIONAL, audit J049), over HTTP on
 * the whole migration chain: the real level-structure and school-list
 * controllers, release admission guard, capability guard, grant reader and
 * services over stored grant rows. Only the identity step is a stand-in. The
 * rows are seeded, so this does not prove the product route that issues a grant.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import { LocalePolicyLevelStructureController } from './locale-policy-level-structure.controller';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from './locale-policy-pglite.spec-helper';
import { LocalePolicySchoolVariantsController } from './locale-policy-school-variants.controller';

const LIST = '/academic/institution-schema-variants/in-force';
const LEVELS_PATH = '/academic/level-structures';
const LEVELS = [{ code: 'G1', name: 'Grade 1', ordinal: 1 }];
const DAY = 86_400_000;
const at = (days: number) => new Date(Date.now() + days * DAY);
const today = () => at(-1).toISOString().slice(0, 10);

jest.setTimeout(240_000);

describe('level-structure write institution type (SV-7, SV-AC7)', () => {
  let db: LifecycleDatabase;
  let app: INestApplication;
  const session: { user: Record<string, unknown> } = { user: {} };
  type School = { tenantId: string; organizationId: string };
  const variants: Record<string, string> = {};

  async function replica<T>(work: () => Promise<T>): Promise<T> {
    await db.sql('SET session_replication_role = replica');
    try {
      return await work();
    } finally {
      await db.sql('SET session_replication_role = DEFAULT');
    }
  }

  async function school(tenantId?: string, type: string | null = 'PRIMARY') {
    const made = await db.seedSchool(tenantId);
    await replica(async () => {
      await db.sql(
        `INSERT INTO public.schools (id, tenant_id, organization_id, name, is_active)
         VALUES ($1, $2, $3, 'Example', true)`,
        [randomUUID(), made.tenantId, made.organizationId],
      );
      if (type === null) return;
      await db.sql(
        `INSERT INTO public.institution_taxonomy_versions
           (tenant_id, organization_id, version_no, institution_type, operation_id,
            intent_id, intent_digest, idempotency_key, created_by)
         VALUES ($1, $2, 1, $3, 'seed', gen_random_uuid(), 'x', gen_random_uuid()::text, gen_random_uuid())`,
        [made.tenantId, made.organizationId, type],
      );
    });
    return made;
  }

  async function person(
    at: { tenantId: string; organizationId: string },
    named: string[] | 'administrator-only',
  ) {
    const id = randomUUID();
    await db.seedPeople([id]);
    await replica(async () => {
      await db.sql(
        `INSERT INTO public.profiles (id, tenant_id, email, status)
         VALUES ($1, $2, $3, 'active') ON CONFLICT (id) DO UPDATE SET tenant_id = $2, status = 'active'`,
        [id, at.tenantId, `${id}@example.invalid`],
      );
      const grant = (role: string | null, operations: string[]) =>
        db.prisma.access_grants.create({
          data: {
            tenant_id: at.tenantId,
            organization_id: at.organizationId,
            scope_kind: 'SCHOOL',
            role,
            principal_id: id,
            granted_by: randomUUID(),
            operations,
            status: 'ACTIVE',
            effective_from: new Date(Date.now() - DAY),
            intent_id: randomUUID(),
            request_digest: 'a'.repeat(64),
            grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
          },
        });
      if (named !== 'administrator-only') {
        await grant('teacher', ['BP-ATTENDANCE-MARK-001']);
        if (!named.length) return;
        await grant(null, named);
      }
      await grant('school_administrator', ['BP-ACADEMIC-LEVEL-001']);
    });
    return id;
  }

  async function publish(
    key: string,
    over: {
      types?: string[];
      status?: string;
      from?: Date;
      supersedes?: string;
    } = {},
  ) {
    const id = randomUUID();
    const status = over.status ?? 'admitted';
    await replica(async () => {
      await db.sql(
        `INSERT INTO public.institution_schema_variants
           (id, kind, code, name, version, institution_types, status, admitted_by_decision)
         VALUES ($1, 'curriculum', $2, $2, '1', $3::text[], $4, $5)`,
        [
          id,
          key,
          over.types ?? ['PRIMARY'],
          status,
          status === 'admitted' ? 'DEC' : null,
        ],
      );
      await db.sql(
        `INSERT INTO public.institution_schema_variant_publications
           (draft_id, variant_id, kind, code, supersedes_variant_id, effective_from, drafted_by, published_by, decision_ref)
         VALUES (gen_random_uuid(), $1, 'curriculum', $2, $3, $4, gen_random_uuid(), gen_random_uuid(), 'DEC')`,
        [id, key, over.supersedes ?? null, over.from ?? at(-10)],
      );
    });
    variants[key] = id;
    return id;
  }

  beforeAll(async () => {
    db = await startLifecycleDatabase();
    await publish('primary');
    await publish('university', { types: ['UNIVERSITY'] });
    // A version naming the leaf marker: no school is ever of this type.
    await publish('leaf-marker', { types: ['school'] });

    // All seeding happens here: the pglite server does not survive raw
    // seeding between requests.
    for (const [name, type] of WORLDS) seeded[name] = await seedWorld(type);
    const created = await school();
    fresh = {
      home: created,
      holder: await person(created, 'administrator-only'),
    };
    const first = seeded.refusals.home;
    staffOnly = await person(first, []);
    const second = await school(first.tenantId);
    sibling = {
      home: second,
      holder: await person(second, ['academic.level.read']),
      currentId: '',
    };
    sibling.currentId = await firstVersion(sibling);
    for (const w of Object.values(seeded)) w.currentId = await firstVersion(w);

    const module = await Test.createTestingModule({
      controllers: [
        LocalePolicySchoolVariantsController,
        LocalePolicyLevelStructureController,
      ],
      providers: [
        LocalePolicyCapabilityGuard,
        LocalePolicyCapabilityService,
        LocalePolicyLevelStructureService,
        { provide: PrismaService, useValue: db.prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context
            .switchToHttp()
            .getRequest<{ user: Record<string, unknown> }>().user =
            session.user;
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  const signIn = (
    home: School,
    sub: string,
    extra: Record<string, unknown> = {},
  ) => {
    session.user = { sub, tenant_id: home.tenantId, ...extra };
  };

  const write = (path: string, body: Record<string, unknown>) => {
    const intent_id = randomUUID();
    return request(app.getHttpServer() as never)
      .post(path)
      .set('idempotency-key', intent_id)
      .send({ intent_id, levels: LEVELS, ...body });
  };

  interface World {
    home: School;
    holder: string;
    currentId: string;
  }
  const WORLDS = [
    ['picked', 'PRIMARY'],
    ['otherType', 'PRIMARY'],
    ['noTaxonomy', null],
    ['refusals', 'PRIMARY'],
    ['other', 'PRIMARY'],
  ] as const;
  const seeded: Record<string, World> = {};
  let fresh: { home: School; holder: string };
  let staffOnly: string;
  let sibling: World;

  async function seedWorld(type: string | null): Promise<World> {
    const home = await school(undefined, type);
    const holder = await person(home, ['academic.level.read']);
    return { home, holder, currentId: '' };
  }

  /** The stored first version, as a write before SV-7 recorded it. */
  const firstVersion = async (w: World) =>
    (
      await db.prisma.academic_level_structures.create({
        data: {
          tenant_id: w.home.tenantId,
          organization_id: w.home.organizationId,
          institution_type: 'school',
          schema_variant_id: variants.primary,
          version_no: 1,
          status: 'current',
          effective_from: new Date('2020-01-01T00:00:00.000Z'),
          created_by: w.holder,
        },
      })
    ).id;

  const supersede = (w: World, variant: string) =>
    write(
      `${LEVELS_PATH}/${w.currentId}/supersede?organization_id=${w.home.organizationId}`,
      {
        schema_variant_id: variant,
        base_version_no: 1,
        effective_from: today(),
      },
    );

  const stored = async (home: School) =>
    (
      await db.prisma.academic_level_structures.findMany({
        where: {
          tenant_id: home.tenantId,
          organization_id: home.organizationId,
        },
        orderBy: { version_no: 'asc' },
        take: 10,
      })
    ).map((row) => `${row.version_no}:${row.status}:${row.institution_type}`);

  const UNTOUCHED = ['1:current:school'];

  it.each([
    ['noTaxonomy', null],
    ['otherType', 'PRIMARY'],
  ])('answers the type the school list used (SV-9): %s', async (name, type) => {
    const w = seeded[name];
    signIn(w.home, w.holder);
    const list = await request(app.getHttpServer() as never)
      .get(LIST)
      .query({ organization_id: w.home.organizationId })
      .expect(200);
    expect(list.body.institution_type).toBe(type);
    if (type === null) expect(list.body.data).toEqual([]);
  });

  it('supersedes with a version picked from the school list', async () => {
    const w = seeded.picked;
    signIn(w.home, w.holder);
    const list = await request(app.getHttpServer() as never)
      .get(LIST)
      .query({ organization_id: w.home.organizationId })
      .expect(200);
    expect(list.body.data.map((row: { id: string }) => row.id)).toEqual([
      variants.primary,
    ]);
    await supersede(w, list.body.data[0].id).expect(201);
    expect(await stored(w.home)).toEqual([
      '1:superseded:school',
      '2:current:PRIMARY',
    ]);
  });

  it('opens both lists and persists the first structure with just one administrator grant', async () => {
    const { home, holder } = fresh;
    expect(
      await db.sql(
        'SELECT role, operations FROM public.access_grants WHERE principal_id = $1',
        [holder],
      ),
    ).toEqual([
      { role: 'school_administrator', operations: ['BP-ACADEMIC-LEVEL-001'] },
    ]);
    signIn(home, holder);
    const query = { organization_id: home.organizationId };
    const http = request(app.getHttpServer() as never);
    await http.get(LEVELS_PATH).query(query).expect(200);
    const choices = await http.get(LIST).query(query).expect(200);
    expect(choices.body.data).toEqual([
      expect.objectContaining({ id: variants.primary }),
    ]);
    await write(LEVELS_PATH, {
      organization_id: home.organizationId,
      schema_variant_id: choices.body.data[0].id,
      effective_from: today(),
    }).expect(201);
    expect(await stored(home)).toEqual(['1:current:PRIMARY']);
    expect(
      await db.sql(
        'SELECT created_by FROM public.academic_level_structures WHERE tenant_id = $1 AND organization_id = $2',
        [home.tenantId, home.organizationId],
      ),
    ).toEqual([{ created_by: holder }]);
  });

  it.each([
    ['a version of another type', 'otherType', 'university'],
    ['a school with no taxonomy version', 'noTaxonomy', 'leaf-marker'],
  ])('refuses %s', async (_case, name, variant) => {
    const w = seeded[name];
    signIn(w.home, w.holder);
    const res = await supersede(w, variants[variant]).expect(422);
    expect(res.body.code).toBe('LOCALE.INSTITUTION_TYPE_MISMATCH');
    expect(await stored(w.home)).toEqual(UNTOUCHED);
  });

  it('refuses no grant, a sibling school, another tenant and a support session', async () => {
    const w = seeded.refusals;
    const other = seeded.other;

    signIn(w.home, staffOnly);
    await supersede(w, variants.primary).expect(403);
    signIn(w.home, w.holder);
    await supersede(other, variants.primary).expect(404);
    await supersede(sibling, variants.primary).expect(404);
    signIn(w.home, w.holder, { impersonationSessionId: randomUUID() });
    await supersede(w, variants.primary).expect(403);

    expect(await stored(w.home)).toEqual(UNTOUCHED);
    expect(await stored(other.home)).toEqual(UNTOUCHED);
    expect(await stored(sibling.home)).toEqual(UNTOUCHED);
  });
});
