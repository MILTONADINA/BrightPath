import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { StudentCreateCounselingSessionDto } from './create-counseling-session.dto';

describe('StudentCreateCounselingSessionDto', () => {
  const validPayload = {
    student_id: '11111111-1111-4111-8111-111111111111',
    counselor_id: '22222222-2222-4222-8222-222222222222',
    session_date: '2026-04-27T10:00:00Z',
    reason: 'Academic stress',
  };

  it('accepts the minimum required payload', async () => {
    const dto = plainToInstance(
      StudentCreateCounselingSessionDto,
      validPayload,
    );
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('accepts the payload with all optional fields populated', async () => {
    const dto = plainToInstance(StudentCreateCounselingSessionDto, {
      ...validPayload,
      session_type: 'individual',
      notes: 'Follow up next week',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.session_type).toBe('individual');
    expect(dto.notes).toBe('Follow up next week');
  });

  it.each([
    ['student_id', 'isUuid'],
    ['counselor_id', 'isUuid'],
    ['session_date', 'isDateString'],
    ['reason', 'isString'],
  ])('rejects when %s is missing', async (field, constraint) => {
    const payload = { ...validPayload };
    delete (payload as Record<string, unknown>)[field];
    const dto = plainToInstance(StudentCreateCounselingSessionDto, payload);
    const errors = await validate(dto);
    const fieldError = errors.find((e) => e.property === field);
    expect(fieldError).toBeDefined();
    expect(fieldError!.constraints).toHaveProperty(constraint);
  });

  it.each([
    ['student_id', 'not-a-uuid', 'isUuid'],
    ['counselor_id', '123', 'isUuid'],
    ['session_date', 'not-a-date', 'isDateString'],
    ['reason', { obj: true }, 'isString'],
  ])('rejects when %s is invalid (%p)', async (field, badValue, constraint) => {
    const dto = plainToInstance(StudentCreateCounselingSessionDto, {
      ...validPayload,
      [field]: badValue,
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === field);
    expect(err).toBeDefined();
    expect(err!.constraints).toHaveProperty(constraint);
  });

  it('rejects when optional session_type is the wrong type', async () => {
    const dto = plainToInstance(StudentCreateCounselingSessionDto, {
      ...validPayload,
      session_type: 999,
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'session_type');
    expect(err).toBeDefined();
    expect(err!.constraints).toHaveProperty('isString');
  });

  it('rejects when optional notes is the wrong type', async () => {
    const dto = plainToInstance(StudentCreateCounselingSessionDto, {
      ...validPayload,
      notes: [],
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'notes');
    expect(err).toBeDefined();
    expect(err!.constraints).toHaveProperty('isString');
  });

  it('rejects an over-length reason (>5000 chars)', async () => {
    const dto = plainToInstance(StudentCreateCounselingSessionDto, {
      ...validPayload,
      reason: 'a'.repeat(5001),
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'reason');
    expect(err).toBeDefined();
    expect(err!.constraints).toHaveProperty('maxLength');
  });

  it('rejects an over-length notes (>5000 chars)', async () => {
    const dto = plainToInstance(StudentCreateCounselingSessionDto, {
      ...validPayload,
      notes: 'b'.repeat(5001),
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'notes');
    expect(err).toBeDefined();
    expect(err!.constraints).toHaveProperty('maxLength');
  });

  it('accepts a session_type at the VarChar(50) boundary (50 chars)', async () => {
    const dto = plainToInstance(StudentCreateCounselingSessionDto, {
      ...validPayload,
      session_type: 'c'.repeat(50),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'session_type')).toBeUndefined();
  });

  it('rejects an over-length session_type (>50 chars) to match VarChar(50)', async () => {
    const dto = plainToInstance(StudentCreateCounselingSessionDto, {
      ...validPayload,
      session_type: 'c'.repeat(51),
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'session_type');
    expect(err).toBeDefined();
    expect(err!.constraints).toHaveProperty('maxLength');
  });

  it('plain instantiation does not throw', () => {
    expect(() => new StudentCreateCounselingSessionDto()).not.toThrow();
  });
});
