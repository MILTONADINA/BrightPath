import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  enforce,
  legacyRouteDisabled,
  notFound,
  replayOrConflict,
  requestDigest,
  resolveStaffActor,
} from './alumni-onboarding-events-contribution.helper';

describe('alumni onboarding event contribution plumbing', () => {
  it('digests bigints and dates, and replays only the same request', () => {
    const digest = requestDigest({
      b: 1n,
      when: new Date('2026-01-01T00:00:00.000Z'),
      items: [{ z: 1, a: 2 }],
    });
    expect(digest).toHaveLength(64);
    expect(replayOrConflict(null, () => false)).toBeNull();
    expect(replayOrConflict({ id: 1 }, () => true)).toEqual({ id: 1 });
    expect(() => replayOrConflict({ id: 1 }, () => false)).toThrow(
      DomainException,
    );
    expect(notFound().code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(legacyRouteDisabled().code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
  });

  it('audits a refused verdict and resolves a staff actor only inside scope', async () => {
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const actor = {
      tenantId: 'tenant-test-1',
      organizationId: 'org-test-1',
      userId: 'user-1',
    };
    await expect(
      enforce({ prisma: {} as never, audit } as never, actor, 'event.media', {
        ok: false,
        code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ALUMNI_CAPABILITY_MISSING });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-test-1',
        schoolId: 'org-test-1',
        changes: { code: ErrorCode.ALUMNI_CAPABILITY_MISSING, signal: null },
      }),
      { failClosed: true },
    );
    await expect(
      enforce({ prisma: {} as never, audit } as never, actor, 'event.media', {
        ok: true,
        value: 1,
      } as never),
    ).resolves.toBeUndefined();

    const grants = {
      capabilitiesFor: jest
        .fn()
        .mockResolvedValue(new Set(['alumni.event.media.publish'])),
    };
    const req = {
      user: { sub: 'user-1', tenant_id: 'tenant-test-1' },
      organizationScope: { tenantWide: false, organizationIds: ['org-test-1'] },
    };
    await expect(
      resolveStaffActor(req as never, 'org-test-1', grants as never),
    ).resolves.toMatchObject({
      tenantId: 'tenant-test-1',
      organizationId: 'org-test-1',
      userId: 'user-1',
    });
    expect(grants.capabilitiesFor).toHaveBeenCalledWith({
      tenantId: 'tenant-test-1',
      organizationId: 'org-test-1',
      userId: 'user-1',
    });
    await expect(
      resolveStaffActor(req as never, 'other-org', grants as never),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    await expect(
      resolveStaffActor(
        { user: { sub: 'user-1' } } as never,
        'org-test-1',
        grants as never,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.AUTH_TENANT_MISMATCH,
    });
  });
});
