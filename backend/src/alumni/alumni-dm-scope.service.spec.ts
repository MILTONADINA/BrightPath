import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniDmScopeService } from './alumni-dm-scope.service';

const req = (user?: Record<string, unknown>) => ({ user }) as never;

describe('AlumniDmScopeService', () => {
  const grantedOrganizationId = jest.fn();
  const svc = new AlumniDmScopeService({ grantedOrganizationId } as never);
  beforeEach(() => grantedOrganizationId.mockReset());

  it('resolves tenant + actor from the token and the leaf from the grant', async () => {
    grantedOrganizationId.mockResolvedValue('org-1');
    await expect(
      svc.resolve(req({ tenant_id: 't1', sub: 'u1' }), 'x' as never),
    ).resolves.toEqual({
      tenantId: 't1',
      organizationId: 'org-1',
      actorId: 'u1',
    });
    expect(grantedOrganizationId).toHaveBeenCalledWith('t1', 'u1', 'x');
  });

  it('falls back to userId when sub is absent', async () => {
    grantedOrganizationId.mockResolvedValue('org-1');
    const s = await svc.resolve(
      req({ tenant_id: 't1', userId: 'u2' }),
      'x' as never,
    );
    expect(s.actorId).toBe('u2');
  });

  it('fails closed without tenant or actor before any grant lookup', async () => {
    await expect(
      svc.resolve(req({ sub: 'u1' }), 'x' as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      svc.resolve(req({ tenant_id: 't1' }), 'x' as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      svc.resolve(req(undefined), 'x' as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(grantedOrganizationId).not.toHaveBeenCalled();
  });

  it('denies when no capability grant exists', async () => {
    grantedOrganizationId.mockResolvedValue(null);
    await expect(
      svc.resolve(req({ tenant_id: 't1', sub: 'u1' }), 'x' as never),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_DM_CAPABILITY_NOT_GRANTED,
    });
  });

  describe('resolveAny', () => {
    it('returns the first granted capability', async () => {
      grantedOrganizationId
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce('org-2');
      const s = await svc.resolveAny(req({ tenant_id: 't1', sub: 'u1' }), [
        'a',
        'b',
      ] as never);
      expect(s.organizationId).toBe('org-2');
    });

    it('rethrows the last denial when none is granted', async () => {
      grantedOrganizationId.mockResolvedValue(null);
      await expect(
        svc.resolveAny(req({ tenant_id: 't1', sub: 'u1' }), [
          'a',
          'b',
        ] as never),
      ).rejects.toBeInstanceOf(DomainException);
      expect(grantedOrganizationId).toHaveBeenCalledTimes(2);
    });

    it('propagates non-domain errors immediately', async () => {
      await expect(
        svc.resolveAny(req({ sub: 'u1' }), ['a', 'b'] as never),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  it('holds is true only for the same leaf', async () => {
    const scope = { tenantId: 't1', organizationId: 'org-1', actorId: 'u1' };
    grantedOrganizationId
      .mockResolvedValueOnce('org-1')
      .mockResolvedValueOnce('org-9');
    await expect(svc.holds(scope, 'x' as never)).resolves.toBe(true);
    await expect(svc.holds(scope, 'x' as never)).resolves.toBe(false);
  });
});
