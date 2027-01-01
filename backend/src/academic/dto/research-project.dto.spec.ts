import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateResearchProjectDto,
  UpdateResearchProjectDto,
} from './research-project.dto';

describe('CreateResearchProjectDto keyword transform', () => {
  const base = {
    academic_program_id: '33333333-3333-4333-8333-333333333333',
    title: 'Thesis on X',
    research_type: 'thesis',
    student_program_enrollment_id: '11111111-1111-4111-8111-111111111111',
    supervisor_id: '22222222-2222-4222-8222-222222222222',
  };

  it('splits a comma-separated string into a trimmed, non-empty array', async () => {
    const dto = plainToInstance(CreateResearchProjectDto, {
      ...base,
      keywords: 'ml,  data ,, science ',
    });
    expect(dto.keywords).toEqual(['ml', 'data', 'science']);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('normalises an array of mixed values to trimmed strings', () => {
    const dto = plainToInstance(CreateResearchProjectDto, {
      ...base,
      keywords: [' a ', 'b', '', 3] as never,
    });
    expect(dto.keywords).toEqual(['a', 'b', '3']);
  });

  it('maps null to undefined', () => {
    const dto = plainToInstance(CreateResearchProjectDto, {
      ...base,
      keywords: null as never,
    });
    expect(dto.keywords).toBeUndefined();
  });

  it('maps a non-string/non-array value to undefined', () => {
    const dto = plainToInstance(CreateResearchProjectDto, {
      ...base,
      keywords: 42 as never,
    });
    expect(dto.keywords).toBeUndefined();
  });

  it('leaves keywords undefined when omitted and still validates', async () => {
    const dto = plainToInstance(CreateResearchProjectDto, base);
    expect(dto.keywords).toBeUndefined();
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a missing required supervisor_id', async () => {
    const dto = plainToInstance(CreateResearchProjectDto, {
      title: 'T',
      research_type: 'thesis',
      student_program_enrollment_id: '11111111-1111-4111-8111-111111111111',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'supervisor_id')).toBe(true);
  });

  // research_projects.status is VarChar(50); keywords is VarChar(100)[] — cap
  // both so an oversized value cannot overflow the column.
  it('rejects a status over 50 chars (@MaxLength)', async () => {
    const dto = plainToInstance(CreateResearchProjectDto, {
      ...base,
      status: 'x'.repeat(51),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });

  it('rejects a keyword element over 100 chars (@MaxLength each)', async () => {
    const dto = plainToInstance(CreateResearchProjectDto, {
      ...base,
      keywords: ['ok', 'y'.repeat(101)],
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'keywords')).toBe(true);
  });

  it('accepts a keyword element exactly 100 chars', async () => {
    const dto = plainToInstance(CreateResearchProjectDto, {
      ...base,
      keywords: ['z'.repeat(100)],
    });
    expect(await validate(dto)).toHaveLength(0);
  });
});

describe('UpdateResearchProjectDto keyword transform', () => {
  it('splits a comma-separated string', () => {
    const dto = plainToInstance(UpdateResearchProjectDto, {
      keywords: 'x, y',
    });
    expect(dto.keywords).toEqual(['x', 'y']);
  });

  it('normalises an array', () => {
    const dto = plainToInstance(UpdateResearchProjectDto, {
      keywords: [' p ', ''] as never,
    });
    expect(dto.keywords).toEqual(['p']);
  });

  it('maps undefined keywords to undefined', () => {
    const dto = plainToInstance(UpdateResearchProjectDto, {});
    expect(dto.keywords).toBeUndefined();
  });

  it('maps a boolean to undefined', () => {
    const dto = plainToInstance(UpdateResearchProjectDto, {
      keywords: true as never,
    });
    expect(dto.keywords).toBeUndefined();
  });

  it('validates an empty (all-optional) update', async () => {
    const dto = plainToInstance(UpdateResearchProjectDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a status over 50 chars (@MaxLength)', async () => {
    const dto = plainToInstance(UpdateResearchProjectDto, {
      status: 'x'.repeat(51),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });

  it('rejects a keyword element over 100 chars (@MaxLength each)', async () => {
    const dto = plainToInstance(UpdateResearchProjectDto, {
      keywords: ['y'.repeat(101)],
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'keywords')).toBe(true);
  });
});
