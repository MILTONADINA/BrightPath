import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertCrossTenantReadAllowed,
  type ElevationDenialAudit,
} from './support-elevation-policy.helper';
import {
  ATTEMPT,
  COMPLETE_ELEVATION,
  NOW,
} from './support-elevation-fixture.helper';

describe('US-37.5 a cross-tenant read without elevation is denied, audited and discloses nothing', () => {
  it('US-37.5: an operator with no elevation is denied with SUPPORT.ELEVATION.REQUIRED (403)', async () => {
    const audits: ElevationDenialAudit[] = [];
    const error = await assertCrossTenantReadAllowed(
      ATTEMPT,
      null,
      NOW,
      (fact) => {
        audits.push(fact);
        return Promise.resolve();
      },
    ).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(DomainException);
    const ex = error as DomainException;
    expect(ex.code).toBe(ErrorCode.SUPPORT_ELEVATION_REQUIRED);
    expect(ex.getStatus()).toBe(403);
    expect(audits).toEqual([
      {
        action: 'support.elevation.denied',
        resource_type: 'support_elevation',
        reason: 'ROW_DISABLED',
      },
    ]);
  });

  it('US-37.5: the denial and its audit carry no target tenant, school or purpose', async () => {
    const audits: ElevationDenialAudit[] = [];
    const error = await assertCrossTenantReadAllowed(
      ATTEMPT,
      COMPLETE_ELEVATION,
      NOW,
      (fact) => {
        audits.push(fact);
        return Promise.resolve();
      },
    ).catch((err: unknown) => err as DomainException);
    const disclosed = JSON.stringify([
      (error as DomainException).getResponse(),
      audits,
    ]);
    for (const secret of ['tenant-b', 'org-b1', 'INCIDENT-4411']) {
      expect(disclosed).not.toContain(secret);
    }
  });

  it('US-37.5: a failing audit write still denies (fail closed)', async () => {
    await expect(
      assertCrossTenantReadAllowed(ATTEMPT, null, NOW, () =>
        Promise.reject(new Error('db down')),
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('US-37.5: a same-tenant read is not a support elevation case', async () => {
    const record = jest.fn();
    await expect(
      assertCrossTenantReadAllowed(
        { ...ATTEMPT, actorTenantId: 'tenant-b' },
        null,
        NOW,
        record,
      ),
    ).resolves.toBeUndefined();
    expect(record).not.toHaveBeenCalled();
  });
});
