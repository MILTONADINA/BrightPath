import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import request from 'supertest';
import { dependent } from '../admissions/admissions-dependent.spec-helper';
import {
  FAMILY_OF,
  sessionOf,
} from '../admissions/admissions-named-publication.spec-helper';
import type { PublicationKind } from '../admissions/admissions-policy-publication-input.helper';
import { ApproverGrantsHttpModule } from '../approver-grants/approver-grants-http.module';
import {
  ADMIN,
  END,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import {
  approvalOf,
  APPROVER,
  AUTHOR,
  publicationHttp,
  valuesOf,
  type PublicationHttp,
} from './publication-http.spec-helper';

// J118, J119, J120 (feature 04 FR-022, FR-023, FR-026; feature 30 FR-020..
// FR-028, FR-039): the school administrator names people through the naming
// route, the named author records and the named approver publishes, all over
// HTTP. Nobody holds a role label. The token check is replaced by a principal;
// the step-up guard, the naming routes and the publication routes are real.
//
// Seeded, not written here: the administrator's school_administrator grant
// (POST /access/role-grants/platform writes it), each person's re-authentication
// proof (POST /auth/identity/{userId}/reauth), and the membership row below,
// which NO product route writes for a grant-only person (FR-022, PROVISIONAL).

let http: PublicationHttp;

beforeAll(() => {
  jest.spyOn(Logger, 'warn').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => http.close());

const approvers = (school = SCHOOL) =>
  `/api/v1/access/schools/${school}/approvers`;

/** Every person holds grants only: no user_roles row anywhere. */
async function grantOnlyWorld() {
  http = await publicationHttp({ modules: [ApproverGrantsHttpModule] });
  http.w.approvers.db.user_roles.rows.splice(0);
  for (const principal_id of [AUTHOR, APPROVER])
    http.w.approvers.seed({
      principal_id,
      role: 'teacher',
      granted_by: ADMIN,
      grant_key: `teacher-${principal_id}`,
    });
}

/** The one record the product cannot write for a grant-only person. */
function membership(userId: string): void {
  http.w.approvers.db.user_roles.rows.push({
    id: randomUUID(),
    user_id: userId,
    tenant_id: TENANT,
    organization_id: SCHOOL,
  });
}

function name(personId: string, kind: PublicationKind, school = SCHOOL) {
  http.as(ADMIN);
  return request(http.app.getHttpServer())
    .post(approvers(school))
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family: FAMILY_OF[kind],
      person_id: personId,
      effective_to: END.toISOString(),
      reason: 'Appointed by the school board',
    });
}

function withdraw(nominationId: string, kind: PublicationKind) {
  http.as(ADMIN);
  return request(http.app.getHttpServer())
    .post(`${approvers()}/${nominationId}/withdrawals`)
    .set('Idempotency-Key', randomUUID())
    .send({
      intent_id: randomUUID(),
      family: FAMILY_OF[kind],
      reason: 'Left the panel',
    });
}

async function journey(kind: PublicationKind): Promise<void> {
  await grantOnlyWorld();
  const refused = await name(APPROVER, kind).expect(403);
  expect(refused.body.code).toBe('APPROVER_PERSON_NOT_IN_SCHOOL');
  expect(
    http.w.approvers.db.access_grants.rows.filter((row) => row.role === null),
  ).toHaveLength(0);

  membership(AUTHOR);
  membership(APPROVER);
  // The issuer: names nobody elsewhere and never themselves.
  const self = await name(ADMIN, kind).expect(403);
  expect(self.body.code).toBe('APPROVER_SELF_NAMING');
  const elsewhere = await name(APPROVER, kind, SIBLING).expect(403);
  expect(elsewhere.body.code).toBe('APPROVER_ISSUER_REQUIRED');
  await name(AUTHOR, kind).expect(201);
  const nominated = await name(APPROVER, kind).expect(201);

  http.as(ADMIN);
  await http
    .record(kind, { intent_id: 'authored-0', ...valuesOf(kind) })
    .expect(404);

  http.as(AUTHOR);
  await http
    .record(kind, { intent_id: 'authored-1', ...valuesOf(kind) })
    .expect(201);
  const authorView = await http.list(kind).expect(200);
  const own = await http
    .publish(kind, approvalOf(kind, authorView.body.grant_id as string))
    .expect(403);
  expect(own.body.code).toBe('APPROVER_OWN_WORK');

  http.as(APPROVER);
  const read = await http.list(kind).expect(200);
  expect(read.body.grant_id).toBe(nominated.body.id);
  await http.list(kind, '', SIBLING).expect(404);
  await http
    .publish(kind, approvalOf(kind, nominated.body.id as string), SIBLING)
    .expect(404);
  expect(http.w.published()).toBe(0);
  await http
    .publish(kind, approvalOf(kind, nominated.body.id as string))
    .expect(201);
  expect(http.w.published()).toBe(1);
  await expect(dependent(kind, http.w)).resolves.toBeDefined();

  await withdraw(nominated.body.id as string, kind).expect(201);
  http.as(APPROVER, { sessionId: sessionOf(APPROVER) });
  for (const attempt of [
    () => http.list(kind),
    () =>
      http.publish(kind, {
        ...approvalOf(kind, nominated.body.id as string, 1),
        intent_id: 'after-withdrawal',
      }),
  ]) {
    const ended = await attempt().expect(403);
    expect(ended.body.code).toBe('APPROVER_NOT_NAMED');
  }
  expect(http.w.published()).toBe(1);
}

describe('grant-only people: name, then act', () => {
  it('J118: evidence criteria', () => journey('EVIDENCE_CRITERIA'));
  it('J118: offer terms', () => journey('OFFER_TERMS'));
  it('J119: expiry policy', () => journey('EXPIRY'));
  it('J120: programme and period capacity', () => journey('CAPACITY'));
});
