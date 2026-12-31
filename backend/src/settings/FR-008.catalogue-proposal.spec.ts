/**
 * FR-008 (BP-TARGET-PROFILE-PROPOSAL-001 / BP-TARGET-PROFILE-PROPOSAL-AC-001):
 * engineering can specify a country/cohort test target without a built
 * artifact; a proposal never satisfies runtime release admission and is never
 * labelled ENABLED. Prisma is mocked in the style of
 * country-profiles.controller.spec.ts. Written, not run (owner order 2026-11-10).
 */
jest.mock('../common/country-profiles/profile-proposal.validator', () => ({
  ...jest.requireActual(
    '../common/country-profiles/profile-proposal.validator',
  ),
  validateCountryProfileVersion: jest.fn(() => ({
    valid: true,
    reasons: [],
    unavailable_claims: [],
  })),
}));

import { liveOperatorReads } from '../auth/live-operator.spec-helper';
import type { Request } from 'express';
import {
  isAdmissibleForRuntimeRelease,
  validateTargetProfileProposal,
} from '../common/country-profiles/profile-proposal.validator';
import type { PrismaService } from '../prisma/prisma.service';
import { CountryProfilesController } from './country-profiles.controller';
import { CountryProfilesService } from './country-profiles.service';
import {
  catalogueUpsertRefusals,
  findCatalogueVersion,
  listCatalogue,
  selectCountryProfile,
  upsertCatalogueVersion,
  type CountryProfilePrincipal,
} from './country-profiles.helper';
import {
  COUNTRY_PROFILE_STATUSES,
  type CountryProfileUpsertDto,
} from './dto/country-profiles.dto';

/** A roster that names nobody. */
const nobody = {
  decide: () =>
    Promise.resolve({
      granted: false as const,
      reason: 'ROSTER_UNAVAILABLE' as const,
    }),
};
/** Release admission is the second lock of a restricted runtime only. */
function restrictedRuntime(): () => void {
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  return () => {
    process.env.NODE_ENV = saved;
  };
}

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';

const RULES = {
  phone: {
    rule_id: 'GH-PHONE-1',
    calling_code: '233',
    trunk_prefix: '0',
    national_number_lengths: [9],
    leading_digits: ['2', '5'],
    display_groups: [2, 3, 4],
    example: '+233 24 123 4567',
  },
  address: {
    rule_id: 'GH-ADDRESS-1',
    min_lines: 1,
    max_lines: 6,
    max_line_length: 200,
  },
  name: { rule_id: 'GH-NAME-1', max_length: 1000 },
  label_sets: ['FAMILY_RELATIONSHIP'],
};

const upsert = (
  over: Partial<CountryProfileUpsertDto> = {},
): CountryProfileUpsertDto => ({
  version: 1,
  status: 'PROPOSAL',
  institution_types: ['secondary'],
  locales: ['en'],
  scripts: ['Latn'],
  direction: 'LTR',
  timezone_policy: {},
  calendar_policy: {},
  rules: RULES,
  currencies: ['GHS'],
  device_envelope_ref: null,
  evidence_refs: {},
  intent_id: INTENT,
  ...over,
});

function proposalRow(status = 'PROPOSAL') {
  return {
    id: 'p1',
    country_code: 'GH',
    version: 1,
    status,
    institution_types: ['secondary'],
    locales: ['en'],
    scripts: ['Latn'],
    direction: 'LTR',
    timezone_policy: {},
    calendar_policy: {},
    rules: RULES,
    currencies: ['GHS'],
    device_envelope_ref: null,
    evidence_refs: {},
    created_by_operator: ACTOR,
    created_at: new Date(),
    updated_at: new Date(),
    evidenced_at: null,
    retired_at: null,
  };
}

function makePrisma() {
  const prisma = {
    // INV-AUTHZ-350: a tenant-less caller with no operator grant.
    ...liveOperatorReads(),
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'platform_admin', organization_id: null }]),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: ORG }) },
    country_profile_versions: {
      findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => ({
        ...proposalRow(),
        ...data,
      })),
      update: jest.fn(),
    },
    country_profile_catalogue_events: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    tenant_country_profile_selections: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (work: (tx: typeof prisma) => unknown) => work(prisma),
  );
  return prisma;
}

const asPrisma = (prisma: ReturnType<typeof makePrisma>) =>
  prisma as unknown as PrismaService;
const req = { user: { sub: ACTOR, tenant_id: TENANT } } as unknown as Request;
const principal: CountryProfilePrincipal = {
  tenantId: TENANT,
  actorId: ACTOR,
  organizationId: ORG,
};

describe('FR-008 catalogue proposals', () => {
  describe('PUT /platform/country-profiles rejects status ENABLED', () => {
    it('ENABLED is absent from the catalogue status enum', () => {
      expect(COUNTRY_PROFILE_STATUSES as readonly string[]).not.toContain(
        'ENABLED',
      );
    });

    it('the refusal list names ENABLED as not a catalogue state', () => {
      expect(
        catalogueUpsertRefusals('GH', upsert({ status: 'ENABLED' })),
      ).toContain('STATUS_ENABLED_IS_NOT_A_CATALOGUE_STATE');
    });

    it('an ENABLED upsert is refused before any transaction, event or row', () => {
      const prisma = makePrisma();
      expect(() =>
        upsertCatalogueVersion(
          asPrisma(prisma),
          ACTOR,
          'GH',
          upsert({ status: 'ENABLED' }),
        ),
      ).toThrow(
        expect.objectContaining({ code: 'COUNTRY_PROFILE.VERSION.INVALID' }),
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(
        prisma.country_profile_catalogue_events.create,
      ).not.toHaveBeenCalled();
    });

    it('the route itself never reaches a write while the release profile is not admitted', async () => {
      const restore = restrictedRuntime();
      const prisma = makePrisma();
      const controller = new CountryProfilesController(
        new CountryProfilesService(asPrisma(prisma), nobody),
      );
      await expect(
        controller.upsert(req, 'GH', upsert({ status: 'ENABLED' })),
      ).rejects.toMatchObject({
        code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      });
      restore();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('a PROPOSAL needs no artifact', () => {
    it('no evidence refs and no device envelope are required for a PROPOSAL', () => {
      const refusals = catalogueUpsertRefusals('GH', upsert());
      expect(refusals).not.toContain('EVIDENCE_REFS_REQUIRED');
      expect(refusals).toEqual([]);
      expect(
        catalogueUpsertRefusals('GH', upsert({ status: 'EVIDENCED' })),
      ).toContain('EVIDENCE_REFS_REQUIRED');
    });

    it('a PROPOSAL version is created with status PROPOSAL and a proposed event', async () => {
      const prisma = makePrisma();
      const result = await upsertCatalogueVersion(
        asPrisma(prisma),
        ACTOR,
        'GH',
        upsert(),
      );
      expect(result).toMatchObject({
        country_code: 'GH',
        version: 1,
        status: 'PROPOSAL',
        evidenced_at: null,
      });
      expect(
        prisma.country_profile_versions.create.mock.calls[0][0].data,
      ).toMatchObject({ status: 'PROPOSAL', evidenced_at: null });
      expect(
        prisma.country_profile_catalogue_events.create.mock.calls[0][0].data,
      ).toMatchObject({
        event: 'country_profile.version.proposed',
        to_status: 'PROPOSAL',
      });
    });

    it('a target-profile proposal validates with no artifact field and is never release-admissible', () => {
      const proposal = {
        country_code: 'GH',
        cohort_label: 'rural secondary, shared low-end Android',
        research_refs: [
          `docs/product/country-evidence/research/gh.json@sha256:${'a'.repeat(64)}`,
        ],
        approver: 'product owner',
        approved_at: '2026-11-01T00:00:00Z',
        status: 'PROPOSAL',
      };
      expect(validateTargetProfileProposal(proposal)).toEqual({
        valid: true,
        reasons: [],
      });
      expect(
        validateTargetProfileProposal({ ...proposal, status: 'ENABLED' })
          .reasons,
      ).toContain('PROPOSAL_LABELLED_ENABLED');
      expect(isAdmissibleForRuntimeRelease(proposal).admissible).toBe(false);
    });
  });

  describe('a non-operator cannot see a PROPOSAL', () => {
    it('the list filters to EVIDENCED for a non-operator and not for an operator', async () => {
      const prisma = makePrisma();
      await listCatalogue(asPrisma(prisma), { limit: 25 }, false);
      expect(
        prisma.country_profile_versions.findMany.mock.calls[0][0].where,
      ).toEqual({ status: 'EVIDENCED' });
      await listCatalogue(asPrisma(prisma), { limit: 25 }, true);
      expect(
        prisma.country_profile_versions.findMany.mock.calls[1][0].where,
      ).toEqual({});
    });

    it('a PROPOSAL detail answers not found to a non-operator and is visible to an operator', async () => {
      const prisma = makePrisma();
      prisma.country_profile_versions.findUnique.mockResolvedValue(
        proposalRow(),
      );
      await expect(
        findCatalogueVersion(asPrisma(prisma), 'GH', 1, false),
      ).rejects.toMatchObject({
        code: 'COUNTRY_PROFILE.VERSION.NOT_FOUND',
      });
      await expect(
        findCatalogueVersion(asPrisma(prisma), 'GH', 1, true),
      ).resolves.toMatchObject({ status: 'PROPOSAL' });
    });

    it('a platform_admin role label is not an operator (deny by default)', async () => {
      const prisma = makePrisma();
      prisma.country_profile_versions.findUnique.mockResolvedValue(
        proposalRow(),
      );
      const controller = new CountryProfilesController(
        new CountryProfilesService(asPrisma(prisma), nobody),
      );
      await expect(controller.getVersion(req, 'GH', 1)).rejects.toMatchObject({
        code: 'COUNTRY_PROFILE.VERSION.NOT_FOUND',
      });
    });
  });

  describe('selection refuses a PROPOSAL', () => {
    it('a PROPOSAL cannot be selected and nothing is written', async () => {
      const prisma = makePrisma();
      prisma.country_profile_versions.findUnique.mockResolvedValue(
        proposalRow(),
      );
      await expect(
        selectCountryProfile(asPrisma(prisma), principal, {
          country_code: 'GH',
          version: 1,
          intent_id: INTENT,
        }),
      ).rejects.toMatchObject({ code: 'COUNTRY_PROFILE.VERSION.NOT_FOUND' });
      expect(
        prisma.tenant_country_profile_selections.create,
      ).not.toHaveBeenCalled();
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    });
  });
});
