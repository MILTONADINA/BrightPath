/**
 * Wiring wave m through HTTP on the built aggregate module: each conduct
 * authority operation admits the school-named person and refuses the subject,
 * an un-named person, a sibling school's approver and another tenant's.
 * Only the database client and the token verification are doubles. The release
 * guard is global in the application, not in this module (see the release spec).
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditModule } from '../audit/audit.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CacheModule } from '../cache/cache.module';
import {
  ACTOR,
  dto,
  Kind,
  KINDS,
  nominationFor,
  prepare,
  RECIPIENT,
  SCHOOL,
  seedNomination,
  TENANT,
  uid,
  world,
} from '../disciplinary/conduct/conduct-authority-db.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { WaveMWiringModule } from './wave-m.wiring.module';

const UNNAMED = uid(40),
  SIBLING_PERSON = uid(41),
  OUTSIDER = uid(42),
  SIBLING_SCHOOL = uid(30),
  OTHER_TENANT = uid(50),
  OTHER_SCHOOL = uid(31),
  RESOURCE = uid(20);
const BASE = '/disciplinary/conduct';

function person(
  w: ReturnType<typeof world>,
  id: string,
  tenantId: string,
  schoolId: string,
) {
  w.db.seed('profiles', { id, tenant_id: tenantId, status: 'active' });
  w.db.seed('public_users', { id, tenant_id: tenantId, status: 'active' });
  w.db.seed('user_roles', {
    tenant_id: tenantId,
    organization_id: schoolId,
    user_id: id,
    role: 'teacher',
  });
}

function school(
  w: ReturnType<typeof world>,
  id: string,
  tenantId: string,
  nominee: string,
  kind: Kind,
) {
  w.db.seed('organizations', {
    id,
    tenant_id: tenantId,
    type: 'school',
    is_active: true,
    archived_at: null,
    parent_organization_id: null,
    schools: { tenant_id: tenantId, is_active: true },
  });
  person(w, nominee, tenantId, id);
  seedNomination(
    w.db,
    `conduct.${nominationFamily(kind)}`,
    // The nominee's own row at their own school.
    { tenant_id: tenantId, organization_id: id, principal_id: nominee },
  );
}

const nominationFamily = (kind: Kind) =>
  kind.startsWith('purpose.')
    ? 'purpose_grants'
    : kind.startsWith('safety.')
      ? 'safety_appointments'
      : 'retention_appointments';

/** The route and body of one ceremony, pinning the school's own nomination. */
function call(kind: Kind, subject: string) {
  const body = {
    ...dto(),
    authority_grant_id: nominationFor(kind),
    expected_version:
      kind.endsWith('issue') || kind.endsWith('appoint') ? 0 : 1,
  };
  const expires_at = new Date(Date.now() + 86_400_000).toISOString();
  const capability = kind.startsWith('retention.')
    ? 'conduct_retention_operator'
    : 'conduct_safety_authority';
  const assignments = `${BASE}/safety-assignments`;
  if (kind === 'purpose.issue')
    return {
      path: `${BASE}/purpose-grants`,
      body: {
        ...body,
        principal_id: subject,
        partition: 'witness',
        expires_at,
      },
    };
  if (kind === 'purpose.renew')
    return {
      path: `${BASE}/purpose-grants/${RESOURCE}/renewals`,
      body: { ...body, expires_at },
    };
  if (kind === 'purpose.withdraw')
    return {
      path: `${BASE}/purpose-grants/${RESOURCE}/withdrawals`,
      body,
    };
  if (kind.endsWith('appoint'))
    return {
      path: assignments,
      body: { ...body, principal_id: subject, capability },
    };
  const step = kind.endsWith('revoke') ? 'revocations' : 'reinstatements';
  return { path: `${assignments}/${RESOURCE}/${step}`, body };
}

const EFFECTS = [
  'conduct_authority_events',
  'audit_logs',
  'conduct_purpose_grants',
  'conduct_purpose_withdrawals',
  'conduct_safety_assignments',
];

// FR-028: purpose issue and renewal are two-person acts on their own routes.
const CEREMONIES = KINDS.filter(
  (kind) => kind !== 'purpose.issue' && kind !== 'purpose.renew',
);

describe.each(CEREMONIES)('%s through the built wave m module', (kind) => {
  let app: INestApplication;
  let w: ReturnType<typeof prepare>;
  let caller: { sub: string; tenant_id: string };

  beforeEach(async () => {
    w = prepare(kind, world());
    caller = { sub: ACTOR, tenant_id: TENANT };
    const module = await Test.createTestingModule({
      imports: [AuditModule, CacheModule, WaveMWiringModule],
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

  const effects = () =>
    structuredClone(EFFECTS.map((table) => w.db.rows(table)));
  const send = (subject: string) => {
    const { path, body } = call(kind, subject);
    return request(app.getHttpServer()).post(path).send(body);
  };
  async function refused(subject: string, status: number, code?: string) {
    const before = effects();
    const result = await send(subject);
    expect({ status: result.status, code: result.body.code }).toEqual({
      status,
      code,
    });
    expect(effects()).toEqual(before);
  }

  it('admits the school-named person and records that nomination', async () => {
    const result = await send(RECIPIENT);
    expect({ status: result.status, body: result.body }).toMatchObject({
      status: 201,
    });
    expect(w.db.rows('conduct_authority_events')).toEqual([
      expect.objectContaining({
        kind,
        actor_id: ACTOR,
        authority_grant_id: nominationFor(kind),
        organization_id: SCHOOL,
        tenant_id: TENANT,
      }),
    ]);
  });

  it('refuses the named person acting on themselves', async () => {
    w.setSubject(ACTOR);
    await refused(ACTOR, 403, 'CONDUCT.AUTHORITY.DENIED');
  });

  it('refuses an un-named person of the same school', async () => {
    person(w, UNNAMED, TENANT, SCHOOL);
    caller = { sub: UNNAMED, tenant_id: TENANT };
    await refused(RECIPIENT, 403, 'APPROVER_NOT_NAMED');
  });

  it("refuses a sibling school's named person", async () => {
    school(w, SIBLING_SCHOOL, TENANT, SIBLING_PERSON, kind);
    caller = { sub: SIBLING_PERSON, tenant_id: TENANT };
    await refused(RECIPIENT, 403, 'APPROVER_NOT_NAMED');
  });

  it("answers a sibling school's approver on this school's record as on none", async () => {
    // Their own school id, so only the school predicate keeps the record away.
    school(w, SIBLING_SCHOOL, TENANT, SIBLING_PERSON, kind);
    w.db.seed('conduct_policy_versions', {
      id: uid(61),
      tenant_id: TENANT,
      organization_id: SIBLING_SCHOOL,
      effective_from: new Date(0),
      effective_until: null,
    });
    const own = w.db
      .rows('access_grants')
      .find((row) => row.principal_id === SIBLING_PERSON);
    const { path, body } = call(kind, RECIPIENT);
    const sibling = {
      ...body,
      organization_id: SIBLING_SCHOOL,
      authority_grant_id: String(own?.id),
      policy_version_id: uid(61),
    };
    caller = { sub: SIBLING_PERSON, tenant_id: TENANT };
    const before = effects();
    const post = async (to: string) => {
      const result = await request(app.getHttpServer()).post(to).send(sibling);
      return { status: result.status, code: result.body.code };
    };
    const onRecord = await post(path);
    const onNone = await post(path.replace(RESOURCE, uid(999)));
    // A step that names no stored record has nothing to probe here.
    if (path.includes(RESOURCE)) {
      expect([403, 404]).toContain(onRecord.status);
      expect(onRecord).toEqual(onNone);
      expect(effects()).toEqual(before);
    } else {
      expect(onRecord).toEqual({ status: 404, code: undefined });
    }
  });

  it("refuses another tenant's named person", async () => {
    school(w, OTHER_SCHOOL, OTHER_TENANT, OUTSIDER, kind);
    caller = { sub: OUTSIDER, tenant_id: OTHER_TENANT };
    // Nothing of this school exists for that tenant: a step on a stored row
    // misses the row, a new one misses the school.
    const fresh = kind.endsWith('issue') || kind.endsWith('appoint');
    await refused(RECIPIENT, 404, fresh ? 'ACCESS.GRANT.NOT_FOUND' : undefined);
  });
});
