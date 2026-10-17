import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { assertCanUpdateCalendarEvent } from './calendar-event-update-authz.helper';

describe('assertCanUpdateCalendarEvent', () => {
  let prisma: { calendar_events: { findFirst: jest.Mock } };
  const schoolScope = { tenantWide: false, organizationIds: ['school-1'] };

  beforeEach(() => {
    prisma = { calendar_events: { findFirst: jest.fn() } };
  });

  it.each(['teacher', 'hod'] as const)(
    'rejects a %s rewriting a principal-created event',
    async (role) => {
      prisma.calendar_events.findFirst.mockResolvedValue({
        id: 'institutional-event',
        organization_id: 'school-1',
        created_by: 'principal-owner',
      });

      await expect(
        assertCanUpdateCalendarEvent(
          prisma as never,
          'institutional-event',
          'tenant-1',
          {
            userId: `${role}-attacker`,
            roles: [role],
            organizationScope: schoolScope,
          },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.calendar_events.findFirst).toHaveBeenCalledTimes(1);
      expect(prisma.calendar_events.findFirst).toHaveBeenCalledWith({
        where: { id: 'institutional-event', tenant_id: 'tenant-1' },
        select: { id: true, organization_id: true, created_by: true },
      });
    },
  );

  it.each(['teacher', 'hod'] as const)(
    'preserves a %s update to their own event',
    async (role) => {
      prisma.calendar_events.findFirst.mockResolvedValue({
        id: 'owned-event',
        organization_id: 'school-1',
        created_by: `${role}-owner`,
      });

      await expect(
        assertCanUpdateCalendarEvent(
          prisma as never,
          'owned-event',
          'tenant-1',
          {
            userId: `${role}-owner`,
            roles: [role],
            organizationScope: schoolScope,
          },
        ),
      ).resolves.toBeUndefined();

      expect(prisma.calendar_events.findFirst).toHaveBeenCalledTimes(1);
      expect(prisma.calendar_events.findFirst.mock.calls[0][0]).toEqual({
        where: { id: 'owned-event', tenant_id: 'tenant-1' },
        select: { id: true, organization_id: true, created_by: true },
      });
    },
  );

  it.each(['admin', 'school_admin', 'principal'] as const)(
    'preserves tenant-wide edits for %s after checking event school ownership',
    async (role) => {
      prisma.calendar_events.findFirst.mockResolvedValue({
        id: 'principal-institutional-event',
        organization_id: 'school-1',
        created_by: 'principal',
      });
      await expect(
        assertCanUpdateCalendarEvent(
          prisma as never,
          'principal-institutional-event',
          'tenant-1',
          {
            userId: `${role}-user`,
            roles: [role],
            organizationScope: schoolScope,
          },
        ),
      ).resolves.toBeUndefined();
      expect(prisma.calendar_events.findFirst).toHaveBeenCalledTimes(1);
    },
  );

  it('returns 404 for a missing teacher-owned event', async () => {
    prisma.calendar_events.findFirst.mockResolvedValue(null);

    await expect(
      assertCanUpdateCalendarEvent(
        prisma as never,
        'missing-event',
        'tenant-1',
        {
          userId: 'teacher-owner',
          roles: ['teacher'],
          organizationScope: schoolScope,
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.calendar_events.findFirst).toHaveBeenCalledTimes(1);
  });

  it('fails closed for an unsupported role even if it created the event', async () => {
    prisma.calendar_events.findFirst.mockResolvedValue({
      created_by: 'nurse-owner',
    });

    await expect(
      assertCanUpdateCalendarEvent(prisma as never, 'owned-event', 'tenant-1', {
        userId: 'nurse-owner',
        roles: ['nurse'],
        organizationScope: schoolScope,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.calendar_events.findFirst).toHaveBeenCalledTimes(0);
  });

  it('rejects a school-A principal mutating a school-B event', async () => {
    prisma.calendar_events.findFirst.mockResolvedValue({
      id: 'school-b-event',
      organization_id: 'school-b',
      created_by: 'principal-b',
    });

    await expect(
      assertCanUpdateCalendarEvent(
        prisma as never,
        'school-b-event',
        'tenant-1',
        {
          userId: 'principal-a',
          roles: ['principal'],
          organizationScope: schoolScope,
        },
      ),
    ).rejects.toThrow('Your role is not scoped to the event school');
  });
});
