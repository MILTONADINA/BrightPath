import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SecurityAuditLogPageQueryDto } from './security-audit-log-query.dto';

describe('SecurityAuditLogPageQueryDto', () => {
  it('transforms the unresolved filter and bounded page size', async () => {
    const dto = plainToInstance(SecurityAuditLogPageQueryDto, {
      limit: '100',
      resolved: 'false',
      severity: 'critical',
      after: 'opaque-cursor',
    });

    await expect(validate(dto)).resolves.toEqual([]);
    expect(dto).toEqual(
      expect.objectContaining({
        limit: 100,
        resolved: false,
        severity: 'critical',
        after: 'opaque-cursor',
      }),
    );
  });

  it('rejects a page over 100 and an unknown severity', async () => {
    const dto = plainToInstance(SecurityAuditLogPageQueryDto, {
      limit: '101',
      severity: 'warning',
    });

    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['limit', 'severity']),
    );
  });

  it('transforms true and rejects non-boolean resolved values', async () => {
    const resolved = plainToInstance(SecurityAuditLogPageQueryDto, {
      resolved: 'true',
    });
    await expect(validate(resolved)).resolves.toEqual([]);
    expect(resolved.resolved).toBe(true);

    const invalid = plainToInstance(SecurityAuditLogPageQueryDto, {
      resolved: 'not-a-boolean',
    });
    const errors = await validate(invalid);
    expect(errors.map((error) => error.property)).toContain('resolved');
  });
});
