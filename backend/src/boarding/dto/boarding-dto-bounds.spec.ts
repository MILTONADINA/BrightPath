import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateMessBillDto,
  UpdateMessBillDto,
  CreateRoomDto,
  UpdateRoomDto,
  AllocateBedDto,
} from './boarding.dto';

/**
 * Regression guard for the "Unbounded money DTOs" audit finding (MED): the mess
 * bill money fields used a bare @IsNumber() while persisting to Decimal columns
 * (mess_bills.total_amount / .amount_paid — db.Decimal(10,2)). Without bounds a
 * caller could submit a negative, absurdly large, or >2-decimal value. Every
 * money amount must be bounded (0 .. 10M, max 2 decimals), matching the finance
 * module's policy.
 *
 * INV-MONEY-002 (R122): those bounds are now expressed with @IsExactMoney, so
 * the transport value is an EXACT decimal STRING — a JSON number for a
 * Decimal-backed column is exactly the shape the clause falsifies, and is
 * rejected before it can be rounded through IEEE-754. The accept-cases below
 * therefore submit strings; the number cases assert the rejection.
 */
describe('boarding mess-bill DTO money bounds', () => {
  const createBase = {
    hostel_allocation_id: '11111111-2222-4333-8444-555555555555',
    billing_period_start: '2026-01-01',
    billing_period_end: '2026-03-31',
  };

  async function createErrorsFor(
    field: 'total_amount' | 'amount_paid',
    value: unknown,
  ) {
    const dto = plainToInstance(CreateMessBillDto, {
      ...createBase,
      total_amount: '15000.00',
      [field]: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  async function updateErrorsFor(
    field: 'total_amount' | 'amount_paid',
    value: unknown,
  ) {
    const dto = plainToInstance(UpdateMessBillDto, { [field]: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === field);
  }

  describe.each<'total_amount' | 'amount_paid'>([
    'total_amount',
    'amount_paid',
  ])('CreateMessBillDto.%s', (field) => {
    it('rejects a negative value', async () => {
      expect(await createErrorsFor(field, '-1')).not.toHaveLength(0);
    });

    it('rejects a value over the 10M cap', async () => {
      expect(await createErrorsFor(field, '10000001')).not.toHaveLength(0);
    });

    it('rejects a value with more than 2 decimal places', async () => {
      expect(await createErrorsFor(field, '100.123')).not.toHaveLength(0);
    });

    // INV-MONEY-002: a JSON number for a Decimal column is the falsified shape.
    it('rejects a JSON number (money crosses as an exact decimal string)', async () => {
      expect(await createErrorsFor(field, 15000.5)).not.toHaveLength(0);
    });

    it('accepts a normal in-bounds value', async () => {
      expect(await createErrorsFor(field, '15000.50')).toHaveLength(0);
    });

    it('accepts zero', async () => {
      expect(await createErrorsFor(field, '0')).toHaveLength(0);
    });
  });

  describe.each<'total_amount' | 'amount_paid'>([
    'total_amount',
    'amount_paid',
  ])('UpdateMessBillDto.%s', (field) => {
    it('rejects a negative value', async () => {
      expect(await updateErrorsFor(field, '-1')).not.toHaveLength(0);
    });

    it('rejects a value over the 10M cap', async () => {
      expect(await updateErrorsFor(field, '10000001')).not.toHaveLength(0);
    });

    it('rejects a value with more than 2 decimal places', async () => {
      expect(await updateErrorsFor(field, '100.123')).not.toHaveLength(0);
    });

    // INV-MONEY-002: a JSON number for a Decimal column is the falsified shape.
    it('rejects a JSON number (money crosses as an exact decimal string)', async () => {
      expect(await updateErrorsFor(field, 15000.5)).not.toHaveLength(0);
    });

    it('accepts a normal in-bounds value', async () => {
      expect(await updateErrorsFor(field, '15000.50')).toHaveLength(0);
    });
  });

  it.each([CreateMessBillDto, UpdateMessBillDto])(
    '%p rejects caller-authored payment_status',
    async (Dto) => {
      const dto = plainToInstance(Dto, {
        ...(Dto === CreateMessBillDto
          ? { ...createBase, total_amount: '431.00' }
          : {}),
        payment_status: 'paid',
      });
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.some((error) => error.property === 'payment_status')).toBe(
        true,
      );
    },
  );
});

/**
 * Input-validation gap: CreateRoomDto/UpdateRoomDto.floor_number used a bare
 * @IsInt() with no @Min/@Max — a caller could submit a 32-bit-overflow or
 * negative floor. Bound it to a sane -5..200 window on both DTOs.
 */
describe('boarding room DTO floor_number bounds', () => {
  const createBase = {
    dormitory_id: '11111111-2222-4333-8444-555555555555',
    room_number: 'A101',
    capacity: 4,
  };

  async function createErrorsFor(value: unknown) {
    const dto = plainToInstance(CreateRoomDto, {
      ...createBase,
      floor_number: value,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'floor_number');
  }

  async function updateErrorsFor(value: unknown) {
    const dto = plainToInstance(UpdateRoomDto, { floor_number: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'floor_number');
  }

  describe.each([
    ['CreateRoomDto', createErrorsFor],
    ['UpdateRoomDto', updateErrorsFor],
  ] as const)('%s.floor_number', (_name, errorsFor) => {
    it('rejects a value below the -5 floor', async () => {
      expect(await errorsFor(-6)).not.toHaveLength(0);
    });

    it('rejects a value above the 200 cap', async () => {
      expect(await errorsFor(201)).not.toHaveLength(0);
    });

    it('accepts a normal in-bounds floor', async () => {
      expect(await errorsFor(3)).toHaveLength(0);
    });

    it('accepts an omitted value (optional)', async () => {
      expect(await errorsFor(undefined)).toHaveLength(0);
    });
  });
});

/**
 * Input-validation gap: AllocateBedDto.bedNumber used a bare @IsString +
 * @IsNotEmpty with no @MaxLength while persisting to bed_number db.VarChar(50)
 * (bed_allocations / hostel_allocations). An over-long value slipped past the
 * ValidationPipe and 500'd at Prisma with a value-too-long error. Cap it at 50
 * to match the column and reject at the 400 boundary.
 */
describe('boarding AllocateBedDto.bedNumber length bound', () => {
  const base = {
    studentId: '11111111-2222-4333-8444-555555555555',
    roomId: '22222222-3333-4444-8555-666666666666',
    startDate: '2026-01-15',
  };

  async function errorsFor(value: unknown) {
    const dto = plainToInstance(AllocateBedDto, { ...base, bedNumber: value });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === 'bedNumber');
  }

  it('rejects a value longer than the 50-char VarChar column', async () => {
    expect(await errorsFor('B'.repeat(51))).not.toHaveLength(0);
  });

  it('accepts a value at the 50-char boundary', async () => {
    expect(await errorsFor('B'.repeat(50))).toHaveLength(0);
  });

  it('accepts a normal bed label', async () => {
    expect(await errorsFor('B2')).toHaveLength(0);
  });

  it('still rejects an empty value', async () => {
    expect(await errorsFor('')).not.toHaveLength(0);
  });
});
