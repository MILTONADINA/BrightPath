import { encodeCreatedAtCursor } from '../../common/keyset-pagination.helper';
import { IctServicesService } from './ict-services.service';
import { IctIntegrationChangesService } from '../integration-changes/ict-integration-changes.service';
import { S1, S2, TENANT, scopeFor } from './ict-admin.test-support';

/**
 * Admin list reads are bounded (1..100), keyset-paged and predicated on the
 * guard's tenant AND granted school leaves only.
 */
describe.each([
  [
    'IctServicesService',
    IctServicesService,
    'ict_service_records',
    'ict.service.read',
  ],
  [
    'IctIntegrationChangesService',
    IctIntegrationChangesService,
    'ict_integration_changes',
    'ict.integration.review',
  ],
] as const)('%s.list', (_n, Svc, model, capability) => {
  let prisma: any;
  let service: any;
  beforeEach(() => {
    prisma = {
      [model]: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    service = new (Svc as any)(prisma, {});
  });

  it('scopes to tenant and granted leaves with default page size', async () => {
    const out = await service.list(
      scopeFor(capability as never, undefined, [S1, S2]),
      {},
    );
    const args = prisma[model].findMany.mock.calls[0][0];
    expect(args.where.tenant_id).toBe(TENANT);
    expect(JSON.stringify(args.where.organization_id)).toContain(S1);
    expect(JSON.stringify(args.where.organization_id)).toContain(S2);
    expect(args.take).toBe(26);
    expect(prisma[model].count).toHaveBeenCalledWith({ where: args.where });
    expect(out.data).toEqual([]);
  });

  it('clamps the limit and applies a keyset cursor', async () => {
    const after = encodeCreatedAtCursor({
      id: 'x',
      created_at: new Date('2026-01-01T00:00:00Z'),
    } as never);
    await service.list(scopeFor(capability as never), { limit: 1000, after });
    const args = prisma[model].findMany.mock.calls[0][0];
    expect(args.take).toBe(101);
    expect(args).toMatchObject({ cursor: { id: 'x' }, skip: 1 });
    await service.list(scopeFor(capability as never), { limit: 0 });
    expect(prisma[model].findMany.mock.calls[1][0].take).toBe(2);
  });
});
