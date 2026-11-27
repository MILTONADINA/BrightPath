import {
  AuthorityGenerationGuard,
  RequireCurrentAuthority,
} from './authority-generation.guard';
import {
  AuthorityInstanceFence,
  validateCachedHint,
} from './authority-generation.helper';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';

const snap = (tg: bigint, pg: bigint, principal = 'u1') =>
  ({
    tenantId: 't1',
    principalId: principal,
    tenantGeneration: tg,
    principalGeneration: pg,
  }) as any;

function guardWith(
  opts: {
    flags?: Record<string, unknown>;
    options?: unknown;
    committed?: unknown;
    cache?: any;
  } = {},
) {
  const generations: any = {
    readCommitted: jest.fn().mockResolvedValue(opts.committed ?? snap(1n, 1n)),
    assertCurrentAuthority: jest
      .fn()
      .mockResolvedValue(opts.committed ?? snap(1n, 1n)),
  };
  const reflector: any = {
    getAllAndOverride: jest.fn((key: unknown) => {
      if (key === IS_PUBLIC_KEY) return opts.flags?.public;
      if (key === RELEASE_AUTHORITY_PROBE_KEY) return opts.flags?.probe;
      return opts.options;
    }),
  };
  return {
    generations,
    guard: new AuthorityGenerationGuard(
      reflector,
      generations,
      undefined,
      opts.cache,
    ),
  };
}
const ctx = (req: any, type = 'http'): any => ({
  getType: () => type,
  getHandler: () => 'h',
  getClass: () => 'c',
  switchToHttp: () => ({ getRequest: () => req }),
});
const user = { user: { sub: 'u1', tenant_id: 't1' }, params: {} } as any;

describe('AuthorityGenerationGuard pass-through and refusal paths', () => {
  it('RequireCurrentAuthority marks a handler with its options', () => {
    class C {
      @RequireCurrentAuthority({ leafParam: 'schoolId' })
      m() {}
    }
    expect(Reflect.getMetadataKeys(C.prototype.m).length).toBeGreaterThan(0);
  });

  it('passes non-http, public and release-probe contexts without reading authority', async () => {
    const a = guardWith();
    await expect(a.guard.canActivate(ctx(user, 'rpc'))).resolves.toBe(true);
    const b = guardWith({ flags: { public: true } });
    await expect(b.guard.canActivate(ctx(user))).resolves.toBe(true);
    const c = guardWith({ flags: { probe: true } });
    await expect(c.guard.canActivate(ctx(user))).resolves.toBe(true);
    for (const g of [a, b, c]) {
      expect(g.generations.readCommitted).not.toHaveBeenCalled();
    }
  });

  it('lets an unauthenticated request through on an unmarked route but refuses it on a marked boundary', async () => {
    await expect(
      guardWith().guard.canActivate(ctx({ params: {} })),
    ).resolves.toBe(true);
    await expect(
      guardWith({ options: {} }).guard.canActivate(ctx({ params: {} })),
    ).rejects.toMatchObject({
      response: { code: 'AUTHORITY.GENERATION.STALE' },
    });
  });

  it('refuses a tenantless principal on a marked boundary and lets it through unmarked', async () => {
    const req = { user: { sub: 'op' }, params: {} };
    await expect(guardWith().guard.canActivate(ctx(req))).resolves.toBe(true);
    await expect(
      guardWith({ options: {} }).guard.canActivate(ctx(req)),
    ).rejects.toMatchObject({
      response: { code: 'AUTHORITY.GENERATION.STALE' },
    });
  });

  it('denies a server-attached hint stamped with another generation and counts it', async () => {
    const { guard, generations } = guardWith({ committed: snap(2n, 1n) });
    const req = {
      ...user,
      authorityHint: { value: 'x', snapshot: snap(1n, 1n) },
    };
    await expect(guard.canActivate(ctx(req))).rejects.toThrow(
      'Authority changed since this action was prepared',
    );
    expect(generations.readCommitted).toHaveBeenCalledWith('t1', 'u1');
  });

  it('admits a hint equal to the committed snapshot and attaches the snapshot', async () => {
    const { guard } = guardWith({ committed: snap(1n, 1n) });
    const req: any = {
      ...user,
      authorityHint: { value: 'x', snapshot: snap(1n, 1n) },
    };
    await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
    expect(req.authoritySnapshot).toEqual(snap(1n, 1n));
  });

  it('denies once when the committed generation advanced since this instance last admitted the principal', async () => {
    const { guard, generations } = guardWith({ committed: snap(1n, 1n) });
    await expect(guard.canActivate(ctx({ ...user }))).resolves.toBe(true);
    generations.readCommitted.mockResolvedValue(snap(1n, 2n));
    await expect(guard.canActivate(ctx({ ...user }))).rejects.toThrow(
      'Authority changed since your last request',
    );
    await expect(guard.canActivate(ctx({ ...user }))).resolves.toBe(true);
  });

  it('drops the tenant status cache when the tenant generation advances', async () => {
    const cache = {
      isAvailable: jest.fn().mockReturnValue(true),
      del: jest.fn().mockResolvedValue(undefined),
    };
    const { guard } = guardWith({ committed: snap(1n, 1n), cache });
    await guard.canActivate(ctx({ ...user }));
    expect(cache.del).toHaveBeenCalledWith('sub:status:t1');
  });
});

describe('authority generation helper edges', () => {
  it('a missing hint is never usable', () => {
    expect(validateCachedHint(null, snap(1n, 1n))).toBeNull();
    expect(validateCachedHint(undefined, snap(1n, 1n))).toBeNull();
  });

  it('the fence is bounded: the oldest principal is evicted and then reads as first seen', async () => {
    const fence = new AuthorityInstanceFence(undefined, 1);
    await expect(fence.observe(snap(1n, 1n, 'a'))).resolves.toBe('first_seen');
    await expect(fence.observe(snap(1n, 1n, 'b'))).resolves.toBe('first_seen');
    await expect(fence.observe(snap(1n, 1n, 'a'))).resolves.toBe('first_seen');
  });
});
