import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ClassConstructor, plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateFeePolicyDto,
  FeePolicyListQueryDto,
  UpdateFeePolicyDto,
} from './fee-policy.dto';

const ACADEMIC_YEAR_ID = '22222222-2222-4222-8222-222222222222';

const errorsFor = async <T extends object>(
  cls: ClassConstructor<T>,
  body: object,
) => validate(plainToInstance(cls, body));

describe('fee policy DTO validation', () => {
  it('accepts a create body with a real name', async () => {
    const errors = await errorsFor(CreateFeePolicyDto, {
      name: 'Term 1',
      academic_year_id: ACADEMIC_YEAR_ID,
    });
    expect(errors).toEqual([]);
  });

  it('rejects a whitespace-only name on create (the database would refuse it as a 500)', async () => {
    const errors = await errorsFor(CreateFeePolicyDto, {
      name: '   ',
      academic_year_id: ACADEMIC_YEAR_ID,
    });
    expect(errors.map((error) => error.property)).toContain('name');
  });

  it('rejects a whitespace-only name on update', async () => {
    const errors = await errorsFor(UpdateFeePolicyDto, {
      name: '\t',
      expected_revision: 1,
    });
    expect(errors.map((error) => error.property)).toContain('name');
  });

  it('rejects a currency that is not three uppercase letters', async () => {
    const errors = await errorsFor(UpdateFeePolicyDto, {
      currency: 'kes',
      expected_revision: 1,
    });
    expect(errors.map((error) => error.property)).toContain('currency');
  });

  it('requires expected_revision on update (optimistic concurrency)', async () => {
    const errors = await errorsFor(UpdateFeePolicyDto, { name: 'Term 2' });
    expect(errors.map((error) => error.property)).toContain(
      'expected_revision',
    );
  });
});

/** Same global options as backend/src/app-setup.ts, so a rejection here is the real 400. */
const appPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

describe('fee policy DTO null handling (NOT NULL columns answer 400, never 500)', () => {
  const NOT_NULL_FIELDS = [
    'name',
    'cohort_all_grades',
    'discount_precedence',
    'fee_structure_ids',
  ] as const;

  it.each(NOT_NULL_FIELDS)(
    'rejects explicit null for %s on update with 400',
    async (field) => {
      await expect(
        appPipe.transform(
          { expected_revision: 1, [field]: null },
          { type: 'body', metatype: UpdateFeePolicyDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it.each(NOT_NULL_FIELDS.filter((field) => field !== 'name'))(
    'rejects explicit null for %s on create with 400',
    async (field) => {
      await expect(
        appPipe.transform(
          { name: 'Term 1', academic_year_id: ACADEMIC_YEAR_ID, [field]: null },
          { type: 'body', metatype: CreateFeePolicyDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('still accepts an update that omits every optional field', async () => {
    await expect(
      appPipe.transform(
        { expected_revision: 1 },
        { type: 'body', metatype: UpdateFeePolicyDto },
      ),
    ).resolves.toBeInstanceOf(UpdateFeePolicyDto);
  });

  it('still accepts real values for the NOT NULL fields on update', async () => {
    await expect(
      appPipe.transform(
        {
          expected_revision: 1,
          name: 'Term 2',
          cohort_all_grades: false,
          discount_precedence: ['sibling'],
          fee_structure_ids: [],
        },
        { type: 'body', metatype: UpdateFeePolicyDto },
      ),
    ).resolves.toBeInstanceOf(UpdateFeePolicyDto);
  });

  it('still lets a draft clear its nullable fields', async () => {
    await expect(
      appPipe.transform(
        {
          expected_revision: 2,
          cohort_grade_level_id: null,
          currency: null,
          due_rule: null,
          due_offset: null,
        },
        { type: 'body', metatype: UpdateFeePolicyDto },
      ),
    ).resolves.toBeInstanceOf(UpdateFeePolicyDto);
  });
});

describe('fee policy list query validation', () => {
  it('accepts a page of exactly 100 items', async () => {
    const errors = await errorsFor(FeePolicyListQueryDto, { limit: 100 });
    expect(errors).toEqual([]);
  });

  it('rejects a page above 100 items at the DTO layer, before the service clamp', async () => {
    const errors = await errorsFor(FeePolicyListQueryDto, { limit: 500 });
    expect(errors.map((error) => error.property)).toContain('limit');
  });

  it('rejects a page size below 1', async () => {
    const errors = await errorsFor(FeePolicyListQueryDto, { limit: 0 });
    expect(errors.map((error) => error.property)).toContain('limit');
  });
});
