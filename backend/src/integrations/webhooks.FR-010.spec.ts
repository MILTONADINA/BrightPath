import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INBOUND_PROVIDER_CALLBACK_ENDPOINTS } from './inbound-provider-callback-separation.guard';

// Resolved from backend/ so the check runs inside the backend-only receipt mount.
const BACKEND = join(__dirname, '..', '..');
const OUTBOUND_FILES = [
  'src/common/graph-provider-webhook-delivery-policy-helper.ts',
  'src/queues/processors/webhook.processor.ts',
  'src/queues/provider-webhook-delivery.helper.ts',
  'src/integrations/integrations-webhooks.helper.ts',
];

describe('FR-010 tenant and provider secret spaces and code paths are disjoint', () => {
  // The edge-function sources live in supabase/functions, outside this mount;
  // scripts/cross-repo-contracts/inbound-provider-callback-edge.test.mjs reads
  // each of them (INV-VERIFY-010) and pins this same name list.
  it('FR-010 BP-BLUEPRINT-0461-001: the edge-function callback inventory is the one the repository-level proof reads', () => {
    const edge = INBOUND_PROVIDER_CALLBACK_ENDPOINTS.filter(
      (e) => e.kind === 'edge-function',
    ).map((e) => e.name);
    expect(edge).toEqual([
      'mpesa-webhook',
      'mtn-webhook',
      'airtel-webhook',
      'stripe-webhook',
      'whatsapp-webhook',
    ]);
  });

  it('FR-010 BP-BLUEPRINT-0461-001: the outbound signer never reads a provider secret variable', () => {
    const providerVars = INBOUND_PROVIDER_CALLBACK_ENDPOINTS.flatMap((e) => [
      ...e.providerSecrets,
    ]);
    for (const rel of OUTBOUND_FILES) {
      const src = readFileSync(join(BACKEND, rel), 'utf8');
      expect(src).not.toMatch(/process\.env/);
      for (const v of providerVars) expect(src).not.toContain(v);
    }
  });
});
