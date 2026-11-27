import { ClientClaimsService } from './client-claims.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('ClientClaimsService (feature 80)', () => {
  const create = jest.fn().mockResolvedValue({});
  const findMany = jest.fn().mockResolvedValue([]);
  const prisma = {
    client_claims: { create, findMany },
  } as unknown as PrismaService;
  const service = new ClientClaimsService(prisma);
  const scope = { tenantId: 't-1', organizationId: 'o-1' };

  beforeEach(() => jest.clearAllMocks());

  it('FR-019 a device-risk, root/jailbreak or distribution claim grants no authority, telemetry permission or availability', async () => {
    for (const claim_kind of [
      'ROOT_JAILBREAK',
      'DEVICE_INTEGRITY',
      'DISTRIBUTION_CHANNEL',
      'BIOMETRIC_PRESENCE',
    ] as const) {
      const verdict = await service.record(scope, {
        device_ref: 'd',
        claim_kind,
        value: 'trusted',
      });
      expect(verdict).toEqual({
        grants_authority: false,
        grants_telemetry_permission: false,
        grants_availability: false,
      });
    }
  });

  it('FR-019 claims are recorded under the server-derived tenant and school only', async () => {
    await service.record(scope, {
      device_ref: 'd'.repeat(300),
      claim_kind: 'TLS_FAILURE',
      value: 'x'.repeat(200),
    });
    const data = create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      claim_kind: 'TLS_FAILURE',
    });
    expect(data.device_ref).toHaveLength(128);
    expect(data.value).toHaveLength(64);
  });

  it('FR-019 an unknown claim kind is refused', async () => {
    await expect(
      service.record(scope, {
        device_ref: 'd',
        claim_kind: 'ROLE' as never,
        value: 'admin',
      }),
    ).rejects.toThrow('unknown claim kind');
    expect(create).not.toHaveBeenCalled();
  });

  it('FR-019 reads are tenant and school predicated and bounded', async () => {
    await service.recent(scope, 1000);
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: 't-1', organization_id: 'o-1' },
      take: 100,
    });
  });
});
