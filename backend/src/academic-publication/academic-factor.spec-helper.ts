import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';

/** The session guard supplies the snapshot, never a client assurance flag. */
export function academicSession(
  req: object,
  subjectId: string,
  tenantId: string,
  proof = 'live',
) {
  if (proof === 'missing') return;
  const expiresAt = proof === 'expired' ? Date.now() - 1 : Date.now() + 60000;
  const sessionProven = expiresAt > Date.now();
  const snapshot = {
    kind: 'request',
    subjectId,
    tenantId,
    leafSchoolId: null,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: sessionProven ? ('aal2' as const) : ('aal1' as const),
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: new Date().toISOString(),
    mfa: { sessionProven },
  };
  attachSnapshot(req, snapshot);
}
/** Transaction-time database clock and live provider session. */
export function academicAuthorityRows(query: { text?: string }) {
  if (
    query.text?.includes('clock_timestamp') &&
    query.text.includes('epoch_ms')
  )
    return [{ epoch_ms: Date.now(), isolation: 'read committed' }];
  if (query.text?.includes('auth_mfa_elevations'))
    return [
      { factor_id: 'factor-1', elevated_at: new Date(), principal_epoch: 1 },
    ];
  return undefined;
}
