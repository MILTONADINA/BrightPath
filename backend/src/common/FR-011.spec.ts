import {
  edgeInvocationAdmitted,
  EDGE_FUNCTION_REGISTRY,
} from './edge-function-registry.helper';

/** FR-011: only retained, backend-called, tenant-gated Edge Functions run. */
describe('FR-011 retained Edge Function admission', () => {
  it('admits a retained function for the backend caller', () => {
    expect(edgeInvocationAdmitted('send-sms', 'backend')).toBe(true);
  });

  it('refuses an unregistered function', () => {
    expect(edgeInvocationAdmitted('not-a-function', 'backend')).toBe(false);
  });

  it('refuses a webhook that NestJS owns', () => {
    expect(edgeInvocationAdmitted('mpesa-webhook', 'backend')).toBe(false);
  });

  it('gives every retained function a stable release id and backend-only callers', () => {
    expect(
      Array.from(
        EDGE_FUNCTION_REGISTRY.filter((r) => r.retention === 'RETAINED'),
      ).length,
    ).toBeGreaterThan(0);
    for (const reg of EDGE_FUNCTION_REGISTRY.filter(
      (r) => r.retention === 'RETAINED',
    )) {
      expect(reg.release_id).toMatch(/^EDGE\.[A-Z_]+\.R\d+$/);
      expect(reg.callers).toEqual(['backend']);
    }
  });
});
