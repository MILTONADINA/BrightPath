import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { dependent } from '../admissions/admissions-dependent.spec-helper';
import { sessionOf } from '../admissions/admissions-named-publication.spec-helper';
import type { PublicationKind } from '../admissions/admissions-policy-publication-input.helper';
import {
  ADMIN,
  FOREIGN,
  NOW,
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

/** The route contract every policy family owes (feature 04 FR-026). */
export function publicationRouteCases(kind: PublicationKind): void {
  let http: PublicationHttp;
  const environment = process.env.NODE_ENV;

  beforeAll(() => {
    jest.spyOn(Logger, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());
  afterEach(async () => {
    process.env.NODE_ENV = environment;
    await http.close();
  });

  /** Both are named; AUTHOR records through the route. */
  async function recorded() {
    http = await publicationHttp();
    const grantId = await http.w.name(APPROVER, kind);
    const authorGrantId = await http.w.name(AUTHOR, kind);
    http.as(AUTHOR);
    await http
      .record(kind, { intent_id: 'authored-1', ...valuesOf(kind) })
      .expect(201);
    http.as(APPROVER);
    return { grantId, authorGrantId };
  }

  describe('the designed chain through the routes', () => {
    it('records as the named author, reads the nomination and value set, and publishes it for the dependent operation', async () => {
      http = await publicationHttp();
      const grantId = await http.w.name(APPROVER, kind);
      await http.w.name(AUTHOR, kind);

      http.as(AUTHOR);
      const authored = await http
        .record(kind, { intent_id: 'authored-1', ...valuesOf(kind) })
        .expect(201);
      expect(authored.body).toMatchObject({
        organization_id: SCHOOL,
        kind,
        authored_by: AUTHOR,
        ...valuesOf(kind),
      });

      http.as(APPROVER);
      const read = await http.list(kind).expect(200);
      expect(read.body).toMatchObject({
        grant_id: grantId,
        data: [
          {
            authored_by: AUTHOR,
            own: false,
            current_version: 0,
            ...valuesOf(kind),
          },
        ],
        meta: { limit: 25, hasMore: false, nextCursor: null },
      });

      const published = await http
        .publish(kind, approvalOf(kind, read.body.grant_id as string))
        .expect(201);
      expect(published.body).toMatchObject({
        organization_id: SCHOOL,
        version: 1,
        signed_by: APPROVER,
      });
      expect(http.w.published()).toBe(1);
      await expect(dependent(kind, http.w)).resolves.toBeDefined();

      const after = await http.list(kind).expect(200);
      expect(after.body.data[0]).toMatchObject({ current_version: 1 });
    });

    it('replays the same publication intent without a second version', async () => {
      const { grantId } = await recorded();
      const first = await http
        .publish(kind, approvalOf(kind, grantId))
        .expect(201);
      const again = await http
        .publish(kind, approvalOf(kind, grantId))
        .expect(201);
      expect(again.body.id).toBe(first.body.id);
      expect(http.w.published()).toBe(1);
    });
  });

  describe('a named holder with no role label row', () => {
    it('records, reads and publishes on a staff role grant alone', async () => {
      http = await publicationHttp();
      const grantId = await http.w.name(APPROVER, kind);
      await http.w.name(AUTHOR, kind);
      const { db } = http.w.approvers;
      db.user_roles.rows.splice(0);
      for (const principal_id of [AUTHOR, APPROVER])
        db.access_grants.rows.push({
          id: randomUUID(),
          tenant_id: TENANT,
          organization_id: SCHOOL,
          scope_kind: 'SCHOOL',
          status: 'ACTIVE',
          principal_id,
          role: 'teacher',
          operations: [],
          purposes: [],
          delegable: false,
          mfa_condition: 'NONE',
          effective_from: NOW,
          effective_to: null,
        });

      http.as(AUTHOR);
      await http
        .record(kind, { intent_id: 'authored-1', ...valuesOf(kind) })
        .expect(201);
      http.as(APPROVER);
      await http.list(kind).expect(200);
      await http.publish(kind, approvalOf(kind, grantId)).expect(201);
      expect(db.user_roles.rows).toHaveLength(0);
    });
  });

  describe('authority is the school naming grant only', () => {
    it('refuses the administrator, who holds a role and no nomination', async () => {
      const { grantId } = await recorded();
      http.as(ADMIN);
      for (const attempt of [
        () => http.list(kind),
        () => http.record(kind, { intent_id: 'authored-9', ...valuesOf(kind) }),
        () => http.publish(kind, approvalOf(kind, grantId)),
      ]) {
        const res = await attempt().expect(403);
        expect(res.body.code).toBe('APPROVER_NOT_NAMED');
      }
      expect(http.w.tables.admission_publication_authorships).toHaveLength(1);
      expect(http.w.published()).toBe(0);
    });

    it('refuses the list and the record while nobody is named', async () => {
      http = await publicationHttp();
      for (const attempt of [
        () => http.list(kind),
        () => http.record(kind, { intent_id: 'authored-1', ...valuesOf(kind) }),
      ]) {
        const res = await attempt().expect(403);
        expect(res.body.code).toBe('APPROVER_NOT_NAMED_YET');
      }
      expect(http.w.tables.admission_publication_authorships).toHaveLength(0);
    });

    it.each([
      ['a sibling school', SIBLING, {}, 404],
      ['another tenant', SCHOOL, { tenant_id: FOREIGN }, 404],
      // The publisher answers an impersonated session as not named.
      ['an impersonated session', SCHOOL, { actorSub: ADMIN }, 403],
    ])('refuses %s', async (_name, school, over, publishStatus) => {
      const { grantId } = await recorded();
      http.w.proofs.push({
        tenant_id: FOREIGN,
        user_id: APPROVER,
        session_id: sessionOf(APPROVER),
        authenticated_at: new Date(),
        method: 'password',
      });
      http.as(APPROVER, over);
      const record = { intent_id: 'authored-9', ...valuesOf(kind) };
      for (const attempt of [
        () => http.list(kind, '', school),
        () => http.record(kind, record, school),
      ]) {
        const res = await attempt().expect(404);
        expect(res.body.code).toBe('RESOURCE.NOT_FOUND');
      }
      await http
        .publish(kind, approvalOf(kind, grantId), school)
        .expect(publishStatus);
      expect(http.w.tables.admission_publication_authorships).toHaveLength(1);
      expect(http.w.published()).toBe(0);
    });

    it('refuses the author publishing their own values', async () => {
      const { authorGrantId } = await recorded();
      http.as(AUTHOR);
      const res = await http
        .publish(kind, approvalOf(kind, authorGrantId))
        .expect(403);
      expect(res.body.code).toBe('APPROVER_OWN_WORK');
      expect(http.w.published()).toBe(0);
    });

    it('refuses a publication without a fresh re-authentication of that session', async () => {
      const { grantId } = await recorded();
      http.w.proofs.splice(0, http.w.proofs.length);
      const res = await http
        .publish(kind, approvalOf(kind, grantId))
        .expect(403);
      expect(res.body.code).toBe('AUTH.MFA.REQUIRED');
      expect(http.w.published()).toBe(0);
    });
  });

  describe('what a request may say', () => {
    it.each([
      ['tenant_id', FOREIGN],
      ['organization_id', SIBLING],
      ['authored_by', ADMIN],
      ['signed_by', ADMIN],
      ['mfaVerified', true],
      ['kind', 'EXPIRY'],
    ])('refuses a body naming %s', async (field, value) => {
      const { grantId } = await recorded();
      await http
        .record(kind, {
          intent_id: 'authored-9',
          ...valuesOf(kind),
          [field]: value,
        })
        .expect(400);
      await http
        .publish(kind, { ...approvalOf(kind, grantId), [field]: value })
        .expect(400);
      expect(http.w.tables.admission_publication_authorships).toHaveLength(1);
      expect(http.w.published()).toBe(0);
    });

    it('requires an Idempotency-Key on both writes', async () => {
      const { grantId } = await recorded();
      const writes = [
        ['records', { intent_id: 'authored-9', ...valuesOf(kind) }],
        ['publications', approvalOf(kind, grantId)],
      ] as const;
      for (const [tail, body] of writes) {
        const res = await http.bare(kind, tail, body);
        expect(res.body.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
      }
      expect(http.w.tables.admission_publication_authorships).toHaveLength(1);
      expect(http.w.published()).toBe(0);
    });

    it('bounds the list with a keyset cursor', async () => {
      await recorded();
      http.as(AUTHOR);
      for (const n of [2, 3])
        await http
          .record(kind, { intent_id: `authored-${n}`, ...valuesOf(kind) })
          .expect(201);
      const first = await http.list(kind, '?limit=2').expect(200);
      expect(first.body.data).toHaveLength(2);
      expect(first.body.meta).toMatchObject({ limit: 2, hasMore: true });
      const next = await http
        .list(kind, `?limit=2&cursor=${first.body.meta.nextCursor as string}`)
        .expect(200);
      expect(next.body.data).toHaveLength(1);
      expect(next.body.meta).toMatchObject({
        hasMore: false,
        nextCursor: null,
      });
      await http.list(kind, '?limit=101').expect(400);
      await http.list(kind, `?cursor=${SIBLING}`).expect(400);
    });
  });

  it('is refused in a release-restricted runtime before anything is read or written', async () => {
    http = await publicationHttp({ restricted: true });
    const grantId = await http.w.name(APPROVER, kind);
    process.env.NODE_ENV = 'production';
    const reads = jest.mocked(http.w.approvers.db.profiles.findFirst);
    reads.mockClear();
    for (const attempt of [
      () => http.list(kind),
      () => http.record(kind, { intent_id: 'authored-1', ...valuesOf(kind) }),
      () => http.publish(kind, approvalOf(kind, grantId)),
    ]) {
      const res = await attempt().expect(503);
      expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    }
    expect(reads).not.toHaveBeenCalled();
    expect(http.w.tables.admission_publication_authorships).toHaveLength(0);
    expect(http.w.published()).toBe(0);
  });
}
