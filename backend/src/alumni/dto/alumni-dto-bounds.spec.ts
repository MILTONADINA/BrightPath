import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateContributionOfferDto } from './alumni-contribution-model.dto';
import { validateFamilyReferences } from '../../common/graph-alumni-contribution-model-policy-helper';
import {
  ConvertToAlumniDto,
  CreateAlumniDto,
  CreateContributionDto,
  CreateEmploymentDto,
  CreateEventDto,
  UpdateAlumniDto,
} from './alumni.dto';
import {
  AlumniProfileConsentAchievementsDto,
  AlumniProfileConsentBiographyDto,
  AlumniProfileConsentExternalLinkDto,
} from './alumni-profile-consent.dto';

/**
 * Regression guard for the "Unbounded alumni-contribution DTO" audit finding
 * (LOW): CreateContributionDto previously declared `@IsOptional() @IsNumber()
 * amount?: number`; // justified: INV-MONEY-002 — quoted removed code, not an executable money field.
 * It had no @Min/@Max, and used bare @IsString() (no @MaxLength) on the
 * free-text fields. The whole DTO is spread raw into
 * prisma.alumni_contributions.create, so a caller could submit a negative /
 * absurd amount or oversized strings. Bounds now match the underlying columns:
 *   - amount            -> Decimal(12,2), carried as an exact decimal STRING
 *                          (@IsExactMoney): 0 .. 1_000_000_000, max 2 decimals
 *   - contribution_type -> VarChar(50)
 *   - currency          -> canonical supported ISO 4217 code
 *   - purpose           -> VarChar(255)
 *   - payment_method    -> VarChar(50)
 *   - description        -> text (capped at 2000 chars for sanity)
 */
describe('CreateContributionDto bounds', () => {
  const base = {
    contribution_type: 'financial',
    description: 'Annual giving',
  };

  // Mirrors app-setup.ts ValidationPipe options (whitelist + forbidNonWhitelisted).
  async function unknownKeyErrors(extra: Record<string, unknown>) {
    const dto = plainToInstance(CreateContributionDto, { ...base, ...extra });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    return errors.map((e) => e.property);
  }

  async function errorsFor(field: string, value: unknown) {
    const dto = plainToInstance(CreateContributionDto, {
      ...base,
      [field]: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  // FR-005 (BP-BLUEPRINT-0697-AC-001): a typed amount is never received money,
  // so the contribution DTO has no `amount` property. The global whitelist
  // pipe (app-setup.ts) refuses the key rather than storing it.
  describe('amount (refused: FR-005)', () => {
    it('refuses an amount key through the global whitelist pipe', async () => {
      expect(await unknownKeyErrors({ amount: '5000.00' })).toContain('amount');
    });

    it('refuses a JSON-number amount through the global whitelist pipe', async () => {
      expect(await unknownKeyErrors({ amount: 50000.5 })).toContain('amount');
    });

    it('has no amount metadata on the DTO class', async () => {
      const dto = plainToInstance(CreateContributionDto, { ...base });
      expect(Object.keys(dto)).not.toContain('amount');
    });
  });

  describe('currency', () => {
    it('rejects an unsupported three-letter code', async () => {
      expect(await errorsFor('currency', 'ZZZ')).not.toHaveLength(0);
    });

    it('normalizes a supported code to canonical uppercase', async () => {
      const dto = plainToInstance(CreateContributionDto, {
        ...base,
        currency: ' kes ',
      });
      expect(await validate(dto)).toHaveLength(0);
      expect(dto.currency).toBe('KES');
    });

    it('preserves an omitted optional currency', async () => {
      expect(await errorsFor('currency', undefined)).toHaveLength(0);
    });
  });
});

/**
 * Regression guard for the R74 input-validation finding: `graduation_year`
 * (and the ConvertToAlumniDto `graduationYear` alias) maps to an INTEGER column
 * and was declared with a bare @IsInt — an int4-overflow / corrupt-grouping
 * value rode straight through to Prisma (500). Bounds now mirror a sane
 * graduation window: 1950 .. 2100.
 */
describe('Alumni graduation-year bounds', () => {
  async function yearErrors(
    cls: new () => object,
    field: string,
    base: Record<string, unknown>,
    value: unknown,
  ) {
    const dto = plainToInstance(cls, { ...base, [field]: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  describe('CreateAlumniDto.graduation_year', () => {
    const base = { student_id: '00000000-0000-0000-0000-000000000000' };

    it('rejects a year below 1950', async () => {
      expect(
        await yearErrors(CreateAlumniDto, 'graduation_year', base, 1949),
      ).not.toHaveLength(0);
    });

    it('rejects a year above 2100', async () => {
      expect(
        await yearErrors(CreateAlumniDto, 'graduation_year', base, 2101),
      ).not.toHaveLength(0);
    });

    it('accepts an in-window year', async () => {
      expect(
        await yearErrors(CreateAlumniDto, 'graduation_year', base, 2024),
      ).toHaveLength(0);
    });
  });

  describe('UpdateAlumniDto.graduation_year (optional)', () => {
    it('rejects a year below 1950', async () => {
      expect(
        await yearErrors(UpdateAlumniDto, 'graduation_year', {}, 1949),
      ).not.toHaveLength(0);
    });

    it('rejects a year above 2100', async () => {
      expect(
        await yearErrors(UpdateAlumniDto, 'graduation_year', {}, 2101),
      ).not.toHaveLength(0);
    });

    it('accepts an omitted (optional) value', async () => {
      const dto = plainToInstance(UpdateAlumniDto, {});
      const errors = await validate(dto);
      expect(
        errors.filter((e) => e.property === 'graduation_year'),
      ).toHaveLength(0);
    });
  });

  describe('ConvertToAlumniDto.graduationYear', () => {
    it('rejects a year below 1950', async () => {
      expect(
        await yearErrors(ConvertToAlumniDto, 'graduationYear', {}, 1949),
      ).not.toHaveLength(0);
    });

    it('rejects a year above 2100', async () => {
      expect(
        await yearErrors(ConvertToAlumniDto, 'graduationYear', {}, 2101),
      ).not.toHaveLength(0);
    });

    it('accepts an in-window year', async () => {
      expect(
        await yearErrors(ConvertToAlumniDto, 'graduationYear', {}, 2024),
      ).toHaveLength(0);
    });
  });
});

/**
 * BPB-ALUMNI-PROFILE-CONSENT FR-002 / FR-008: staff alumni DTOs no longer carry
 * `current_email`, `current_phone` or `is_contactable`. Contact values live in
 * the alumnus-owned contact partition and consent is a versioned grant, so the
 * global whitelist pipe refuses those keys.
 */
describe('Alumni contact and consent keys are not staff input', () => {
  it.each<[string, new () => object, Record<string, unknown>]>([
    [
      'CreateAlumniDto',
      CreateAlumniDto,
      {
        student_id: '00000000-0000-0000-0000-000000000000',
        graduation_year: 2024,
      },
    ],
    ['UpdateAlumniDto', UpdateAlumniDto, {}],
  ])(
    'FR-008 %s refuses contact copies and the consent Boolean',
    async (_n, cls, base) => {
      for (const key of ['current_email', 'current_phone', 'is_contactable']) {
        const dto = plainToInstance(cls, { ...base, [key]: 'x' });
        const errors = await validate(dto, {
          whitelist: true,
          forbidNonWhitelisted: true,
        });
        expect(errors.map((e) => e.property)).toContain(key);
      }
    },
  );
});

describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  it('primitive BP-BLUEPRINT-0693-AC-001 bounds biography and achievement text and rejects hostile markup input', async () => {
    const base = { intent_id: 'i', expected_version: 0 };
    const bio = async (text: string) =>
      validate(
        plainToInstance(AlumniProfileConsentBiographyDto, { ...base, text }),
      );
    const ach = async (entries: string[]) =>
      validate(
        plainToInstance(AlumniProfileConsentAchievementsDto, {
          ...base,
          entries,
        }),
      );
    expect(await bio('Mentor and engineer')).toHaveLength(0);
    expect(await bio('x'.repeat(1001))).not.toHaveLength(0);
    expect(await bio('<script>alert(1)</script>')).not.toHaveLength(0);
    expect(await bio('see javascript:alert(1)')).not.toHaveLength(0);
    expect(await bio('abc\u202Edef')).not.toHaveLength(0);
    expect(await ach(['Prize'])).toHaveLength(0);
    expect(await ach(Array(21).fill('a'))).not.toHaveLength(0);
    expect(await ach(['a'.repeat(201)])).not.toHaveLength(0);
    expect(await ach(['<b>bold</b>'])).not.toHaveLength(0);
  });

  it('FR-009 the external link DTO accepts only approved destination classes', async () => {
    const errors = await validate(
      plainToInstance(AlumniProfileConsentExternalLinkDto, {
        intent_id: 'i',
        expected_version: 0,
        destination_class: 'WEBSITE',
        url: 'https://example.com',
      }),
    );
    expect(errors.map((e) => e.property)).toContain('destination_class');
  });
});

/**
 * Regression guard for the LOW input-validation finding: the persisted free-text
 * fields on CreateEmploymentDto (job_title, industry) and CreateEventDto
 * (description, location) were bare @IsString with no @MaxLength. Each maps to a
 * VarChar(255) column, so an oversized value would overflow at the DB layer
 * (Postgres 22001 / 500) instead of failing validation. Bounds now match the
 * columns: @MaxLength(255).
 */
describe('Alumni employment/event @MaxLength(255) bounds', () => {
  async function errorsFor(
    cls: new () => object,
    base: Record<string, unknown>,
    field: string,
    value: unknown,
  ) {
    const dto = plainToInstance(cls, { ...base, [field]: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  describe.each<[string, new () => object, Record<string, unknown>, string]>([
    [
      'CreateEmploymentDto',
      CreateEmploymentDto,
      { company_name: 'Safaricom PLC' },
      'job_title',
    ],
    [
      'CreateEmploymentDto',
      CreateEmploymentDto,
      { company_name: 'Safaricom PLC' },
      'industry',
    ],
    [
      'CreateEventDto',
      CreateEventDto,
      { event_name: 'Reunion', event_date: '2026-01-01' },
      'description',
    ],
    [
      'CreateEventDto',
      CreateEventDto,
      { event_name: 'Reunion', event_date: '2026-01-01' },
      'location',
    ],
  ])('%s.%s', (_name, cls, base, field) => {
    it('rejects an over-long string (>255 chars)', async () => {
      expect(
        await errorsFor(cls, base, field, 'x'.repeat(256)),
      ).not.toHaveLength(0);
    });

    it('accepts a string at the 255 limit', async () => {
      expect(await errorsFor(cls, base, field, 'x'.repeat(255))).toHaveLength(
        0,
      );
    });

    it('accepts an omitted (optional) value', async () => {
      const dto = plainToInstance(cls, { ...base });
      const errors = await validate(dto);
      expect(errors.filter((e) => e.property === field)).toHaveLength(0);
    });
  });
});

// Spec: features/feature-44-alumni-contribution-model.md (BP-BLUEPRINT-0696, 0699).
describe('graph-alumni-contribution-model D3 contract', () => {
  const uuid = '11111111-1111-4111-8111-111111111111';
  const offerBase = {
    family: 'in_kind',
    relationship_version_id: uuid,
    intent_id: 'intent-1',
    description: 'Ten laptops',
  };

  // Mirrors app-setup.ts ValidationPipe options (whitelist + forbidNonWhitelisted).
  async function offerErrors(body: Record<string, unknown>) {
    const dto = plainToInstance(CreateContributionOfferDto, body);
    return validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  }

  it('BP-BLUEPRINT-0696-AC-001 Ambiguous family or stale relationship is rejected', async () => {
    // Exactly one aggregate reference passes the request shape.
    expect(
      await offerErrors({ ...offerBase, in_kind_aggregate_id: uuid }),
    ).toHaveLength(0);
    // Two references are refused by the family rule, before any write.
    expect(
      validateFamilyReferences({
        finance: uuid,
        engagement: uuid,
      }),
    ).toEqual({ ok: false, code: 'contribution_family_invalid', status: 422 });
    // A finance family is never offered through this DTO.
    expect(
      (await offerErrors({ ...offerBase, family: 'finance' })).map(
        (e) => e.property,
      ),
    ).toContain('family');
    // A relationship version must be a UUID.
    expect(
      (await offerErrors({ ...offerBase, relationship_version_id: 'v1' })).map(
        (e) => e.property,
      ),
    ).toContain('relationship_version_id');
  });

  it('BP-BLUEPRINT-0699-AC-001 Tax treatment needs an approved valuation and tax authority', async () => {
    for (const key of ['tax_deductible', 'tax_receipt_issued', 'amount']) {
      const errors = await offerErrors({ ...offerBase, [key]: true });
      const refused = errors.some(
        (e) =>
          e.property === key &&
          e.constraints?.whitelistValidation !== undefined,
      );
      expect(refused).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Feature 45 Test Coverage Map, D3 contract anchor (BP-BLUEPRINT-0718).
// ---------------------------------------------------------------------------
import {
  AlumniMentorshipInventoryDto,
  AlumniMentorshipMeasureDto,
} from './alumni-mentorship-measures.dto';
import {
  measureCollectable,
  reportMeasure,
} from '../../common/graph-alumni-directory-mentorship-policy-helper';

describe('graph-alumni-directory-mentorship D3 contract', () => {
  const strict = { whitelist: true, forbidNonWhitelisted: true };
  const MEASURE = {
    intent_id: '33333333-3333-4333-8333-333333333333',
    relationship_id: '22222222-2222-4222-8222-222222222222',
    kind: 'MEETING',
    observed: true,
    occurred_at: '2026-11-01T10:00:00.000Z',
  };

  it('BP-BLUEPRINT-0718-AC-001 Mentorship measures are not collected without an approved inventory', async () => {
    // The wire contract carries one observation and no counter or free text.
    expect(
      await validate(
        plainToInstance(AlumniMentorshipMeasureDto, MEASURE),
        strict,
      ),
    ).toHaveLength(0);
    for (const extra of [
      { notes: 'we met' },
      { feedback_text: 'great' },
      { meeting_count: 4 },
      { success: true },
    ]) {
      const errors = await validate(
        plainToInstance(AlumniMentorshipMeasureDto, { ...MEASURE, ...extra }),
        strict,
      );
      expect(errors.map((e) => e.property)).toEqual(Object.keys(extra));
    }
    // nonresponse is explicit (observed=false) and never defaulted to success.
    const { observed: _o, ...noObserved } = MEASURE;
    expect(
      await validate(
        plainToInstance(AlumniMentorshipMeasureDto, noObserved),
        strict,
      ),
    ).not.toHaveLength(0);
    expect(
      await validate(
        plainToInstance(AlumniMentorshipMeasureDto, {
          ...MEASURE,
          kind: 'SUCCESS',
        }),
        strict,
      ),
    ).not.toHaveLength(0);

    // An inventory must state purpose, denominator, nonresponse and retention.
    const inventory = {
      intent_id: MEASURE.intent_id,
      purpose: 'Programme evaluation',
      measure_kinds: ['MEETING'],
      denominator_rule: 'Active relationships',
      nonresponse_rule: 'Missing stays missing',
      retention_rule: '24 months',
      effective_from: '2026-01-01T00:00:00.000Z',
    };
    expect(
      await validate(
        plainToInstance(AlumniMentorshipInventoryDto, inventory),
        strict,
      ),
    ).toHaveLength(0);
    for (const key of [
      'purpose',
      'denominator_rule',
      'nonresponse_rule',
      'retention_rule',
      'measure_kinds',
    ]) {
      const partial: Record<string, unknown> = { ...inventory };
      delete partial[key];
      const errors = await validate(
        plainToInstance(AlumniMentorshipInventoryDto, partial),
        strict,
      );
      expect(errors.map((e) => e.property)).toContain(key);
    }

    // Without an approved inventory nothing is collectable and the report
    // says NOT_COLLECTED rather than an inferred success.
    const at = new Date('2026-11-10T00:00:00Z');
    expect(measureCollectable(null, 'MEETING', at)).toBe(false);
    expect(reportMeasure('MEETING', null, 5, 5, at)).toEqual({
      kind: 'MEETING',
      status: 'NOT_COLLECTED',
    });
    const approved = {
      measureKinds: ['MEETING'] as const,
      approvedAt: new Date('2026-01-01T00:00:00Z'),
      effectiveFrom: new Date('2026-01-01T00:00:00Z'),
      effectiveTo: null,
      killSwitch: false,
    };
    expect(reportMeasure('MEETING', approved, 3, 8, at)).toMatchObject({
      observed: 3,
      denominator: 8,
      missing: 5,
    });
    expect(
      measureCollectable({ ...approved, killSwitch: true }, 'MEETING', at),
    ).toBe(false);
  });
});
