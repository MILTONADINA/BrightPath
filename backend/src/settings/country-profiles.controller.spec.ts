/**
 * Feature 11 — FR-004, FR-005, FR-006, US-11.2 controller/service behaviour.
 * Prisma is mocked; the real controller, service and helpers run. Every tenant
 * query is asserted to carry BOTH tenant_id and organization_id.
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
import { CountryProfilesController } from './country-profiles.controller';
import { CountryProfilesService } from './country-profiles.service';
import {
  selectCountryProfile,
  updateLabelSet,
  type CountryProfilePrincipal,
} from './country-profiles.helper';
import type { PrismaService } from '../prisma/prisma.service';

/** Release admission is the second lock of a restricted runtime only. */
function restrictedRuntime(): () => void {
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  return () => {
    process.env.NODE_ENV = saved;
  };
}
/** A roster that names nobody. */
const nobody = {
  decide: () =>
    Promise.resolve({
      granted: false as const,
      reason: 'ROSTER_UNAVAILABLE' as const,
    }),
};

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const OTHER_ORG = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const SELECTION_ID = '66666666-6666-4666-8666-666666666666';

const NG_RULES = {
  phone: {
    rule_id: 'NG-PHONE-1',
    calling_code: '234',
    trunk_prefix: '0',
    national_number_lengths: [10],
    leading_digits: ['7', '8', '9'],
    display_groups: [3, 3, 4],
    example: '+234 803 123 4567',
  },
  address: {
    rule_id: 'NG-ADDRESS-1',
    min_lines: 1,
    max_lines: 6,
    max_line_length: 200,
  },
  name: { rule_id: 'NG-NAME-1', max_length: 1000 },
  label_sets: ['FAMILY_RELATIONSHIP', 'GENDER'],
};

function profileRow(status: string, overrides: Record<string, unknown> = {}) {
  return {
    id: 'p1',
    country_code: 'NG',
    version: 1,
    status,
    institution_types: ['secondary'],
    locales: ['en'],
    scripts: ['Latn'],
    direction: 'LTR',
    timezone_policy: {},
    calendar_policy: {},
    rules: NG_RULES,
    currencies: ['NGN'],
    device_envelope_ref: null,
    evidence_refs: {
      phone_rules: [`docs/product/evidence/ng-v1.md@sha256:${'c'.repeat(64)}`],
    },
    created_by_operator: ACTOR,
    created_at: new Date(),
    updated_at: new Date(),
    evidenced_at:
      status === 'PROPOSAL' ? null : new Date('2026-11-01T00:00:00Z'),
    retired_at: null,
    ...overrides,
  };
}

function selectionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SELECTION_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    country_code: 'NG',
    version: 1,
    effective_from: new Date('2026-11-02T00:00:00Z'),
    selected_by: ACTOR,
    intent_id: INTENT,
    created_at: new Date(),
    ...overrides,
  };
}

function makePrisma() {
  const prisma = {
    // INV-AUTHZ-350: a tenant-less caller with no operator grant.
    ...liveOperatorReads(),
    profiles: { findFirst: jest.fn().mockResolvedValue(null) },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: ORG }]),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: ORG }) },
    country_profile_versions: {
      findUnique: jest.fn().mockResolvedValue(profileRow('EVIDENCED')),
      findMany: jest.fn().mockResolvedValue([]),
    },
    tenant_country_profile_selections: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    tenant_label_sets: {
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

const req = { user: { sub: ACTOR, tenant_id: TENANT } } as unknown as Request;
const principal: CountryProfilePrincipal = {
  tenantId: TENANT,
  actorId: ACTOR,
  organizationId: ORG,
};

function build() {
  const prisma = makePrisma();
  const controller = new CountryProfilesController(
    new CountryProfilesService(prisma as unknown as PrismaService, nobody),
  );
  return { prisma, controller };
}

function expectTenantAndSchool(where: Record<string, unknown>) {
  expect(where).toMatchObject({ tenant_id: TENANT, organization_id: ORG });
}

describe('CountryProfilesController (FR-004, FR-005, FR-006, US-11.2)', () => {
  describe('BP-LOCALE-CONTACT-AC-001: A non-Kenyan valid phone/address is not rejected by a Kenyan regex', () => {
    it('FR-004 validates a Nigerian number with the rules of the school selected Nigerian profile', async () => {
      const { prisma, controller } = build();
      prisma.tenant_country_profile_selections.findFirst.mockResolvedValue(
        selectionRow(),
      );
      const result = await controller.validateContact(
        req,
        { kind: 'PHONE', value: '0803 123 4567' },
        ORG,
      );
      expect(result).toMatchObject({
        valid: true,
        canonical: '+2348031234567',
        display: '+234 803 123 4567',
        profile_country_code: 'NG',
        profile_version: 1,
      });
      expectTenantAndSchool(
        prisma.tenant_country_profile_selections.findFirst.mock.calls[0][0]
          .where,
      );
    });

    it('FR-004 a non-Western address is accepted and its canonical value is the entered text', async () => {
      const { prisma, controller } = build();
      prisma.tenant_country_profile_selections.findFirst.mockResolvedValue(
        selectionRow(),
      );
      const address = 'Behind the Methodist church\nNear the big tree, Ikeja';
      const result = await controller.validateContact(
        req,
        { kind: 'ADDRESS', value: address },
        ORG,
      );
      expect(result.canonical).toBe(address);
      expect(result.display).toBe(
        'Behind the Methodist church, Near the big tree, Ikeja',
      );
    });

    it('FR-004 country_hint never swaps the rule set: rules come only from the selected version', async () => {
      const { prisma, controller } = build();
      prisma.tenant_country_profile_selections.findFirst.mockResolvedValue(
        selectionRow(),
      );
      await controller.validateContact(
        req,
        { kind: 'PHONE', value: '+2348031234567', country_hint: 'KE' },
        ORG,
      );
      expect(prisma.country_profile_versions.findUnique).toHaveBeenCalledWith({
        where: { country_code_version: { country_code: 'NG', version: 1 } },
      });
    });

    it('US-11.2 validation without a selected profile fails closed', async () => {
      const { controller } = build();
      await expect(
        controller.validateContact(
          req,
          { kind: 'PHONE', value: '0803 123 4567' },
          ORG,
        ),
      ).rejects.toMatchObject({ code: 'COUNTRY_PROFILE.SELECTION.NOT_FOUND' });
    });

    it('US-11.2 a foreign school header answers not-found without reading the selection', async () => {
      const { prisma, controller } = build();
      await expect(
        controller.getSelection(req, OTHER_ORG),
      ).rejects.toMatchObject({ code: 'COUNTRY_PROFILE.SCOPE.NOT_FOUND' });
      expect(
        prisma.tenant_country_profile_selections.findFirst,
      ).not.toHaveBeenCalled();
    });
  });

  describe('BP-LOCALE-CONTACT-AC-002: Single-part names, non-Western addresses and configurable family', () => {
    it('FR-004 a rejected phone returns the rule id and the profile example, never the value', async () => {
      const { prisma, controller } = build();
      prisma.tenant_country_profile_selections.findFirst.mockResolvedValue(
        selectionRow(),
      );
      const result = await controller.validateContact(
        req,
        { kind: 'PHONE', value: '0612' },
        ORG,
      );
      expect(result.valid).toBe(false);
      expect(result.reasons[0]).toMatchObject({
        code: 'PHONE_LENGTH',
        rule_id: 'NG-PHONE-1',
      });
      expect(result.reasons[0].message).toContain('+234 803 123 4567');
      expect(JSON.stringify(result.reasons)).not.toContain('0612');
    });

    it('FR-004 a retired selected profile is not used for validation', async () => {
      const { prisma, controller } = build();
      prisma.tenant_country_profile_selections.findFirst.mockResolvedValue(
        selectionRow(),
      );
      prisma.country_profile_versions.findUnique.mockResolvedValue(
        profileRow('RETIRED'),
      );
      await expect(
        controller.validateContact(
          req,
          { kind: 'PHONE', value: '0803 123 4567' },
          ORG,
        ),
      ).rejects.toMatchObject({
        code: 'COUNTRY_PROFILE.VERSION.NOT_EVIDENCED',
      });
    });
  });

  describe('BP-LOCALE-NAMES-AC-001: Single-part, multi-part, Arabic and Ethiopic names round-trip', () => {
    it.each([
      'Amara',
      'Chukwuemeka Obi Okonkwo',
      'محمد بن عبد الله',
      'ኃይለ ሥላሴ',
      'አበበ',
    ])('FR-006 %s validates with preserved:true and no split', (name) => {
      const { controller } = build();
      const dto = { value: name };
      expect(controller.validateName(req, dto)).toEqual({
        valid: true,
        preserved: true,
        reasons: [],
      });
      expect(dto.value).toBe(name);
    });
  });

  describe('BP-LOCALE-NAMES-AC-002: Single-part names, non-Western addresses and configurable family', () => {
    it('FR-006 an empty name is rejected with plain-language copy', () => {
      const { controller } = build();
      const result = controller.validateName(req, { value: ' ' });
      expect(result).toMatchObject({ valid: false, preserved: true });
      expect(result.reasons[0].message).toContain(
        'If there is only one name, that is fine.',
      );
    });
  });

  describe('BP-LOCALE-DEMOGRAPHICS-AC-001: A workflow cannot demand binary family, religion, gender', () => {
    it('FR-005 PUT /settings/locale/labels is denied by default: an ADMIN label grants nothing', async () => {
      const { prisma, controller } = build();
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: null },
        { role: 'principal', organization_id: ORG },
      ]);
      await expect(
        controller.updateLabels(
          req,
          {
            label_set: 'GENDER',
            values: ['Female', 'Male', 'NOT_RECORDED'],
            purpose_ref: 'P-1',
            intent_id: INTENT,
          },
          ORG,
        ),
      ).rejects.toMatchObject({ code: 'COUNTRY_PROFILE.CAPABILITY.REQUIRED' });
      expect(prisma.tenant_label_sets.create).not.toHaveBeenCalled();
    });

    it('FR-005 a binary gender set without purpose is refused before any write', () => {
      const prisma = makePrisma();
      expect(() =>
        updateLabelSet(
          prisma as unknown as PrismaService,
          principal,
          ['GENDER'],
          {
            label_set: 'GENDER',
            values: ['Female', 'Male'],
            purpose_ref: '',
            intent_id: INTENT,
          },
        ),
      ).toThrow(expect.objectContaining({ code: 'LOCALE.LABEL_SET.INVALID' }));
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('FR-005 an approved label set versions, scopes and audits atomically', async () => {
      const prisma = makePrisma();
      prisma.tenant_label_sets.create.mockImplementation(
        ({ data }: { data: Record<string, unknown> }) => ({
          id: 'l1',
          created_at: new Date(),
          ...data,
        }),
      );
      const result = await updateLabelSet(
        prisma as unknown as PrismaService,
        principal,
        ['GENDER'],
        {
          label_set: 'GENDER',
          values: ['Female', 'Male', 'Another identity', 'NOT_RECORDED'],
          purpose_ref: 'P-1',
          intent_id: INTENT,
        },
      );
      expect(result).toMatchObject({
        version: 1,
        organization_id: ORG,
        purpose_ref: 'P-1',
      });
      expectTenantAndSchool(
        prisma.tenant_label_sets.create.mock.calls[0][0].data,
      );
      expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        action: 'locale.label_set.updated',
        tenant_id: TENANT,
        school_id: ORG,
      });
      expect(
        JSON.stringify(prisma.audit_logs.create.mock.calls[0][0].data.changes),
      ).not.toContain('Female');
    });
  });

  describe('US-11.2 tenant selection of an exact profile version', () => {
    const dto = { country_code: 'NG', version: 1, intent_id: INTENT };

    it('PUT /settings/country-profile is denied by default (OWNER-GRANT-001 undecided)', async () => {
      const restore = restrictedRuntime();
      const { prisma, controller } = build();
      // FR-007: in a restricted runtime the release check runs first and
      // denies while no signed profile source exists.
      await expect(controller.select(req, dto, ORG)).rejects.toMatchObject({
        code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      });
      restore();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('records the selection with tenant and school predicates and audits in the same transaction', async () => {
      const prisma = makePrisma();
      prisma.tenant_country_profile_selections.create.mockResolvedValue(
        selectionRow(),
      );
      const result = await selectCountryProfile(
        prisma as unknown as PrismaService,
        principal,
        dto,
      );
      expect(result).toMatchObject({
        id: SELECTION_ID,
        country_code: 'NG',
        version: 1,
      });
      expectTenantAndSchool(
        prisma.tenant_country_profile_selections.create.mock.calls[0][0].data,
      );
      expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        action: 'country_profile.selected',
        school_id: ORG,
      });
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('the same intent_id returns the stored selection without a second write', async () => {
      const prisma = makePrisma();
      prisma.tenant_country_profile_selections.findFirst.mockResolvedValueOnce(
        selectionRow(),
      );
      await expect(
        selectCountryProfile(
          prisma as unknown as PrismaService,
          principal,
          dto,
        ),
      ).resolves.toMatchObject({ id: SELECTION_ID });
      expect(
        prisma.tenant_country_profile_selections.create,
      ).not.toHaveBeenCalled();
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    });

    it('a stale base answers 409', async () => {
      const prisma = makePrisma();
      prisma.tenant_country_profile_selections.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(selectionRow());
      await expect(
        selectCountryProfile(prisma as unknown as PrismaService, principal, {
          ...dto,
          base_version: null,
        }),
      ).rejects.toMatchObject({ code: 'COUNTRY_PROFILE.SELECTION.STALE_BASE' });
    });

    it.each([
      ['PROPOSAL', 'COUNTRY_PROFILE.VERSION.NOT_FOUND'],
      ['RETIRED', 'COUNTRY_PROFILE.VERSION.NOT_EVIDENCED'],
    ])('a %s profile cannot be selected', async (status, code) => {
      const prisma = makePrisma();
      prisma.country_profile_versions.findUnique.mockResolvedValue(
        profileRow(status),
      );
      await expect(
        selectCountryProfile(
          prisma as unknown as PrismaService,
          principal,
          dto,
        ),
      ).rejects.toMatchObject({ code });
      expect(
        prisma.tenant_country_profile_selections.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('US-11.2 platform catalogue', () => {
    it('the catalogue list shows EVIDENCED only to a non-operator', async () => {
      const { prisma, controller } = build();
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'platform_admin', organization_id: null },
      ]);
      await controller.list(req, { limit: 25 });
      expect(
        prisma.country_profile_versions.findMany.mock.calls[0][0],
      ).toMatchObject({ where: { status: 'EVIDENCED' }, take: 26 });
    });

    it('a PROPOSAL detail is hidden from a non-operator', async () => {
      const { prisma, controller } = build();
      prisma.country_profile_versions.findUnique.mockResolvedValue(
        profileRow('PROPOSAL'),
      );
      await expect(controller.getVersion(req, 'NG', 1)).rejects.toMatchObject({
        code: 'COUNTRY_PROFILE.VERSION.NOT_FOUND',
      });
    });

    it('PUT /platform/country-profiles/:code is denied to a platform_admin role label', async () => {
      const { prisma, controller } = build();
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'platform_admin', organization_id: null },
      ]);
      const restore = restrictedRuntime();
      await expect(
        controller.upsert(req, 'NG', {
          version: 2,
          status: 'EVIDENCED',
        } as never),
      ).rejects.toMatchObject({ code: 'RELEASE.AUTHORITY.UNAVAILABLE' });
      restore();
      // Outside one, the label is still not a roster entry.
      await expect(
        controller.upsert(req, 'NG', { version: 2 } as never),
      ).rejects.toMatchObject({ code: 'COUNTRY_PROFILE.CAPABILITY.REQUIRED' });
    });
  });
});
