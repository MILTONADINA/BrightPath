// Spec clause: INV-SEC-098 (every outbound call site is the egress guard, a reviewed allowlist
// entry, or a guarded consumer with zero raw sites). The census reads backend/src AND
// supabase/functions, so it runs at repo level, not as a backend jest spec: the canonical
// backend verification mount carries only backend/ (INV-VERIFY-097).
//   node --test scripts/egress-census.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCAN_ROOTS = ['backend/src', 'supabase/functions'];

/**
 * Scanner: finds every outbound network call site in backend/src and
 * supabase/functions. A "site" is one source line that opens or configures an
 * outbound connection (global fetch, axios / Nest HttpService, node http(s)/tls,
 * a raw socket, an SMTP transport, a provider SDK client, a WebSocket).
 */
const SITE_PATTERNS = [
  /(?<![\w.#$])(?:globalThis\.)?fetch\s*\(|globalThis\.fetch\b|(?:\?\?|=)\s*fetch\b(?!\s*[:(])/,
  /\bfrom ['"](?:@nestjs\/)?axios['"]|\baxios\s*\(|\baxios\.(?:get|post|put|patch|delete|head|request)\b|\b(?:this\.)?httpService\.(?:get|post|put|patch|delete|head|request)\b/,
  /\bfrom ['"][^'"]*provider-http-deadline\.helper['"]|\b(?:providerAxios|providerHttp)\.(?:get|post|put|patch|delete|head|request)\b|\bhttp\.(?:get|post)\b/,
  /\bfrom ['"](?:node:)?(?:https?|http2|tls|dgram)['"]|\brequire\(['"](?:node:)?(?:https?|http2|tls|dgram)['"]\)/,
  /\bfrom ['"](?:node:)?net['"]/,
  /\bcreateTransport\s*\(/,
  /^import (?!type )[^;]*\bfrom ['"](?:@anthropic-ai\/sdk|stripe|twilio|@aws-sdk\/[\w-]+)['"]/,
  /^import (?!type )[^;]*\bfrom "npm:(?:stripe|@aws-sdk)[^"]*"|^\} from "npm:@aws-sdk[^"]*"/,
  /\bnew (?:WebSocket|EventSource)\s*\(|\bDeno\.connect(?:Tls)?\s*\(/,
];

/** `node:net` is only a site when it brings a connecting primitive. */
const NET_CONNECTING = /\b(?:connect|createConnection|Socket)\b/;

const TEST_FILE = /\.(?:spec|test|e2e-spec|fixture|spec-helper)\.ts$|_test\.ts$/;

function walk(dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'testing') continue;
      walk(full, out);
    } else if (entry.name.endsWith('.ts') && !TEST_FILE.test(entry.name)) {
      out.push(full);
    }
  }
}

export function isSiteLine(line) {
  const trimmed = line.trim();
  if (/^(?:\/\/|\/\*|\*)/.test(trimmed)) return false;
  return SITE_PATTERNS.some((re) => {
    if (!re.test(line)) return false;
    return !/from ['"](?:node:)?net['"]/.test(line) || NET_CONNECTING.test(line);
  });
}

/** repo-relative file → number of outbound call-site lines. */
export function scanOutboundSites() {
  const files = [];
  for (const root of SCAN_ROOTS) walk(join(REPO_ROOT, root), files);
  const found = new Map();
  for (const file of files) {
    const count = readFileSync(file, 'utf8').split('\n').filter(isSiteLine).length;
    if (count > 0) found.set(relative(REPO_ROOT, file).split(sep).join('/'), count);
  }
  return found;
}

export function readRepoFile(rel) {
  return readFileSync(join(REPO_ROOT, rel), 'utf8');
}

/**
 * INV-SEC-098 egress census. Every outbound call site in backend/src and
 * supabase/functions is either (a) inside the egress guard itself, (b) a
 * reviewed constant- or operator-configured-destination entry below carrying a
 * reason, or (c) a guarded consumer that reaches the network only through the
 * guard. A new site in any other file, or an extra site in a listed file,
 * fails this spec: the author must route it through the guard or add a
 * reviewed entry. Destination classes:
 *   constant        hard-coded provider origin; no tenant or request input
 *   platform-config operator environment / platform settings; never tenant data
 *   not-network     a local callback or type that merely looks like a call
 */
const GUARD_SYMBOL =
  /\b(?:vetProviderEgress|providerEgressGet|resolveAndVet|pinnedHttpsPost|assertSafeFetchUrl)\b/;

const e = (sites, kind, reason) => ({
  sites,
  kind,
  reason,
});
const STRIPE =
  'Stripe API origin is a literal in source; the tenant supplies only a secret key and a path id';
const DARAJA =
  'Safaricom Daraja origin is chosen from a literal pair by a sandbox/production flag, never a tenant URL';
const GOTRUE =
  'Supabase Auth origin validated at boot from platform configuration; not tenant data';

export const ALLOWLIST = {
  'backend/src/common/provider-http-deadline.helper.ts': e(
    6,
    'transport',
    'shared absolute-deadline Axios/Nest transport; destinations are reviewed and counted separately at every caller, never approved by this wrapper'
  ),
  // ---- the guard implementation itself ----------------------------------
  'backend/src/finance/provider-egress.helper.ts': e(
    1,
    'guard',
    'the vetted, pinned, no-redirect HTTPS transport (INV-SEC-081)'
  ),
  'backend/src/queues/provider-webhook-delivery.helper.ts': e(
    1,
    'guard',
    'the pinned-address webhook transport and resolver (feature 76 FR-004)'
  ),
  // ---- guarded consumers that also hold reviewed constant sites ----------
  'backend/src/finance/momo-request-to-pay.helper.ts': e(
    2,
    'mixed',
    'tenant collection_url goes through vetProviderEgress; the axios import and post carry the vetted pinned agent'
  ),
  'backend/src/finance/payment-provider-query-http.helper.ts': e(
    7,
    'mixed',
    'a tenant collection_url uses providerEgressGet; the other six sites target the literal Daraja, MTN and Airtel origins'
  ),
  // ---- backend: loopback scheduler caller ---------------------------------
  'backend/src/cli/call-cron.ts': e(
    1,
    'constant',
    'host cron caller (INV-VERIFY-159): literal loopback origin http://127.0.0.1 with an operator PORT and a registry path from cron-jobs.ts; no tenant or request input'
  ),
  // ---- backend: constant provider origins --------------------------------
  'backend/src/communication/email/email-resend-transport.helper.ts': e(
    1,
    'constant',
    'RESEND_SEND_URL literal https://api.resend.com/emails'
  ),
  'backend/src/finance/finance-gateway-settings.service.ts': e(
    3,
    'constant',
    `${DARAJA}; and the Stripe balance origin is a literal`
  ),
  'backend/src/finance/mpesa-stk-push.helper.ts': e(4, 'constant', DARAJA),
  'backend/src/finance/stripe-payment-intent-request.helper.ts': e(2, 'constant', STRIPE),
  'backend/src/finance/stripe-pending-intent.helper.ts': e(2, 'constant', STRIPE),
  'backend/src/finance/stripe-refund-provider.helper.ts': e(2, 'constant', STRIPE),
  'backend/src/finance/subscription-stripe-provider.helper.ts': e(3, 'constant', STRIPE),
  'backend/src/finance/subscription-mpesa-provider.helper.ts': e(2, 'constant', DARAJA),
  'backend/src/financial/financial-mpesa-daraja.helper.ts': e(
    1,
    'constant',
    'base URL parameter is always the literal Daraja origin chosen by its caller'
  ),
  'backend/src/financial/financial-mpesa-initiation.helper.ts': e(
    1,
    'constant',
    'base URL argument is the literal Daraja origin chosen from the gateway sandbox flag'
  ),
  'backend/src/financial/financial-mpesa-status.service.ts': e(
    1,
    'constant',
    'mpesaBaseUrl is a literal Daraja origin chosen by the MPESA_ENVIRONMENT flag'
  ),
  'backend/src/integrations/integrations-messaging-test.service.ts': e(
    5,
    'constant',
    "the Africa's Talking and Graph origins are literals; the SMTP test vets and pins its resolved address (resolveSafeSmtpAddress) before createTransport"
  ),
  'backend/src/integrations/integrations-test.service.ts': e(
    5,
    'constant',
    'Daraja, Airtel and Stripe test origins are literals chosen by an environment flag'
  ),
  'backend/src/integrations/integrations.module.ts': e(
    1,
    'constant',
    'registers the Nest HttpModule only; the injecting services are listed individually'
  ),
  'backend/src/settings/settings-comms-whatsapp-claim.helper.ts': e(
    1,
    'constant',
    'default transport for the literal graph.facebook.com origin; the tenant phone-number id is URL-encoded into the path'
  ),
  // ---- backend: platform configuration -----------------------------------
  'backend/src/ai/ai-client.ts': e(
    1,
    'platform-config',
    'Anthropic SDK client built from the operator ANTHROPIC_API_KEY; no tenant URL'
  ),
  'backend/src/auth/bff-provider-exchange.helper.ts': e(1, 'platform-config', GOTRUE),
  'backend/src/auth/native-provider-revocation-helper.ts': e(1, 'platform-config', GOTRUE),
  'backend/src/auth/provider-internal-transport.helper.ts': e(
    1,
    'platform-config',
    `${GOTRUE}; backend ceremonies use the validated operator internal origin and only public Auth paths`
  ),
  'backend/src/auth/supabase-jwks.helper.ts': e(
    1,
    'platform-config',
    `${GOTRUE}; redirect: 'error'`
  ),
  'backend/src/auth/web-ceremonies/gotrue-ceremony-provider.helper.ts': e(
    1,
    'platform-config',
    GOTRUE
  ),
  'backend/src/auth/web-ceremonies/gotrue-mfa-provider.helper.ts': e(1, 'platform-config', GOTRUE),
  'backend/src/communication/email/email-smtp-sink.helper.ts': e(
    1,
    'platform-config',
    'SMTP host and port come from operator SMTP_HOST / SMTP_PORT for the local mail catcher, never tenant data'
  ),
  'backend/src/files/usage/files-read-storage.adapter.ts': e(
    1,
    'platform-config',
    'fetches a signed URL the platform itself just minted for its own storage bucket'
  ),
  // ---- backend: not a network call ---------------------------------------
  'backend/src/communication/communication-broadcast-dispatch.util.ts': e(
    1,
    'not-network',
    'a local paging callback parameter named fetch'
  ),
  'backend/src/platform/platform-bulk.util.ts': e(
    1,
    'not-network',
    'a local paging callback parameter named fetch'
  ),
  'backend/src/tertiary/tertiary-db.helper.ts': e(
    1,
    'not-network',
    'a local database-reader callback named fetch'
  ),
  // ---- supabase edge functions: all destinations are literals or platform env
  'supabase/functions/_shared/canonical-mobile-money-settlement.ts': e(
    1,
    'platform-config',
    'POSTs to the platform backend URL from the function environment'
  ),
  'supabase/functions/_shared/canonical-provisioning.ts': e(
    1,
    'platform-config',
    'POSTs to the platform backend URL from the function environment'
  ),
  'supabase/functions/_shared/canonical-stripe-settlement.ts': e(
    1,
    'platform-config',
    'POSTs to the platform backend URL from the function environment'
  ),
  'supabase/functions/onboarding-standalone/canonical-proxy.ts': e(
    1,
    'platform-config',
    'proxies to the platform backend URL from the function environment'
  ),
  'supabase/functions/_shared/mpesa-stk-query.ts': e(2, 'constant', DARAJA),
  'supabase/functions/initiate-mpesa-payment/index.ts': e(2, 'constant', DARAJA),
  'supabase/functions/test-mpesa-connection/index.ts': e(1, 'constant', DARAJA),
  'supabase/functions/initiate-airtel-payment/index.ts': e(
    1,
    'constant',
    'default transport; the Airtel origin is a literal chosen by an environment flag'
  ),
  'supabase/functions/initiate-mtn-payment/index.ts': e(
    1,
    'constant',
    'default transport; mtnBaseUrl returns one of two literal MTN origins'
  ),
  'supabase/functions/mtn-webhook/provider-status.ts': e(
    1,
    'constant',
    'default transport for a re-query against the literal MTN origins with server-held credentials'
  ),
  'supabase/functions/create-stripe-payment-intent/index.ts': e(
    1,
    'constant',
    'Stripe SDK client; the SDK targets api.stripe.com'
  ),
  'supabase/functions/stripe-webhook/index.ts': e(
    1,
    'constant',
    'Stripe SDK client used for signature verification; the SDK targets api.stripe.com'
  ),
  'supabase/functions/test-stripe-connection/index.ts': e(
    1,
    'constant',
    'Stripe SDK client; the SDK targets api.stripe.com'
  ),
  'supabase/functions/send-email-ses/index.ts': e(
    1,
    'platform-config',
    'AWS SES SDK client; region and credentials come from the function environment'
  ),
  'supabase/functions/send-email/index.ts': e(
    2,
    'constant',
    'literal api.resend.com and api.sendgrid.com origins'
  ),
  'supabase/functions/send-invitation-email/index.ts': e(
    2,
    'constant',
    'literal api.resend.com and api.sendgrid.com origins'
  ),
  'supabase/functions/test-email-connection/index.ts': e(
    2,
    'constant',
    'literal api.resend.com and api.sendgrid.com origins'
  ),
  'supabase/functions/send-sms/index.ts': e(
    2,
    'platform-config',
    "Africa's Talking origin is a literal; the Infobip origin is the operator INFOBIP_BASE_URL environment value"
  ),
  'supabase/functions/test-sms-connection/probe.ts': e(
    1,
    'platform-config',
    'default transport; probe origins are literals or the operator Infobip base URL'
  ),
  'supabase/functions/send-whatsapp/index.ts': e(
    1,
    'constant',
    'literal graph.facebook.com origin and a fixed API version'
  ),
  'supabase/functions/test-whatsapp-connection/index.ts': e(
    1,
    'constant',
    'literal graph.facebook.com origin; the phone-number id is URL-encoded'
  ),
  'supabase/functions/store-integration-credentials/whatsapp-claim.ts': e(
    2,
    'constant',
    'default transport for the literal graph.facebook.com origin; the id is URL-encoded'
  ),
};

/** Files that perform tenant- or caller-influenced egress and must have ZERO raw sites. */
export const GUARDED_CONSUMERS = [
  'backend/src/queues/processors/import.processor.ts',
  'backend/src/queues/processors/webhook.processor.ts',
  'backend/src/queues/provider-webhook-delivery.service.ts',
  'backend/src/platform/platform-webhook-test.service.ts',
  'backend/src/integrations/integrations-webhooks-ceremony.helper.ts',
  'backend/src/integrations/integrations-webhooks-keys.service.ts',
];

const found = scanOutboundSites();

describe('INV-SEC-098 outbound call-site census', () => {
  it('every outbound call site is in the guard or on the reviewed allowlist', () => {
    assert.ok(found.size > 0, 'the scanner found no outbound site at all');
    const unreviewed = [...found.keys()].filter((f) => !(f in ALLOWLIST));
    assert.deepEqual(unreviewed, []);
  });

  it('no allowlisted file gained a site (the count is pinned per file)', () => {
    const drift = Object.entries(ALLOWLIST)
      .filter(([f, entry]) => (found.get(f) ?? 0) !== entry.sites)
      .map(([f, entry]) => `${f}: reviewed ${entry.sites}, found ${found.get(f) ?? 0}`);
    assert.deepEqual(drift, []);
  });

  it('every allowlist entry exists and carries a real reason', () => {
    const entries = Object.entries(ALLOWLIST);
    assert.ok(entries.length > 0, 'the allowlist is empty');
    for (const [file, entry] of entries) {
      assert.ok(existsSync(join(REPO_ROOT, file)), `${file} does not exist`);
      assert.ok(entry.reason.trim().length >= 20, `${file}: reason shorter than 20 characters`);
    }
  });

  it('a mixed entry actually references the guard', () => {
    const mixed = Object.entries(ALLOWLIST).filter(([, entry]) => entry.kind === 'mixed');
    assert.ok(mixed.length > 0, 'no mixed entry: this case would prove nothing');
    for (const [file] of mixed) {
      assert.ok(GUARD_SYMBOL.test(readRepoFile(file)), `${file} does not reference the guard`);
    }
  });

  it('tenant-influenced consumers reach the network only through the guard', () => {
    assert.ok(GUARDED_CONSUMERS.length > 0, 'no guarded consumer is listed');
    for (const file of GUARDED_CONSUMERS) {
      assert.equal(found.has(file), false, `${file} holds a raw outbound site`);
      assert.ok(GUARD_SYMBOL.test(readRepoFile(file)), `${file} does not reference the guard`);
    }
  });

  it('the scanner recognises each call-site shape (so a new shape cannot hide)', () => {
    const shapes = [
      "const r = await fetch(url, { method: 'GET' });",
      'return globalThis.fetch(url, init);',
      'fetcher: candidate.fetcher ?? fetch,',
      "import axios from 'axios';",
      'await axios.post(url, body);',
      'await axios.get<Token>(url, config);',
      'firstValueFrom(http.post<Token>(url, body, config));',
      'this.httpService.get(url)',
      'await providerAxios.get(url, config);',
      'await providerAxios.post(url, body, config);',
      'await providerHttp.get<{ access_token?: string }>(http, url, config);',
      'await providerHttp.post(http, url, body, config);',
      "import { providerAxios } from '../common/provider-http-deadline.helper';",
      "import { request } from 'node:https';",
      "import { connect } from 'node:net';",
      'nodemailer.createTransport({ host })',
      'import Stripe from "npm:stripe@14.10.0";',
      'const ws = new WebSocket(url);',
    ];
    for (const line of shapes) assert.deepEqual([line, isSiteLine(line)], [line, true]);
    const benign = [
      "import { isIP } from 'node:net';",
      "import type Anthropic from '@anthropic-ai/sdk';",
      '// await fetch(url) is only a comment',
      ' * fetch(cursor, take) documents a callback',
      'obj.prefetch(x)',
    ];
    for (const line of benign) assert.deepEqual([line, isSiteLine(line)], [line, false]);
  });

  it('retains per-file detection for every wrapped caller and reviews the shared transport', () => {
    const wrapper = 'backend/src/common/provider-http-deadline.helper.ts';
    assert.ok(
      ALLOWLIST[wrapper]?.reason.length >= 20,
      'shared transport must carry a reviewed reason'
    );
    const callers = Object.keys(ALLOWLIST).filter((file) =>
      /\bprovider(?:Axios|Http)\.(?:get|post)\b/.test(readRepoFile(file))
    );
    assert.ok(callers.length >= 8, 'wrapped callers disappeared from the inventory');
    for (const file of callers) {
      const source = readRepoFile(file);
      const count = source.split('\n').filter(isSiteLine).length;
      assert.equal(count, ALLOWLIST[file].sites, `${file}: wrapped caller drift`);
      for (const call of [
        'providerAxios.get(url, config);',
        'providerHttp.post(http, url, body, config);',
      ]) {
        assert.equal(
          `${source}\n${call}`.split('\n').filter(isSiteLine).length,
          count + 1,
          `${file}: new wrapped call hidden`
        );
      }
    }
  });
});
