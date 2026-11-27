import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import {
  TENANT_WEBHOOK_AUTH_HEADERS,
  TENANT_WEBHOOK_SECRET_PREFIX,
  secretSpacesDisjoint,
} from '../common/graph-provider-webhook-delivery-policy-helper';
import {
  INBOUND_PROVIDER_CALLBACK_ENDPOINTS,
  InboundProviderCallbackSeparationGuard,
} from './inbound-provider-callback-separation.guard';

function ctx(headers: Record<string, string>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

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

  it.each([
    'webhook-id',
    'webhook-timestamp',
    'webhook-signature',
    'x-brightpath-signature',
  ])(
    'FR-010 BP-BLUEPRINT-0461-001: the guard refuses a callback carrying tenant header %s in any case',
    (h) => {
      expect(TENANT_WEBHOOK_AUTH_HEADERS).toContain(h);
      const guard = new InboundProviderCallbackSeparationGuard();
      for (const name of [
        h,
        h.toUpperCase(),
        h.replace(/^./, (c) => c.toUpperCase()),
      ]) {
        expect(() => guard.canActivate(ctx({ [name]: 'v1,abc' }))).toThrow(
          UnauthorizedException,
        );
      }
    },
  );

  it('FR-010 BP-BLUEPRINT-0461-001: a provider-only request is accepted', () => {
    const guard = new InboundProviderCallbackSeparationGuard();
    expect(
      guard.canActivate(
        ctx({ authorization: 'Bearer p', 'x-hub-signature-256': 'sha256=ab' }),
      ),
    ).toBe(true);
  });

  it('FR-010 BP-BLUEPRINT-0461-001: provider and tenant secret spaces are disjoint for every endpoint', () => {
    const tenant = [`${TENANT_WEBHOOK_SECRET_PREFIX}abc`];
    for (const e of INBOUND_PROVIDER_CALLBACK_ENDPOINTS) {
      expect(secretSpacesDisjoint([...e.providerSecrets], tenant)).toBe(true);
    }
    expect(
      secretSpacesDisjoint([`${TENANT_WEBHOOK_SECRET_PREFIX}x`], tenant),
    ).toBe(false);
  });
});
