import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ActivitiesEventsService } from './activities-events.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_ID,
  ACTOR,
  CHANGE_INTENT,
  SCHEDULE_INTENT,
  SCOPE,
  mockPrisma,
} from './testing/activities-behaviour.fixtures';

async function build(prisma: ReturnType<typeof mockPrisma>) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      ActivitiesEventsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return module.get(ActivitiesEventsService);
}

const window = {
  intent_id: SCHEDULE_INTENT,
  starts_at: '2026-11-20T14:00:00Z',
  ends_at: '2026-11-20T15:00:00Z',
  location: 'Hall A',
};

const NON_SCHEDULE_TABLES = [
  'activity_participation_records',
  'activity_recognitions',
  'activity_media_publications',
  'activity_results',
  'activity_result_versions',
] as const;

describe('FR-003 event schedule versions', () => {
  it('FR-003: scheduling creates version 1 and touches no enrolment, consent, transport or publication row', async () => {
    const prisma = mockPrisma();
    prisma.activity_event_versions.findFirst.mockResolvedValue(null);
    prisma.activity_events.create.mockResolvedValue({ id: 'event-1' });
    prisma.activity_event_versions.create.mockResolvedValue({ version: 1 });
    const service = await build(prisma);

    const result = await service.scheduleEvent(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      window,
    );

    expect(result).toMatchObject({ event_id: 'event-1', version: 1 });
    expect(prisma.activity_events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        current_version: 1,
        status: 'scheduled',
      }),
    });
    for (const table of NON_SCHEDULE_TABLES) {
      for (const method of ['create', 'update', 'updateMany'] as const) {
        expect(prisma[table][method]).not.toHaveBeenCalled();
      }
    }
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'activity.event.scheduled' }),
      }),
    );
  });

  it('FR-003: an event that ends before it starts is refused before any write', async () => {
    const prisma = mockPrisma();
    const service = await build(prisma);

    await expect(
      service.scheduleEvent(SCOPE, ACTOR, ACTIVITY_ID, {
        ...window,
        ends_at: '2026-11-20T13:00:00Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.activity_events.create).not.toHaveBeenCalled();
  });

  it('FR-003: a change from a stale base version is refused and the prior version survives', async () => {
    const prisma = mockPrisma();
    prisma.activity_events.findFirst.mockResolvedValue({
      id: 'event-1',
      current_version: 3,
    });
    const service = await build(prisma);

    let error: unknown;
    try {
      await service.changeEvent(SCOPE, ACTOR, 'event-1', {
        ...window,
        intent_id: CHANGE_INTENT,
        base_version: 2,
      });
    } catch (caught) {
      error = caught;
    }

    expect((error as DomainException).code).toBe(
      ErrorCode.ACTIVITY_STALE_BASE_VERSION,
    );
    expect((error as DomainException).getResponse()).toMatchObject({
      details: { current_version: 3 },
    });
    expect(prisma.activity_event_versions.create).not.toHaveBeenCalled();
    expect(prisma.activity_events.updateMany).not.toHaveBeenCalled();
  });

  it('FR-003: a second writer that loses the optimistic update gets STALE_BASE_VERSION and writes no version', async () => {
    const prisma = mockPrisma();
    prisma.activity_events.findFirst.mockResolvedValue({
      id: 'event-1',
      current_version: 2,
    });
    prisma.activity_events.updateMany.mockResolvedValue({ count: 0 });
    const service = await build(prisma);

    const error = await service
      .changeEvent(SCOPE, ACTOR, 'event-1', {
        ...window,
        intent_id: CHANGE_INTENT,
        base_version: 2,
      })
      .catch((caught: unknown) => caught);

    expect((error as DomainException).code).toBe(
      ErrorCode.ACTIVITY_STALE_BASE_VERSION,
    );
    expect(prisma.activity_event_versions.create).not.toHaveBeenCalled();
  });

  it('FR-003: a change from the current base appends version base+1 superseding the prior one', async () => {
    const prisma = mockPrisma();
    prisma.activity_events.findFirst.mockResolvedValue({
      id: 'event-1',
      current_version: 2,
    });
    prisma.activity_events.updateMany.mockResolvedValue({ count: 1 });
    prisma.activity_event_versions.findFirst.mockResolvedValue(null);
    prisma.activity_event_versions.create.mockResolvedValue({ version: 3 });
    const service = await build(prisma);

    const result = await service.changeEvent(SCOPE, ACTOR, 'event-1', {
      ...window,
      intent_id: CHANGE_INTENT,
      base_version: 2,
    });

    expect(result).toMatchObject({ event_id: 'event-1', version: 3 });
    expect(prisma.activity_event_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version: 3, supersedes_version: 2 }),
    });
  });
});
