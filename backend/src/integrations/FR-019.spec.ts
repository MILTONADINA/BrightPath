import type { ProviderOperationDecision } from '../common/graph-provider-custody-policy-helper';
import {
  enableDenial,
  projectProvider,
} from './integrations-capability-status.helper';

const uncontracted = {
  id: 'd-1',
  catalogue_operation_id: 'mpesa.collection',
  provider: 'mpesa',
  evidence: [{ kind: 'sandbox_test', digest: 'abc' }],
} as unknown as ProviderOperationDecision;

/** FR-019: without a target account contract a provider is only a candidate. */
describe('FR-019 provider without an account contract is a candidate', () => {
  const now = new Date('2026-11-12T00:00:00Z');

  it('projects CANDIDATE with no advertised operation when no decision exists', () => {
    expect(projectProvider([], now)).toEqual({
      custody_status: 'CANDIDATE',
      candidate: true,
      advertised_operations: [],
      capabilities: [],
    });
  });

  it('projects CANDIDATE when decisions carry no account_contract evidence', () => {
    const view = projectProvider([uncontracted], now);
    expect(view.candidate).toBe(true);
    expect(view.advertised_operations).toEqual([]);
  });

  it('refuses to enable a candidate provider', () => {
    expect(enableDenial([uncontracted], 'payment', undefined, now)).toBe(
      'candidate_only',
    );
  });
});
