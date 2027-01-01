/**
 * features/feature-24, SV-4 and SV-AC5 (PROVISIONAL), over HTTP on the whole
 * migration chain: the real controller, release admission guard, capability
 * guard and grant reader over stored grant rows. Only the identity step is a
 * stand-in. The rows are seeded, so this proves the read, not the product route
 * that issues the grant.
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
import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from './locale-policy-pglite.spec-helper';
import { LocalePolicySchoolVariantsController } from './locale-policy-school-variants.controller';

const PATH = '/academic/institution-schema-variants/in-force';
const DAY = 86_400_000;
const at = (days: number) => new Date(Date.now() + days * DAY);

jest.setTimeout(240_000);

describe('school schema variant list (SV-4, SV-AC5)', () => {
  let db: LifecycleDatabase;
  let app: INestApplication;
  const session: { user: Record<string, unknown> } = { user: {} };

  /** A school with a live staff role grant holder and a taxonomy type. */
  let home: { tenantId: string; organizationId: string };
  let sibling: { tenantId: string; organizationId: string };
  let foreign: { tenantId: string; organizationId: string };
  let holder: string;
  let administrator: string;
  let former: string;
  let expired: string;
  let teacher: string;
  const variants: Record<string, string> = {};

  async function replica<T>(work: () => Promise<T>): Promise<T> {
    await db.sql('SET session_replication_role = replica');
    try {
      return await work();
    } finally {
      await db.sql('SET session_replication_role = DEFAULT');
    }
  }

  async function school(tenantId?: string, type = 'PRIMARY') {
    const made = await db.seedSchool(tenantId);
    await replica(async () => {
      await db.sql(
        `INSERT INTO public.schools (id, tenant_id, organization_id, name, is_active)
         VALUES ($1, $2, $3, 'Example', true)`,
        [randomUUID(), made.tenantId, made.organizationId],
      );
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
    named: string[],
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
      if (named.length) {
        // FR-072 requires live staff membership, not a user_roles label.
        await grant('teacher', ['BP-ATTENDANCE-MARK-001']);
        await grant(null, named);
      } else {
        await grant('school_administrator', ['BP-ACADEMIC-LEVEL-001']);
      }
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
    home = await school();
    sibling = await school(home.tenantId);
    foreign = await school();
    holder = await person(home, ['academic.level.read']);
    administrator = await person(home, []);
    former = await person(home, []);
    expired = await person(home, []);
    await replica(() =>
      db.sql(
        `UPDATE public.access_grants SET effective_to = now() - interval '1 hour'
       WHERE principal_id = $1 AND status = 'ACTIVE'`,
        [expired],
      ),
    );
    teacher = await person(home, ['academic.subject.read']);
    await publish('current');
    await publish('other-type', { types: ['UNIVERSITY'] });
    await publish('future', { from: at(5) });
    await publish('replaced');
    await publish('replacement', { supersedes: variants.replaced });
    await publish('withdrawn-old');
    await publish('withdrawn', {
      status: 'unavailable',
      supersedes: variants['withdrawn-old'],
    });

    const module = await Test.createTestingModule({
      controllers: [LocalePolicySchoolVariantsController],
      providers: [
        LocalePolicyCapabilityGuard,
        LocalePolicyCapabilityService,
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

  const read = (
    sub: string,
    organizationId: string,
    extra: Record<string, unknown> = {},
    query: Record<string, unknown> = {},
  ) => {
    session.user = { sub, tenant_id: home.tenantId, ...extra };
    return request(app.getHttpServer() as never)
      .get(PATH)
      .query({ organization_id: organizationId, ...query });
  };

  const codes = (body: { data: { code: string }[] }) =>
    body.data.map((row) => row.code).sort();

  it('gives a stored-grant holder only the versions in force for its type', async () => {
    const res = await read(holder, home.organizationId).expect(200);
    expect(codes(res.body)).toEqual(['current', 'replacement']);
    expect(Object.keys(res.body.data[0]).sort()).toEqual([
      'code',
      'effective_from',
      'id',
      'kind',
      'name',
      'version',
    ]);
  });

  it('pages by the last id and refuses a page over 100', async () => {
    const first = await read(holder, home.organizationId, {}, { limit: 1 });
    const next = await read(
      holder,
      home.organizationId,
      {},
      { limit: 1, after: first.body.meta.nextCursor },
    ).expect(200);
    expect(first.body.meta.complete).toBe(false);
    expect(next.body.meta.complete).toBe(true);
    expect([first.body.data[0].code, next.body.data[0].code].sort()).toEqual([
      'current',
      'replacement',
    ]);
    await read(holder, home.organizationId, {}, { limit: 101 }).expect(400);
  });

  it('gives the administrator whose grant opens Class Levels the same list, at that school only', async () => {
    const res = await read(administrator, home.organizationId).expect(200);
    expect(codes(res.body)).toEqual(['current', 'replacement']);
    for (const other of [sibling, foreign]) {
      await read(administrator, other.organizationId).expect(404);
    }
  });

  it('refuses an ACTIVE administrator grant after effective_to', async () => {
    await read(expired, home.organizationId).expect(403);
  });

  it('refuses a teacher and an administrator whose grant has ended', async () => {
    await read(teacher, home.organizationId).expect(403);
    await replica(() =>
      db.sql(
        `UPDATE public.access_grants SET status = 'REVOKED' WHERE principal_id = $1`,
        [former],
      ),
    );
    await read(former, home.organizationId).expect(403);
  });

  it('refuses a person without grants, including a role label alone', async () => {
    const id = randomUUID();
    await db.seedPeople([id]);
    await read(id, home.organizationId).expect(403);
    await replica(async () => {
      await db.sql(
        `INSERT INTO public.user_roles (id, user_id, tenant_id, role)
         VALUES ($1, $2, $3, 'admin')`,
        [randomUUID(), id, home.tenantId],
      );
    });
    await read(id, home.organizationId).expect(403);
  });

  it('gives no data for a sibling school or a school of another tenant', async () => {
    for (const other of [sibling, foreign]) {
      const res = await read(holder, other.organizationId);
      expect(res.status).toBe(404);
      expect(res.body.data).toBeUndefined();
    }
  });

  it('refuses a support session', async () => {
    const res = await read(holder, home.organizationId, {
      impersonationSessionId: randomUUID(),
    });
    expect(res.status).toBe(403);
    expect(res.body.data).toBeUndefined();
  });

  it('is not enabled in a release-restricted runtime', async () => {
    const previous = process.env.VERCEL;
    process.env.VERCEL = '1';
    try {
      const res = await read(holder, home.organizationId).expect(404);
      expect(res.body.code).toBe('RELEASE.OPERATION.DISABLED');
    } finally {
      if (previous === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = previous;
    }
  });
});
