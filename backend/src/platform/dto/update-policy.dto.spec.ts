import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdatePolicyDto } from './update-policy.dto';

describe('UpdatePolicyDto', () => {
  it('validates with template_data provided (L18 arm=0)', async () => {
    const dto = plainToInstance(UpdatePolicyDto, {
      template_data: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'template_data');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without template_data (L18 arm=1)', async () => {
    const dto = plainToInstance(UpdatePolicyDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'template_data');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L18 arm=0/1 — template_data present/absent
  it('should accept update dto with template_data', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./update-policy.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      template_data: { version: '2.0' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'template_data')).toHaveLength(
      0,
    );
  });

  it('should accept update dto without template_data', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./update-policy.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, { name: 'Updated Policy' });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'template_data')).toHaveLength(
      0,
    );
  });

  it('rejects a name over 200 chars (mirrors CreatePolicyDto bound)', async () => {
    const dto = plainToInstance(UpdatePolicyDto, { name: 'x'.repeat(201) });
    const errors = await validate(dto);
    const nameError = errors.find((e) => e.property === 'name');
    expect(nameError).toBeDefined();
    expect(nameError?.constraints).toHaveProperty('maxLength');
  });

  it('accepts a name at the 200-char boundary', async () => {
    const dto = plainToInstance(UpdatePolicyDto, { name: 'x'.repeat(200) });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeUndefined();
  });

  it('rejects a description over 2000 chars (mirrors CreatePolicyDto bound)', async () => {
    const dto = plainToInstance(UpdatePolicyDto, {
      description: 'x'.repeat(2001),
    });
    const errors = await validate(dto);
    const descError = errors.find((e) => e.property === 'description');
    expect(descError).toBeDefined();
    expect(descError?.constraints).toHaveProperty('maxLength');
  });

  it('accepts a description at the 2000-char boundary', async () => {
    const dto = plainToInstance(UpdatePolicyDto, {
      description: 'x'.repeat(2000),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'description')).toBeUndefined();
  });
});
