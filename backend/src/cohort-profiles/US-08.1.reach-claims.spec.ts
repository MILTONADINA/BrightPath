import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../common/errors/error-codes';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';
import { AFRICAN_COUNTRIES } from './african-countries';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { steppedUp } from './testing/operator-write.spec-helper';
import { DenyAllCohortProfilesCapabilityGrants } from './cohort-profiles-capability.port';
import { ProfileClaimsController } from './profile-claims.controller';
import { ProfileClaimsService } from './profile-claims.service';
import { CohortProfilesCheckClaimsDto } from './dto/cohort-profiles-claims.dto';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/**
 * US-08.1 Preserve broad African reach without false availability claims
 * (feature 08; BP-BLUEPRINT-0022-001, BP-BLUEPRINT-0022-AC-001, INV-TRUTH-028).
 *
 * Independent test: compare the marketing site, pricing and in-product claims
 * with the signed profile cells; any claim without an evidenced cell is flagged
 * and the public text is withdrawn or marked unavailable. Driven end to end
 * through ProfileClaimsController -> CohortProfilesAccessService ->
 * ProfileClaimsService over the Prisma double.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const PLATFORM = '33333333-3333-4333-8333-333333333333';

const request = (sub: string, tenant: string | null = TENANT) => ({
  user: { sub, tenant_id: tenant },
});

/** Test grant source: exactly the listed (actor, capability) pairs are granted. */
function grants(
  platform: [string, CohortProfileCapability][],
  tenant: [string, string, CohortProfileCapability][],
) {
  return {
    platformGranted: (actor: string, cap: CohortProfileCapability) =>
      Promise.resolve(platform.some(([a, c]) => a === actor && c === cap)),
    tenantGranted: (t: string, actor: string, cap: CohortProfileCapability) =>
      Promise.resolve(
        tenant.some(([tt, a, c]) => tt === t && a === actor && c === cap),
      ),
  };
}

/** Evidenced cells of the active (signed, ACTIVE) release profile. */
const SIGNED_CELLS = [
  {
    dimension: 'country',
    subject: 'KE',
    label: 'Kenya',
    status: 'EVIDENCED',
    evidence_ref: 'lb-05/ke-pilot',
  },
  {
    dimension: 'locale',
    subject: 'en',
    label: 'English',
    status: 'EVIDENCED',
    evidence_ref: 'lb-26/en-review',
  },
  {
    dimension: 'locale',
    subject: 'sw',
    label: 'Kiswahili',
    status: 'PLANNED',
    evidence_ref: null,
  },
  {
    dimension: 'provider',
    subject: 'mpesa',
    label: 'M-Pesa',
    status: 'UNAVAILABLE',
    evidence_ref: null,
  },
];

function harness(
  platform: [string, CohortProfileCapability][] = [
    [PLATFORM, 'profile.claims.check'],
  ],
  tenant: [string, string, CohortProfileCapability][] = [
    [TENANT, ACTOR, 'profile.claims.read'],
  ],
) {
  const prisma = cohortProfilesPrismaDouble();
  prisma.cohort_members.findFirst.mockResolvedValue({
    cohort_key: 'first-school',
  });
  prisma.release_manifests.findFirst.mockResolvedValue({
    profile_key: 'first-school-portal-v1',
    profile_version: 2,
  });
  prisma.profile_cells.findFirst.mockResolvedValue({ profile_version: 2 });
  prisma.profile_cells.findMany.mockResolvedValue(SIGNED_CELLS);
  const access = new CohortProfilesAccessService(
    grants(platform, tenant) as never,
    steppedUp,
  );
  const controller = new ProfileClaimsController(
    access,
    new ProfileClaimsService(prisma as never),
  );
  return { prisma, controller };
}

describe('US-08.1 reach claims: availability claims match evidenced profile cells', () => {
  const env = process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
  beforeEach(() => {
    process.env.BRIGHTPATH_RELEASE_ENVIRONMENT = 'staging';
  });
  afterAll(() => {
    if (env === undefined) delete process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
    else process.env.BRIGHTPATH_RELEASE_ENVIRONMENT = env;
  });

  it('projects the signed cells: evidenced stays EVIDENCED, every missing cell stays UNAVAILABLE, all 54 countries stay in scope', async () => {
    const { controller, prisma } = harness();
    const view = await controller.read(request(ACTOR));
    expect(view.profile).toEqual({
      profile_key: 'first-school-portal-v1',
      version: 2,
    });
    const countries = view.cells.filter((c) => c.dimension === 'country');
    expect(countries).toHaveLength(54);
    expect(new Set(countries.map((c) => c.subject))).toEqual(
      new Set(AFRICAN_COUNTRIES.map((c) => c.code)),
    );
    const evidenced = view.cells.filter((c) => c.status === 'EVIDENCED');
    expect(evidenced.map((c) => `${c.dimension}:${c.subject}`)).toEqual([
      'country:KE',
      'locale:en',
    ]);
    expect(view.cells).toContainEqual({
      dimension: 'locale',
      subject: 'sw',
      label: 'Kiswahili',
      status: 'UNAVAILABLE',
    });
    expect(view.cells).toContainEqual({
      dimension: 'provider',
      subject: 'mpesa',
      label: 'M-Pesa',
      status: 'UNAVAILABLE',
    });
    // Public-safe projection: no evidence references or tenant data leave.
    expect(JSON.stringify(view)).not.toContain('lb-05');
    expect(JSON.stringify(view)).not.toContain(TENANT);
    // The cohort comes from the verified token tenant, never the caller.
    expect(prisma.cohort_members.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, status: 'ACTIVE' },
      }),
    );
  });

  it('with no active signed manifest, nothing is available while all 54 countries remain listed', async () => {
    const { controller, prisma } = harness();
    prisma.release_manifests.findFirst.mockResolvedValue(null);
    const view = await controller.read(request(ACTOR));
    expect(view.profile).toBeNull();
    expect(view.cells.filter((c) => c.dimension === 'country')).toHaveLength(
      54,
    );
    expect(view.cells.every((c) => c.status === 'UNAVAILABLE')).toBe(true);
    expect(prisma.profile_cells.findMany).not.toHaveBeenCalled();
  });

  it('flags marketing, pricing and in-product claims without an evidenced cell (422) and passes evidenced ones', async () => {
    const { controller, prisma } = harness();
    const blocks = [
      { surface: 'marketing' as const, text: 'Now serving schools in Kenya.' },
      {
        surface: 'pricing' as const,
        text: 'Pay fees with M-Pesa across Kenya and Ghana.',
      },
      { surface: 'in_product' as const, text: 'Switch the app to Kiswahili.' },
    ];
    let caught: unknown;
    try {
      await controller.check(request(PLATFORM, null), {
        profile_key: 'first-school-portal-v1',
        blocks,
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({ code: ErrorCode.PROFILE_CLAIM_UNSUPPORTED });
    const unsupported = (caught as { details?: { unsupported?: unknown[] } })
      .details?.unsupported;
    expect(unsupported).toEqual(
      expect.arrayContaining([
        {
          block_index: 1,
          term: 'M-Pesa',
          dimension: 'provider',
          subject: 'mpesa',
        },
        { block_index: 1, term: 'Ghana', dimension: 'country', subject: 'GH' },
        {
          block_index: 2,
          term: 'Kiswahili',
          dimension: 'locale',
          subject: 'sw',
        },
      ]),
    );
    // Kenya is evidenced in every block and never flagged.
    expect(
      (unsupported as { subject: string }[]).some((u) => u.subject === 'KE'),
    ).toBe(false);
    // The refusal is audited by count only, never by the public text.
    const audit = prisma.control_plane_audit_facts.create.mock.calls[0][0];
    expect(audit.data.outcome_code).toBe(ErrorCode.PROFILE_CLAIM_UNSUPPORTED);
    expect(JSON.stringify(audit)).not.toContain('Ghana');

    await expect(
      controller.check(request(PLATFORM, null), {
        profile_key: 'first-school-portal-v1',
        blocks: [
          { surface: 'marketing', text: 'Schools in Kenya, in English.' },
        ],
      }),
    ).resolves.toEqual({ checked_blocks: 1, unsupported: [] });
  });

  it('a profile with no cells supports no availability claim at all', async () => {
    const { controller, prisma } = harness();
    prisma.profile_cells.findFirst.mockResolvedValue(null);
    await expect(
      controller.check(request(PLATFORM, null), {
        profile_key: 'unknown-profile',
        blocks: [{ surface: 'terms', text: 'Available in Kenya.' }],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CLAIM_UNSUPPORTED });
  });

  it('denies before any domain read without the exact capability (deny-by-default grants)', async () => {
    const { controller, prisma } = harness([], []);
    await expect(controller.read(request(ACTOR))).rejects.toMatchObject({
      code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
    });
    await expect(
      controller.check(request(ACTOR), {
        profile_key: 'first-school-portal-v1',
        blocks: [{ surface: 'marketing', text: 'Kenya' }],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED });
    expect(prisma.cohort_members.findFirst).not.toHaveBeenCalled();
    expect(prisma.profile_cells.findFirst).not.toHaveBeenCalled();
  });

  it('a tenant grant never opens the platform claims check, and the default grant source grants nothing', async () => {
    const { controller } = harness(
      [],
      [[TENANT, ACTOR, 'profile.claims.check']],
    );
    await expect(
      controller.check(request(ACTOR), {
        profile_key: 'first-school-portal-v1',
        blocks: [{ surface: 'marketing', text: 'Kenya' }],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED });
    const deny = new CohortProfilesAccessService(
      new DenyAllCohortProfilesCapabilityGrants(),
    );
    await expect(
      deny.requireTenant(TENANT, ACTOR, 'profile.claims.read'),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED });
  });

  it('validates the check body: only the closed public surfaces, 1..50 blocks', async () => {
    const bad = plainToInstance(CohortProfilesCheckClaimsDto, {
      profile_key: 'first-school-portal-v1',
      blocks: [{ surface: 'blog', text: 'Kenya' }],
    });
    expect((await validate(bad)).length).toBeGreaterThan(0);
    const empty = plainToInstance(CohortProfilesCheckClaimsDto, {
      profile_key: 'first-school-portal-v1',
      blocks: [],
    });
    expect((await validate(empty)).length).toBeGreaterThan(0);
    const ok = plainToInstance(CohortProfilesCheckClaimsDto, {
      profile_key: 'first-school-portal-v1',
      blocks: [{ surface: 'pricing', text: 'Kenya' }],
    });
    expect(await validate(ok)).toEqual([]);
  });
});
