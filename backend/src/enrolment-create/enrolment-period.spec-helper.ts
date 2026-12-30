import { randomUUID } from 'crypto';

/** Open year fixtures for pre-existing membership tests; no business writes. */
export function openPeriodReads() {
  return {
    $executeRaw: jest.fn().mockResolvedValue(0),
    academic_calendar_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ academic_year_id: randomUUID() }),
    },
    academic_years: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'active',
        end_date: new Date('2099-12-31'),
      }),
    },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: randomUUID() }),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
  };
}

export function openPeriodSeed(
  tenantId: string,
  schoolId: string,
  calendarId: string,
) {
  const yearId = randomUUID();
  return {
    academic_calendar_versions: [
      {
        id: calendarId,
        tenant_id: tenantId,
        organization_id: schoolId,
        academic_year_id: yearId,
      },
    ],
    academic_years: [
      {
        id: yearId,
        tenant_id: tenantId,
        status: 'active',
        end_date: new Date('2099-12-31'),
      },
    ],
    organizations: [{ id: schoolId, tenant_id: tenantId }],
    tenants: [{ id: tenantId, timezone: 'Africa/Nairobi' }],
  };
}
