import {
  assertCrossTenantReadAllowed,
  evaluateSupportElevation,
  guardExportChunk,
  type ElevationDenialAudit,
} from './support-elevation-policy.helper';
import {
  ATTEMPT,
  COMPLETE_ELEVATION,
  NOW,
} from './support-elevation-fixture.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * The contract the row must meet if a future decision enables it. Evaluated
 * with `enabled = true` explicitly; production stays disabled (FR-014).
 */
describe('FR-013 exceptional access needs exact purpose, approved target scope and an unexpired elevation', () => {
  const enabled = (
    attempt = ATTEMPT,
    elevation = COMPLETE_ELEVATION,
    now = NOW,
  ) => evaluateSupportElevation(attempt, elevation, now, true);

  it('FR-013: all three present -> allowed (contract only, row disabled in V1)', () => {
    expect(enabled()).toEqual({ allowed: true });
  });

  it('FR-013: no elevation, or one held by another operator -> NO_ELEVATION', () => {
    expect(evaluateSupportElevation(ATTEMPT, null, NOW, true)).toEqual({
      allowed: false,
      reason: 'NO_ELEVATION',
    });
    expect(
      enabled(ATTEMPT, { ...COMPLETE_ELEVATION, operator_id: 'operator-2' }),
    ).toEqual({
      allowed: false,
      reason: 'NO_ELEVATION',
    });
  });

  it('FR-013: an unapproved or self-approved elevation -> NOT_APPROVED', () => {
    expect(
      enabled(ATTEMPT, { ...COMPLETE_ELEVATION, approved_by: null }).allowed,
    ).toBe(false);
    expect(
      enabled(ATTEMPT, { ...COMPLETE_ELEVATION, approved_by: 'operator-1' }),
    ).toEqual({
      allowed: false,
      reason: 'NOT_APPROVED',
    });
  });

  it('FR-013: a missing or different purpose -> PURPOSE_MISMATCH', () => {
    expect(enabled({ ...ATTEMPT, purpose: null })).toEqual({
      allowed: false,
      reason: 'PURPOSE_MISMATCH',
    });
    expect(enabled({ ...ATTEMPT, purpose: 'browse' })).toEqual({
      allowed: false,
      reason: 'PURPOSE_MISMATCH',
    });
  });

  it('FR-013: another tenant or another school than approved -> SCOPE_MISMATCH', () => {
    expect(enabled({ ...ATTEMPT, targetTenantId: 'tenant-c' })).toEqual({
      allowed: false,
      reason: 'SCOPE_MISMATCH',
    });
    expect(enabled({ ...ATTEMPT, targetOrganizationId: 'org-b2' })).toEqual({
      allowed: false,
      reason: 'SCOPE_MISMATCH',
    });
  });

  it('BP-SUPPORT-EXCEPTIONAL-ACCESS-001 denies and audits a cross-tenant read without purpose, scope and unexpired elevation, and stops an export at expiry', async () => {
    const facts: ElevationDenialAudit[] = [];
    const record = (fact: ElevationDenialAudit) => {
      facts.push(fact);
      return Promise.resolve();
    };

    const denied = await assertCrossTenantReadAllowed(
      ATTEMPT,
      null,
      NOW,
      record,
    ).catch((e: unknown) => e);
    expect(denied).toBeInstanceOf(DomainException);
    expect((denied as DomainException).code).toBe(
      ErrorCode.SUPPORT_ELEVATION_REQUIRED,
    );
    expect((denied as DomainException).getStatus()).toBe(403);
    // The denial is separately audited with a reason code only.
    expect(facts).toEqual([
      {
        action: 'support.elevation.denied',
        resource_type: 'support_elevation',
        reason: 'ROW_DISABLED',
      },
    ]);
    const response = JSON.stringify((denied as DomainException).getResponse());
    expect(response).not.toMatch(/tenant-b|org-b1|INCIDENT-4411/);

    // A failing denial audit still denies: the read never proceeds unaudited.
    const stillDenied = await assertCrossTenantReadAllowed(
      ATTEMPT,
      null,
      NOW,
      () => Promise.reject(new Error('audit sink unavailable')),
    ).catch((e: unknown) => e);
    expect((stillDenied as DomainException).code).toBe(
      ErrorCode.SUPPORT_ELEVATION_REQUIRED,
    );

    // A same-tenant read is not exceptional support access at all.
    await expect(
      assertCrossTenantReadAllowed(
        { ...ATTEMPT, actorTenantId: 'tenant-b' },
        null,
        NOW,
        record,
      ),
    ).resolves.toBeUndefined();

    // The contract if the row is ever enabled: the unexpired triple allows,
    // and expiry during an export stops the next chunk and alerts the owner.
    const alerts: string[] = [];
    const alert = (reason: string) => {
      alerts.push(reason);
      return Promise.resolve();
    };
    expect(
      await guardExportChunk(ATTEMPT, COMPLETE_ELEVATION, NOW, alert, true),
    ).toBe(true);
    expect(
      await guardExportChunk(
        ATTEMPT,
        COMPLETE_ELEVATION,
        COMPLETE_ELEVATION.expires_at.getTime(),
        alert,
        true,
      ),
    ).toBe(false);
    expect(alerts).toEqual(['EXPIRED']);
  });

  it('FR-013: expiry during an export stops new disclosure and alerts the access owner', async () => {
    const alerts: string[] = [];
    const alert = (reason: string) => {
      alerts.push(reason);
      return Promise.resolve();
    };
    const chunkTimes = [
      NOW,
      NOW + 5 * 60 * 1000,
      NOW + 10 * 60 * 1000,
      NOW + 11 * 60 * 1000,
    ];
    const sent: number[] = [];
    for (const [i, at] of chunkTimes.entries()) {
      const ok = await guardExportChunk(
        ATTEMPT,
        COMPLETE_ELEVATION,
        at,
        alert,
        true,
      );
      if (!ok) break;
      sent.push(i);
    }
    expect(sent).toEqual([0, 1]);
    expect(alerts).toEqual(['EXPIRED']);
  });
});
