import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { countTicketStats } from './it-support-stats.helper';
import { ItSupportController } from './it-support.controller';
import { ItSupportService } from './it-support.service';
import {
  organizationSettingsWhere,
  updateTicketStatusAtomically,
} from './it-support-ticket-scope.helper';

const SCHOOL_A = {
  tenantWide: false,
  organizationIds: ['school-a'],
} as const;
const TENANT_WIDE = { tenantWide: true, organizationIds: [] } as const;

function harness(
  roleRows: Array<{ role: string; organization_id: string | null }> = [],
) {
  const prisma = {
    tenant_settings: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({
        id: 'ticket-new',
        created_at: new Date('2026-08-25T00:00:00Z'),
      }),
    },
    profiles: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    user_roles: {
      findMany: jest.fn().mockResolvedValue(roleRows),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  return {
    prisma,
    service: new ItSupportService(prisma as never),
  };
}

describe('IT support capability-paired organization boundary', () => {
  it('lets an ordinary requester list only their own tickets', async () => {
    const h = harness([{ role: 'teacher', organization_id: 'school-a' }]);

    await h.service.findTickets('tenant-1', 'teacher-1', { limit: 20 });

    const expectedWhere = {
      tenant_id: 'tenant-1',
      setting_category: { startsWith: 'it_ticket_' },
      AND: [
        {
          OR: [
            {
              settings: {
                path: ['requested_by'],
                equals: 'teacher-1',
              },
            },
          ],
        },
      ],
    };
    expect(h.prisma.tenant_settings.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expectedWhere }),
    );
    expect(h.prisma.tenant_settings.count).toHaveBeenCalledWith({
      where: expectedWhere,
    });
  });

  it('does not let TEACHER@B donate school B to ADMIN@A', async () => {
    const h = harness([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'teacher', organization_id: 'school-b' },
    ]);

    await h.service.findTickets('tenant-1', 'manager-1', { limit: 20 });

    const where = h.prisma.tenant_settings.findMany.mock.calls[0][0].where;
    expect(where.AND[0].OR).toEqual([
      {
        settings: { path: ['requested_by'], equals: 'manager-1' },
      },
      {
        settings: { path: ['organization_id'], equals: 'school-a' },
      },
    ]);
    expect(JSON.stringify(where)).not.toContain('school-b');
  });

  it('preserves the whole queue for a NULL-scoped support technician', async () => {
    const h = harness([
      { role: 'technician', organization_id: null },
      { role: 'teacher', organization_id: 'school-b' },
    ]);

    await h.service.findTickets('tenant-1', 'support-1', { limit: 20 });

    expect(h.prisma.tenant_settings.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-1',
      setting_category: { startsWith: 'it_ticket_' },
    });
  });

  it('stamps create with server-owned profile organization, not DTO data', async () => {
    const h = harness();
    h.prisma.profiles.findFirst.mockResolvedValue({
      organization_id: 'school-a',
    });

    await h.service.createTicket('tenant-1', 'requester-1', {
      title: 'Printer',
      category: 'hardware',
      priority: 'high',
      organization_id: 'school-b',
    } as never);

    expect(h.prisma.tenant_settings.create).toHaveBeenCalledWith({
      data: {
        tenant_id: 'tenant-1',
        setting_category: expect.stringMatching(/^it_ticket_/),
        settings: {
          title: 'Printer',
          description: null,
          category: 'hardware',
          priority: 'high',
          status: 'open',
          requested_by: 'requester-1',
          organization_id: 'school-a',
        },
      },
    });
  });

  it('puts tenant, category and school authority in the atomic final write', async () => {
    const h = harness();

    await expect(
      updateTicketStatusAtomically(
        h.prisma as never,
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
        'resolved',
        SCHOOL_A,
      ),
    ).rejects.toThrow('Ticket not found');

    expect(h.prisma.$queryRaw).toHaveBeenCalledTimes(1);
    const sql = h.prisma.$queryRaw.mock.calls[0][0] as {
      strings: string[];
      values: unknown[];
    };
    const text = sql.strings.join(' ');
    expect(text).toContain('UPDATE tenant_settings');
    expect(text).toContain("settings->>'organization_id' IN");
    expect(text).toContain(
      "LEFT(setting_category, LENGTH('it_ticket_')) = 'it_ticket_'",
    );
    expect(sql.values).toEqual(
      expect.arrayContaining([
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
        'school-a',
      ]),
    );
  });

  it('preserves atomic mutation of legacy tickets for tenant-wide managers', async () => {
    const h = harness();
    h.prisma.$queryRaw.mockResolvedValue([
      {
        id: 'ticket-legacy',
        settings: { title: 'Legacy', status: 'in_progress' },
      },
    ]);

    await expect(
      updateTicketStatusAtomically(
        h.prisma as never,
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
        'in_progress',
        TENANT_WIDE,
      ),
    ).resolves.toMatchObject({ id: 'ticket-legacy' });
    const sql = h.prisma.$queryRaw.mock.calls[0][0] as { strings: string[] };
    const text = sql.strings.join(' ');
    expect(text).not.toContain("settings->>'organization_id'");
    expect(text).not.toContain('AND FALSE');
    expect(organizationSettingsWhere(TENANT_WIDE)).toEqual({});
  });

  it('scopes both ticket statistics and device rows to a manager school', async () => {
    const h = harness();
    h.prisma.$queryRaw.mockResolvedValue([
      { open: 0n, resolved_today: 0n, critical: 0n },
    ]);

    await countTicketStats(
      h.prisma as never,
      'tenant-1',
      new Date('2026-08-25T00:00:00Z'),
      SCHOOL_A,
    );

    const sql = h.prisma.$queryRaw.mock.calls[0][0] as {
      strings: string[];
      values: unknown[];
    };
    expect(sql.strings.join(' ')).toContain("settings->>'organization_id' IN");
    expect(sql.values).toContain('school-a');
    expect(organizationSettingsWhere(SCHOOL_A)).toEqual({
      AND: [
        {
          OR: [
            {
              settings: {
                path: ['organization_id'],
                equals: 'school-a',
              },
            },
          ],
        },
      ],
    });
  });

  it('keeps requester listing open while manager routes admit TECHNICIAN', () => {
    expect(
      Reflect.getMetadata(
        SKIP_ROLES_KEY,
        ItSupportController.prototype.findTickets,
      ),
    ).toBe(true);
    for (const handler of [
      ItSupportController.prototype.getStats,
      ItSupportController.prototype.updateTicketStatus,
      ItSupportController.prototype.findDevices,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toContain(
        UserRole.TECHNICIAN,
      );
    }
  });
});
