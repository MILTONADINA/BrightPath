import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreatePlanTemplateDto } from './create-plan-template.dto';

describe('CreatePlanTemplateDto', () => {
  it('validates with features provided (L33 arm=0)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, { features: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'features');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without features (L33 arm=1)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'features');
    expect(propErrors).toHaveLength(0);
  });

  it('validates with parameters provided (L38 arm=0)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, { parameters: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'parameters');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without parameters (L38 arm=1)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'parameters');
    expect(propErrors).toHaveLength(0);
  });

  it('validates with pricing provided (L43 arm=0)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, { pricing: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'pricing');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without pricing (L43 arm=1)', async () => {
    const dto = plainToInstance(CreatePlanTemplateDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'pricing');
    expect(propErrors).toHaveLength(0);
  });

});
