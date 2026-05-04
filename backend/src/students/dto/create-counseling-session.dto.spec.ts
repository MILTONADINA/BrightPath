import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCounselingSessionDto } from './create-counseling-session.dto';

describe('CreateCounselingSessionDto', () => {
  const validPayload = {
    student_id: 'student-1',
    counselor_id: 'counselor-1',
    session_date: '2026-04-27T10:00:00Z',
    reason: 'Academic stress',
  };

  it('accepts the minimum required payload', async () => {
    const dto = plainToInstance(CreateCounselingSessionDto, validPayload);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('accepts the payload with all optional fields populated', async () => {
    const dto = plainToInstance(CreateCounselingSessionDto, {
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
    ['student_id', 'isString'],
    ['counselor_id', 'isString'],
    ['session_date', 'isString'],
    ['reason', 'isString'],
  ])('rejects when %s is missing', async (field, constraint) => {
    const payload = { ...validPayload };
    delete (payload as any)[field];
    const dto = plainToInstance(CreateCounselingSessionDto, payload);
    const errors = await validate(dto);
    const fieldError = errors.find((e) => e.property === field);
    expect(fieldError).toBeDefined();
    expect(fieldError!.constraints).toHaveProperty(constraint);
  });

  it.each([
    ['student_id', 123],
    ['counselor_id', true],
    ['session_date', null],
    ['reason', { obj: true }],
  ])('rejects when %s is the wrong type (%p)', async (field, badValue) => {
    const dto = plainToInstance(CreateCounselingSessionDto, {
      ...validPayload,
      [field]: badValue,
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === field)).toBeDefined();
  });

  it('rejects when optional session_type is the wrong type', async () => {
    const dto = plainToInstance(CreateCounselingSessionDto, {
      ...validPayload,
      session_type: 999,
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'session_type');
    expect(err).toBeDefined();
    expect(err!.constraints).toHaveProperty('isString');
  });

  it('rejects when optional notes is the wrong type', async () => {
    const dto = plainToInstance(CreateCounselingSessionDto, {
      ...validPayload,
      notes: [],
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'notes');
    expect(err).toBeDefined();
    expect(err!.constraints).toHaveProperty('isString');
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CreateCounselingSessionDto()).not.toThrow();
  });
});
