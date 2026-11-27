import {
  ICT_CAPABILITY as C,
  ICT_OPERATION,
} from '../common/capabilities/ict-support.capabilities';
import type { PrismaService } from '../prisma/prisma.service';
import { ItSupportService } from './it-support.service';
import { resolveIctLeaves } from './devices/ict-devices-scope.helper';
import { ICT_TENANT_LEAF_LIMIT } from './devices/ict-devices.constants';
import {
  FakeIctPrisma,
  LEAF_S1,
  TECHNICIAN,
  TENANT_A,
  grantRows,
  staticGrantSource,
} from './tickets/ict-ticket-test.fixture';

/** Capability hint lists only capabilities held at a leaf or tenant-wide. */
describe('ItSupportService.getCapabilities', () => {
  const actor = { tenantId: TENANT_A, actorId: TECHNICIAN };
  it('reports leaf-held and tenant-wide capabilities only', async () => {
    const grants = staticGrantSource({
      [TECHNICIAN]: [
        ...grantRows([C.TICKET_READ], LEAF_S1),
        ...grantRows([C.INVENTORY_READ], null, true),
      ],
    });
    const service = new ItSupportService(
      new FakeIctPrisma() as unknown as PrismaService,
      grants,
    );
    const out = await service.getCapabilities(actor);
    expect(out.capabilities.sort()).toEqual(
      [C.INVENTORY_READ, C.TICKET_READ].sort(),
    );
  });
  it('reports nothing for an actor without grants', async () => {
    const service = new ItSupportService(
      new FakeIctPrisma() as unknown as PrismaService,
      staticGrantSource({}),
    );
    await expect(service.getCapabilities(actor)).resolves.toEqual({
      capabilities: [],
    });
  });
});

describe('resolveIctLeaves', () => {
  const op = ICT_OPERATION.DEVICE_LIST;
  const actor = { tenantId: TENANT_A, actorId: TECHNICIAN };
  const prismaWith = (rows: { id: string }[]) => ({
    organizations: { findMany: jest.fn().mockResolvedValue(rows) },
  });

  it('returns the granted leaves without a query', async () => {
    const prisma = prismaWith([]);
    const grants = staticGrantSource({
      [TECHNICIAN]: grantRows([op.capability!], LEAF_S1),
    });
    await expect(
      resolveIctLeaves(prisma as never, grants, actor, op),
    ).resolves.toEqual([LEAF_S1]);
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
  });

  it('expands a tenant-wide grant into the tenant own organizations', async () => {
    const prisma = prismaWith([{ id: 'o1' }, { id: 'o2' }]);
    const grants = staticGrantSource({
      [TECHNICIAN]: grantRows([op.capability!], null, true),
    });
    await expect(
      resolveIctLeaves(prisma as never, grants, actor, op),
    ).resolves.toEqual(['o1', 'o2']);
    expect(prisma.organizations.findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: TENANT_A },
      take: ICT_TENANT_LEAF_LIMIT + 1,
    });
  });

  it('fails closed when the tenant has more leaves than the bound', async () => {
    const rows = Array.from({ length: ICT_TENANT_LEAF_LIMIT + 1 }, (_, i) => ({
      id: `o${i}`,
    }));
    const grants = staticGrantSource({
      [TECHNICIAN]: grantRows([op.capability!], null, true),
    });
    await expect(
      resolveIctLeaves(prismaWith(rows) as never, grants, actor, op),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('refuses missing context or no grant', async () => {
    const grants = staticGrantSource({});
    await expect(
      resolveIctLeaves(
        prismaWith([]) as never,
        grants,
        { tenantId: '', actorId: 'a' },
        op,
      ),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      resolveIctLeaves(prismaWith([]) as never, grants, actor, op),
    ).rejects.toMatchObject({ status: 403 });
  });
});
