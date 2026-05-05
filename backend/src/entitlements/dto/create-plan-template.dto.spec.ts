import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreatePlanTemplateDto } from './create-plan-template.dto';

describe('CreatePlanTemplateDto', () => {
  it('validates with features provided (L33 arm=0)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, {
      features: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'features');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without features (L33 arm=1)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'features');
    expect(propErrors).toHaveLength(0);
  });

  it('validates with parameters provided (L38 arm=0)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, {
      parameters: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'parameters');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without parameters (L38 arm=1)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'parameters');
    expect(propErrors).toHaveLength(0);
  });

  it('validates with pricing provided (L43 arm=0)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, {
      pricing: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'pricing');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without pricing (L43 arm=1)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'pricing');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L33 arm=0/1, L38 arm=0/1, L43 arm=0/1
  it('should accept dto with features, parameters, and pricing set to objects', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const { CreatePlanTemplateDto } =
      await import('./create-plan-template.dto');
    const dto = plainToInstance(CreatePlanTemplateDto, {
      name: 'Test Plan',
      features: { maxStudents: 100 },
      parameters: { region: 'EA' },
      pricing: { monthly: 10 },
    });
    const errors = await validate(dto);
    expect(
      errors.filter((e) =>
        ['features', 'parameters', 'pricing'].includes(e.property),
      ),
    ).toHaveLength(0);
  });

  it('should accept dto without features, parameters, or pricing', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const { CreatePlanTemplateDto } =
      await import('./create-plan-template.dto');
    const dto = plainToInstance(CreatePlanTemplateDto, {
      name: 'Test Plan',
    });
    const errors = await validate(dto);
    expect(
      errors.filter((e) =>
        ['features', 'parameters', 'pricing'].includes(e.property),
      ),
    ).toHaveLength(0);
  });
});
