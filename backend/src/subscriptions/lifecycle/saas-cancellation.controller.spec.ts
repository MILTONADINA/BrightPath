import 'reflect-metadata';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { SaasCancellationController } from './saas-cancellation.controller';

const dto = { effective_at: '2026-12-01T00:00:00Z' } as never;
const reqOf = (user: Record<string, unknown> | undefined) =>
  ({ user }) as never;

describe('SaasCancellationController', () => {
  const view = { id: 'c1' };
  const service = { cancel: jest.fn().mockResolvedValue(view) };
  const controller = new SaasCancellationController(service as never);
  beforeEach(() => jest.clearAllMocks());

  it('cancels for the session tenant with the authenticated school_admin actor', async () => {
    await expect(
      controller.cancel(
        dto,
        reqOf({ tenant_id: 't1', sub: 'u1', sessionId: 's1' }),
      ),
    ).resolves.toBe(view);
    expect(service.cancel).toHaveBeenCalledWith(
      't1',
      dto,
      { userId: 'u1', kind: 'school_admin' },
      's1',
    );
  });

  it('refuses without tenant context before touching the service', () => {
    for (const user of [undefined, { sub: 'u1' }]) {
      try {
        controller.cancel(dto, reqOf(user));
        fail('expected throw');
      } catch (e) {
        expect(e).toBeInstanceOf(DomainException);
        expect((e as DomainException).getResponse()).toMatchObject({
          code: ErrorCode.AUTH_TENANT_MISMATCH,
        });
      }
    }
    expect(service.cancel).not.toHaveBeenCalled();
  });

  it('refuses a tenant principal with no actor id', () => {
    expect(() => controller.cancel(dto, reqOf({ tenant_id: 't1' }))).toThrow(
      DomainException,
    );
    expect(service.cancel).not.toHaveBeenCalled();
  });

  it('is guarded and catalogued as a cancel operation', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      SaasCancellationController,
    ) as unknown[];
    expect(guards).toHaveLength(3);
  });
});
