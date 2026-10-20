import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { LogsController } from './logs.controller';

/**
 * POST /logs/errors is @Public: a missing user and tenant is legitimate there
 * (pre-login crash reports). It must NOT be refused with 401/403, and it must
 * never forward '' as a tenant — without a tenant nothing is persisted.
 */
describe('logs request identity (public route, no coercion to empty string)', () => {
  const prisma = { $executeRaw: jest.fn() };
  const controller = new LogsController(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('keeps logError routed and @Public', () => {
    const handler = LogsController.prototype.logError;
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBeDefined();
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('errors');
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, handler)).toBe(true);
  });

  it.each([
    ['no user at all', {}],
    ['a user without a tenant', { user: { sub: 'u-1' } }],
    ['a user with an empty tenant', { user: { sub: 'u-1', tenant_id: '' } }],
  ])('does not persist (and does not refuse) %s', async (_label, req) => {
    await expect(
      controller.logError(req as never, { message: 'boom' } as never),
    ).resolves.toEqual({
      success: true,
      note: 'No tenant context; logged to console',
    });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('persists with the verified tenant when one is present', async () => {
    prisma.$executeRaw.mockResolvedValue(1);
    await expect(
      controller.logError(
        { user: { sub: 'u-1', tenant_id: 'tenant-1' } } as never,
        { message: 'boom' } as never,
      ),
    ).resolves.toEqual({ success: true });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });
});
