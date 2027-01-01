/**
 * J050 (features/feature-24 LC-009a): the subject write routes over the whole
 * migration chain, with the real guards, capability read and second-factor
 * read. The applicability cells the owner has not signed are supplied by the
 * fixture; only the identity step is a stand-in.
 */
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  admittedCurriculumVariant,
  classifySchool,
  grantSchoolAdministrator,
  siblingSchool,
  signUpSchool,
  tenantPerson,
  startWholeChain,
} from '../common/testing/whole-chain-school.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { LocalePolicyModule } from './locale-policy.module';
import { withSignedCells } from './locale-policy-signed-cells.spec-helper';
import { LocalePolicySubjectWriteCheck } from './locale-policy-subject-write-check';

jest.setTimeout(240_000);
withSignedCells(['BP-ACADEMIC-SUBJECT-001']);

const SESSION = 'session-j050';
let db: ReleaseAuthorityDb;
let app: INestApplication;
let tenant: string;
let school: string;
let person: string;
let variantId: string;
/** Runs after the request is admitted and before the writing transaction reads. */
type Wait = (tx: Prisma.TransactionClient) => Promise<unknown>;
const nothing: Wait = () => Promise.resolve();
let whileWaiting: Wait = nothing;
/** What the identity step says about the caller, over the granted person. */
let caller: Record<string, unknown> = {};

beforeAll(async () => {
  db = await startWholeChain();
  ({ tenant, school, person } = await signUpSchool(db.prisma));
  await classifySchool(db.prisma, tenant, school);
  variantId = (await admittedCurriculumVariant(db.prisma)).id;
  await grantSchoolAdministrator(db.prisma, {
    tenantId: tenant,
    schoolId: school,
    personId: person,
    capability: 'academic.subject.write',
  });
  const compiled = await Test.createTestingModule({
    imports: [LocalePolicyModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const check = compiled.get(LocalePolicySubjectWriteCheck);
  const hold = check.hold.bind(check);
  jest.spyOn(check, 'hold').mockImplementation(async (...args) => {
    await whileWaiting(args[0]);
    return hold(...args);
  });
  app = compiled.createNestApplication();
  app.useGlobalGuards({
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<{ user: object }>().user = {
        sub: person,
        tenant_id: tenant,
        sessionId: SESSION,
        ...caller,
      };
      return true;
    },
  });
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalInterceptors(
    new IdempotencyInterceptor(db.prisma, new Reflector()),
  );
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await db?.stop();
});

async function prove() {
  await unprove();
  await db.prisma.$executeRaw`
    INSERT INTO public.bff_session_principals (user_id, epoch)
    VALUES (${person}::uuid, 1) ON CONFLICT (user_id) DO NOTHING`;
  await db.prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL session_replication_role = replica`;
    await tx.$executeRaw`
      INSERT INTO public.auth_mfa_elevations
        (subject_user_id, provider_session_id, factor_id, principal_epoch, elevated_at)
      VALUES (${person}::uuid, ${SESSION}, 'factor-1', 1, clock_timestamp())`;
  });
}
const unprove = (
  client: Prisma.TransactionClient = db.prisma,
) => client.$executeRaw`
  UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp()
   WHERE subject_user_id = ${person}::uuid AND revoked_at IS NULL`;

const versions = () =>
  db.prisma.academic_subject_versions.findMany({
    where: { tenant_id: tenant, organization_id: school },
    select: { version_no: true, status: true },
    orderBy: { version_no: 'asc' },
  });
const post = (path: string, body: { intent_id: string }) =>
  request(app.getHttpServer() as never)
    .post(`/academic/subject-versions${path}`)
    .set('Idempotency-Key', body.intent_id)
    .send(body);
const createBody = () => ({
  intent_id: randomUUID(),
  organization_id: school,
  code: 'MATH',
  name: 'Mathematics',
  curriculum_version: '1',
  schema_variant_id: variantId,
  effective_from: '2020-01-01',
});
const supersedeBody = () => ({
  intent_id: randomUUID(),
  base_version_no: 1,
  name: 'Mathematics',
  curriculum_version: '2',
  schema_variant_id: variantId,
  effective_from: '2021-01-01',
});

describe('J050 subject writes read proof and grant again in the transaction', () => {
  let id = '';
  const query = () => `?organization_id=${school}`;

  it('create: a proof that runs out while it waits writes nothing and frees the key', async () => {
    await prove();
    const body = createBody();
    whileWaiting = unprove;
    const refused = await post('', body);
    expect([refused.status, refused.body.code]).toEqual([
      403,
      'SECURITY.STEP_UP.REQUIRED',
    ]);
    expect(await versions()).toEqual([]);
    whileWaiting = nothing;
    await prove();
    const created = await post('', body).expect(201);
    id = (created.body as { id: string }).id;
  });

  it('supersede and archive: a proof that runs out writes nothing', async () => {
    for (const [path, body] of [
      [`/${id}/supersede${query()}`, supersedeBody()],
      [
        `/${id}/archive${query()}`,
        { intent_id: randomUUID(), base_version_no: 1 },
      ],
    ] as const) {
      await prove();
      whileWaiting = unprove;
      const refused = await post(path, body);
      expect([refused.status, refused.body.code]).toEqual([
        403,
        'SECURITY.STEP_UP.REQUIRED',
      ]);
    }
    expect(await versions()).toEqual([{ version_no: 1, status: 'active' }]);
  });

  it('supersede over the route writes version 2 for a proven holder', async () => {
    whileWaiting = nothing;
    await prove();
    await post(`/${id}/supersede${query()}`, supersedeBody()).expect(201);
    expect((await versions()).map((v) => v.version_no)).toEqual([1, 2]);
  });

  it('archive: a grant that ends while it waits writes nothing', async () => {
    const current = await db.prisma.academic_subject_versions.findFirstOrThrow({
      where: { tenant_id: tenant, organization_id: school, version_no: 2 },
    });
    await prove();
    whileWaiting = (tx) =>
      tx.access_grants.updateMany({
        where: { principal_id: person },
        data: { status: 'REVOKED' },
      });
    const refused = await post(`/${current.id}/archive${query()}`, {
      intent_id: randomUUID(),
      base_version_no: 2,
    });
    expect([refused.status, refused.body.code]).toEqual([403, undefined]);
    expect(refused.body.message).toBe(
      'The capability for this operation is required.',
    );
    expect((await versions()).map((v) => v.status)).toEqual([
      'superseded',
      'active',
    ]);
  });

  it('refuses through the guard chain: no grant, label only, another school or tenant, support', async () => {
    whileWaiting = nothing;
    await db.prisma.access_grants.updateMany({
      where: { principal_id: person },
      data: { status: 'ACTIVE' },
    });
    await prove();
    const before = await versions();
    const labelled = await tenantPerson(db.prisma, tenant, school);
    const sibling = await siblingSchool(db.prisma, tenant);
    const cases: Array<[string, Record<string, unknown>, string]> = [
      ['no grant', { sub: randomUUID() }, school],
      ['label only', { sub: labelled }, school],
      ['sibling school', {}, sibling],
      ['other tenant', { tenant_id: randomUUID() }, school],
      [
        'support',
        { actorSub: randomUUID(), impersonationSessionId: 's' },
        school,
      ],
    ];
    for (const [name, as, organization] of cases) {
      caller = as;
      const refused = await post('', {
        ...createBody(),
        organization_id: organization,
        code: 'SCI',
        name: 'Science',
      });
      expect([name, [403, 404].includes(refused.status)]).toEqual([name, true]);
    }
    caller = {};
    expect(await versions()).toEqual(before);
  });

  it('a stored answer passes the same live read, and one intent holds one content', async () => {
    whileWaiting = nothing;
    await prove();
    const body = { ...createBody(), code: 'ART', name: 'Art' };
    const first = await post('', body).expect(201);
    const count = (await versions()).length;
    // No header: the harness drops its connection on the interceptor's
    // duplicate key, so the school's own intent record answers the replay.
    const again = () =>
      request(app.getHttpServer() as never)
        .post('/academic/subject-versions')
        .send(body);
    const replay = await again().expect(201);
    expect((replay.body as { id: string }).id).toBe(
      (first.body as { id: string }).id,
    );
    const other = await request(app.getHttpServer() as never)
      .post('/academic/subject-versions')
      .send({ ...body, name: 'Fine art' });
    expect(other.status).toBe(409);
    await unprove();
    const unproven = await again();
    expect([unproven.status, unproven.body.code]).toEqual([
      403,
      'SECURITY.STEP_UP.REQUIRED',
    ]);
    expect(await versions()).toHaveLength(count);
  });
});
