import { utcCalendarDate } from './utc-calendar-day';
import {
  resolveTenantCalendarDateInput,
  tenantLocalDateInstantRange,
} from './tenant-timezone.util';
import { normalizePaymentDateForWrite } from '../finance/payment-date-guard';
import { deriveLeaveDays } from '../staff/leave/leave-request-create.helper';
import { validateAndPrepareBulkImport } from '../import/bulk-import-validation.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Date.UTC(y, m, d) maps years 0-99 to 1900-1999, so every calendar parser that
 * builds its probe with Date.UTC rejected valid dates in years 0001-0099 (or
 * accepted the wrong day). The backend IsCalendarDate validator accepts them;
 * these parsers must agree with it.
 */
describe('calendar parsers keep years 0001-0099 (not mapped to 1900-1999)', () => {
  const utcTenant = {
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
  } as unknown as PrismaService;

  it('utcCalendarDate keeps the authored year and rejects impossible days', () => {
    expect(utcCalendarDate('0050-12-31').toISOString()).toBe(
      '0050-12-31T00:00:00.000Z',
    );
    expect(() => utcCalendarDate('0050-02-30')).toThrow(RangeError);
  });

  it('resolveTenantCalendarDateInput accepts a date-only value in year 0050', async () => {
    await expect(
      resolveTenantCalendarDateInput(utcTenant, 'tenant-1', '0050-12-31'),
    ).resolves.toEqual(new Date('0050-12-31T00:00:00.000Z'));
  });

  it('tenantLocalDateInstantRange puts the exclusive end at the next calendar midnight across year 0100', async () => {
    const range = await tenantLocalDateInstantRange(
      utcTenant,
      'tenant-1',
      '0099-12-31',
      '0099-12-31',
    );
    expect(range.gte).toEqual(new Date('0099-12-31T00:00:00.000Z'));
    expect(range.lt).toEqual(new Date('0100-01-01T00:00:00.000Z'));
  });

  it('normalizePaymentDateForWrite keeps a valid year 0050 payment day', () => {
    expect(normalizePaymentDateForWrite('0050-12-31')?.toISOString()).toBe(
      '0050-12-31T00:00:00.000Z',
    );
  });

  it('deriveLeaveDays counts across the 0099/0100 boundary without a 1900 shift', () => {
    expect(deriveLeaveDays('0099-12-31', '0100-01-01')).toBe(2);
    expect(deriveLeaveDays('0050-01-01', '0050-01-01')).toBe(1);
  });

  it('validateAndPrepareBulkImport accepts a valid year 0050 date of birth', () => {
    const { result, prepared } = validateAndPrepareBulkImport(
      {
        entityType: 'students',
        organizationId: '11111111-1111-4111-8111-111111111111',
        rows: [
          {
            full_name: 'Amina Yusuf',
            admission_number: 'STU-50',
            date_of_birth: '0050-12-31',
            gender: 'female',
          },
        ],
      },
      '2026-09-04',
    );
    expect(result.invalidRows).toBe(0);
    expect(prepared).toHaveLength(1);
  });
});
