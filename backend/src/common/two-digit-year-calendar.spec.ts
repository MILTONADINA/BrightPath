import { utcCalendarDate } from './utc-calendar-day';
import {
  resolveTenantCalendarDateInput,
  tenantLocalDateInstantRange,
} from './tenant-timezone.util';
import { normalizePaymentDateForWrite } from '../finance/payment-date-guard';
import { derivedDays } from '../staff/work-leave/work-leave-leave-request.helper';
import { validateAndPrepareBulkImport } from '../import/bulk-import-validation.helper';
import { PrismaService } from '../prisma/prisma.service';

// Leave days are derived by the policy-versioned leave model (feature 43);
// the legacy deriveLeaveDays helper was retired with the legacy leave service.
const deriveLeaveDays = (start: string, end: string): number =>
  derivedDays(start, end, false).toNumber();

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

/**
 * setUTCFullYear keeps year 0, and Postgres has no year 0. Every calendar-day
 * parser the Date.UTC sweep touched must reject 0000-xx-xx explicitly, the same
 * way it rejects other impossible dates, while still accepting 0001-01-01.
 */
describe('calendar parsers reject year 0000 (no such Postgres date)', () => {
  const utcTenant = {
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
  } as unknown as PrismaService;
  const importDob = (dob: string) =>
    validateAndPrepareBulkImport(
      {
        entityType: 'students',
        organizationId: '11111111-1111-4111-8111-111111111111',
        rows: [
          {
            full_name: 'Amina Yusuf',
            admission_number: 'STU-0000',
            date_of_birth: dob,
            gender: 'female',
          },
        ],
      },
      '2026-09-04',
    ).result;

  it.each(['0000-01-01', '0000-12-31'])(
    'utcCalendarDate rejects %s',
    (value) => {
      expect(() => utcCalendarDate(value)).toThrow(RangeError);
    },
  );

  it.each(['0000-01-01', '0000-12-31'])(
    'resolveTenantCalendarDateInput rejects %s',
    async (value) => {
      await expect(
        resolveTenantCalendarDateInput(utcTenant, 'tenant-1', value),
      ).rejects.toThrow(RangeError);
    },
  );

  it.each(['0000-01-01', '0000-12-31'])(
    'tenantLocalDateInstantRange rejects %s as a start and as an end',
    async (value) => {
      await expect(
        tenantLocalDateInstantRange(utcTenant, 'tenant-1', value, undefined),
      ).rejects.toThrow(RangeError);
      await expect(
        tenantLocalDateInstantRange(utcTenant, 'tenant-1', undefined, value),
      ).rejects.toThrow(RangeError);
    },
  );

  it.each(['0000-01-01', '0000-12-31'])(
    'normalizePaymentDateForWrite rejects %s',
    (value) => {
      expect(() => normalizePaymentDateForWrite(value)).toThrow(
        'payment_date must be a valid calendar date',
      );
    },
  );

  it.each(['0000-01-01', '0000-12-31'])(
    'validateAndPrepareBulkImport rejects date of birth %s',
    (value) => {
      const result = importDob(value);
      expect(result.invalidRows).toBe(1);
      expect(result.errors[0]).toMatchObject({
        field: 'date_of_birth',
        message: 'Invalid date format (use YYYY-MM-DD)',
      });
    },
  );

  it('accepts 0001-01-01 and a normal 2026 date in every parser', async () => {
    expect(utcCalendarDate('0001-01-01').toISOString()).toBe(
      '0001-01-01T00:00:00.000Z',
    );
    expect(utcCalendarDate('2026-06-15').toISOString()).toBe(
      '2026-06-15T00:00:00.000Z',
    );
    await expect(
      resolveTenantCalendarDateInput(utcTenant, 'tenant-1', '0001-01-01'),
    ).resolves.toEqual(new Date('0001-01-01T00:00:00.000Z'));
    await expect(
      resolveTenantCalendarDateInput(utcTenant, 'tenant-1', '2026-06-15'),
    ).resolves.toEqual(new Date('2026-06-15T00:00:00.000Z'));
    await expect(
      tenantLocalDateInstantRange(
        utcTenant,
        'tenant-1',
        '0001-01-01',
        '2026-06-15',
      ),
    ).resolves.toEqual({
      gte: new Date('0001-01-01T00:00:00.000Z'),
      lt: new Date('2026-06-16T00:00:00.000Z'),
    });
    expect(normalizePaymentDateForWrite('0001-01-01')?.toISOString()).toBe(
      '0001-01-01T00:00:00.000Z',
    );
    expect(normalizePaymentDateForWrite('2026-06-15')?.toISOString()).toBe(
      '2026-06-15T00:00:00.000Z',
    );
    expect(deriveLeaveDays('0001-01-01', '0001-01-02')).toBe(2);
    expect(deriveLeaveDays('2026-06-15', '2026-06-16')).toBe(2);
    expect(importDob('0001-01-01').invalidRows).toBe(0);
    expect(importDob('2010-06-15').invalidRows).toBe(0);
  });
});
