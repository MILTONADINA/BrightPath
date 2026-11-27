import { BadRequestException } from '@nestjs/common';
import { SyncDatasetPreloadController } from './sync-dataset-preload.controller';

const T = 'tenant-1';
const U = 'user-1';
describe('SyncDatasetPreloadController', () => {
  const service = {
    preload: jest.fn().mockResolvedValue({ page: 1 }),
    renewLease: jest.fn().mockResolvedValue({ lease: 1 }),
  };
  const ctrl = new SyncDatasetPreloadController(service as never);
  const req = (tenant: string | null = T): any => ({
    user: { sub: U, tenant_id: tenant },
  });
  beforeEach(() => jest.clearAllMocks());

  describe('preload', () => {
    it('passes the JWT identity, query scope and a server clock to the service', async () => {
      const before = Date.now();
      const out = await ctrl.preload(
        req(),
        { datasetId: 'ds' } as any,
        { school_id: 's-1', cursor: 'c', limit: 10 } as any,
      );
      expect(out).toEqual({ page: 1 });
      const [input, now] = service.preload.mock.calls[0];
      expect(input).toEqual({
        datasetId: 'ds',
        principalId: U,
        tenantId: T,
        schoolId: 's-1',
        cursor: 'c',
        limit: 10,
      });
      expect(now).toBeInstanceOf(Date);
      expect(now.getTime()).toBeGreaterThanOrEqual(before);
    });

    it('refuses a token without tenant before calling the service', () => {
      expect(() =>
        ctrl.preload(req(null), { datasetId: 'd' } as any, {} as any),
      ).toThrow(BadRequestException);
      expect(service.preload).not.toHaveBeenCalled();
    });
  });

  describe('renew', () => {
    const params: any = { leaseId: 'l-1' };
    const dto: any = { school_id: 's-1' };

    it('renews with the idempotency header', async () => {
      await expect(
        ctrl.renew(req(), params, dto, 'key-12345678'),
      ).resolves.toEqual({ lease: 1 });
      expect(service.renewLease).toHaveBeenCalledWith(
        'l-1',
        U,
        T,
        's-1',
        expect.any(Date),
      );
    });

    it('accepts the legacy header and prefers the standard one', async () => {
      await ctrl.renew(req(), params, dto, undefined, 'legacy-12345678');
      expect(service.renewLease).toHaveBeenCalledTimes(1);
      await expect(
        ctrl.renew(req(), params, dto, 'key-12345678', 'bad'),
      ).resolves.toBeDefined();
    });

    it.each([undefined, '', 'short', 'has space in it!', 'x'.repeat(129)])(
      'rejects idempotency key %p',
      (k) => {
        expect(() => ctrl.renew(req(), params, dto, k as any)).toThrow(
          'Idempotency-Key header required',
        );
        expect(service.renewLease).not.toHaveBeenCalled();
      },
    );

    it('refuses a token without tenant', () => {
      expect(() => ctrl.renew(req(null), params, dto, 'key-12345678')).toThrow(
        'Tenant context required',
      );
    });
  });
});
