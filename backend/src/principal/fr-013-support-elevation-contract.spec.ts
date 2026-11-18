import {
  evaluateSupportElevation,
  guardExportChunk,
} from './support-elevation-policy.helper';
import { ATTEMPT, COMPLETE_ELEVATION, NOW } from './support-elevation-fixture.helper';

/**
 * The contract the row must meet if a future decision enables it. Evaluated
 * with `enabled = true` explicitly; production stays disabled (FR-014).
 */
describe('FR-013 exceptional access needs exact purpose, approved target scope and an unexpired elevation', () => {
  const enabled = (attempt = ATTEMPT, elevation = COMPLETE_ELEVATION, now = NOW) =>
    evaluateSupportElevation(attempt, elevation, now, true);

  it('FR-013: all three present -> allowed (contract only, row disabled in V1)', () => {
    expect(enabled()).toEqual({ allowed: true });
  });

  it('FR-013: no elevation, or one held by another operator -> NO_ELEVATION', () => {
    expect(evaluateSupportElevation(ATTEMPT, null, NOW, true)).toEqual({
      allowed: false,
      reason: 'NO_ELEVATION',
    });
    expect(enabled(ATTEMPT, { ...COMPLETE_ELEVATION, operator_id: 'operator-2' })).toEqual({
      allowed: false,
      reason: 'NO_ELEVATION',
    });
  });

  it('FR-013: an unapproved or self-approved elevation -> NOT_APPROVED', () => {
    expect(enabled(ATTEMPT, { ...COMPLETE_ELEVATION, approved_by: null }).allowed).toBe(false);
    expect(enabled(ATTEMPT, { ...COMPLETE_ELEVATION, approved_by: 'operator-1' })).toEqual({
      allowed: false,
      reason: 'NOT_APPROVED',
    });
  });

  it('FR-013: a missing or different purpose -> PURPOSE_MISMATCH', () => {
    expect(enabled({ ...ATTEMPT, purpose: null })).toEqual({ allowed: false, reason: 'PURPOSE_MISMATCH' });
    expect(enabled({ ...ATTEMPT, purpose: 'browse' })).toEqual({ allowed: false, reason: 'PURPOSE_MISMATCH' });
  });

  it('FR-013: another tenant or another school than approved -> SCOPE_MISMATCH', () => {
    expect(enabled({ ...ATTEMPT, targetTenantId: 'tenant-c' })).toEqual({ allowed: false, reason: 'SCOPE_MISMATCH' });
    expect(enabled({ ...ATTEMPT, targetOrganizationId: 'org-b2' })).toEqual({ allowed: false, reason: 'SCOPE_MISMATCH' });
  });

  it('FR-013: expiry during an export stops new disclosure and alerts the access owner', async () => {
    const alerts: string[] = [];
    const alert = (reason: string) => {
      alerts.push(reason);
      return Promise.resolve();
    };
    const chunkTimes = [NOW, NOW + 5 * 60 * 1000, NOW + 10 * 60 * 1000, NOW + 11 * 60 * 1000];
    const sent: number[] = [];
    for (const [i, at] of chunkTimes.entries()) {
      const ok = await guardExportChunk(ATTEMPT, COMPLETE_ELEVATION, at, alert, true);
      if (!ok) break;
      sent.push(i);
    }
    expect(sent).toEqual([0, 1]);
    expect(alerts).toEqual(['EXPIRED']);
  });
});
