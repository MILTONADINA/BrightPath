/**
 * b86 conduct connection (J141, J142): the wave m aggregate and the naming
 * routes, mounted together, with grant-only people. Every person holds school
 * role grants as invitation acceptance writes them and no role row. Only the
 * database client and the token verification are doubles; no nomination is
 * seeded, each one is written by the naming route. The release guard is global
 * in the application, not in these modules (see wave-m-release.spec.ts).
 */
import { randomUUID } from 'node:crypto';
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ApproverGrantsHttpModule } from '../approver-grants/approver-grants-http.module';
import { AuditModule } from '../audit/audit.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CacheModule } from '../cache/cache.module';
import {
  ConductAuthorityDb,
  uid,
} from '../disciplinary/conduct/conduct-authority-db.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { WaveMWiringModule } from './wave-m.wiring.module';

export const TENANT = uid(201),
  SCHOOL = uid(202),
  SIBLING = uid(203),
  POLICY = uid(204);
export const ADMIN = uid(210),
  APPROVER = uid(211),
  RECIPIENT = uid(212),
  SIBLING_PERSON = uid(213);
export const API = '/disciplinary/conduct';

function school(db: ConductAuthorityDb, id: string, name: string) {
  db.seed('organizations', {
    id,
    name,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
    parent_organization_id: null,
    schools: { tenant_id: TENANT, is_active: true },
  });
}

/** What invitation acceptance leaves behind: a profile, its mirror and a role grant. */
function person(
  db: ConductAuthorityDb,
  id: string,
  name: string,
  organizationId: string,
  role: string,
) {
  db.seed('profiles', {
    id,
    tenant_id: TENANT,
    full_name: name,
    status: 'active',
    archived_at: null,
  });
  db.seed('public_users', { id, tenant_id: TENANT, status: 'active' });
  db.seed('access_grants', {
    tenant_id: TENANT,
    organization_id: organizationId,
    principal_id: id,
    scope_kind: 'SCHOOL',
    role,
    operations: [],
    purposes: [],
    delegable: false,
    status: 'ACTIVE',
    mfa_condition: 'NONE',
    effective_from: new Date(0),
    effective_to: null,
    granted_by: uid(299),
  });
  db.seed('session_reauth_proofs', {
    tenant_id: TENANT,
    user_id: id,
    session_id: `session-${id}`,
    authenticated_at: new Date(),
    method: 'password',
  });
}

export async function conductJourney() {
  const db = new ConductAuthorityDb();
  school(db, SCHOOL, 'Hill School');
  school(db, SIBLING, 'Lake School');
  person(db, ADMIN, 'Ada Admin', SCHOOL, 'school_administrator');
  person(db, APPROVER, 'Peter Approver', SCHOOL, 'teacher');
  person(db, RECIPIENT, 'Rose Recipient', SCHOOL, 'teacher');
  person(db, SIBLING_PERSON, 'Rose Sibling', SIBLING, 'teacher');
  // No product route lets a grant-only school record this yet (feature 60 FR-024).
  db.seed('conduct_policy_versions', {
    id: POLICY,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    effective_from: new Date(0),
    effective_until: null,
  });
  let caller = ADMIN;
  const module = await Test.createTestingModule({
    imports: [
      AuditModule,
      CacheModule,
      WaveMWiringModule,
      ApproverGrantsHttpModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(db.client())
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: caller,
          tenant_id: TENANT,
          sessionId: `session-${caller}`,
        };
        return true;
      },
    })
    .compile();
  const app: INestApplication = module.createNestApplication();
  app.useLogger(false);
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  await app.init();
  const http = () => request(app.getHttpServer());
  const approvers = `/access/schools/${SCHOOL}/approvers`;

  return {
    db,
    app,
    as(id: string) {
      caller = id;
    },
    get: (path: string) => http().get(path),
    post: (path: string, body: object) => http().post(path).send(body),
    name: (family: string, personId: string) =>
      http()
        .post(approvers)
        .set('Idempotency-Key', randomUUID())
        .send({
          intent_id: randomUUID(),
          family,
          person_id: personId,
          effective_to: new Date(Date.now() + 86_400_000 * 90).toISOString(),
          reason: 'Appointed by the school board',
        }),
    withdraw: (family: string, nominationId: string) =>
      http()
        .post(`${approvers}/${nominationId}/withdrawals`)
        .set('Idempotency-Key', randomUUID())
        .send({ intent_id: randomUUID(), family, reason: 'Term ended' }),
    mine: () => http().get('/access/approver-nominations/mine'),
    desk: (q?: string, organizationId = SCHOOL) =>
      http()
        .get(`${API}/authority-desk`)
        .query({ organization_id: organizationId, ...(q ? { q } : {}) }),
  };
}

export type ConductJourney = Awaited<ReturnType<typeof conductJourney>>;

type Desk = {
  policy_version_id: string;
  authority: { family: string; grant_id: string; version: number }[];
};

/** The ceremony body built only from what the desk answered. */
export function ceremony(desk: Desk, family: string, expectedVersion: number) {
  const own = desk.authority.find((entry) => entry.family === family);
  if (!own) throw new Error(`the desk answered no ${family} nomination`);
  return {
    organization_id: SCHOOL,
    intent_id: randomUUID(),
    authority_grant_id: own.grant_id,
    expected_authority_version: own.version,
    policy_version_id: desk.policy_version_id,
    expected_version: expectedVersion,
    reason_code: 'school_policy',
  };
}
