/**
 * Feature 60 FR-023 and FR-024 through HTTP on the built read module: the
 * school-named person reads, everybody else is refused, and every read carries
 * the tenant and school. Only the database client and the session are doubles.
 */
import {
  ExecutionContext,
  INestApplication,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditModule } from '../../audit/audit.module';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { stagingDutiesOf } from '../../ux-journeys/route-admission-publication.helper';
import { CacheModule } from '../../cache/cache.module';
import { PrismaService } from '../../prisma/prisma.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import {
  ACTOR,
  MANDATE,
  POLICY,
  RECIPIENT,
  SAFETY_MANDATE,
  SCHOOL,
  TENANT,
  uid,
  world,
} from './conduct-authority-db.spec-helper';
import { ConductSafetyAssignmentReadModule } from './conduct-safety-assignment-read.module';

const BASE = `/disciplinary/conduct/schools/${SCHOOL}`;
const PATHS = ['purpose-grants', 'safety-assignments', 'authority-candidates'];
const GRANT = uid(20),
  ASSIGNMENT = uid(21),
  UNNAMED = uid(40);

describe('conduct authority reads', () => {
  let app: INestApplication;
  let w: ReturnType<typeof world>;
  let caller: { sub: string; tenant_id: string };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(async () => {
    w = world();
    // Grant-only: the caller holds stored grant rows and no role label.
    w.db.tables.user_roles = [];
    for (const id of [ACTOR, RECIPIENT, UNNAMED]) {
      w.db.seed('access_grants', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        principal_id: id,
        scope_kind: 'SCHOOL',
        role: 'teacher',
        status: 'ACTIVE',
        operations: [],
        purposes: [],
        effective_from: new Date(0),
        effective_to: null,
        mfa_condition: 'NONE',
        version: 1,
      });
    }
    w.db.seed('profiles', {
      id: UNNAMED,
      tenant_id: TENANT,
      status: 'active',
    });
    for (const row of w.db.rows('public_users')) {
      row.first_name = 'Given';
      row.last_name = row.id === ACTOR ? 'Appointer' : 'Recipient';
    }
    w.db.seed('conduct_purpose_grants', {
      id: GRANT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: RECIPIENT,
      partition: 'witness',
      reason_code: 'school_policy',
      version: 1,
      expires_at: null,
    });
    w.db.seed('conduct_purpose_grants', {
      id: uid(22),
      tenant_id: TENANT,
      organization_id: uid(30),
      principal_id: RECIPIENT,
      partition: 'appeal',
      version: 1,
    });
    w.db.seed('conduct_safety_assignments', {
      id: ASSIGNMENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: RECIPIENT,
      capability: 'conduct_safety_authority',
      version: 3,
      granted_by: ACTOR,
      granted_at: new Date(0),
      revoked_at: null,
    });
    caller = { sub: ACTOR, tenant_id: TENANT };
    const module = await Test.createTestingModule({
      imports: [AuditModule, CacheModule, ConductSafetyAssignmentReadModule],
    })
      .overrideProvider(PrismaService)
      .useValue(w.db.client())
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            ...caller,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useLogger(false);
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });
  afterEach(() => app.close());

  const get = (path: string) =>
    request(app.getHttpServer()).get(`${BASE}/${path}`);

  it("lists this school's purpose grants with the caller's mandate", async () => {
    const result = await get('purpose-grants');
    expect(result.status).toBe(200);
    expect(result.body.data).toEqual([
      expect.objectContaining({
        id: GRANT,
        principal_name: 'Given Recipient',
        partition: 'witness',
        version: 1,
        withdrawn_at: null,
        renewed: false,
      }),
    ]);
    expect(result.body.ceremony).toEqual({
      authority_grant_id: MANDATE,
      authority_version: 1,
      policy_version_id: POLICY,
      mfa_required: false,
    });
  });

  it('marks a withdrawn and a renewed grant', async () => {
    w.db.seed('conduct_purpose_withdrawals', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: GRANT,
      created_at: new Date(0),
    });
    w.db.seed('conduct_purpose_grants', {
      id: uid(23),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: RECIPIENT,
      partition: 'witness',
      version: 2,
      renewed_from_id: GRANT,
    });
    const result = await get('purpose-grants');
    expect(result.body.data[0]).toMatchObject({
      id: GRANT,
      withdrawn_at: new Date(0).toISOString(),
      renewed: true,
    });
  });

  it('lists assignments with names, versions and the mandate of each family', async () => {
    const result = await get('safety-assignments');
    expect(result.status).toBe(200);
    expect(result.body.data).toEqual([
      expect.objectContaining({
        id: ASSIGNMENT,
        user_name: 'Given Recipient',
        version: 3,
      }),
    ]);
    expect(result.body.ceremonies.safety.authority_grant_id).toBe(
      SAFETY_MANDATE,
    );
    expect(result.body.ceremonies.retention).not.toBeNull();
  });

  it('lists active members of the school as candidates, page by page', async () => {
    const first = await get('authority-candidates?limit=2');
    expect(first.status).toBe(200);
    expect(first.body.data).toHaveLength(2);
    const next = await get(
      `authority-candidates?limit=2&after=${first.body.nextCursor}`,
    );
    const ids = [...first.body.data, ...next.body.data].map(
      (row: { id: string }) => row.id,
    );
    // UNNAMED has no public_users row, so only the two active people appear.
    expect(ids.sort()).toEqual([ACTOR, RECIPIENT].sort());
    expect(next.body.nextCursor).toBeNull();
  });

  it.each(PATHS)('refuses an un-named member on %s', async (path) => {
    caller = { sub: UNNAMED, tenant_id: TENANT };
    const result = await get(path);
    expect({ status: result.status, code: result.body.code }).toEqual({
      status: 403,
      code: 'APPROVER_NOT_NAMED',
    });
  });

  it.each(PATHS)('refuses another tenant on %s', async (path) => {
    caller = { sub: ACTOR, tenant_id: uid(50) };
    expect((await get(path)).status).toBe(403);
  });

  it('publishes each screen duty to the named person only', async () => {
    const duties = [
      'BP-CONDUCT-PURPOSE-GRANT-READ-001:APPROVE',
      'BP-CONDUCT-SAFETY-ASSIGNMENT-READ-001:APPROVE',
    ];
    const of = (who: string) =>
      stagingDutiesOf(w.db.client(), TENANT, SCHOOL, who);
    expect(await of(ACTOR)).toEqual(expect.arrayContaining(duties));
    const unnamed = await of(UNNAMED);
    for (const duty of duties) expect(unnamed).not.toContain(duty);
  });

  it.each([
    'conduct.purpose_grant.list',
    'conduct.safety_assignment.list',
    'conduct.authority_candidate.list',
  ])('classes %s under its own pending requirement', (operation) => {
    const entry = RELEASE_CATALOGUE_ENTRIES.find(
      (e) => e.catalogue_operation_id === operation,
    );
    expect(entry?.requirement_id).toMatch(/^BP-CONDUCT-[A-Z-]+-READ-001$/);
  });
});
