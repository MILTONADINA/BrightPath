import { resolveSecurityAuditEvent } from './security-audit-resolution.helper';

const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('resolveSecurityAuditEvent', () => {
  it('preserves the first resolver and timestamp across competing calls', async () => {
    const row = {
      id: 'event-cas-regression',
      tenant_id: 'tenant-cas',
      resolved: false as boolean | null,
      resolved_by: null as string | null,
      resolved_at: null as Date | null,
    };
    const updateMany = jest.fn(
      ({ where, data }: { where: { OR?: unknown }; data: typeof row }) => {
        // Model the database predicate: omitting the unresolved-state clause is
        // the historical over-write bug and will let both callers win.
        if (where.OR && row.resolved === true) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      },
    );
    const prisma = {
      security_audit_events: {
        updateMany,
        findFirst: jest.fn(() => ({ ...row })),
      },
    };

    const [first, second] = await Promise.all([
      resolveSecurityAuditEvent(
        prisma as never,
        'tenant-cas',
        'resolver-first-tag',
        row.id,
        TENANT_WIDE,
      ),
      resolveSecurityAuditEvent(
        prisma as never,
        'tenant-cas',
        'resolver-second-tag',
        row.id,
        TENANT_WIDE,
      ),
    ]);

    expect(updateMany).toHaveBeenCalledTimes(2);
    expect(row.id).toBeTruthy();
    expect(row.resolved_by).toBe('resolver-first-tag');
    expect(row.resolved_at).toBeInstanceOf(Date);
    expect(first.resolved_by).toBe('resolver-first-tag');
    expect(second.resolved_by).toBe('resolver-first-tag');
  });

  it('resolves an unresolved tenant event for the legitimate administrator', async () => {
    const event = {
      id: 'event-preservation',
      tenant_id: 'tenant-preservation',
      resolved: false as boolean | null,
      resolved_by: null as string | null,
      resolved_at: null as Date | null,
    };
    const prisma = {
      security_audit_events: {
        updateMany: jest.fn(
          ({
            where,
            data,
          }: {
            where: Record<string, unknown>;
            data: object;
          }) => {
            const admitted =
              where.id === event.id &&
              where.tenant_id === event.tenant_id &&
              Array.isArray(where.OR);
            if (admitted) Object.assign(event, data);
            return { count: admitted ? 1 : 0 };
          },
        ),
        findFirst: jest.fn(() => ({ ...event })),
      },
    };

    const result = await resolveSecurityAuditEvent(
      prisma as never,
      event.tenant_id,
      'admin-preservation',
      event.id,
      TENANT_WIDE,
    );
    expect(event.id).toBeTruthy();
    expect(result.resolved).toBe(true);
    expect(result.resolved_by).toBe('admin-preservation');
    expect(result.resolved_at).toBeInstanceOf(Date);
  });
});
