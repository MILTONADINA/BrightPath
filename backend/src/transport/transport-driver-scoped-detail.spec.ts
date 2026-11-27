import { ForbiddenException } from '@nestjs/common';
import { assertDriverScopedDetail } from './transport-driver-scope.helper';
import { resolveTransportOrganizationScope } from './transport-read-organization-scope.helper';

jest.mock('./transport-read-organization-scope.helper', () => ({
  ...jest.requireActual('./transport-read-organization-scope.helper'),
  resolveTransportOrganizationScope: jest.fn(),
}));
const resolveScope = resolveTransportOrganizationScope as jest.Mock;

const req = (
  roles: string[] | undefined,
  user: Record<string, unknown> | undefined = { tenant_id: 't1', sub: 'u1' },
) => ({ authorizedRoles: roles, user }) as never;

function prismaWith(
  opts: {
    assigned?: Array<{
      id: string;
      vehicle_id: string;
      route_id: string | null;
    }>;
    row?: unknown;
  } = {},
) {
  return {
    driver_vehicle_assignments: {
      findMany: jest.fn().mockResolvedValue(opts.assigned ?? []),
    },
    transport_vehicles: {
      findFirst: jest.fn().mockResolvedValue(opts.row ?? null),
    },
    transport_routes: {
      findFirst: jest.fn().mockResolvedValue(opts.row ?? null),
    },
  };
}

describe('assertDriverScopedDetail (per-school driver authority)', () => {
  beforeEach(() => resolveScope.mockReset());

  it('is a no-op for callers without driver authority (no reads at all)', async () => {
    const p = prismaWith();
    await expect(
      assertDriverScopedDetail(p as never, req(['teacher']), 'vehicle', 'v1'),
    ).resolves.toBeUndefined();
    await expect(
      assertDriverScopedDetail(p as never, req(undefined), 'vehicle', 'v1'),
    ).resolves.toBeUndefined();
    expect(p.driver_vehicle_assignments.findMany).not.toHaveBeenCalled();
  });

  it('a pure driver may read only a vehicle they are assigned to, and only a route they are assigned to', async () => {
    const p = prismaWith({
      assigned: [{ id: 'a1', vehicle_id: 'v1', route_id: 'r1' }],
    });
    await expect(
      assertDriverScopedDetail(p as never, req(['driver']), 'vehicle', 'v1'),
    ).resolves.toBeUndefined();
    await expect(
      assertDriverScopedDetail(p as never, req(['driver']), 'route', 'r1'),
    ).resolves.toBeUndefined();
    await expect(
      assertDriverScopedDetail(p as never, req(['driver']), 'vehicle', 'v9'),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      assertDriverScopedDetail(p as never, req(['driver']), 'route', 'v1'),
    ).rejects.toThrow('Driver is not assigned to this route');
    expect(resolveScope).not.toHaveBeenCalled();
  });

  it('requires tenant and actor identity', async () => {
    const p = prismaWith();
    await expect(
      assertDriverScopedDetail(
        p as never,
        req(['driver'], { sub: 'u1' }),
        'vehicle',
        'v1',
      ),
    ).rejects.toBeDefined();
    await expect(
      assertDriverScopedDetail(
        p as never,
        req(['driver'], { tenant_id: 't1' }),
        'vehicle',
        'v1',
      ),
    ).rejects.toBeDefined();
    await expect(
      assertDriverScopedDetail(
        p as never,
        req(['driver'], undefined),
        'vehicle',
        'v1',
      ),
    ).rejects.toBeDefined();
  });

  it('a driver who also holds another role keeps access to a vehicle in a school the other role covers', async () => {
    resolveScope.mockResolvedValue({
      tenantWide: false,
      organizationIds: ['orgA'],
    });
    const p = prismaWith({ row: { organization_id: 'orgA' } });
    await expect(
      assertDriverScopedDetail(
        p as never,
        req(['driver', 'transport_manager']),
        'vehicle',
        'v1',
      ),
    ).resolves.toBeUndefined();
    expect(p.transport_vehicles.findFirst).toHaveBeenCalledWith({
      where: { id: 'v1', tenant_id: 't1' },
      select: { organization_id: true },
    });
    expect(p.driver_vehicle_assignments.findMany).not.toHaveBeenCalled();
  });

  it('uses the route table and route-list roles for kind=route', async () => {
    resolveScope.mockResolvedValue({
      tenantWide: false,
      organizationIds: ['orgA'],
    });
    const p = prismaWith({ row: { organization_id: 'orgA' } });
    await assertDriverScopedDetail(
      p as never,
      req(['driver', 'transport_manager']),
      'route',
      'r1',
    );
    expect(p.transport_routes.findFirst).toHaveBeenCalled();
    expect(p.transport_vehicles.findFirst).not.toHaveBeenCalled();
  });

  it('a record in a school ONLY the driver row covers still needs the open assignment', async () => {
    resolveScope.mockResolvedValue({
      tenantWide: false,
      organizationIds: ['orgA'],
    });
    const p = prismaWith({ row: { organization_id: 'orgB' }, assigned: [] });
    await expect(
      assertDriverScopedDetail(
        p as never,
        req(['driver', 'teacher']),
        'vehicle',
        'v1',
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(p.driver_vehicle_assignments.findMany).toHaveBeenCalled();
  });

  it('an unknown record falls through to the scoped lookup (which answers 404)', async () => {
    resolveScope.mockResolvedValue({ tenantWide: true, organizationIds: [] });
    const p = prismaWith({ row: null });
    await expect(
      assertDriverScopedDetail(
        p as never,
        req(['driver', 'teacher']),
        'vehicle',
        'nope',
      ),
    ).resolves.toBeUndefined();
  });

  it('when the other role grants no school scope (forbidden), falls back to the assignment gate; other errors propagate', async () => {
    resolveScope.mockRejectedValue(new ForbiddenException('no scope'));
    const p = prismaWith({
      assigned: [{ id: 'a1', vehicle_id: 'v1', route_id: null }],
    });
    await expect(
      assertDriverScopedDetail(
        p as never,
        req(['driver', 'teacher']),
        'vehicle',
        'v1',
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertDriverScopedDetail(
        p as never,
        req(['driver', 'teacher']),
        'vehicle',
        'v2',
      ),
    ).rejects.toThrow(ForbiddenException);
    const boom = new Error('db down');
    resolveScope.mockRejectedValue(boom);
    await expect(
      assertDriverScopedDetail(
        p as never,
        req(['driver', 'teacher']),
        'vehicle',
        'v1',
      ),
    ).rejects.toBe(boom);
  });
});
