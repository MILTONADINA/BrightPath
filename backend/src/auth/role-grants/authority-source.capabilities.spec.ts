import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import * as firstSchool from './first-school-role.catalogue';
import {
  AUTHORITY_SOURCES,
  authoritySourceOf,
  type SourcedCapability,
} from '../../common/capabilities/authority-sources.capabilities';
import { CommercialOfferService } from '../../tenancy-lifecycle/commercial-offer.service';
import {
  NOW,
  authorityWorld,
  HOLDER,
  OPERATOR_PERSON,
} from './authority-source.world.spec-helper';
import { UniversityResearchCapabilityService } from '../../university/university-research-capability.service';
import { AuthoritySourceResolver } from './authority-source.resolver';

/**
 * Feature 30 AS-AC1 and AS-AC5: every mapped capability, one row each. `port`
 * says what the existing grant port of the asserting route can carry;
 * ADMITS_ONCE_BOUND is admitted once the nomination port has a binder.
 */
type Port =
  | 'ADMITS'
  | 'NO_DRAFTER'
  | 'NO_TARGET'
  | 'NO_TARGET_TENANT'
  | 'ADMITS_ONCE_BOUND';
type Row = [SourcedCapability, string, string, Port];

const RESEARCH: Row[] = [
  // NO_DRAFTER: the asserting route has no record naming one (FR-059).
  ['research.ethics.approve', 'SCHOOL_NAMED', 'SCHOOL', 'NO_DRAFTER'],
  ['research.supervisor.assign', 'SCHOOL_NAMED', 'SCHOOL', 'ADMITS_ONCE_BOUND'],
  ['research.result.issue', 'SCHOOL_NAMED', 'SCHOOL', 'ADMITS_ONCE_BOUND'],
  ['research.examiner.appoint', 'SCHOOL_NAMED', 'SCHOOL', 'ADMITS_ONCE_BOUND'],
  ['research.grant.issue', 'SCHOOL_NAMED', 'SCHOOL', 'ADMITS_ONCE_BOUND'],
];

const PROFILE: Row[] = [
  ['profile.claims.read', 'PLATFORM_OPERATOR', 'TENANT', 'ADMITS'],
  ['profile.claims.check', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  ['profile.budget.record', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  ['profile.locale.admit', 'PLATFORM_OPERATOR', 'PLATFORM', 'NO_DRAFTER'],
  // FR-062: storing a draft approves nothing, so it needs no drafter.
  ['profile.locale.submit', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
];

const OPS: Row[] = [
  [
    'ops.signal_inventory.approve',
    'PLATFORM_OPERATOR',
    'PLATFORM',
    'NO_DRAFTER',
  ],
  ['ops.signal_inventory.draft', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
];

const RELEASE: Row[] = [
  ['release.manifest.draft', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  ['release.manifest.admit', 'PLATFORM_OPERATOR', 'PLATFORM', 'NO_DRAFTER'],
  // The route port carries no manifest, so no drafter (FR-051).
  ['release.manifest.transition', 'PLATFORM_OPERATOR', 'PLATFORM', 'NO_TARGET'],
  ['release.manifest.read', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  ['release.cohort.read', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
];

const LIFECYCLE: Row[] = [
  ['school.rename', 'TENANT_OWNER', 'TENANT', 'ADMITS'],
  ['school.create', 'TENANT_OWNER', 'TENANT', 'ADMITS'],
  ['school.archive', 'TENANT_OWNER', 'TENANT', 'ADMITS'],
  ['school.move', 'TENANT_OWNER', 'TENANT', 'ADMITS'],
  ['staff.school.transfer', 'TENANT_OWNER', 'TENANT', 'ADMITS'],
  ['tenant.slug.claim', 'TENANT_OWNER', 'TENANT', 'ADMITS'],
  ['tenant.domain.claim', 'TENANT_OWNER', 'TENANT', 'ADMITS'],
  // Their routes pass the path tenant after binding it (FR-050); a port asked
  // without it still refuses.
  ['tenant.cancel', 'TENANT_OWNER', 'TENANT', 'NO_TARGET_TENANT'],
  ['tenant.lifecycle.read', 'TENANT_OWNER', 'TENANT', 'NO_TARGET_TENANT'],
  ['tenant.delete', 'TENANT_OWNER', 'TENANT', 'NO_TARGET_TENANT'],
  ['saas.suspend', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  ['saas.trial.start', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  ['saas.feature_catalog.draft', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  ['saas.feature_catalog.publish', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
];

const COMMERCIAL: Row[] = [
  ['saas.catalog.manage', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  ['saas.catalog.approve', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  ['saas.cancellation_terms.draft', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  [
    'saas.cancellation_terms.publish',
    'PLATFORM_OPERATOR',
    'PLATFORM',
    'ADMITS',
  ],
];

const COUNTRY: Row[] = [
  [
    'platform.country_profile.publish',
    'PLATFORM_OPERATOR',
    'PLATFORM',
    'ADMITS',
  ],
];

const ROWS: Row[] = [
  // Feature 55 AC-J056-3: the platform performance duty.
  ['ops.platform_performance.read', 'PLATFORM_OPERATOR', 'PLATFORM', 'ADMITS'],
  ...RESEARCH,
  ...PROFILE,
  ...OPS,
  ...RELEASE,
  ...LIFECYCLE,
  ...COMMERCIAL,
  ...COUNTRY,
];

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('AS-AC1 closed map (FR-088)', () => {
  it('names exactly these capabilities, each with its holder class and scope', () => {
    expect(
      Object.entries(AUTHORITY_SOURCES)
        .map(([capability, e]) => [capability, e.holder, e.scope])
        .sort(),
    ).toEqual(ROWS.map((r) => [r[0], r[1], r[2]]).sort());
  });

  it.each([
    'ops.signal.read',
    'revocation.custody.purge',
    'BP-GRADE-APPROVE-001',
    'constructor',
    '',
  ])('gives %s no authority', async (capability) => {
    const world = authorityWorld();
    expect(authoritySourceOf(capability)).toBeNull();
    await expect(
      world.resolver.decide({
        capability,
        personId: OPERATOR_PERSON,
        tenantId: 't1',
        schoolId: 's1',
      }),
    ).resolves.toEqual({ granted: false, reason: 'CAPABILITY_NOT_MAPPED' });
  });

  // Every exported list, and what the grant functions answer from them.
  it('leaves the first-school grant list unchanged', () => {
    const capabilities = [
      ...firstSchool.LIST_A_OPERATION_IDS,
      ...firstSchool.FINANCE_APPROVAL_CAPABILITIES,
      ...firstSchool.STAFF_ASSIST_OPERATION_IDS,
    ];
    const observed = JSON.stringify({
      exported: firstSchool,
      holders: capabilities.map((c) => [c, firstSchool.rolesHolding(c)]),
      conflicts: firstSchool.SCHOOL_ROLES.map(firstSchool.conflictingRoles),
      unheld: firstSchool.listAOperationsWithoutHolder(),
      ceilings: firstSchool.FIRST_SCHOOL_ROLES.map((role) =>
        firstSchool.roleFromCeilingRef(`ceiling:${role}`),
      ),
    });
    expect(createHash('sha256').update(observed).digest('hex')).toBe(
      '71291a6230bbc486fa8a408aed70efc8a614f9895585d632269fbe17c02f50f4',
    );
  });
});

describe.each(ROWS)('AS-AC5 %s', (capability, _holder, _scope, port) => {
  const person = () =>
    authoritySourceOf(capability)?.holder === 'PLATFORM_OPERATOR'
      ? OPERATOR_PERSON
      : HOLDER;

  it('admits the granted holder and answers a retry the same, reading only', async () => {
    const world = authorityWorld();
    world.grant(capability);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await expect(world.ask(capability, person())).resolves.toEqual({
        granted: true,
      });
    }
    expect(world.writes()).toBe(0);
  });

  it('refuses an ungranted caller', async () => {
    const world = authorityWorld();
    expect((await world.ask(capability, person())).granted).toBe(false);
  });

  it('refuses a revoked holder at the next check', async () => {
    const world = authorityWorld();
    world.grant(capability);
    expect((await world.ask(capability, person())).granted).toBe(true);
    world.revoke(capability);
    expect((await world.ask(capability, person())).granted).toBe(false);
  });

  it(`through the asserting route's grant port: ${port}`, async () => {
    const world = authorityWorld();
    // J028: with no roster installed, the release and lifecycle operator
    // ports say so (deployment readiness, never anyone's membership).
    // An approval with no drafter is refused before the roster is asked.
    const sourced =
      /^(release|saas)\./.test(capability) &&
      port !== 'NO_DRAFTER' &&
      port !== 'NO_TARGET';
    await expect(world.throughPort(capability, person())).rejects.toMatchObject(
      sourced
        ? { response: { code: 'OPERATOR_ROSTER_UNVERIFIED' } }
        : { code: world.refusalCode(capability) },
    );
    world.grant(capability);
    const granted = world.throughPort(capability, person());
    if (port === 'ADMITS' || port === 'ADMITS_ONCE_BOUND')
      await expect(granted).resolves.toBeUndefined();
    else
      await expect(granted).rejects.toMatchObject({
        code: world.refusalCode(capability),
      });
  });
});

describe('AS-AC3 / FR-045 tenant owner through the grant port', () => {
  it.each(['school.create', 'school.rename'] as const)(
    '%s is refused to the owner of another tenant',
    async (capability) => {
      const world = authorityWorld();
      world.grant(capability);
      // The caller's verified tenant is t2; the record names them for t1.
      world.state.profiles[0].tenant_id = 't2';
      await expect(
        world.tenancy.assertGranted(HOLDER, capability, world.request('t2')),
      ).rejects.toMatchObject({ code: 'LIFECYCLE.OPERATION.NOT_GRANTED' });
    },
  );

  it('AS-R4-AC5 does not take the caller tenant for tenant.cancel', async () => {
    const world = authorityWorld();
    world.grant('tenant.cancel');
    const request = world.request('t1');
    await expect(
      world.resolver.holdsForCaller(HOLDER, 'tenant.cancel', { request }),
    ).resolves.toBe(false);
    // Not vacuous: the same owner holds it once the route names the tenant.
    await expect(
      world.resolver.holdsForCaller(HOLDER, 'tenant.cancel', {
        request,
        tenantId: 't1',
      }),
    ).resolves.toBe(true);
  });

  it('refuses a caller whose profile is no longer live', async () => {
    const world = authorityWorld();
    world.grant('school.create');
    world.state.profiles[0].status = 'suspended';
    await expect(
      world.throughPort('school.create', HOLDER),
    ).rejects.toMatchObject({ code: 'LIFECYCLE.OPERATION.NOT_GRANTED' });
  });

  it.each(['tenant.cancel', 'tenant.delete', 'tenant.lifecycle.read'])(
    '%s admits the owner once the target tenant is supplied',
    async (capability) => {
      const world = authorityWorld();
      world.grant(capability as SourcedCapability);
      await expect(world.ask(capability, HOLDER)).resolves.toEqual({
        granted: true,
      });
    },
  );

  it.each(['administrator', OPERATOR_PERSON, 'owner-of-t2'])(
    'refuses %s where the record names someone else',
    async (personId) => {
      const world = authorityWorld();
      world.grant('school.create');
      await expect(world.ask('school.create', personId)).resolves.toEqual({
        granted: false,
        reason: 'NOT_TENANT_OWNER',
      });
    },
  );
});

describe('AS-AC4 / FR-044 the drafter cannot approve', () => {
  it.each([
    'saas.catalog.approve',
    'ops.signal_inventory.approve',
    'release.manifest.admit',
    'saas.cancellation_terms.publish',
  ] as const)('%s is refused to the drafter', async (capability) => {
    const world = authorityWorld();
    world.grant(capability);
    const question = { capability, personId: OPERATOR_PERSON };
    await expect(
      world.resolver.decide({ ...question, drafterId: OPERATOR_PERSON }),
    ).resolves.toEqual({
      granted: false,
      reason: 'DRAFTER_CANNOT_APPROVE',
    });
    await expect(
      world.resolver.decide({ ...question, drafterId: 'op-2' }),
    ).resolves.toEqual({ granted: true });
  });

  it('the offer service itself refuses the author, whatever the grant says', async () => {
    const draft = { id: 'o1', state: 'draft', authored_by: OPERATOR_PERSON };
    const updateMany = jest.fn();
    const table = { findUnique: jest.fn(async () => draft), updateMany };
    const offers = new CommercialOfferService({
      commercial_offers: table,
    } as never);
    await expect(offers.approve(OPERATOR_PERSON, 'o1')).rejects.toMatchObject({
      code: 'SAAS.OFFER.APPROVAL_CONFLICT',
    });
    expect(updateMany).not.toHaveBeenCalled();
  });
});

describe('FR-045 / FR-046 a missing input or a dead profile refuses', () => {
  it.each([
    ['school.create', { personId: '' }, 'PERSON_MISSING'],
    ['school.create', { tenantId: undefined }, 'TENANT_NOT_BOUND'],
    ['research.grant.issue', { tenantId: undefined }, 'TENANT_NOT_BOUND'],
    ['research.grant.issue', { schoolId: undefined }, 'SCHOOL_MISSING'],
    ['profile.claims.read', { tenantId: undefined }, 'TENANT_NOT_BOUND'],
  ] as const)('%s with %j', async (capability, missing, reason) => {
    const world = authorityWorld();
    world.grant(capability);
    await expect(
      world.resolver.decide({
        capability,
        personId: HOLDER,
        tenantId: 't1',
        schoolId: 's1',
        ...missing,
      }),
    ).resolves.toEqual({ granted: false, reason });
  });

  it('refuses a port path with no person or an unreadable profile', async () => {
    const world = authorityWorld();
    world.grant('school.create');
    await expect(
      world.resolver.holdsForCaller('', 'school.create'),
    ).resolves.toBe(false);
    world.profiles.findFirst.mockRejectedValue(new Error('unreachable'));
    await expect(
      world.resolver.holdsForCaller(HOLDER, 'school.create', {
        request: world.request('t1'),
      }),
    ).resolves.toBe(false);
    expect(world.profiles.findFirst).toHaveBeenCalled();
  });

  it('refuses a rostered operator whose profile is not live', async () => {
    const world = authorityWorld();
    world.grant('saas.suspend');
    world.state.profiles[1].status = 'disabled';
    await expect(world.ask('saas.suspend', OPERATOR_PERSON)).resolves.toEqual({
      granted: false,
      reason: 'PROFILE_NOT_LIVE',
    });
  });

  it('refuses every mapped capability with the shipped ports', async () => {
    const resolver = new AuthoritySourceResolver({} as never);
    for (const [capability] of ROWS) {
      const decision = await resolver.decide({
        capability,
        personId: HOLDER,
        tenantId: 't1',
        schoolId: 's1',
      });
      expect(decision.granted).toBe(false);
    }
  });
});

/**
 * What the asserting routes do today. A change outside this feature that
 * unblocks one of these fails here, and the row is then moved.
 */
describe('AS-AC5 current route blockers', () => {
  it.each(RESEARCH.map((row) => row[0]))(
    '%s: the research service asks this source (FR-058)',
    async (capability) => {
      const world = authorityWorld();
      world.grant(capability);
      await expect(world.ask(capability, HOLDER)).resolves.toEqual({
        granted: true,
      });
      const service = new UniversityResearchCapabilityService(
        {
          research_capability_grants: { findMany: () => Promise.resolve([]) },
        } as never,
        world.resolver,
      );
      await expect(
        service.holdsCapability(
          { tenantId: 't1', userId: HOLDER } as never,
          capability as never,
          's1',
        ),
        // The research service names no drafter, so ethics approval is refused.
      ).resolves.toBe(capability !== 'research.ethics.approve');
    },
  );
});
