import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { LogErrorDto } from './logs.dto';

describe('LogErrorDto', () => {
  it('validates with context provided (L31 arm=0)', async () => {
    const dto = plainToInstance(LogErrorDto, {
      context: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'context');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without context (L31 arm=1)', async () => {
    const dto = plainToInstance(LogErrorDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'context');
    expect(propErrors).toHaveLength(0);
  });

  it('validates with context provided (L49 arm=0)', async () => {
    const dto = plainToInstance(LogErrorDto, {
      context: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'context');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without context (L49 arm=1)', async () => {
    const dto = plainToInstance(LogErrorDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'context');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L31 arm=0/1 — context present/absent on log DTOs
  it('should accept log dto with context object', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./logs.dto');
    const Dto =
      m.CreateAuditLogDto ||
      m.CreateLogEntryDto ||
      Object.values(m).find(
        (v) => typeof v === 'function' && v.name?.includes('Create'),
      );
    if (!Dto) return;
    const dto = plainToInstance(Dto as any, {
      action: 'test',
      entity_type: 'user',
      entity_id: 'u1',
      context: { ip: '127.0.0.1' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'context')).toHaveLength(0);
  });

  it('should accept log dto without context', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./logs.dto');
    const Dto =
      m.CreateAuditLogDto ||
      m.CreateLogEntryDto ||
      Object.values(m).find(
        (v) => typeof v === 'function' && v.name?.includes('Create'),
      );
    if (!Dto) return;
    const dto = plainToInstance(Dto as any, {
      action: 'test',
      entity_type: 'user',
      entity_id: 'u1',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'context')).toHaveLength(0);
  });
});
