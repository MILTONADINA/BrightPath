import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MiscEventsService } from './misc-events.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MiscEventsService', () => {
  let service: MiscEventsService;
  const prisma = {
    profiles: { findUnique: jest.fn(), findMany: jest.fn() },
    calendar_events: { findFirst: jest.fn() },
    event_attendees: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    event_reminders: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    // Interactive-transaction shim: the callback receives a tx client; hand it
    // the same mock so per-model create assertions still see the calls.
    $transaction: jest.fn((cb) => cb(prisma)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscEventsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscEventsService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.profiles.findMany.mockImplementation(({ where }) =>
      where.id.in.map((id: string) => ({ id })),
    );
    prisma.calendar_events.findFirst.mockResolvedValue({ id: 'ev1' });
  });

  it('throws Forbidden when caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.listAttendees('u1', 'ev1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('lists attendees scoped to tenant and not deleted', async () => {
    prisma.event_attendees.findMany.mockResolvedValue([{ id: 'a1' }]);
    const res = await service.listAttendees('u1', 'ev1');
    expect(res).toEqual([{ id: 'a1' }]);
    expect(prisma.event_attendees.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { event_id: 'ev1', tenant_id: 't1', deleted_at: null },
      }),
    );
  });

  // F-016: the attendee list must be bounded (CLAUDE.md: max 100 per page).
  it('caps the attendee list at 100 rows (no unbounded scan)', async () => {
    prisma.event_attendees.findMany.mockResolvedValue([]);
    await service.listAttendees('u1', 'ev1');
    expect(prisma.event_attendees.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  it('404s adding attendees to an event in another tenant', async () => {
    prisma.calendar_events.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.addAttendees('u1', 'ev1', {
        attendees: [{ attendee_type: 'staff' }],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('creates attendees stamped with the caller tenant', async () => {
    prisma.event_attendees.create.mockResolvedValue({ id: 'a1' });
    await service.addAttendees('u1', 'ev1', {
      attendees: [{ attendee_type: 'staff', user_id: 'u9' }],
    });
    expect(prisma.event_attendees.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        event_id: 'ev1',
        attendee_type: 'staff',
        user_id: 'u9',
        attended: false,
      }),
    });
  });

  it('rejects foreign or fabricated attendee user identities', async () => {
    const foreignUserId = '00000000-0000-4000-8000-000000000099';
    prisma.profiles.findMany.mockResolvedValue([]);
    prisma.event_attendees.findMany.mockResolvedValue([]);
    prisma.event_attendees.create.mockResolvedValue({ id: 'a1' });

    await expect(
      service.addAttendees('u1', 'ev1', {
        attendees: [{ attendee_type: 'staff', user_id: foreignUserId }],
      }),
    ).rejects.toThrow('Event attendee user not found');

    expect(prisma.profiles.findMany).toHaveBeenCalledWith({
      where: { id: { in: [foreignUserId] }, tenant_id: 't1' },
      select: { id: true },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.event_attendees.create).not.toHaveBeenCalled();
  });

  // Finding [9]: the roster fan-out must run inside ONE $transaction so a
  // mid-batch failure cannot commit a partial roster.
  it('wraps the attendee fan-out in a single $transaction (atomic roster)', async () => {
    prisma.event_attendees.findMany.mockResolvedValue([]);
    prisma.event_attendees.create.mockResolvedValue({ id: 'a1' });
    await service.addAttendees('u1', 'ev1', {
      attendees: [
        { attendee_type: 'staff', user_id: 'u9' },
        { attendee_type: 'parent', user_id: 'u10' },
      ],
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    // Both creates happen against the tx client handed to the callback, and
    // the create call order is nested inside the single $transaction call.
    expect(prisma.event_attendees.create).toHaveBeenCalledTimes(2);
    const txOrder = prisma.$transaction.mock.invocationCallOrder[0];
    const createOrder =
      prisma.event_attendees.create.mock.invocationCallOrder[0];
    expect(createOrder).toBeGreaterThan(txOrder);
  });

  it('defaults user_id/response_status/attended when omitted', async () => {
    prisma.event_attendees.create.mockResolvedValue({ id: 'a2' });
    await service.addAttendees('u1', 'ev1', {
      attendees: [{ attendee_type: 'parent' }],
    });
    const data = prisma.event_attendees.create.mock.calls[0][0].data;
    expect(data.user_id).toBeNull();
    expect(data.response_status).toBeNull();
    expect(data.attended).toBe(false);
  });

  it('updateAttendee maps response_status while leaving attended untouched', async () => {
    prisma.event_attendees.findFirst.mockResolvedValue({ id: 'a1' });
    prisma.event_attendees.update.mockResolvedValue({ id: 'a1' });

    await service.updateAttendee('u1', 'a1', { response_status: 'accepted' });

    const data = prisma.event_attendees.update.mock.calls[0][0].data;
    expect(data.response_status).toBe('accepted');
    expect(data.attended).toBeUndefined();
    expect(data.responded_at).toBeInstanceOf(Date);
  });

  it('updateAttendee with an empty dto only stamps timestamps', async () => {
    prisma.event_attendees.findFirst.mockResolvedValue({ id: 'a1' });
    prisma.event_attendees.update.mockResolvedValue({ id: 'a1' });

    await service.updateAttendee('u1', 'a1', {});

    const data = prisma.event_attendees.update.mock.calls[0][0].data;
    expect(data.attended).toBeUndefined();
    expect(data.response_status).toBeUndefined();
    expect(data.updated_at).toBeInstanceOf(Date);
  });

  it('updates an attendee and stamps responded_at', async () => {
    prisma.event_attendees.findFirst.mockResolvedValue({ id: 'a1' });
    prisma.event_attendees.update.mockResolvedValue({
      id: 'a1',
      attended: true,
    });
    const res = await service.updateAttendee('u1', 'a1', { attended: true });
    expect(res).toEqual({ id: 'a1', attended: true });
    expect(prisma.event_attendees.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'a1' },
        data: expect.objectContaining({ attended: true }),
      }),
    );
  });

  it('404s updating an attendee not in the tenant', async () => {
    prisma.event_attendees.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.updateAttendee('u1', 'a1', { attended: true }),
    ).rejects.toThrow(NotFoundException);
  });

  it('creates a reminder', async () => {
    prisma.event_reminders.create.mockResolvedValue({ id: 'r1' });
    await service.createReminder('u1', 'ev1', {
      remindAt: '2026-04-10T08:00:00Z',
      channel: 'email',
    });
    expect(prisma.event_reminders.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        event_id: 'ev1',
        channel: 'email',
      }),
    });
  });

  it('soft-deletes a reminder', async () => {
    prisma.event_reminders.findFirst.mockResolvedValue({ id: 'r1' });
    prisma.event_reminders.update.mockResolvedValue({ id: 'r1' });
    const res = await service.deleteReminder('u1', 'r1');
    expect(res).toEqual({ success: true });
    expect(prisma.event_reminders.update).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: { deleted_at: expect.any(Date) },
    });
  });

  it('404s deleting a reminder not in the tenant', async () => {
    prisma.event_reminders.findFirst.mockResolvedValueOnce(null);
    await expect(service.deleteReminder('u1', 'r1')).rejects.toThrow(
      NotFoundException,
    );
  });
});
