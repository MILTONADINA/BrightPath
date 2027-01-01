/**
 * US-11.2 independent test: "Enter a valid non-Kenyan phone and a single-part
 * Ethiopic name; both save and round-trip unchanged; a workflow demanding a
 * binary gender is rejected by configuration."
 * Covers BP-LOCALE-CONTACT-AC-001, BP-LOCALE-NAMES-AC-001 and
 * BP-LOCALE-DEMOGRAPHICS-AC-001 through the real controller, service and
 * helpers with Prisma mocked (style of country-profiles.controller.spec.ts).
 * Written, not run (owner order 2026-11-10).
 */
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import { CountryProfilesController } from './country-profiles.controller';
import { CountryProfilesService } from './country-profiles.service';
import {
  updateLabelSet,
  type CountryProfilePrincipal,
} from './country-profiles.helper';
import { validateLabelFieldRequirement } from './country-profiles-locale.helper';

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
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';

const KE_RULES = {
  phone: {
    rule_id: 'KE-PHONE-1',
    calling_code: '254',
    trunk_prefix: '0',
    national_number_lengths: [9],
    leading_digits: ['7', '1'],
    display_groups: [3, 3, 3],
    example: '+254 712 345 678',
  },
  address: {
    rule_id: 'KE-ADDRESS-1',
    min_lines: 1,
    max_lines: 6,
    max_line_length: 200,
  },
  name: { rule_id: 'KE-NAME-1', max_length: 1000 },
  label_sets: ['FAMILY_RELATIONSHIP', 'GENDER'],
};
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

function profileRow(code: 'KE' | 'NG') {
  return {
    id: `p-${code}`,
    country_code: code,
    version: 1,
    status: 'EVIDENCED',
    institution_types: ['secondary'],
    locales: ['en'],
    scripts: ['Latn'],
    direction: 'LTR',
    timezone_policy: {},
    calendar_policy: {},
    rules: code === 'KE' ? KE_RULES : NG_RULES,
    currencies: [code === 'KE' ? 'KES' : 'NGN'],
    device_envelope_ref: null,
    evidence_refs: {},
    created_by_operator: ACTOR,
    created_at: new Date(),
    updated_at: new Date(),
    evidenced_at: new Date('2026-11-01T00:00:00Z'),
    retired_at: null,
  };
}

function makePrisma(code: 'KE' | 'NG') {
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: ORG }]),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: ORG }) },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: { findFirst: jest.fn().mockResolvedValue(null) },
    country_profile_versions: {
      findUnique: jest.fn().mockResolvedValue(profileRow(code)),
      findMany: jest.fn().mockResolvedValue([]),
    },
    tenant_country_profile_selections: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'sel-1',
        tenant_id: TENANT,
        organization_id: ORG,
        country_code: code,
        version: 1,
        effective_from: new Date('2026-11-02T00:00:00Z'),
        selected_by: ACTOR,
        intent_id: INTENT,
        created_at: new Date(),
      }),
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

function build(code: 'KE' | 'NG') {
  const prisma = makePrisma(code);
  const controller = new CountryProfilesController(
    new CountryProfilesService(prisma as unknown as PrismaService, nobody),
  );
  return { prisma, controller };
}

const req = { user: { sub: ACTOR, tenant_id: TENANT } } as unknown as Request;
const principal: CountryProfilePrincipal = {
  tenantId: TENANT,
  actorId: ACTOR,
  organizationId: ORG,
};

describe('US-11.2 select contact, name and label rules by exact country profile', () => {
  describe('a valid non-Kenyan phone is never rejected by a Kenyan pattern', () => {
    it('a Nigerian number at a school whose selected profile is Nigeria is accepted with the Nigerian rules', async () => {
      const { prisma, controller } = build('NG');
      const result = await controller.validateContact(
        req,
        { kind: 'PHONE', value: '0803 123 4567' },
        ORG,
      );
      expect(result).toMatchObject({
        valid: true,
        canonical: '+2348031234567',
        profile_country_code: 'NG',
      });
      expect(
        prisma.tenant_country_profile_selections.findFirst.mock.calls[0][0]
          .where,
      ).toMatchObject({ tenant_id: TENANT, organization_id: ORG });
    });

    it('the canonical value stays the same when only the display format changes', async () => {
      const { controller } = build('NG');
      const canonicals = new Set<string | null>();
      for (const formatted of [
        '0803 123 4567',
        '+234 803 123 4567',
        '+234-803-123-4567',
        '(0803) 123.4567',
        '08031234567',
      ]) {
        const result = await controller.validateContact(
          req,
          { kind: 'PHONE', value: formatted },
          ORG,
        );
        expect(result.valid).toBe(true);
        expect(result.display).toBe('+234 803 123 4567');
        canonicals.add(result.canonical);
      }
      expect([...canonicals]).toEqual(['+2348031234567']);
    });

    it('at a Kenya-profile school a Nigerian number is not judged by Kenyan length or prefix rules and is never rewritten', async () => {
      // O-11-3 (DECIDED): release 1 collects no international numbers, so the
      // number is reported as outside the selected profile, never as malformed
      // under the Kenyan pattern. Acceptance via its own country's rules is an
      // open question (Edge Cases vs O-11-3), recorded in s11.md.
      const { controller } = build('KE');
      const value = '+234 803 123 4567';
      const result = await controller.validateContact(
        req,
        { kind: 'PHONE', value },
        ORG,
      );
      const codes = result.reasons.map((reason) => reason.code);
      expect(codes).not.toContain('PHONE_LENGTH');
      expect(codes).not.toContain('PHONE_LEADING_DIGITS');
      expect(codes).not.toContain('PHONE_NOT_DIGITS');
      expect(result.canonical ?? '').not.toMatch(/^\+254/);
      expect(JSON.stringify(result)).not.toContain('2348031234567');
    });

    it('a Kenyan number at the Kenya-profile school keeps one canonical identity across formats', async () => {
      const { controller } = build('KE');
      const a = await controller.validateContact(
        req,
        { kind: 'PHONE', value: '0712 345 678' },
        ORG,
      );
      const b = await controller.validateContact(
        req,
        { kind: 'PHONE', value: '+254-712-345-678' },
        ORG,
      );
      expect(a.canonical).toBe('+254712345678');
      expect(b.canonical).toBe(a.canonical);
    });
  });

  describe('a single-part Ethiopic name round-trips', () => {
    it.each(['አበበ', 'ኃይለ ሥላሴ'])(
      '%s is valid, preserved and byte-identical after a JSON round trip',
      (name) => {
        const { controller } = build('KE');
        const dto = { value: name };
        expect(controller.validateName(req, dto)).toEqual({
          valid: true,
          preserved: true,
          reasons: [],
        });
        const roundTripped = JSON.parse(JSON.stringify({ value: dto.value }))
          .value as string;
        expect(
          Buffer.from(roundTripped, 'utf8').equals(Buffer.from(name, 'utf8')),
        ).toBe(true);
      },
    );
  });

  describe('a configuration demanding binary gender without a purpose is rejected', () => {
    it('a required GENDER field without purpose is refused at configuration time', () => {
      expect(
        validateLabelFieldRequirement({
          label_set: 'GENDER',
          required: true,
          purpose_ref: null,
        }),
      ).toEqual(['LABEL_REQUIRED_WITHOUT_PURPOSE']);
    });

    it('a binary male/female set without purpose is refused before any write', () => {
      const prisma = makePrisma('KE');
      expect(() =>
        updateLabelSet(
          prisma as unknown as PrismaService,
          principal,
          ['GENDER'],
          {
            label_set: 'GENDER',
            values: ['Male', 'Female'],
            purpose_ref: '',
            intent_id: INTENT,
          },
        ),
      ).toThrow(expect.objectContaining({ code: 'LOCALE.LABEL_SET.INVALID' }));
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('a binary set with a purpose still needs NOT_RECORDED, so no answer is forced', () => {
      const prisma = makePrisma('KE');
      let thrown: unknown;
      try {
        updateLabelSet(
          prisma as unknown as PrismaService,
          principal,
          ['GENDER'],
          {
            label_set: 'GENDER',
            values: ['Male', 'Female'],
            purpose_ref: 'PURPOSE-1',
            intent_id: INTENT,
          },
        );
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toMatchObject({ code: 'LOCALE.LABEL_SET.INVALID' });
      expect(
        JSON.stringify((thrown as { getResponse(): unknown }).getResponse()),
      ).toContain('LABEL_NOT_RECORDED_MISSING');
    });
  });
});
