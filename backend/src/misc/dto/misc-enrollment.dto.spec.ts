import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  BatchOperationsQueryDto,
  CreateBatchOperationDto,
  ExitEnrollmentDto,
  MiscCreateEnrollmentDto,
  RepeatEnrollmentDto,
  TransferEnrollmentDto,
} from './misc-enrollment.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('TransferEnrollmentDto', () => {
  it('passes with the required fields and an optional date', async () => {
    const dto = plainToInstance(TransferEnrollmentDto, {
      student_id: UUID,
      from_class_id: UUID,
      to_class_id: UUID,
      exit_reason: 'moved',
      transfer_date: '2026-04-10',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-uuid student and a too-long reason', async () => {
    const dto = plainToInstance(TransferEnrollmentDto, {
      student_id: 'x',
      from_class_id: UUID,
      to_class_id: UUID,
      exit_reason: 'r'.repeat(501),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'student_id')).toBeDefined();
    expect(errors.find((e) => e.property === 'exit_reason')).toBeDefined();
  });

  it('rejects an invalid transfer_date', async () => {
    const dto = plainToInstance(TransferEnrollmentDto, {
      student_id: UUID,
      from_class_id: UUID,
      to_class_id: UUID,
      exit_reason: 'moved',
      transfer_date: 'nope',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'transfer_date')).toBeDefined();
  });
});

describe('RepeatEnrollmentDto', () => {
  it('passes with valid fields', async () => {
    const dto = plainToInstance(RepeatEnrollmentDto, {
      student_id: UUID,
      class_id: UUID,
      exit_reason: 'repeat',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('fails without a class id', async () => {
    const dto = plainToInstance(RepeatEnrollmentDto, {
      student_id: UUID,
      exit_reason: 'repeat',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'class_id')).toBeDefined();
  });
});

describe('ExitEnrollmentDto', () => {
  it('passes with an optional exit_date', async () => {
    const dto = plainToInstance(ExitEnrollmentDto, {
      student_id: UUID,
      class_id: UUID,
      exit_reason: 'grad',
      exit_date: '2026-11-30',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid exit_date', async () => {
    const dto = plainToInstance(ExitEnrollmentDto, {
      student_id: UUID,
      class_id: UUID,
      exit_reason: 'grad',
      exit_date: 'bad',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'exit_date')).toBeDefined();
  });
});

describe('CreateBatchOperationDto', () => {
  it('passes with a known type and an array of records', async () => {
    const dto = plainToInstance(CreateBatchOperationDto, {
      type: 'enrollment',
      records: [{ a: 1 }],
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an unknown type and non-array records', async () => {
    const dto = plainToInstance(CreateBatchOperationDto, {
      type: 'archive',
      records: 'oops',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'type')).toBeDefined();
    expect(errors.find((e) => e.property === 'records')).toBeDefined();
  });

  it('accepts an at-cap records array (1000 elements)', async () => {
    const dto = plainToInstance(CreateBatchOperationDto, {
      type: 'enrollment',
      records: Array.from({ length: 1000 }, (_, i) => ({ i })),
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a records array over the 1000-element cap', async () => {
    const dto = plainToInstance(CreateBatchOperationDto, {
      type: 'enrollment',
      records: Array.from({ length: 1001 }, (_, i) => ({ i })),
    });
    const errors = await validate(dto);
    const recordsError = errors.find((e) => e.property === 'records');
    expect(recordsError).toBeDefined();
    expect(recordsError?.constraints).toHaveProperty('arrayMaxSize');
  });
});

describe('BatchOperationsQueryDto', () => {
  it('accepts an empty query', async () => {
    const dto = plainToInstance(BatchOperationsQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts a known type and string status', async () => {
    const dto = plainToInstance(BatchOperationsQueryDto, {
      type: 'transfer',
      status: 'pending',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid type', async () => {
    const dto = plainToInstance(BatchOperationsQueryDto, { type: 'nope' });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'type')).toBeDefined();
  });
});

describe('MiscCreateEnrollmentDto', () => {
  it('passes with required ids and optional fields', async () => {
    const dto = plainToInstance(MiscCreateEnrollmentDto, {
      student_id: UUID,
      class_id: UUID,
      enrolled_at: '2026-01-15T00:00:00Z',
      metadata: { source: 'csv' },
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid enrolled_at and non-object metadata', async () => {
    const dto = plainToInstance(MiscCreateEnrollmentDto, {
      student_id: UUID,
      class_id: UUID,
      enrolled_at: 'bad',
      metadata: 'oops',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'enrolled_at')).toBeDefined();
    expect(errors.find((e) => e.property === 'metadata')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new MiscCreateEnrollmentDto()).not.toThrow();
  });
});
