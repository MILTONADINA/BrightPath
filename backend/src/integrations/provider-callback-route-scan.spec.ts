// INV-VERIFY-024-CLASS: Enumerates every backend controller and asserts each public route is on the provider callback allowlist.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { LEGACY_PROVIDER_CALLBACK_ENTRY_POINTS } from './provider-callback-contract.helper';

const SRC = resolve(__dirname, '..');

/**
 * Provider-effect machine routes found on dev after the spec inventory was
 * written. They are outside the FR-001..FR-005 contract too and are listed so
 * this scan stays exhaustive; see the feature-55 open questions.
 */
const UNCONTRACTED_MACHINE_ROUTES = [
  'POST /internal/stripe/reserve-subscription',
  'POST /internal/stripe/reconcile-subscription',
  'POST /internal/stripe/apply-financial-effect',
];

/**
 * Public provider-effect routes owned and contracted by OTHER features. Each
 * authenticates the provider itself (or is disabled) and is named with the
 * clause that binds it, so a new public callback still fails this scan.
 */
const CONTRACTED_ELSEWHERE: Record<string, string> = {
  'POST /payments/providers/:operationId/callbacks':
    'feature 19 FR-023 / US-19.7: signature over the exact raw bytes by the admitted operation adapter',
  'POST /integrations/video/webhooks/:accountRef':
    'feature 72 FR-003 / US-72.3: per-account HMAC over "<timestamp>.<raw body>" from custody',
  'POST /auth/web-session/provider/callback':
    'feature 42 FR-001 / US-42.1: ceremony DISABLED (OWNER-IDENTITY-001), 404 before any provider call',
};

function controllers(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return controllers(path);
    return entry.name.endsWith('.controller.ts') ? [path] : [];
  });
}

/** `METHOD /controller/route` for every decorator-level `@Public()` route. */
function publicRoutes(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  const base = /@Controller\(\s*'([^']*)'/.exec(source)?.[1] ?? '';
  const lines = source.split('\n');
  const out: string[] = [];
  lines.forEach((line, i) => {
    if (line.trim() !== '@Public()') return;
    for (let j = i; j >= Math.max(0, i - 6); j -= 1) {
      const m = /@(Post|Get|Put|Patch|Delete)\(\s*'?([^')]*)'?\s*\)/.exec(
        lines[j],
      );
      if (m) {
        out.push(
          `${m[1].toUpperCase()} /${[base, m[2]].filter(Boolean).join('/')}`,
        );
        return;
      }
    }
  });
  return out;
}

describe('FR-003 route scan: public metadata never stands in for provider authentication', () => {
  const all = controllers(SRC).flatMap((file) =>
    publicRoutes(file).map((route) => ({ file: relative(SRC, file), route })),
  );

  it('FR-003 the provider callback intake route is not marked @Public()', () => {
    // Feature 55's intake lives in this module; other features' callbacks
    // are covered by CONTRACTED_ELSEWHERE below.
    expect(
      all.filter((r) => r.file.startsWith('integrations/provider-callback')),
    ).toEqual([]);
    expect(
      controllers(SRC).some((f) =>
        relative(SRC, f).startsWith('integrations/provider-callback'),
      ),
    ).toBe(true);
  });

  it('FR-003 every public provider-effect route is a named legacy or uncontracted entry point', () => {
    const providerLike = all
      .map((r) => r.route)
      .filter((route) =>
        /webhook|callback|settle|stripe|mpesa|mobile-money/i.test(route),
      );
    const known = new Set<string>([
      ...LEGACY_PROVIDER_CALLBACK_ENTRY_POINTS,
      ...UNCONTRACTED_MACHINE_ROUTES,
      ...Object.keys(CONTRACTED_ELSEWHERE),
    ]);
    expect(providerLike.filter((route) => !known.has(route))).toEqual([]);
  });

  it('FR-003 the five legacy edge-function webhooks are enumerated by name', () => {
    const edge = LEGACY_PROVIDER_CALLBACK_ENTRY_POINTS.filter((p) =>
      p.startsWith('supabase/'),
    );
    expect(edge.map((p) => p.split('/').pop()).sort()).toEqual([
      'airtel-webhook',
      'mpesa-webhook',
      'mtn-webhook',
      'stripe-webhook',
      'whatsapp-webhook',
    ]);
  });
});
