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
    expect(all.filter((r) => r.file.includes('provider-callback'))).toEqual([]);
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
