jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: jest.fn(),
}));

import { UnauthorizedException } from '@nestjs/common';
import { hasValidatedBffPrincipal } from '../bff-request-intake.guard';
import { resolveCeremonyContext } from './ceremony-context.helper';

const binding = {
  userId: 'u-1',
  tenantId: 't-1',
  sessionId: 's-1',
  generation: 3,
};
function deps(
  over: {
    handle?: string | null;
    binding?: object;
    digest?: () => string;
  } = {},
) {
  return {
    policy: {
      sessionHandle: jest
        .fn()
        .mockReturnValue(over.handle === undefined ? 'h' : over.handle),
    },
    store: {
      load: jest.fn().mockResolvedValue({ binding: over.binding ?? binding }),
    },
    crypto: { digestHandle: jest.fn(over.digest ?? (() => 'dig')) },
  };
}
const req = (user: object) => ({ user }) as never;

describe('resolveCeremonyContext', () => {
  beforeEach(() =>
    (hasValidatedBffPrincipal as jest.Mock).mockReturnValue(true),
  );

  it('derives the context from the admitted cookie and live principal', async () => {
    await expect(
      resolveCeremonyContext(
        deps(),
        req({ userId: 'u-1', tenant_id: 't-1', role: 'teacher' }),
      ),
    ).resolves.toEqual({
      userId: 'u-1',
      tenantId: 't-1',
      role: 'teacher',
      sessionId: 's-1',
      generation: 3,
      handleDigest: 'dig',
    });
  });

  it('treats a missing principal tenant as null and matches a null-tenant binding', async () => {
    const d = deps({ binding: { ...binding, tenantId: null } });
    await expect(
      resolveCeremonyContext(d, req({ userId: 'u-1', role: 'r' })),
    ).resolves.toMatchObject({ tenantId: null });
  });

  it('denies anonymous, bearer, unvalidated, cross-user, cross-tenant and undigestable requests', async () => {
    const p = req({ userId: 'u-1', tenant_id: 't-1', role: 'r' });
    await expect(
      resolveCeremonyContext(deps({ handle: null }), p),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    (hasValidatedBffPrincipal as jest.Mock).mockReturnValueOnce(false);
    await expect(resolveCeremonyContext(deps(), p)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      resolveCeremonyContext(
        deps({ binding: { ...binding, userId: 'u-2' } }),
        p,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      resolveCeremonyContext(
        deps({ binding: { ...binding, tenantId: 't-2' } }),
        p,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    const bad = deps({
      digest: () => {
        throw new Error('key');
      },
    });
    await expect(resolveCeremonyContext(bad, p)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
