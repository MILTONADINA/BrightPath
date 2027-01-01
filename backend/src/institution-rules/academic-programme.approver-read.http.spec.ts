/**
 * Feature 41 FR-009f, STRUCT-PROG-002: the person the school named for
 * institution.programme reads the drafts and programmes they are asked to
 * approve. Real guards, pipe, service and approver reader; only the database
 * and authentication are replaced.
 */
import {
  type ExecutionContext,
  type INestApplication,
  Logger,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import {
  at,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { programmeDb } from './academic-programme.spec-helper';
import { InstitutionRulesModule } from './institution-rules.module';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

// The publish route's grant door and live reads are proved in the J084 route
// spec; here only the named approver's own-draft refusal is under test.
jest.mock('./academic-programme-authority.helper', () => ({
  ...jest.requireActual<typeof import('./academic-programme-authority.helper')>(
    './academic-programme-authority.helper',
  ),
  runProgrammeWrite: (
    _prisma: unknown,
    request: { user: { sub: string; tenant_id: string } },
    _school: string,
    _capability: string,
    write: (actor: object, live: () => Promise<void>) => Promise<unknown>,
  ) =>
    write({ userId: request.user.sub, tenantId: request.user.tenant_id }, () =>
      Promise.resolve(),
    ),
}));

const DRAFT = '50000000-0000-4000-8000-000000000001';
const family = approverOperation('institution.programme');

let app: INestApplication;
let approvers: ReturnType<typeof world>;
let user: Record<string, unknown>;

beforeEach(async () => {
  user = { sub: PERSON, tenant_id: TENANT };
  approvers = world();
  const programmes = await programmeDb({
    organizations: [],
    faculties: [],
    academic_departments: [],
    academic_programs: [],
    academic_programme_drafts: [
      {
        id: DRAFT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        drafted_by: OTHER,
        created_at: new Date(),
      },
    ],
  });
  const module = await Test.createTestingModule({
    imports: [InstitutionRulesModule],
  })
    .overrideProvider(PrismaService)
    .useValue({ ...programmes.client, ...approvers.db })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = user;
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
});
afterEach(() => app.close());
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

const nominate = (over: Record<string, unknown> = {}) =>
  approvers.nominated({ operations: [family], ...over });
const read = (path: string, school = SCHOOL) =>
  request(app.getHttpServer() as Parameters<typeof request>[0]).get(
    `/university/programmes${path}?organization_id=${school}`,
  );
const PATHS = ['/drafts', ''];

describe('the school-named programme approver reads what they approve', () => {
  it.each(PATHS)('is answered GET programmes%s', async (path) => {
    nominate();
    const res = await read(path);
    expect(res.status).toBe(200);
    if (path)
      expect((res.body as { items: { id: string }[] }).items[0].id).toBe(DRAFT);
  });

  it.each(PATHS)('refuses programmes%s to anybody else', async (path) => {
    const refused = async (school = SCHOOL) =>
      expect((await read(path, school)).status).toBe(403);
    await refused();
    nominate({ effective_to: at(-0.5) });
    await refused();
    const ended = nominate();
    approvers.db.access_grant_revocations.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: ended.id,
      revoked_at: new Date(Date.now() - 1000),
    });
    await refused();
    nominate({ tenant_id: FOREIGN });
    await refused();
    nominate({ organization_id: SIBLING });
    await refused();
    nominate({
      operations: [approverOperation('security.retention_policy')],
    });
    await refused();
    nominate();
    await refused(SIBLING);
    user = { sub: PERSON, tenant_id: TENANT, actorSub: 'support' };
    await refused();
  });

  it('still refuses the named approver their own draft', async () => {
    nominate({ principal_id: OTHER });
    user = { sub: OTHER, tenant_id: TENANT };
    const res = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    )
      .post(`/university/programmes/drafts/${DRAFT}/publish`)
      .set('Idempotency-Key', 'own-draft')
      .send({ organization_id: SCHOOL });
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).toContain('SELF');
  });
});
