import { type INestApplication } from '@nestjs/common';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { AssignmentHistoryService } from './assignment-history.service';
import {
  httpIds,
  httpFamilies,
  decisionBody,
  assignmentHttpFixture,
  muteAssignmentHttpLogs,
} from './assignment-http.spec-helper';
import { BoardingWelfareAssignmentsController } from './boarding-welfare-assignments.controller';
import { BoardingPlacementAssignmentsController } from './boarding-placement-assignments.controller';
import { HrStaffAssignmentsController } from '../staff/hr-staff-assignments.controller';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import {
  BFF_TEST_HEADERS,
  signedReleaseGate,
} from './release-gate.spec-helper';

// The BFF cookie intake is outside this spec: one test header stands in for it.
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (request: {
    headers: Record<string, string | undefined>;
  }) => request.headers['x-test-channel'] === 'bff',
}));

const newReleaseGate = () =>
  signedReleaseGate(
    [
      BoardingWelfareAssignmentsController,
      BoardingPlacementAssignmentsController,
      HrStaffAssignmentsController,
    ],
    httpIds.tenant,
    httpIds.school,
  );

/** J122/J123/J164: real HTTP -> validation -> current authority -> production writer. */
describe.each(httpFamilies)('$family public assignment boundary', (family) => {
  let f: Awaited<ReturnType<typeof assignmentHttpFixture>>;
  let app: INestApplication;
  const path = `/api/v1/${family.route}/schools/${httpIds.school}/${family.name}-assignments`;
  beforeAll(muteAssignmentHttpLogs);
  beforeEach(async () => {
    f = await assignmentHttpFixture();
    app = f.app;
  });
  afterEach(async () => {
    await app.close();
  });
  afterAll(() => jest.restoreAllMocks());

  it('carries exact actor/scope, provenance and dates; retries reconcile; corrections and revocation append', async () => {
    const body = decisionBody(family);
    const issued = await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send(body)
      .expect(201);
    expect(Object.keys(issued.body.data)).toEqual(['id']);
    expect(issued.headers['cache-control']).toContain('no-store');
    expect(f.assignments[0]).toMatchObject({
      tenant_id: httpIds.tenant,
      organization_id: httpIds.school,
      decision_action: 'ISSUE',
      decision_reason: body.reason,
      evidence_ref: 'paper-1',
      evidence_provenance: body.evidence_provenance,
      ...(family.name === 'hr'
        ? { actor_id: httpIds.actor, effective_from: new Date('2026-01-01') }
        : { granted_by: httpIds.actor, granted_at: new Date('2026-01-01') }),
    });
    expect(f.port.isNamedApprover).toHaveBeenCalledWith(
      httpIds.school,
      family.listed,
      httpIds.actor,
      f.tx,
    );
    const replay = await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send(body)
      .expect(201);
    expect(replay.body.data).toEqual(issued.body.data);
    const conflict = await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send({ ...body, reason: 'Changed' })
      .expect(409);
    expect(conflict.body.error.code).toBe('ASSIGNMENT_VERSION_CONFLICT');
    const correction = await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send({
        ...body,
        action: 'CORRECT',
        prior_id: issued.body.data.id,
        intent_id: '60000000-0000-4000-8000-000000000002',
        effective_from: '2026-06-01',
        effective_to: '2026-12-31',
      })
      .expect(201);
    await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send({
        ...body,
        action: 'REVOKE',
        prior_id: correction.body.data.id,
        intent_id: '60000000-0000-4000-8000-000000000003',
        effective_from: '2026-07-01',
      })
      .expect(201);
    expect(f.assignments).toHaveLength(2);
    expect(f.endings).toHaveLength(2);
    expect(f.audits).toHaveLength(3);
    expect(f.assignments[0].id).toBe(issued.body.data.id);
    expect(f.assignments[1].prior_id).toBe(issued.body.data.id);
    f.port.isNamedApprover.mockResolvedValue(false);
    const deniedReplay = await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send(body)
      .expect(403);
    expect(deniedReplay.body.error.code).toBe(
      'ASSIGNMENT_NAMED_APPROVER_REQUIRED',
    );
    expect(f.audits).toHaveLength(3);
  });

  it('refuses approval when nobody is named and carries the invite-and-name prompt on the real error envelope', async () => {
    f.port.isNamedApprover.mockResolvedValue(false);
    for (const method of ['get', 'post'] as const) {
      const res = await request(app.getHttpServer())
        [method](method === 'post' ? `${path}/decisions` : path)
        .send(method === 'post' ? decisionBody(family) : undefined)
        .expect(403);
      expect(res.body.error).toMatchObject({
        code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED',
        client_transition: 'unavailable',
        retryable: false,
        details: {
          family: family.listed,
          next_action: 'INVITE_AND_NAME_APPROVER',
        },
      });
      expect(res.body.error.message).toBe(
        'Invite and name an approver for this assignment family.',
      );
    }
    expect(f.assignments).toHaveLength(0);
    expect(f.audits).toHaveLength(0);
  });

  it('refuses self-appointment and never infers nomination from authentication or a role', async () => {
    f.identity.actorId = httpIds.person;
    const res = await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send(decisionBody(family))
      .expect(403);
    expect(res.body.error.code).toBe('ASSIGNMENT_SELF_APPROVAL_REFUSED');
    expect(f.port.isNamedApprover).toHaveBeenCalledTimes(1);
    expect(f.assignments).toHaveLength(0);
  });

  it('refuses the assigned person correcting or revoking their own assignment', async () => {
    const body = decisionBody(family);
    const issued = await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send(body)
      .expect(201);
    f.identity.actorId = httpIds.person;
    for (const action of ['CORRECT', 'REVOKE']) {
      const res = await request(app.getHttpServer())
        .post(`${path}/decisions`)
        .send({
          ...body,
          action,
          prior_id: issued.body.data.id,
          intent_id: '60000000-0000-4000-8000-000000000009',
          effective_from: '2026-06-01',
        })
        .expect(403);
      expect(res.body.error.code).toBe('ASSIGNMENT_SELF_APPROVAL_REFUSED');
    }
    expect(f.endings).toHaveLength(0);
    expect(f.audits).toHaveLength(1);
  });

  it('refuses another tenant reaching the same school id, on read and write, with no effect', async () => {
    f.identity.tenantId = httpIds.other;
    const read = await request(app.getHttpServer()).get(path).expect(404);
    expect(read.body.data).toBeNull();
    expect(f.organizations.findFirst).toHaveBeenLastCalledWith({
      where: { id: httpIds.school, tenant_id: httpIds.other },
      select: { id: true },
    });
    // The database finds no locked row under the foreign tenant's predicates.
    f.tx.$queryRaw.mockResolvedValue([]);
    await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send(decisionBody(family))
      .expect(404);
    expect(f.tx.$queryRaw).toHaveBeenLastCalledWith(
      expect.objectContaining({
        values: expect.arrayContaining([httpIds.other, httpIds.school]),
      }),
    );
    expect(f.port.isNamedApprover).toHaveBeenCalledTimes(1);
    expect(f.assignments).toHaveLength(0);
    expect(f.audits).toHaveLength(0);
  });

  it('refuses foreign school and absent authentication before domain queries', async () => {
    const history = jest.spyOn(f.history, 'list');
    f.identity.schools = [httpIds.other];
    for (const method of ['get', 'post'] as const) {
      await request(app.getHttpServer())
        [method](method === 'post' ? `${path}/decisions` : path)
        .send(method === 'post' ? decisionBody(family) : undefined)
        .expect(404);
    }
    expect(f.tx.$queryRaw).not.toHaveBeenCalled();
    expect(f.port.isNamedApprover).not.toHaveBeenCalled();
    expect(history).not.toHaveBeenCalled();
    f.identity.authenticated = false;
    await request(app.getHttpServer()).get(path).expect(403);
    expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    { reason: '' },
    { reason: ' ' },
    { evidence_ref: 1 },
    { evidence_provenance: '' },
    { effective_from: '2026-02-30' },
    { effective_from: '2026-01-01T12:00:00' },
    { effective_to: '2025-01-01' },
    { action: 'DELETE' },
    { action: 'CORRECT' },
    { action: 'REVOKE', prior_id: httpIds.target, effective_to: '2027-01-01' },
    { prior_id: httpIds.target },
    { intent_id: 'x'.repeat(501) },
    { intent_id: 'intent-1' },
    { tenant_id: httpIds.other },
    { actor_id: httpIds.other },
    { prior_id: 'not-a-uuid' },
  ])('rejects malformed or spoofed input %j with no effect', async (change) => {
    await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send({ ...decisionBody(family), ...change })
      .expect(400);
    expect(f.assignments).toHaveLength(0);
    expect(f.audits).toHaveLength(0);
  });

  it('validates route and target UUIDs and refuses inappropriate family capability', async () => {
    await request(app.getHttpServer())
      .get(path.replace(httpIds.school, 'not-a-uuid'))
      .expect(400);
    await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send({
        ...decisionBody(family),
        ...(family.name === 'hr'
          ? { target_id: 'invalid' }
          : { staff_user_id: 'invalid' }),
      })
      .expect(400);
    await request(app.getHttpServer())
      .post(`${path}/decisions`)
      .send({
        ...decisionBody(family),
        ...(family.name === 'hr'
          ? { kind: 'manager' }
          : { capability: 'ADMIN' }),
      })
      .expect(400);
    expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('lists an empty page honestly, uses scoped ordered keysets and minimizes history', async () => {
    const table =
      family.name === 'hr'
        ? f.tx.hr_staff_assignments
        : family.name === 'welfare'
          ? f.tx.boarding_welfare_assignments
          : f.tx.boarding_placement_assignments;
    const empty = await request(app.getHttpServer()).get(path).expect(200);
    // INV-VERIFY-202: the list states its paging mode beside the page.
    expect(empty.body.data.pagination).toBe('LIVE_KEYSET');
    expect(empty.body.data.data).toEqual([]);
    expect(empty.body.data.meta).toMatchObject({
      limit: 25,
      hasMore: false,
      nextCursor: null,
    });
    expect(table.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { tenant_id: httpIds.tenant, organization_id: httpIds.school },
        orderBy: { id: 'asc' },
        take: 26,
      }),
    );
    const row = {
      id: httpIds.target,
      effective_to: null,
      prior_id: null,
      ...(family.name === 'hr'
        ? { effective_from: new Date('2026-01-01') }
        : { granted_at: new Date('2026-01-01') }),
      endings: [{ effective_at: new Date('2026-12-01') }],
      decision_reason: 'private-evidence',
    };
    // Production Prisma selects exactly the asserted fields; extra fake fields test projection too.
    table.findMany.mockResolvedValue([
      row,
      { ...row, id: httpIds.other, endings: [] },
    ]);
    const page = await request(app.getHttpServer())
      .get(`${path}?limit=1&after=${httpIds.actor}`)
      .expect(200);
    expect(page.body.data.data).toHaveLength(1);
    expect(page.body.data.meta).toMatchObject({
      limit: 1,
      hasMore: true,
      nextCursor: httpIds.target,
    });
    expect(page.body.data.data[0]).toMatchObject({
      id: httpIds.target,
      ending_at: '2026-12-01T00:00:00.000Z',
    });
    expect(JSON.stringify(page.body)).not.toContain('private-evidence');
    expect(table.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: httpIds.tenant,
          organization_id: httpIds.school,
          id: { gt: httpIds.actor },
        },
        take: 2,
        select: expect.objectContaining({
          endings: {
            where: {
              tenant_id: httpIds.tenant,
              organization_id: httpIds.school,
            },
            select: { effective_at: true, actor_id: true, created_at: true },
            orderBy: { effective_at: 'asc' },
            take: 1,
          },
        }),
      }),
    );
    const last = await request(app.getHttpServer())
      .get(`${path}?limit=100`)
      .expect(200);
    expect(last.body.data.data).toHaveLength(2);
    expect(last.body.data.data[1].ending_at).toBeNull();
    expect(last.body.data.meta.hasMore).toBe(false);
    for (const suffix of [
      'limit=101',
      'limit=0',
      'limit=1.5',
      'limit=no',
      'after=invalid',
      'tenant_id=other',
    ]) {
      await request(app.getHttpServer()).get(`${path}?${suffix}`).expect(400);
    }
  });

  it('has a validated published contract for both HTTP operations', () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    const specPath = `/api/v1/${family.route}/schools/{schoolId}/${family.name}-assignments`;
    expect(doc.paths[specPath].get?.responses['200']).toBeDefined();
    expect(
      doc.paths[`${specPath}/decisions`].post?.responses['201'],
    ).toBeDefined();
    expect(doc.paths[`${specPath}/decisions`].post?.requestBody).toBeDefined();
    expect(doc.paths[specPath].get?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'limit' }),
        expect.objectContaining({ name: 'after' }),
      ]),
    );
  });

  it('every new route remains refused with the real closed catalogue in a release runtime before any domain read', async () => {
    // The routes are listed now, so the refusal is the admission guard's:
    // the authority gate, under a signed manifest that omits both routes.
    await app.close();
    const gate = newReleaseGate();
    gate.omit(...familyBindings());
    f = await assignmentHttpFixture(
      false,
      false,
      RELEASE_CATALOGUE_ENTRIES,
      true,
      gate,
    );
    app = f.app;
    const deny = jest.spyOn(f.module.get(ReleaseAuthorityGate), 'deny');
    const saved = {
      NODE_ENV: process.env.NODE_ENV,
      VERCEL: process.env.VERCEL,
      VERCEL_ENV: process.env.VERCEL_ENV,
    };
    try {
      for (const env of [
        { NODE_ENV: 'production' },
        { NODE_ENV: 'development', VERCEL: '1' },
        { NODE_ENV: 'test', VERCEL_ENV: 'preview' },
      ]) {
        process.env.NODE_ENV = env.NODE_ENV;
        if (env.VERCEL) process.env.VERCEL = env.VERCEL;
        else delete process.env.VERCEL;
        if (env.VERCEL_ENV) process.env.VERCEL_ENV = env.VERCEL_ENV;
        else delete process.env.VERCEL_ENV;
        for (const method of ['get', 'post'] as const) {
          const res = await request(app.getHttpServer())
            [method](method === 'post' ? `${path}/decisions` : path)
            .set(BFF_TEST_HEADERS)
            .send(method === 'post' ? decisionBody(family) : undefined)
            .expect(503);
          expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
        }
      }
      expect(deny.mock.calls).toEqual(Array(6).fill(['NOT_ENABLED']));
    } finally {
      for (const [name, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
    expect(f.prisma.$transaction).not.toHaveBeenCalled();
    expect(f.port.isNamedApprover).not.toHaveBeenCalled();
    expect(f.tx.boarding_welfare_assignments.findMany).not.toHaveBeenCalled();
    expect(f.tx.hr_staff_assignments.findMany).not.toHaveBeenCalled();
  });

  if (family.name !== 'hr') {
    it('AS-BA-AC11: the staff picker list is refused in a release runtime, listed in no manifest, before any read', async () => {
      await restricted([
        `GET /api/v1/${family.route}/schools/:schoolId/${family.name}-assignments/staff-options`,
      ]);
      const read = jest.spyOn(
        f.module.get(AssignmentHistoryService),
        'staffOptions',
      );
      const saved = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const res = await request(app.getHttpServer())
          .get(`${path}/staff-options`)
          .set(BFF_TEST_HEADERS)
          .expect(503);
        expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      } finally {
        process.env.NODE_ENV = saved;
      }
      expect(f.port.isNamedApprover).not.toHaveBeenCalled();
      expect(read).not.toHaveBeenCalled();
    });
  }

  function familyBindings() {
    const route = `/api/v1/${family.route}/schools/:schoolId/${family.name}-assignments`;
    return [`GET ${route}`, `POST ${route}/decisions`] as const;
  }

  /** The harness again, restricted, with the gate deciding both stages. */
  async function restricted(omitted: readonly string[]) {
    await app.close();
    const gate = newReleaseGate();
    gate.omit(...omitted);
    f = await assignmentHttpFixture(
      false,
      false,
      RELEASE_CATALOGUE_ENTRIES,
      true,
      gate,
    );
    app = f.app;
    return jest.spyOn(f.module.get(ReleaseAuthorityGate), 'deny');
  }

  const list = () =>
    request(app.getHttpServer()).get(path).set(BFF_TEST_HEADERS);
  const decide = () =>
    request(app.getHttpServer())
      .post(`${path}/decisions`)
      .set(BFF_TEST_HEADERS)
      .send(decisionBody(family));

  async function inProduction(run: () => Promise<void>) {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await run();
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  }

  it('a signed manifest that lists both routes admits them in a release runtime', async () => {
    const deny = await restricted([]);
    await inProduction(async () => {
      // Read first: the in-memory writer keeps no `endings` relation to list.
      const page = await list().expect(200);
      expect(page.body.data.data).toEqual([]);
      expect(f.organizations.findFirst).toHaveBeenCalledTimes(1);
      const issued = await decide().expect(201);
      expect(Object.keys(issued.body.data)).toEqual(['id']);
      expect(f.assignments).toHaveLength(1);
      expect(f.port.isNamedApprover).toHaveBeenCalled();
      expect(deny).not.toHaveBeenCalled();
    });
  });

  it('a signed manifest that omits one decision route refuses it and still serves the list', async () => {
    const deny = await restricted([familyBindings()[1]]);
    await inProduction(async () => {
      const res = await decide().expect(503);
      expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(deny.mock.calls).toEqual([['NOT_ENABLED']]);
      expect(f.prisma.$transaction).not.toHaveBeenCalled();
      expect(f.port.isNamedApprover).not.toHaveBeenCalled();
      await list().expect(200);
      expect(deny).toHaveBeenCalledTimes(1);
    });
  });

  it('a signed manifest that omits one list route refuses it before any read and still serves the decision', async () => {
    const deny = await restricted([familyBindings()[0]]);
    await inProduction(async () => {
      const res = await list().expect(503);
      expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(deny.mock.calls).toEqual([['NOT_ENABLED']]);
      expect(f.organizations.findFirst).not.toHaveBeenCalled();
      expect(f.port.isNamedApprover).not.toHaveBeenCalled();
      await decide().expect(201);
      expect(deny).toHaveBeenCalledTimes(1);
    });
  });

  it('the listed routes stay refused to a caller outside the BFF session', async () => {
    const deny = await restricted([]);
    await inProduction(async () => {
      await request(app.getHttpServer()).get(path).expect(503);
      expect(deny.mock.calls).toEqual([['EXECUTION_IDENTITY_UNRESOLVED']]);
      expect(f.organizations.findFirst).not.toHaveBeenCalled();
    });
  });
});

describe('assignment fail-closed defaults and rate limits', () => {
  beforeAll(muteAssignmentHttpLogs);
  afterAll(() => jest.restoreAllMocks());
  it('refuses each family with the real default port, without an approval power fallback', async () => {
    const f = await assignmentHttpFixture(true);
    try {
      for (const family of httpFamilies) {
        const path = `/api/v1/${family.route}/schools/${httpIds.school}/${family.name}-assignments`;
        for (const method of ['get', 'post'] as const) {
          const res = await request(f.app.getHttpServer())
            [method](method === 'post' ? `${path}/decisions` : path)
            .send(method === 'post' ? decisionBody(family) : undefined)
            .expect(403);
          expect(res.body.error.details.next_action).toBe(
            'INVITE_AND_NAME_APPROVER',
          );
        }
      }
      expect(f.assignments).toHaveLength(0);
      expect(f.audits).toHaveLength(0);
    } finally {
      await f.app.close();
    }
  });
  it.each(httpFamilies)(
    'enforces the $name write budget in the real throttler',
    async (family) => {
      const f = await assignmentHttpFixture(false, true);
      try {
        const path = `/api/v1/${family.route}/schools/${httpIds.school}/${family.name}-assignments/decisions`;
        for (let i = 0; i < 10; i++)
          await request(f.app.getHttpServer())
            .post(path)
            .send(decisionBody(family))
            .expect(201);
        await request(f.app.getHttpServer())
          .post(path)
          .send(decisionBody(family))
          .expect(429);
        expect(f.assignments).toHaveLength(1);
        expect(f.audits).toHaveLength(1);
      } finally {
        await f.app.close();
      }
    },
  );
  it.each(httpFamilies)(
    'enforces the $name read budget in the real throttler',
    async (family) => {
      const f = await assignmentHttpFixture(false, true);
      try {
        const path = `/api/v1/${family.route}/schools/${httpIds.school}/${family.name}-assignments`;
        for (let i = 0; i < 60; i++) {
          await request(f.app.getHttpServer()).get(path).expect(200);
        }
        await request(f.app.getHttpServer()).get(path).expect(429);
        expect(f.assignments).toHaveLength(0);
      } finally {
        await f.app.close();
      }
    },
  );

  it.each(httpFamilies)(
    'the operation guard alone defers a compiled typed $name entry, it does not refuse it',
    async (family) => {
      const path = `/api/v1/${family.route}/schools/${httpIds.school}/${family.name}-assignments`;
      const pattern = `/api/v1/${family.route}/schools/:schoolId/${family.name}-assignments`;
      const template = RELEASE_CATALOGUE_ENTRIES.find(
        (entry) => !entry.deny_only && entry.operation_class !== 'GENERIC_SYNC',
      );
      if (!template) throw new Error('No typed catalogue entry to copy');
      const synthetic = [`GET ${pattern}`, `POST ${pattern}/decisions`].map(
        (binding, index) => ({
          ...template,
          binding,
          catalogue_operation_id: `test.synthetic.assignment.${index}`,
        }),
      );
      const f = await assignmentHttpFixture(false, false, synthetic);
      const saved = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = 'production';
        await request(f.app.getHttpServer()).get(path).expect(200);
        await request(f.app.getHttpServer())
          .post(`${path}/decisions`)
          .send(decisionBody(family))
          .expect(201);
      } finally {
        process.env.NODE_ENV = saved;
        await f.app.close();
      }
    },
  );

  it('preserves HR job-source and exact-date refusals over HTTP', async () => {
    const f = await assignmentHttpFixture();
    try {
      const path = `/api/v1/staff/schools/${httpIds.school}/hr-assignments/decisions`;
      const job = await request(f.app.getHttpServer())
        .post(path)
        .send({ ...decisionBody(httpFamilies[2]), kind: 'job' })
        .expect(404);
      expect(job.body.error.code).toBe('HR_ASSIGNMENT_TARGET_NOT_AVAILABLE');
      const date = await request(f.app.getHttpServer())
        .post(path)
        .send({
          ...decisionBody(httpFamilies[2]),
          effective_from: '2026-01-01T01:00:00Z',
        })
        .expect(400);
      expect(date.body.error.code).toBe('HR_ASSIGNMENT_DATE_REQUIRED');
      expect(f.assignments).toHaveLength(0);
      expect(f.audits).toHaveLength(0);
      await expect(
        f.history.list(
          {
            tenantId: httpIds.tenant,
            schoolId: httpIds.school,
            actorId: httpIds.actor,
            scope: { tenantWide: false, organizationIds: [] },
          },
          'employment.assignments',
          { limit: 25 },
        ),
      ).rejects.toThrow('Assignment target not found');
      await expect(
        new AssignmentHistoryService(f.prisma).list(
          {
            tenantId: httpIds.tenant,
            schoolId: httpIds.school,
            actorId: httpIds.actor,
            scope: { tenantWide: false, organizationIds: [httpIds.school] },
          },
          'employment.assignments',
          { limit: 25 },
        ),
      ).rejects.toMatchObject({
        response: { code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED' },
      });
      f.identity.tenantId = '';
      await request(f.app.getHttpServer())
        .get(`/api/v1/staff/schools/${httpIds.school}/hr-assignments`)
        .expect(403);
    } finally {
      await f.app.close();
    }
  });
});
