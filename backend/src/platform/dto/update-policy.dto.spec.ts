import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdatePolicyDto } from './update-policy.dto';

describe('UpdatePolicyDto', () => {
  it('validates with template_data provided (L18 arm=0)', async () => {
    const dto = plainToInstance(UpdatePolicyDto, { template_data: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'template_data');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without template_data (L18 arm=1)', async () => {
    const dto = plainToInstance(UpdatePolicyDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'template_data');
    expect(propErrors).toHaveLength(0);
  });

});
