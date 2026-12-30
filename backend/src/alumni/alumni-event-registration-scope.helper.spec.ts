import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { cancelScopedEventRegistration } from './alumni-event-registration-scope.helper';

const OWNER = '00000000-0000-4000-8000-00000000000a';
const OTHER = '00000000-0000-4000-8000-00000000000b';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

/**
 * A where-honouring fake: findFirst and update evaluate the WHERE the helper
 * sends, and update throws Prisma's P2025 when it matches no row, exactly
 * like a real unique-where update.
 */
function world(rows: Row[]) {
  const pick = (where: Row) => rows.filter((row) => matches(row, where));
  const registrations = {
    findFirst: jest.fn(async ({ where }: { where: Row }) => {
      const [row] = pick(where);
      return row ? { id: row.id } : null;
    }),
    update: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
      const hit = pick(where);
      if (hit.length !== 1) {
        throw new Prisma.PrismaClientKnownRequestError('not found', {
          code: 'P2025',
          clientVersion: 'test',
        });
      }
      Object.assign(hit[0], data);
      return { id: hit[0].id, attendance_status: hit[0].attendance_status };
    }),
  };
  const prisma = asPrisma({ alumni_event_registrations: registrations });
  return { prisma, rows, registrations };
}

function legacyRow(eventTenant: string): Row {
  return {
    id: 'reg-legacy',
    tenant_id: null,
    attendance_status: 'registered',
    alumni: { tenant_id: eventTenant, student_id: 's-1' },
    alumni_events: { tenant_id: eventTenant },
  };
}

describe('cancelScopedEventRegistration (INV-TENANCY-001, legacy NULL-tenant rows)', () => {
  it('the owning tenant still cancels a legacy registration whose own tenant_id is NULL', async () => {
    const { prisma, rows } = world([legacyRow(OWNER)]);

    const result = await cancelScopedEventRegistration(
      prisma,
      'reg-legacy',
      OWNER,
      TENANT_WIDE,
    );

    expect(result).toEqual({
      id: 'reg-legacy',
      attendance_status: 'cancelled',
    });
    expect(rows[0].attendance_status).toBe('cancelled');
  });

  it('another tenant cannot cancel it: 404 at the read, and the row is untouched', async () => {
    const { prisma, rows } = world([legacyRow(OWNER)]);

    await expect(
      cancelScopedEventRegistration(prisma, 'reg-legacy', OTHER, TENANT_WIDE),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(rows[0].attendance_status).toBe('registered');
  });

  it('the write itself carries the parent tenant: its WHERE never matches another tenant’s row', async () => {
    // Bypass the read (it would 404) so the write predicate is proved alone.
    const { prisma, rows, registrations } = world([legacyRow(OTHER)]);
    registrations.findFirst.mockResolvedValueOnce({
      id: 'reg-legacy',
    });

    await expect(
      cancelScopedEventRegistration(prisma, 'reg-legacy', OWNER, TENANT_WIDE),
    ).rejects.toMatchObject({ code: 'P2025' });
    expect(rows[0].attendance_status).toBe('registered');
    expect(registrations.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'reg-legacy', alumni_events: { tenant_id: OWNER } },
      }),
    );
  });
});
