import { SecurityDevicesService } from './security-devices.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SecurityDevicesService', () => {
  let service: SecurityDevicesService;
  const upsert = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    trusted_devices: { upsert, findFirst },
  } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SecurityDevicesService(prisma);
  });

  describe('register', () => {
    it('upserts on the (user_id, fingerprint) unique key', async () => {
      upsert.mockResolvedValue({ id: 'd-1' });
      const result = await service.register('u-1', {
        device_fingerprint: 'fp-1',
        device_name: 'iPhone',
      });
      expect(result).toEqual({ id: 'd-1' });
      const arg = upsert.mock.calls[0][0];
      expect(arg.where).toEqual({
        user_id_device_fingerprint: {
          user_id: 'u-1',
          device_fingerprint: 'fp-1',
        },
      });
      expect(arg.create.user_id).toBe('u-1');
      expect(arg.create.device_name).toBe('iPhone');
      expect(arg.create.last_used_at).toBeInstanceOf(Date);
    });

    it('nulls omitted create fields and leaves update fields undefined', async () => {
      upsert.mockResolvedValue({ id: 'd-1' });
      await service.register('u-1', { device_fingerprint: 'fp-1' });
      const arg = upsert.mock.calls[0][0];
      expect(arg.create.device_name).toBeNull();
      expect(arg.create.browser).toBeNull();
      expect(arg.update.device_name).toBeUndefined();
      expect(arg.update.updated_at).toBeInstanceOf(Date);
    });
  });

  describe('check', () => {
    it('returns { isTrusted: true } when a matching device exists', async () => {
      findFirst.mockResolvedValue({ id: 'd-1' });
      expect(await service.check('u-1', 'fp-1')).toEqual({ isTrusted: true });
      expect(findFirst.mock.calls[0][0].where).toEqual({
        user_id: 'u-1',
        device_fingerprint: 'fp-1',
      });
    });

    it('returns { isTrusted: false } when no device matches', async () => {
      findFirst.mockResolvedValue(null);
      expect(await service.check('u-1', 'fp-x')).toEqual({ isTrusted: false });
    });
  });
});
