import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreatePolicyDto } from './create-policy.dto';

describe('CreatePolicyDto', () => {
  it('validates with template_data provided (L23 arm=0)', async () => {
    const dto = plainToInstance(CreatePolicyDto, {
      template_data: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'template_data');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without template_data (L23 arm=1)', async () => {
    const dto = plainToInstance(CreatePolicyDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'template_data');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L23 arm=0/1 — template_data present/absent
  it('should accept dto with template_data', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./create-policy.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      name: 'Policy',
      type: 'terms',
      template_data: { version: '1.0' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'template_data')).toHaveLength(
      0,
    );
  });

  it('rejects over-long template_type / name / description', async () => {
    const dto = plainToInstance(CreatePolicyDto, {
      organization_id: 'org-1',
      template_type: 'a'.repeat(101),
      name: 'b'.repeat(201),
      description: 'c'.repeat(2001),
      template_data: {},
    });
    const errors = await validate(dto);
    const props = errors.map((e) => e.property);
    expect(props).toEqual(
      expect.arrayContaining(['template_type', 'name', 'description']),
    );
  });

  it('accepts values at the MaxLength bounds', async () => {
    const dto = plainToInstance(CreatePolicyDto, {
      organization_id: 'org-1',
      template_type: 'a'.repeat(100),
      name: 'b'.repeat(200),
      description: 'c'.repeat(2000),
      template_data: {},
    });
    const errors = await validate(dto);
    const props = errors.map((e) => e.property);
    expect(props).not.toContain('template_type');
    expect(props).not.toContain('name');
    expect(props).not.toContain('description');
  });
});
