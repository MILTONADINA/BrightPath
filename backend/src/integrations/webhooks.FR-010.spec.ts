import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { INBOUND_PROVIDER_CALLBACK_ENDPOINTS } from './inbound-provider-callback-separation.guard';

const REPO = join(__dirname, '..', '..', '..');
const OUTBOUND_FILES = [
  'backend/src/common/graph-provider-webhook-delivery-policy-helper.ts',
  'backend/src/queues/processors/webhook.processor.ts',
  'backend/src/queues/provider-webhook-delivery.helper.ts',
  'backend/src/integrations/integrations-webhooks.helper.ts',
];
const TENANT_MARKERS = ['webhook_signing_keys', 'bpwhsec_', 'webhook-signature', 'webhook-timestamp', 'x-brightpath-signature'];

describe('FR-010 tenant and provider secret spaces and code paths are disjoint', () => {
  const edge = INBOUND_PROVIDER_CALLBACK_ENDPOINTS.filter((e) => e.kind === 'edge-function');

  it.each(edge.map((e) => [e.name]))('%s never reads tenant webhook key material or headers', (name) => {
    const file = join(REPO, 'supabase', 'functions', name, 'index.ts');
    if (!existsSync(file)) return; // absent from this tree: nothing can cross-use
    const src = readFileSync(file, 'utf8').toLowerCase();
    for (const marker of TENANT_MARKERS) expect(src).not.toContain(marker);
  });

  it('the outbound signer never reads a provider secret variable', () => {
    const providerVars = INBOUND_PROVIDER_CALLBACK_ENDPOINTS.flatMap((e) => [...e.providerSecrets]);
    for (const rel of OUTBOUND_FILES) {
      const src = readFileSync(join(REPO, rel), 'utf8');
      expect(src).not.toMatch(/process\.env/);
      for (const v of providerVars) expect(src).not.toContain(v);
    }
  });
});
