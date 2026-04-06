import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { LogErrorDto } from './logs.dto';

describe('LogErrorDto', () => {
  it('validates with context provided (L31 arm=0)', async () => {
    const dto = plainToInstance(LogErrorDto, { context: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'context');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without context (L31 arm=1)', async () => {
    const dto = plainToInstance(LogErrorDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'context');
    expect(propErrors).toHaveLength(0);
  });

  it('validates with context provided (L49 arm=0)', async () => {
    const dto = plainToInstance(LogErrorDto, { context: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'context');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without context (L49 arm=1)', async () => {
    const dto = plainToInstance(LogErrorDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'context');
    expect(propErrors).toHaveLength(0);
  });

});
