// Batch 40 x PR #839 integration: revokeStaleSignIn (ADR-005) must still recognise a sign-in answer
// after ADR-007 §7, where the answer may carry no principal ("operations not enabled"). It parsed the
// answer as a full status before, so a not-enabled answer was silently ignored and never revoked.
import { describe, expect, it, vi } from 'vitest';
import { revokeStaleSignIn } from '@/lib/web-session/stale-sign-in';
import { statusBodyOf, subjectRefOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import type { BffHttpResult } from '@/lib/web-session/bff-session-http';

const CSRF = 'A'.repeat(21) + '_' + 'b'.repeat(20) + '-';
const OTHER = 'C'.repeat(43);
const PRINCIPAL = {
  userId: '00000000-0000-4000-8000-000000000001',
  tenantId: '00000000-0000-4000-8000-000000000002',
  role: 'teacher',
  mustChangePassword: false,
};
const notEnabled = (csrfToken: string): BffHttpResult => ({
  status: 200,
  body: { principal: null, operationsEnabled: false, subjectReference: subjectRefOf(PRINCIPAL.userId), csrfToken },
});
const held = (csrfToken: string): BffHttpResult => ({ status: 200, body: statusBodyOf(PRINCIPAL, csrfToken) });

describe('revokeStaleSignIn after ADR-007 §7', () => {
  it('batch 40 x #839: a not-enabled sign-in answer is revoked when the probe holds its handle', async () => {
    const logout = vi.fn(async () => undefined);
    await revokeStaleSignIn({ result: notEnabled(CSRF), ended: true, ending: null, status: async () => held(CSRF), logout });
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('batch 40 x #839: a full-principal sign-in answer is still revoked when the probe holds its handle', async () => {
    const logout = vi.fn(async () => undefined);
    await revokeStaleSignIn({ result: held(CSRF), ended: true, ending: null, status: async () => held(CSRF), logout });
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('batch 40 x #839: a probe holding another handle is never revoked', async () => {
    const logout = vi.fn(async () => undefined);
    await revokeStaleSignIn({ result: notEnabled(CSRF), ended: true, ending: null, status: async () => held(OTHER), logout });
    expect(logout).not.toHaveBeenCalled();
  });

  it('batch 40 x #839: a refused probe (release 503) revokes nothing', async () => {
    const logout = vi.fn(async () => undefined);
    const refused: BffHttpResult = { status: 503, body: null, releaseRefused: true };
    await revokeStaleSignIn({ result: notEnabled(CSRF), ended: true, ending: null, status: async () => refused, logout });
    expect(logout).not.toHaveBeenCalled();
  });

  it('batch 40 x #839: nothing is probed when no sign-out ended the session', async () => {
    const status = vi.fn(async () => held(CSRF));
    const logout = vi.fn(async () => undefined);
    await revokeStaleSignIn({ result: notEnabled(CSRF), ended: false, ending: null, status, logout });
    expect(status).not.toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();
  });
});
