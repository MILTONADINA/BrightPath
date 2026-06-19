import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProgramDto, UpdateProgramDto } from './academic.dto';

/**
 * Input-validation gap: UpdateProgramDto.duration_years / .credit_hours_required
 * dropped the bounds that CreateProgramDto enforces. duration_years persists to a
 * Decimal(3,1) column, so an unbounded @IsNumber() admitted overflow / negative /
 * >1-decimal values; credit_hours_required (@IsInt) admitted negative / huge ints.
 * The update DTO must mirror the create bounds (duration 0..99.9, 1 decimal;
 * credit hours 0..1000) while staying optional.
 */
const createBase = {
  program_code: 'BSC-CS',
  program_name: 'BSc Computer Science',
  program_type: 'undergraduate',
};

describe('academic program DTO duration_years bounds', () => {
  async function createErrorsFor(value: unknown) {
    const dto = plainToInstance(CreateProgramDto, {
      ...createBase,
      duration_years: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'duration_years');
  }

  async function updateErrorsFor(value: unknown) {
    const dto = plainToInstance(UpdateProgramDto, { duration_years: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'duration_years');
  }

  describe.each([
    ['CreateProgramDto', createErrorsFor],
    ['UpdateProgramDto', updateErrorsFor],
  ] as const)('%s.duration_years', (_name, errorsFor) => {
    it('rejects a negative value', async () => {
      expect(await errorsFor(-1)).not.toHaveLength(0);
    });

    it('rejects a value over the 99.9 cap (Decimal(3,1) overflow)', async () => {
      expect(await errorsFor(100)).not.toHaveLength(0);
    });

    it('rejects a value with more than 1 decimal place', async () => {
      expect(await errorsFor(4.25)).not.toHaveLength(0);
    });

    it('accepts a normal in-bounds value', async () => {
      expect(await errorsFor(4.0)).toHaveLength(0);
    });
  });

  it('accepts an omitted value on the update DTO (optional)', async () => {
    expect(await updateErrorsFor(undefined)).toHaveLength(0);
  });
});

describe('academic program DTO credit_hours_required bounds', () => {
  async function createErrorsFor(value: unknown) {
    const dto = plainToInstance(CreateProgramDto, {
      ...createBase,
      duration_years: 4.0,
      credit_hours_required: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'credit_hours_required');
  }

  async function updateErrorsFor(value: unknown) {
    const dto = plainToInstance(UpdateProgramDto, {
      credit_hours_required: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'credit_hours_required');
  }

  describe.each([
    ['CreateProgramDto', createErrorsFor],
    ['UpdateProgramDto', updateErrorsFor],
  ] as const)('%s.credit_hours_required', (_name, errorsFor) => {
    it('rejects a negative value', async () => {
      expect(await errorsFor(-1)).not.toHaveLength(0);
    });

    it('rejects a value over the 1000 cap', async () => {
      expect(await errorsFor(1001)).not.toHaveLength(0);
    });

    it('rejects a fractional value', async () => {
      expect(await errorsFor(120.5)).not.toHaveLength(0);
    });

    it('accepts a normal in-bounds value', async () => {
      expect(await errorsFor(120)).toHaveLength(0);
    });

    it('accepts an omitted value (optional)', async () => {
      expect(await errorsFor(undefined)).toHaveLength(0);
    });
  });
});
