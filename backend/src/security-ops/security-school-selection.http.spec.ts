/**
 * Feature 33 AC-SCHOOL-LIST, AC-SCHOOL-PICK, AC-SCHOOL-NOMINATION. The shipped
 * modules and their real guards; only the database and the session are
 * replaced, and no `user_roles` row exists for anyone.
 */
import type { INestApplication } from '@nestjs/common';
import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  grantWorld,
  moduleOver,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  OTHER_TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { approverOperation } from '../approver-grants/approver-families';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { SecurityGovernanceModule } from './security-governance.module';
import { SecurityOpsModule } from './security-ops.module';

const VISITOR = 'security.visitor.record';
const DRAFTS = '/security-ops/entry-procedures/drafts';
const LIST = '/security-ops/my-schools';
const BODY = {
  intent_id: '40000000-0000-4000-8000-000000000001',
  reason: 'gate review',
  required_fields: ['phone'],
  retention_class: 'visitor-standard',
  day_boundary_minutes: 0,
};

/** PERSON accepted an invitation: a live profile that names no school. */
function invited(): GrantWorld {
  const w = grantWorld({
    profiles: [
      {
        id: PERSON,
        tenant_id: TENANT,
        organization_id: null,
        status: 'active',
        archived_at: null,
      },
    ],
  });
  // The clock read answers; no duty rule is published.
  w.db.$queryRaw = (sql: unknown) =>
    Promise.resolve(
      JSON.stringify(sql).includes('access_duty_')
        ? []
        : [{ epoch_ms: Date.now(), isolation: 'read committed' }],
    );
  return w;
}

const teachingAt = (w: GrantWorld, organization_id: string) =>
  w.grant({
    organization_id,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });

const visitorAt = (w: GrantWorld, organization_id: string) =>
  w.named(VISITOR, { organization_id });

/** Staff at the school and named there for one security family. */
const nominatedAt = (
  w: GrantWorld,
  organization_id: string,
  family = 'security.entry_procedures',
) => {
  teachingAt(w, organization_id);
  return w.grant({
    organization_id,
    role: null,
    operations: [approverOperation(family)],
  });
};

const schoolsOf = (response: request.Response) =>
  (response.body as { data: { id: string }[] }).data.map((row) => row.id);

/** The application's one global pipe: an unknown field is refused. */
@Module({
  providers: [{ provide: APP_PIPE, useClass: BrightPathValidationPipe }],
})
class GlobalPipeModule {}

describe('which school a security grant acts for', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const open = async (w: GrantWorld, user: Record<string, unknown> = {}) => {
    await app?.close();
    app = await moduleOver(
      w,
      [GlobalPipeModule, SecurityOpsModule, SecurityGovernanceModule],
      { sub: PERSON, ...user },
    );
    return request(app.getHttpServer());
  };
  const written = (w: GrantWorld) =>
    (w.db.audit_logs as { rows: { school_id?: string }[] }).rows.map(
      (row) => row.school_id,
    );
  const twoSchools = () => {
    const w = invited();
    teachingAt(w, SIBLING);
    visitorAt(w, SCHOOL);
    visitorAt(w, SIBLING);
    return w;
  };

  it('lists exactly the schools of the live grants', async () => {
    const w = twoSchools();
    const response = await (await open(w)).get(LIST);
    expect(response.status).toBe(200);
    expect(schoolsOf(response).sort()).toEqual([SCHOOL, SIBLING].sort());
  });

  it.each<[string, (w: GrantWorld) => unknown]>([
    ['no grant', () => undefined],
    ['a revoked grant', (w) => w.revoke(visitorAt(w, SCHOOL))],
    [
      'a grant of another tenant',
      (w) => w.named(VISITOR, { tenant_id: OTHER_TENANT }),
    ],
  ])('lists no school for %s', async (_label, arrange) => {
    const w = invited();
    arrange(w);
    const response = await (await open(w)).get(LIST);
    expect(response.status).toBe(200);
    expect(schoolsOf(response)).toEqual([]);
  });

  it('refuses the list to a support session', async () => {
    const w = twoSchools();
    const http = await open(w, {
      actorSub: '30000000-0000-4000-8000-000000000009',
      impersonationSessionId: '50000000-0000-4000-8000-000000000001',
    });
    expect((await http.get(LIST)).status).toBe(403);
  });

  it('several grants: drafts at the school the body names', async () => {
    const w = twoSchools();
    const response = await (
      await open(w)
    )
      .post(DRAFTS)
      .send({ ...BODY, school_id: SIBLING });
    expect(response.status).toBe(201);
    expect(written(w)).toEqual([SIBLING]);
  });

  it('several grants: a read takes the school from the query', async () => {
    const w = twoSchools();
    const http = await open(w);
    expect((await http.get(`${DRAFTS}?school_id=${SCHOOL}`)).status).toBe(200);
    expect((await http.get(DRAFTS)).status).toBe(403);
    expect(
      (await http.get(`/security-ops/visitor-entries?school_id=${SIBLING}`))
        .status,
    ).toBe(200);
  });

  it.each([
    ['a school with no grant there', SIBLING],
    ['a value that is no school id', 'all'],
  ])('refuses %s and writes nothing', async (_label, school_id) => {
    const w = invited();
    teachingAt(w, SIBLING);
    visitorAt(w, SCHOOL);
    const response = await (
      await open(w)
    )
      .post(DRAFTS)
      .send({ ...BODY, school_id });
    expect(response.status).toBe(403);
    expect((response.body as { code: string }).code).toBe(
      'SECURITY.SCOPE.SCHOOL_REQUIRED',
    );
    expect(written(w)).toEqual([]);
  });

  it('a capability held at one school never drafts at the one named', async () => {
    const w = invited();
    visitorAt(w, SCHOOL);
    nominatedAt(w, SIBLING);
    const response = await (
      await open(w)
    )
      .post(DRAFTS)
      .send({ ...BODY, school_id: SIBLING });
    expect(response.status).toBe(403);
    expect(written(w)).toEqual([]);
  });

  it('a nomination gives only the school it names', async () => {
    const w = invited();
    nominatedAt(w, SIBLING);
    const http = await open(w);
    expect(schoolsOf(await http.get(LIST))).toEqual([SIBLING]);
    expect((await http.get(DRAFTS)).status).toBe(200);
    expect((await http.get(`${DRAFTS}?school_id=${SCHOOL}`)).status).toBe(403);
    expect((await http.post(DRAFTS).send(BODY)).status).toBe(403);
    expect(written(w)).toEqual([]);
  });

  it('a withdrawn nomination gives no school', async () => {
    const w = invited();
    const row = nominatedAt(w, SIBLING);
    // A nomination's revocation is read by school too.
    w.rows('access_grant_revocations').push({
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      grant_id: row.id,
    });
    const http = await open(w);
    expect(schoolsOf(await http.get(LIST))).toEqual([]);
    expect((await http.get(DRAFTS)).status).toBe(403);
  });

  it('a support session never drafts at a school a nomination names', async () => {
    const w = invited();
    nominatedAt(w, SIBLING);
    const http = await open(w, {
      actorSub: '30000000-0000-4000-8000-000000000009',
      impersonationSessionId: '50000000-0000-4000-8000-000000000001',
    });
    const response = await http
      .post(DRAFTS)
      .send({ ...BODY, school_id: SIBLING });
    expect(response.status).toBe(403);
    expect((await http.get(`${DRAFTS}?school_id=${SIBLING}`)).status).toBe(403);
    expect(written(w)).toEqual([]);
  });

  // PROVISIONAL: with no school named, the profile's school is the one acted at.
  it('a profile school is acted at when the request names none', async () => {
    const w = twoSchools();
    w.rows<{ organization_id: string | null }>('profiles')[0].organization_id =
      SCHOOL;
    const response = await (await open(w)).post(DRAFTS).send(BODY);
    expect(response.status).toBe(201);
    expect(written(w)).toEqual([SCHOOL]);
  });
});
