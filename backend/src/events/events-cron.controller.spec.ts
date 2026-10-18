import type { PrismaService } from '../prisma/prisma.service';
import { EventsCronController } from './events-cron.controller';

describe('EventsCronController', () => {
  it('returns bounded cleanup evidence without event payloads', async () => {
    const prisma = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ deleted_count: 1, oldest_expired_at: null }]),
    } as unknown as PrismaService;
    const controller = new EventsCronController(prisma);

    await expect(controller.run()).resolves.toEqual({
      ok: true,
      deleted: 1,
      backlog: false,
      oldest_expired_at: null,
    });
  });
});
