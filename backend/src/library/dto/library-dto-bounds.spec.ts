import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBookDto, UpdateBookDto, WaiveFineDto } from './library.dto';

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
 * @IsString()@IsNotEmpty() with no @MaxLength (waived_reason is bare String?
 * TEXT and written verbatim by library-circulation.service). An authenticated
 * librarian/admin could persist multi-MB strings (storage-bloat DoS).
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

describe('WaiveFineDto.reason bounds (R39-03)', () => {
  async function errorsFor(value: unknown) {
    const dto = plainToInstance(WaiveFineDto, { reason: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'reason');
  }

  it('rejects an empty reason', async () => {
    expect(await errorsFor('')).not.toHaveLength(0);
  });

  it('rejects an over-length reason (>1000)', async () => {
    expect(await errorsFor('r'.repeat(1001))).not.toHaveLength(0);
  });

  it('accepts an at-cap reason (1000)', async () => {
    expect(await errorsFor('r'.repeat(1000))).toHaveLength(0);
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
