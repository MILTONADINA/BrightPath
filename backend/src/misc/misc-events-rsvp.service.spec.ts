import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MiscEventsRsvpService } from './misc-events-rsvp.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MiscEventsRsvpService', () => {
  let service: MiscEventsRsvpService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    calendar_events: { findFirst: jest.fn() },
    event_attendees: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const createdAt = new Date('2026-01-02T03:04:05.000Z');
  const respondedAt = new Date('2026-01-03T00:00:00.000Z');

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscEventsRsvpService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscEventsRsvpService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.calendar_events.findFirst.mockResolvedValue({ id: 'e1' });
  });

  it('throws Forbidden when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(
      service.rsvp('u1', 'e1', { status: 'going' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('404s when the event is not in the caller tenant', async () => {
    prisma.calendar_events.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.rsvp('u1', 'e1', { status: 'going' }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.calendar_events.findFirst).toHaveBeenCalledWith({
      where: { id: 'e1', tenant_id: 't1' },
      select: { id: true },
    });
  });

  it('creates a new self-RSVP row scoped to tenant + caller with attendee_type user', async () => {
    prisma.event_attendees.findFirst.mockResolvedValue(null);
    prisma.event_attendees.create.mockResolvedValue({
      id: 'a1',
      event_id: 'e1',
      user_id: 'u1',
      response_status: 'going',
      attended: false,
      responded_at: respondedAt,
      created_at: createdAt,
    });

    const res = await service.rsvp('u1', 'e1', { status: 'going' });

    expect(prisma.event_attendees.findFirst).toHaveBeenCalledWith({
      where: {
        event_id: 'e1',
        tenant_id: 't1',
        user_id: 'u1',
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(prisma.event_attendees.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        event_id: 'e1',
        user_id: 'u1',
        attendee_type: 'user',
        response_status: 'going',
      }),
    });
    expect(prisma.event_attendees.update).not.toHaveBeenCalled();
    expect(res).toEqual({
      id: 'a1',
      event_id: 'e1',
      user_id: 'u1',
      rsvp_status: 'going',
      attended: false,
      rsvp_at: respondedAt.toISOString(),
      created_at: createdAt.toISOString(),
    });
  });

  it('updates the existing attendee row instead of creating a duplicate', async () => {
    prisma.event_attendees.findFirst.mockResolvedValue({ id: 'a9' });
    prisma.event_attendees.update.mockResolvedValue({
      id: 'a9',
      event_id: 'e1',
      user_id: 'u1',
      response_status: 'maybe',
      attended: true,
      responded_at: respondedAt,
      created_at: createdAt,
    });

    const res = await service.rsvp('u1', 'e1', { status: 'maybe' });

    expect(prisma.event_attendees.update).toHaveBeenCalledWith({
      where: { id: 'a9' },
      data: expect.objectContaining({
        response_status: 'maybe',
        responded_at: expect.any(Date),
        updated_at: expect.any(Date),
      }),
    });
    expect(prisma.event_attendees.create).not.toHaveBeenCalled();
    expect(res.rsvp_status).toBe('maybe');
    expect(res.attended).toBe(true);
  });

  it('maps a null responded_at to null rsvp_at', async () => {
    prisma.event_attendees.findFirst.mockResolvedValue(null);
    prisma.event_attendees.create.mockResolvedValue({
      id: 'a2',
      event_id: 'e1',
      user_id: 'u1',
      response_status: 'pending',
      attended: false,
      responded_at: null,
      created_at: createdAt,
    });

    const res = await service.rsvp('u1', 'e1', { status: 'pending' });
    expect(res.rsvp_at).toBeNull();
  });
});
