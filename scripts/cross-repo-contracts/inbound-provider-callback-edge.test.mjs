// Moved from backend/src/integrations/webhooks.FR-010.spec.ts (INV-VERIFY-010).
// The backend-only receipt mount has no supabase/functions, and the original
// existsSync() fallback turned that absence into a pass. Here every listed
// edge function must exist. The backend spec pins the same name list against
// INBOUND_PROVIDER_CALLBACK_ENDPOINTS; this test pins it against the guard source.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { read } from './repo.mjs';

const EDGE = ['mpesa-webhook', 'mtn-webhook', 'airtel-webhook', 'stripe-webhook', 'whatsapp-webhook'];
const TENANT_MARKERS = ['webhook_signing_keys', 'bpwhsec_', 'webhook-signature', 'webhook-timestamp', 'x-brightpath-signature'];

describe('FR-010 tenant and provider secret spaces and code paths are disjoint', () => {
  it('the edge-function list matches the inbound callback guard inventory', () => {
    const guard = read('backend', 'src', 'integrations', 'inbound-provider-callback-separation.guard.ts');
    const names = [...guard.matchAll(/\{\s*name:\s*'([^']+)',\s*kind:\s*'edge-function'/g)].map((m) => m[1]);
    assert.deepEqual(names, EDGE);
  });

  for (const name of EDGE) {
    it(`${name} never reads tenant webhook key material or headers`, () => {
      const src = read('supabase', 'functions', name, 'index.ts').toLowerCase();
      for (const marker of TENANT_MARKERS) assert.ok(!src.includes(marker), `${name}: ${marker}`);
    });
  }
});
