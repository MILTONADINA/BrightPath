import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AssessLibraryFineDto,
  CommitLibraryLoanDto,
  CreateBookDto,
  DecideLibraryFineAppealDto,
  FileLibraryFineAppealDto,
  ListLibraryTitlesQueryDto,
  RecordLibraryLossDto,
  UpdateBookDto,
} from './library.dto';
import { ReviseLibraryTitleDto } from './library-title.dto';
import { ChangeLibraryLicenceDto } from './library-copy.dto';

/**
 * Regression guard for the "Unbounded money DTOs" audit finding (MED): the book
 * purchase_price field used a bare @IsNumber() while persisting to a Decimal
 * column (books.purchase_price — db.Decimal(10,2)). It stays @IsOptional() but
 * must be bounded (0 .. 10M, max 2 decimals) when present, matching the finance
 * module's policy.
 *
 * The transport type is an EXACT DECIMAL STRING (@IsExactMoney), not a number:
 * a JSON number is parsed through IEEE-754 before any validator sees it, so a
 * float can never be a faithful carrier for a Decimal(10,2) column. These cases
 * therefore feed strings, and a raw JSON number is now an explicit rejection.
 */
describe('library book DTO money bounds (purchase_price)', () => {
  const createBase = {
    organization_id: '11111111-2222-4333-8444-555555555555',
    title: 'Introduction to Algorithms',
    category: 'textbook',
  };

  async function createErrorsFor(value: unknown) {
    const dto = plainToInstance(CreateBookDto, {
      ...createBase,
      purchase_price: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'purchase_price');
  }

  async function updateErrorsFor(value: unknown) {
    const dto = plainToInstance(UpdateBookDto, { purchase_price: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'purchase_price');
  }

  describe.each([
    ['CreateBookDto', createErrorsFor],
    ['UpdateBookDto', updateErrorsFor],
  ] as const)('%s.purchase_price', (_name, errorsFor) => {
    it('rejects a negative value', async () => {
      expect(await errorsFor('-1')).not.toHaveLength(0);
    });

    it('rejects a value over the 10M cap', async () => {
      expect(await errorsFor('10000001')).not.toHaveLength(0);
    });

    it('rejects a value with more than 2 decimal places', async () => {
      expect(await errorsFor('50.123')).not.toHaveLength(0);
    });

    it('rejects a JSON number (money must not round through IEEE-754)', async () => {
      expect(await errorsFor(49.99)).not.toHaveLength(0);
    });

    it('accepts a normal in-bounds value', async () => {
      expect(await errorsFor('49.99')).toHaveLength(0);
    });

    it('accepts an omitted value (optional)', async () => {
      expect(await errorsFor(undefined)).toHaveLength(0);
    });
  });
});

/**
 * R39-03 regression: CreateBookDto/UpdateBookDto cover_image_url + notes were
 * @IsOptional()@IsString() with no @MaxLength (the columns are bare String?
 * TEXT) while every sibling field carried a bound; WaiveFineDto.reason was
 * @IsString()@IsNotEmpty() with no @MaxLength (waived_reason was bare String?
 * TEXT and written verbatim). An authenticated librarian/admin could persist
 * multi-MB strings (storage-bloat DoS). The legacy waive/pay DTOs are gone
 * (feature 23: fines settle only through the finance ledger); the same bound
 * now guards every free-text field of the circulation, loss and appeal DTOs.
 */
describe('library book DTO free-text bounds (cover_image_url / notes) (R39-03)', () => {
  const createBase = {
    organization_id: '11111111-2222-4333-8444-555555555555',
    title: 'Introduction to Algorithms',
    category: 'textbook',
  };

  async function createErrorsFor(
    overrides: Record<string, unknown>,
    prop: string,
  ) {
    const dto = plainToInstance(CreateBookDto, { ...createBase, ...overrides });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === prop);
  }

  async function updateErrorsFor(
    overrides: Record<string, unknown>,
    prop: string,
  ) {
    const dto = plainToInstance(UpdateBookDto, overrides);
    const errors = await validate(dto);
    return errors.filter((e) => e.property === prop);
  }

  describe.each([
    ['CreateBookDto', createErrorsFor],
    ['UpdateBookDto', updateErrorsFor],
  ] as const)('%s', (_name, errorsFor) => {
    it('rejects an over-length cover_image_url (>2048)', async () => {
      const url = `https://cdn.example.com/${'a'.repeat(2048)}`;
      expect(
        await errorsFor({ cover_image_url: url }, 'cover_image_url'),
      ).not.toHaveLength(0);
    });

    it('rejects a non-URL cover_image_url', async () => {
      expect(
        await errorsFor({ cover_image_url: 'not a url' }, 'cover_image_url'),
      ).not.toHaveLength(0);
    });

    it('accepts a normal cover_image_url', async () => {
      expect(
        await errorsFor(
          { cover_image_url: 'https://cdn.example.com/cover.png' },
          'cover_image_url',
        ),
      ).toHaveLength(0);
    });

    it('rejects over-length notes (>2000)', async () => {
      expect(
        await errorsFor({ notes: 'n'.repeat(2001) }, 'notes'),
      ).not.toHaveLength(0);
    });

    it('accepts at-cap notes (2000)', async () => {
      expect(
        await errorsFor({ notes: 'n'.repeat(2000) }, 'notes'),
      ).toHaveLength(0);
    });
  });
});

describe('library circulation DTO free-text bounds (R39-03 successor)', () => {
  const INTENT = '11111111-2222-4333-8444-555555555555';
  const SOURCE = '99999999-2222-4333-8444-555555555555';

  async function errorsFor<T extends object>(
    cls: new () => T,
    payload: Record<string, unknown>,
    prop: string,
  ) {
    const dto = plainToInstance(cls, { intent_id: INTENT, ...payload });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === prop);
  }

  describe.each([
    ['FileLibraryFineAppealDto', FileLibraryFineAppealDto, {}],
    [
      'DecideLibraryFineAppealDto',
      DecideLibraryFineAppealDto,
      { decision: 'UPHOLD' },
    ],
  ] as const)('%s.reasoning', (_name, cls, base) => {
    it('rejects an empty reasoning', async () => {
      expect(
        await errorsFor(cls, { ...base, reasoning: '' }, 'reasoning'),
      ).not.toHaveLength(0);
    });

    it('rejects an over-length reasoning (>2000)', async () => {
      expect(
        await errorsFor(
          cls,
          { ...base, reasoning: 'r'.repeat(2001) },
          'reasoning',
        ),
      ).not.toHaveLength(0);
    });

    it('accepts an at-cap reasoning (2000)', async () => {
      expect(
        await errorsFor(
          cls,
          { ...base, reasoning: 'r'.repeat(2000) },
          'reasoning',
        ),
      ).toHaveLength(0);
    });
  });

  it('rejects a loss note that is empty or over 2000 characters', async () => {
    const base = { copy_id: SOURCE, kind: 'LOST' };
    expect(
      await errorsFor(RecordLibraryLossDto, { ...base, notes: '' }, 'notes'),
    ).not.toHaveLength(0);
    expect(
      await errorsFor(
        RecordLibraryLossDto,
        { ...base, notes: 'n'.repeat(2001) },
        'notes',
      ),
    ).not.toHaveLength(0);
    expect(
      await errorsFor(
        RecordLibraryLossDto,
        { ...base, notes: 'n'.repeat(2000) },
        'notes',
      ),
    ).toHaveLength(0);
  });

  it('requires a UUID intent_id on every effectful circulation DTO', async () => {
    const dto = plainToInstance(CommitLibraryLoanDto, {
      copy_id: SOURCE,
      borrower_type: 'student',
      borrower_id: SOURCE,
      due_date: '2026-10-30',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'intent_id')).toBe(true);
  });
});

describe('AssessLibraryFineDto exact money bounds (feature 23 FR-009)', () => {
  const INTENT = '11111111-2222-4333-8444-555555555555';
  const base = {
    intent_id: INTENT,
    source_kind: 'LOAN',
    source_id: '99999999-2222-4333-8444-555555555555',
    currency: 'KES',
    policy_version: 'policy-2026-v1',
  };

  async function errorsFor(overrides: Record<string, unknown>, prop: string) {
    const dto = plainToInstance(AssessLibraryFineDto, {
      ...base,
      ...overrides,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === prop);
  }

  it('accepts an exact positive integer count of minor units', async () => {
    expect(
      await errorsFor({ amount_minor: 2500 }, 'amount_minor'),
    ).toHaveLength(0);
  });

  it.each([
    ['a float', 12.5],
    ['zero', 0],
    ['a negative value', -1],
    ['a decimal string', '25.00'],
    ['a value over the 2,000,000,000 cap', 2_000_000_001],
  ])('rejects %s', async (_label, value) => {
    expect(
      await errorsFor({ amount_minor: value }, 'amount_minor'),
    ).not.toHaveLength(0);
  });

  it('rejects an unsupported currency code and an empty policy version', async () => {
    expect(
      await errorsFor({ amount_minor: 100, currency: 'ZZZ' }, 'currency'),
    ).not.toHaveLength(0);
    expect(
      await errorsFor({ amount_minor: 100, currency: 12 }, 'currency'),
    ).not.toHaveLength(0);
    expect(
      await errorsFor(
        { amount_minor: 100, policy_version: '' },
        'policy_version',
      ),
    ).not.toHaveLength(0);
  });

  it('canonicalises a lower-case currency code instead of rejecting it', async () => {
    const dto = plainToInstance(AssessLibraryFineDto, {
      ...base,
      amount_minor: 100,
      currency: 'kes',
    });
    expect(dto.currency).toBe('KES');
    expect(await validate(dto)).toHaveLength(0);
  });

  it('bounds the optional free-text reason at 1000 characters', async () => {
    expect(
      await errorsFor(
        { amount_minor: 100, reason: 'r'.repeat(1001) },
        'reason',
      ),
    ).not.toHaveLength(0);
    expect(
      await errorsFor(
        { amount_minor: 100, reason: 'r'.repeat(1000) },
        'reason',
      ),
    ).toHaveLength(0);
  });
});

/**
 * Input-validation gap: CreateBookDto/UpdateBookDto.publication_year used a bare
 * @IsInt() with no @Min/@Max, so an arbitrary 32-bit (or larger) integer was
 * admitted for a year column. Bound it to a sane 1000..2100 window on both DTOs.
 */
describe('library book DTO publication_year bounds', () => {
  const createBase = {
    organization_id: '11111111-2222-4333-8444-555555555555',
    title: 'Introduction to Algorithms',
    category: 'textbook',
  };

  async function createErrorsFor(value: unknown) {
    const dto = plainToInstance(CreateBookDto, {
      ...createBase,
      publication_year: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'publication_year');
  }

  async function updateErrorsFor(value: unknown) {
    const dto = plainToInstance(UpdateBookDto, { publication_year: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'publication_year');
  }

  describe.each([
    ['CreateBookDto', createErrorsFor],
    ['UpdateBookDto', updateErrorsFor],
  ] as const)('%s.publication_year', (_name, errorsFor) => {
    it('rejects a value below the 1000 floor', async () => {
      expect(await errorsFor(999)).not.toHaveLength(0);
    });

    it('rejects a value above the 2100 cap', async () => {
      expect(await errorsFor(2101)).not.toHaveLength(0);
    });

    it('accepts a normal in-bounds year', async () => {
      expect(await errorsFor(2022)).toHaveLength(0);
    });

    it('accepts an omitted value (optional)', async () => {
      expect(await errorsFor(undefined)).toHaveLength(0);
    });
  });
});

/**
 * organization_id is server-derived from the caller's tenant (the portal never
 * sends it), so an omitted value must validate cleanly — but a present value is
 * still validated as a UUID.
 */
describe('library book DTO organization_id (server-injected)', () => {
  it('passes when organization_id is omitted', async () => {
    const dto = plainToInstance(CreateBookDto, {
      title: 'Introduction to Algorithms',
      category: 'textbook',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'organization_id')).toHaveLength(
      0,
    );
  });

  it('rejects a non-UUID organization_id when present', async () => {
    const dto = plainToInstance(CreateBookDto, {
      title: 'Introduction to Algorithms',
      category: 'textbook',
      organization_id: 'not-a-uuid',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'organization_id')).toBe(true);
  });
});

describe('ListLibraryTitlesQueryDto page size', () => {
  const errorsFor = async (limit: unknown) => {
    const dto = plainToInstance(ListLibraryTitlesQueryDto, { limit });
    return {
      dto,
      errors: (await validate(dto)).filter((e) => e.property === 'limit'),
    };
  };

  it('coerces a query-string page size and bounds it to 1..100', async () => {
    const ok = await errorsFor('20');
    expect(ok.dto.limit).toBe(20);
    expect(ok.errors).toHaveLength(0);
    for (const bad of ['0', '101', '2.5', 'many']) {
      expect((await errorsFor(bad)).errors).not.toHaveLength(0);
    }
  });
});

describe('CommitLibraryLoanDto.due_on is a real calendar day', () => {
  const base = {
    intent_id: '11111111-2222-4333-8444-555555555555',
    copy_id: '11111111-2222-4333-8444-555555555556',
    borrower_type: 'student',
    borrower_id: '11111111-2222-4333-8444-555555555557',
  };
  const errorsFor = async (due_on: string) =>
    (
      await validate(plainToInstance(CommitLibraryLoanDto, { ...base, due_on }))
    ).map((e) => e.property);

  it('accepts a real day, including 29 February of a leap year', async () => {
    expect(await errorsFor('2026-04-15')).not.toContain('due_on');
    expect(await errorsFor('2028-02-29')).not.toContain('due_on');
  });

  it.each(['2026-13-45', '2026-02-30', '2027-02-29', '2026-00-10'])(
    'rejects the shape-valid but impossible day %s',
    async (day) => {
      expect(await errorsFor(day)).toContain('due_on');
    },
  );
});

describe('UpdateBookDto required-when-present strings', () => {
  it.each(['title', 'category'])('rejects an empty %s', async (field) => {
    const dto = plainToInstance(UpdateBookDto, { [field]: '' });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain(field);
  });

  it.each(['title', 'category'])('rejects a null %s', async (field) => {
    const dto = plainToInstance(UpdateBookDto, { [field]: null });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain(field);
  });

  it('still accepts an update that omits both', async () => {
    const dto = plainToInstance(UpdateBookDto, { author: 'A. Author' });
    expect(await validate(dto)).toHaveLength(0);
  });
});

describe('revise/change DTOs reject null for non-null columns', () => {
  const base = {
    intent_id: '11111111-2222-4333-8444-555555555555',
    expected_version: 1,
  };

  it.each(['title', 'category'])(
    'title revision rejects null %s',
    async (f) => {
      const dto = plainToInstance(ReviseLibraryTitleDto, {
        ...base,
        [f]: null,
      });
      expect((await validate(dto)).map((e) => e.property)).toContain(f);
    },
  );

  it('licence change rejects a null entitlement_ref', async () => {
    const dto = plainToInstance(ChangeLibraryLicenceDto, {
      ...base,
      entitlement_ref: null,
    });
    expect((await validate(dto)).map((e) => e.property)).toContain(
      'entitlement_ref',
    );
  });
});
