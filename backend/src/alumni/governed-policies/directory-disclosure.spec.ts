import { ValidationPipe } from '@nestjs/common';
import { AlumniDirectoryService } from '../alumni-directory.service';
import { currentDisclosurePolicy } from '../alumni-directory-mentorship.helper';
import type {
  AlumniDiscoveryRecord,
  AlumniFieldGrantPort,
} from '../alumni-field-grants.port';
import { AlumniDirectoryDisclosureService } from './directory-disclosure.service';
import { AlumniDirectoryDisclosurePolicyController } from './directory-disclosure-policy.controller';
import { DisclosureDraftDto, PolicyListQueryDto } from './governed-policy.dto';
import { REFUSED_ALUMNI_POLICY_PORTS } from './governed-policy.ports';
import type { PolicyRequest } from './governed-policy-http.helper';
import { asDouble } from '../../common/testing/prisma-double.spec-helper';
import {
  ACTOR,
  APPROVER,
  EVIDENCE,
  NOW,
  fixture,
} from './governed-policy.spec-helper';

const refused = (promise: Promise<unknown>, code: string) =>
  expect(promise).rejects.toMatchObject({ response: { code } });
const scope = {
  tenantId: ACTOR.tenantId,
  organizationId: ACTOR.organizationId,
  actorId: ACTOR.userId,
};
const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);
const values = {
  minCohort: 10,
  mode: 'DENY' as const,
  effectiveFrom: NOW.toISOString(),
  effectiveUntil: null as string | null,
};

async function publish(
  f: ReturnType<typeof fixture>,
  version: number,
  over: Partial<typeof values> = {},
  school = ACTOR.organizationId,
  tenantId = ACTOR.tenantId,
) {
  const service = new AlumniDirectoryDisclosureService(f.deps);
  const draft = await service.propose(
    { ...ACTOR, tenantId, organizationId: school },
    {
      ...EVIDENCE,
      intentId: `draft-${tenantId}-${school}-${version}`,
      ...values,
      ...over,
    },
  );
  return service.publish(
    { ...APPROVER, tenantId, organizationId: school },
    {
      ...EVIDENCE,
      intentId: `publish-${tenantId}-${school}-${version}`,
      proposalId: draft.receipt.id,
      expectedVersion: version,
    },
    NOW,
  );
}

const inForce = (f: ReturnType<typeof fixture>, at: Date) =>
  currentDisclosurePolicy(asDouble(f.deps.prisma), scope, at);

it('AC2 J137 drafts, publishes by a different named person, and applies a replay once', async () => {
  const f = fixture(),
    service = new AlumniDirectoryDisclosureService(f.deps);
  const draft = await service.propose(ACTOR, { ...EVIDENCE, ...values });
  const input = {
    ...EVIDENCE,
    intentId: 'publish-1',
    proposalId: draft.receipt.id,
    expectedVersion: 0,
  };
  await refused(
    service.publish(ACTOR, input, NOW),
    'ALUMNI_POLICY_SELF_APPROVAL',
  );
  await expect(service.publish(ACTOR, input, NOW)).rejects.toMatchObject({
    response: {
      details: {
        prompt: 'INVITE_AND_NAME_APPROVER',
        family: 'alumni.directory_disclosure',
      },
    },
  });
  expect(f.disclosure).toHaveLength(0);
  f.ports.isNamedApprover.mockResolvedValueOnce(false);
  await refused(
    service.publish(APPROVER, input, NOW),
    'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED',
  );
  await service.publish(APPROVER, input, NOW);
  await expect(service.publish(APPROVER, input, NOW)).resolves.toMatchObject({
    replayed: true,
  });
  expect(f.disclosure).toHaveLength(1);
  expect(f.disclosure[0]).toMatchObject({
    tenant_id: ACTOR.tenantId,
    organization_id: ACTOR.organizationId,
    min_cohort: 10,
    mode: 'DENY',
    version: 1,
  });
});

it('AC2 J137 refuses an unnamed preparer and values outside the decided floor and shape', async () => {
  const f = fixture(),
    service = new AlumniDirectoryDisclosureService(f.deps);
  const draft = (over: object) =>
    service.propose(ACTOR, { ...EVIDENCE, ...values, ...over });
  await refused(draft({ minCohort: 9 }), 'ALUMNI_POLICY_VALUES_INVALID');
  await refused(draft({ minCohort: 10.5 }), 'ALUMNI_POLICY_VALUES_INVALID');
  await refused(draft({ mode: 'ALLOW' }), 'ALUMNI_POLICY_VALUES_INVALID');
  await refused(
    draft({ effectiveUntil: NOW.toISOString() }),
    'ALUMNI_POLICY_WINDOW_INVALID',
  );
  f.ports.canPreparePolicy.mockResolvedValueOnce(false);
  await refused(draft({}), 'ALUMNI_POLICY_PREPARER_REQUIRED');
  expect(f.receipts).toHaveLength(0);
  await expect(
    publish(f, 0, { effectiveFrom: day(-1).toISOString() }),
  ).rejects.toMatchObject({
    response: { code: 'ALUMNI_POLICY_WINDOW_STALE' },
  });
});

it('AC3 J137 the reader takes only the published version in force, never a draft or the newest row', async () => {
  const f = fixture(),
    service = new AlumniDirectoryDisclosureService(f.deps);
  await service.propose(ACTOR, { ...EVIDENCE, ...values, minCohort: 99 });
  await expect(inForce(f, NOW)).resolves.toBeNull();
  await publish(f, 0);
  await publish(f, 1, { minCohort: 20, effectiveFrom: day(2).toISOString() });
  await expect(inForce(f, NOW)).resolves.toEqual({
    minCohort: 10,
    mode: 'DENY',
  });
  await expect(inForce(f, day(2))).resolves.toMatchObject({ minCohort: 20 });
  // An unstarted version replaced by a later one holds until the later start.
  await publish(f, 2, {
    minCohort: 30,
    effectiveFrom: day(4).toISOString(),
    effectiveUntil: day(5).toISOString(),
  });
  await expect(inForce(f, day(3))).resolves.toMatchObject({ minCohort: 20 });
  await expect(inForce(f, day(4))).resolves.toMatchObject({ minCohort: 30 });
  // An ended successor does not revive the version it replaced.
  await expect(inForce(f, day(6))).resolves.toBeNull();
});

it('AC3 J137 a version replaced by an earlier start never takes effect', async () => {
  const f = fixture();
  await publish(f, 0, { minCohort: 40, effectiveFrom: day(2).toISOString() });
  await publish(f, 1, {
    minCohort: 50,
    effectiveFrom: day(1).toISOString(),
    effectiveUntil: day(3).toISOString(),
  });
  await expect(inForce(f, day(1))).resolves.toMatchObject({ minCohort: 50 });
  await expect(inForce(f, day(2))).resolves.toMatchObject({ minCohort: 50 });
  await expect(inForce(f, day(3))).resolves.toBeNull();
  // Values of the replaced row are untouched; only its window is closed.
  expect(f.disclosure[0]).toMatchObject({ min_cohort: 40, version: 1 });
});

it('AC6 J137 never rewrites an open row that no publication created', async () => {
  const f = fixture();
  const legacy = {
    id: 'legacy',
    tenant_id: ACTOR.tenantId,
    organization_id: ACTOR.organizationId,
    min_cohort: 10,
    mode: 'DENY',
    version: 1,
    effective_from: day(-10),
    effective_to: null,
  };
  f.disclosure.push({ ...legacy });
  await refused(
    publish(f, 0),
    'ALUMNI_DIRECTORY_POLICY_LEGACY_RECONCILIATION_REQUIRED',
  );
  expect(f.disclosure).toEqual([legacy]);
});

it('AC4 J137 keeps every query to its own tenant and school', async () => {
  const f = fixture();
  const otherSchool = '77777777-7777-4777-8777-777777777777';
  const mine = await publish(f, 0);
  await publish(f, 0, { minCohort: 25 }, otherSchool);
  await publish(
    f,
    0,
    { minCohort: 35 },
    ACTOR.organizationId,
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  );
  // Neither publication closed anything of this school.
  expect(f.disclosure[0].effective_to).toBeNull();
  await expect(inForce(f, NOW)).resolves.toMatchObject({ minCohort: 10 });
  for (const other of [
    { ...scope, organizationId: '88888888-8888-4888-8888-888888888888' },
    { ...scope, tenantId: '99999999-9999-4999-8999-999999999999' },
  ])
    await expect(
      currentDisclosurePolicy(asDouble(f.deps.prisma), other, NOW),
    ).resolves.toBeNull();
  const service = new AlumniDirectoryDisclosureService(f.deps);
  const draft = f.receipts.find((r) => r.operation === 'DIRECTORY_PROPOSE');
  for (const other of [
    { ...APPROVER, organizationId: otherSchool },
    { ...APPROVER, tenantId: '99999999-9999-4999-8999-999999999999' },
  ]) {
    await refused(
      service.publish(
        other,
        {
          ...EVIDENCE,
          intentId: `steal-${other.tenantId}`,
          proposalId: String(draft?.id),
          expectedVersion: 1,
        },
        NOW,
      ),
      'RESOURCE.NOT_FOUND',
    );
  }
  const listed = await service.list(APPROVER, {});
  expect(listed.data.map((r) => r.id)).toContain(mine.receipt.id);
  expect(
    listed.data.every((r) => r.organization_id === scope.organizationId),
  ).toBe(true);
  const elsewhere = await service.list(
    { ...APPROVER, tenantId: '99999999-9999-4999-8999-999999999999' },
    {},
  );
  expect(elsewhere.data).toEqual([]);
});

/** Twelve matching alumni: ten consented, one never consented, one withdrawn. */
function directory(f: ReturnType<typeof fixture>) {
  const people = Array.from({ length: 12 }, (_, n) => ({
    id: `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`,
    full_name: `Person ${n}`,
    graduation_year: 2020,
    degree_obtained: 'Science',
    current_country: 'KE',
    alumni_employment: [],
  }));
  const withdrawn = new Set<string>([people[11].id]);
  const grants: AlumniFieldGrantPort = {
    discoveryRecords: (_t, _o, ids) =>
      Promise.resolve(
        new Map<string, AlumniDiscoveryRecord>(
          ids
            .filter((id) => id !== people[10].id)
            .map((id) => [
              id,
              {
                alumniId: id,
                discoverySuspended: false,
                grants: [
                  {
                    field: 'NAME',
                    audience: 'STAFF',
                    purpose: 'DIRECTORY',
                    windowStart: day(-1),
                    windowEnd: null,
                    revokedAt: withdrawn.has(id) ? day(-1) : null,
                  },
                ],
              },
            ]),
        ),
      ),
  };
  Object.defineProperties(f.deps.prisma, {
    alumni: { value: { findMany: () => Promise.resolve(people) } },
    mentor_offers: { value: { findMany: () => Promise.resolve([]) } },
    alumni_directory_query_budgets: {
      value: {
        findFirst: () => Promise.resolve(null),
        count: () => Promise.resolve(0),
        createMany: () => Promise.resolve({ count: 1 }),
      },
    },
  });
  return {
    people,
    withdrawn,
    service: new AlumniDirectoryService(asDouble(f.deps.prisma), grants),
  };
}

it('AC3 J137 with no policy in force search and count disclose exactly what they did before: nothing', async () => {
  const f = fixture(),
    { service } = directory(f);
  await expect(service.search(scope, 'DIRECTORY', {})).resolves.toEqual({
    data: [],
    disclosed: false,
    nextCursor: null,
  });
  await expect(service.count(scope, 'DIRECTORY', {})).resolves.toEqual({
    disclosed: false,
    count: null,
  });
});

it('AC3 J137 a published policy never discloses a person without live consent, and withdrawal wins', async () => {
  jest.useFakeTimers({ now: NOW });
  try {
    const f = fixture(),
      { people, withdrawn, service } = directory(f);
    await publish(f, 0);
    const page = await service.search(scope, 'DIRECTORY', {}, 100);
    expect(page.data.map((m) => m.profileId)).toEqual(
      people.slice(0, 10).map((p) => p.id),
    );
    await expect(service.count(scope, 'DIRECTORY', {})).resolves.toEqual({
      disclosed: true,
      count: 10,
    });
    withdrawn.add(people[0].id);
    await expect(service.search(scope, 'DIRECTORY', {})).resolves.toMatchObject(
      { disclosed: false, data: [] },
    );
  } finally {
    jest.useRealTimers();
  }
});

it('AC5 J137 refuses every step in a release runtime until admitted and bound', async () => {
  const f = fixture();
  const service = new AlumniDirectoryDisclosureService({
    ...f.deps,
    ports: REFUSED_ALUMNI_POLICY_PORTS,
  });
  await refused(
    service.propose(ACTOR, { ...EVIDENCE, ...values }),
    'RELEASE.OPERATION.DISABLED',
  );
  await refused(
    service.publish(APPROVER, {
      ...EVIDENCE,
      proposalId: 'x',
      expectedVersion: 0,
    }),
    'RELEASE.OPERATION.DISABLED',
  );
  await refused(service.list(ACTOR, {}), 'RELEASE.OPERATION.DISABLED');
  const controller = new AlumniDirectoryDisclosurePolicyController(
    asDouble(f.deps.prisma),
    asDouble(f.deps.audit),
    REFUSED_ALUMNI_POLICY_PORTS,
  );
  const req = {
    user: { tenant_id: ACTOR.tenantId, sub: ACTOR.userId },
  };
  await refused(controller.list(req, {}), 'ALUMNI_POLICY_SCHOOL_NOT_GRANTED');
  expect(f.receipts).toHaveLength(0);
});

it('AC5 J137 routes act for the server-resolved school and validate their DTOs', async () => {
  const f = fixture();
  const controller = new AlumniDirectoryDisclosurePolicyController(
    asDouble(f.deps.prisma),
    asDouble(f.deps.audit),
    f.ports,
  );
  const as = (userId: string): PolicyRequest => ({
    user: { tenant_id: ACTOR.tenantId, sub: userId },
  });
  const draft = await controller.propose(as(ACTOR.userId), {
    ...EVIDENCE,
    ...values,
    effectiveFrom: '2099-01-01T00:00:00.000Z',
  });
  await controller.publish(as(APPROVER.userId), draft.receipt.id, {
    ...EVIDENCE,
    intentId: 'publish-route',
    expectedVersion: 0,
  });
  expect(f.disclosure).toHaveLength(1);
  const first = await controller.list(as(ACTOR.userId), { limit: 1 });
  expect(first.data).toHaveLength(1);
  const second = await controller.list(as(ACTOR.userId), {
    limit: 1,
    after: first.nextCursor ?? undefined,
  });
  expect(second.data).toHaveLength(1);
  expect(second.data[0].id).not.toBe(first.data[0].id);
  expect(second.nextCursor).toBeNull();

  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const body = { type: 'body' as const, metatype: DisclosureDraftDto };
  const good = { ...EVIDENCE, ...values };
  await expect(pipe.transform(good, body)).resolves.toBeInstanceOf(
    DisclosureDraftDto,
  );
  for (const bad of [
    { ...good, organizationId: ACTOR.organizationId },
    { ...good, minCohort: 9 },
    { ...good, mode: 'ALLOW' },
    { ...good, reason: '' },
    { ...good, effectiveFrom: 'tomorrow' },
  ])
    await expect(pipe.transform(bad, body)).rejects.toThrow();
  await expect(
    pipe.transform(
      { limit: '101' },
      { type: 'query', metatype: PolicyListQueryDto },
    ),
  ).rejects.toThrow();
});
