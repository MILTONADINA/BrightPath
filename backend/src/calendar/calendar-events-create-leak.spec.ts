import { HttpException, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CalendarEventsService } from './calendar-events.service';
import { PrismaService } from '../prisma/prisma.service';
import { mapPrismaError } from '../common/filters/prisma-error.mapper';

/**
 * INV-SEC-005 — an internal driver message must never reach the client.
 *
 * createEvent wrapped the raw Prisma text in a BadRequestException. The global
 * HttpExceptionFilter matches `instanceof HttpException` FIRST and copies
 * `message` verbatim, so its Prisma sanitiser was never reached and its
 * production redaction (INTERNAL_SERVER_ERROR only) never fired: the failing
 * query and the tenant_id went out in the 400 body, in every environment.
 */
describe('CalendarEventsService.createEvent error handling', () => {
  const create = jest.fn();
  const prisma = {
    calendar_events: { create, findFirst: jest.fn(), update: jest.fn() },
  } as unknown as PrismaService;
  const service = new CalendarEventsService(prisma);

  const event = {
    tenantId: 'tenant-1',
    title: 'x'.repeat(400),
    startDate: new Date('2026-06-01'),
    endDate: new Date('2026-06-01'),
    type: 'meeting' as const,
  };

  beforeEach(() => jest.clearAllMocks());

  it('does not wrap the raw driver message into a client-facing HttpException', async () => {
    const raw = new Prisma.PrismaClientKnownRequestError(
      "Invalid `prisma.calendar_events.create()` invocation:\nThe provided value for the column is too long. WHERE tenant_id = 'tenant-1'",
      { code: 'P2000', clientVersion: '5.0.0' },
    );
    create.mockRejectedValue(raw);

    const thrown = await service.createEvent(event).catch((e: unknown) => e);

    // It is NOT an HttpException carrying the driver text — that is the shape
    // the filter copies verbatim into the response body.
    expect(thrown).not.toBeInstanceOf(HttpException);
    expect(thrown).toBe(raw);

    // The filter's Prisma mapper (the branch that only runs for a NON-Http
    // exception) classifies it as a client fault with a sanitised message.
    const mapped = mapPrismaError(thrown);
    expect(mapped).not.toBeNull();
    expect(mapped?.status).toBe(HttpStatus.BAD_REQUEST);
    expect(mapped?.message).not.toContain('tenant-1');
    expect(mapped?.message).not.toContain('prisma.calendar_events.create');
  });

  it('lets a genuine server fault stay a server fault (not a fabricated 400)', async () => {
    const poolTimeout = new Prisma.PrismaClientKnownRequestError(
      'Timed out fetching a new connection from the connection pool',
      { code: 'P2024', clientVersion: '5.0.0' },
    );
    create.mockRejectedValue(poolTimeout);

    const thrown = await service.createEvent(event).catch((e: unknown) => e);

    expect(thrown).toBe(poolTimeout);
    expect(thrown).not.toBeInstanceOf(HttpException);
    // mapPrismaError returns null for a server fault → the filter's 500 path,
    // which redacts in production and alerts Sentry.
    expect(mapPrismaError(thrown)).toBeNull();
  });

  it('still validates before it writes (no insert on an inverted range)', async () => {
    await expect(
      service.createEvent({
        ...event,
        startDate: new Date('2026-06-10'),
        endDate: new Date('2026-06-01'),
      }),
    ).rejects.toThrow('end_date must be on or after start_date');
    expect(create).not.toHaveBeenCalled();
  });
});
