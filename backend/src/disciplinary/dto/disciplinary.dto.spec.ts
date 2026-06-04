import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateHearingDto, UpdateHearingDto } from './disciplinary.dto';

const validBase = {
  incident_id: '550e8400-e29b-41d4-a716-446655440000',
  hearing_date: '2026-06-03T10:00:00.000Z',
  decision: 'pending',
};

describe('CreateHearingDto panel_members', () => {
  it('should pass with a valid string array of panel members', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: ['Principal', 'HOD'],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass with an empty panel_members array', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: [],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when panel_members is omitted (required, non-nullable column)', async () => {
    const dto = plainToInstance(CreateHearingDto, { ...validBase });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });

  it('should fail when panel_members is not an array', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: { role: 'Principal' },
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });

  it('should fail when panel_members contains non-string entries', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: ['Principal', 42],
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });

  it('should fail when panel_members exceeds 50 entries', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: Array.from({ length: 51 }, (_, i) => `Member ${i}`),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });

  it('should fail when a panel member name exceeds 200 characters', async () => {
    const dto = plainToInstance(CreateHearingDto, {
      ...validBase,
      panel_members: ['a'.repeat(201)],
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });
});

describe('UpdateHearingDto panel_members', () => {
  it('should pass with a valid string array', async () => {
    const dto = plainToInstance(UpdateHearingDto, {
      panel_members: ['Principal'],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass when panel_members is omitted (optional)', async () => {
    const dto = plainToInstance(UpdateHearingDto, {});
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when panel_members is not an array', async () => {
    const dto = plainToInstance(UpdateHearingDto, {
      panel_members: 'Principal',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'panel_members')).toBe(true);
  });
});
