import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SettingsAuditLogsQueryDto } from './settings-audit-logs-query.dto';

describe('SettingsAuditLogsQueryDto', () => {
  it('coerces and accepts bounded pagination with server filters', async () => {
    const dto = plainToInstance(SettingsAuditLogsQueryDto, {
      action: 'delete',
      entity_type: 'invoice',
      user_id: '11111111-1111-4111-8111-111111111111',
      dateFrom: '2026-07-01',
      dateTo: '2026-07-31',
      limit: '25',
      page: '2',
    });

    expect(await validate(dto)).toEqual([]);
    expect(dto.limit).toBe(25);
    expect(dto.page).toBe(2);
  });

  it.each([
    { limit: '101' },
    { page: '0' },
    { user_id: 'not-a-uuid' },
    { dateFrom: 'not-a-date' },
  ])('rejects invalid query input %#', async (input) => {
    const errors = await validate(
      plainToInstance(SettingsAuditLogsQueryDto, input),
    );

    expect(errors.length).toBeGreaterThan(0);
  });
});
