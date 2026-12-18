import { registerForEventTx } from './alumni-registration.helper';

/**
 * INV-TENANCY-001: every registration read/write inside registerForEventTx is
 * bound to the caller's tenant through the event relation. The fake below
 * honours the `alumni_events: { tenant_id }` predicate the way PostgreSQL
 * would, so a call that drops it sees (and rewrites) another tenant's row.
 */
const TENANT_A = 'tenant-a';
const TENANT_B = 'tenant-b';

type Row = {
  id: string;
  event_id: string;
  alumni_id: string;
  attendance_status: string;
};

function fakeTx(rows: Row[], eventTenant: Record<string, string>) {
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, value]) => {
      if (key === 'alumni_events') {
        const tenant = (value as { tenant_id: string }).tenant_id;
        return eventTenant[row.event_id] === tenant;
      }
      if (value && typeof value === 'object' && 'not' in value) {
        return row[key as keyof Row] !== (value as { not: unknown }).not;
      }
      return row[key as keyof Row] === value;
    });
  const table = {
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        rows.find((row) => matches(row, where)) ?? null,
    ),
    count: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        rows.filter((row) => matches(row, where)).length,
    ),
    update: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Partial<Row>;
      }) => {
        const row = rows.find((candidate) => matches(candidate, where));
        if (!row) throw new Error('P2025 record to update not found');
        Object.assign(row, data);
        return row;
      },
    ),
    create: jest.fn(async ({ data }: { data: Row }) => ({ ...data })),
  };
  return {
    tx: { alumni_event_registrations: table } as never,
    table,
  };
}

describe('registerForEventTx tenant predicates (INV-TENANCY-001)', () => {
  it("never reactivates another tenant's registration for the same ids", async () => {
    const foreign: Row = {
      id: 'reg-b',
      event_id: 'event-1',
      alumni_id: 'alumni-1',
      attendance_status: 'cancelled',
    };
    const { tx, table } = fakeTx([foreign], { 'event-1': TENANT_B });

    await registerForEventTx(tx, {
      alumniId: 'alumni-1',
      eventId: 'event-1',
      tenantId: TENANT_A,
      maxAttendees: null,
    });

    expect(foreign.attendance_status).toBe('cancelled');
    expect(table.update).not.toHaveBeenCalled();
    expect(table.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: TENANT_A }),
      }),
    );
  });

  it("never counts another tenant's registrations against capacity", async () => {
    const foreign: Row = {
      id: 'reg-b',
      event_id: 'event-1',
      alumni_id: 'alumni-2',
      attendance_status: 'registered',
    };
    const { tx, table } = fakeTx([foreign], { 'event-1': TENANT_B });

    await expect(
      registerForEventTx(tx, {
        alumniId: 'alumni-1',
        eventId: 'event-1',
        tenantId: TENANT_A,
        maxAttendees: 1,
      }),
    ).resolves.toBeDefined();
    expect(table.count).toHaveReturnedTimes(1);
    expect(await table.count.mock.results[0].value).toBe(0);
  });

  it('reactivates the same-tenant cancelled registration through the scoped update', async () => {
    const own: Row = {
      id: 'reg-a',
      event_id: 'event-1',
      alumni_id: 'alumni-1',
      attendance_status: 'cancelled',
    };
    const { tx, table } = fakeTx([own], { 'event-1': TENANT_A });

    await registerForEventTx(tx, {
      alumniId: 'alumni-1',
      eventId: 'event-1',
      tenantId: TENANT_A,
      maxAttendees: null,
    });

    expect(own.attendance_status).toBe('registered');
    expect(table.update.mock.calls[0][0].where).toEqual({
      id: 'reg-a',
      alumni_events: { tenant_id: TENANT_A },
    });
  });
});
