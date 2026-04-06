import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { LogEntitlementDenialDto } from './log-denial.dto';

describe('LogEntitlementDenialDto', () => {
  it('validates with metadata provided (L24 arm=0)', async () => {
    const dto = plainToInstance(LogEntitlementDenialDto, { metadata: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without metadata (L24 arm=1)', async () => {
    const dto = plainToInstance(LogEntitlementDenialDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

});
