import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { examClockFor } from './university-exam-clock.helper';

function prismaWithTimezone(timezone: string): PrismaService {
  return {
    tenants: { findFirst: jest.fn().mockResolvedValue({ timezone }) },
  } as unknown as PrismaService;
}

describe('FR-005 exam registration clock provenance', () => {
  // 2026-03-08T06:30:00Z: New York is still on EST (UTC-5) because US DST
  // starts at 2026-03-08 07:00 UTC; Nairobi is UTC+3 year-round.
  const instant = new Date('2026-03-08T06:30:00.000Z');

  it('derives the school-local wall time from the authoritative instant', async () => {
    const nairobi = await examClockFor(
      prismaWithTimezone('Africa/Nairobi'),
      'tenant-1',
      instant,
    );
    expect(nairobi.registered_instant).toBe(instant);
    expect(nairobi.registered_local_time.toISOString()).toBe(
      '2026-03-08T09:30:00.000Z',
    );
    expect(nairobi).toEqual(
      expect.objectContaining({
        clock_timezone: 'Africa/Nairobi',
        calendar_id: 'gregorian',
        clock_source: 'server_utc',
      }),
    );
  });

  it('applies the school timezone rules rather than UTC', async () => {
    const newYork = await examClockFor(
      prismaWithTimezone('America/New_York'),
      'tenant-1',
      instant,
    );
    expect(newYork.registered_local_time.toISOString()).toBe(
      '2026-03-08T01:30:00.000Z',
    );
  });

  it('refuses an invalid school timezone instead of guessing one', async () => {
    await expect(
      examClockFor(prismaWithTimezone('Not/AZone'), 'tenant-1', instant),
    ).rejects.toThrow(BadRequestException);
  });
});
