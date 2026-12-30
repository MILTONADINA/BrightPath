import type { ProviderOperationDecision } from '../common/graph-provider-custody-policy-helper';
import { smsPurposeDenial } from './integrations-capability-status.helper';

/** US-73.5: SMS cannot be enabled without a purpose a decision admits. */
describe('US-73.5 SMS enablement needs an admitted purpose', () => {
  const now = new Date('2026-11-12T00:00:00Z');

  it('refuses when no purpose is given', () => {
    expect(smsPurposeDenial([], undefined, now)).toBe('purpose_not_admitted');
  });

  it('refuses when no decision lists the purpose', () => {
    const d = { admitted_purposes: [] } as unknown as ProviderOperationDecision;
    expect(smsPurposeDenial([d], 'attendance.alert', now)).toBe(
      'purpose_not_admitted',
    );
  });
});
