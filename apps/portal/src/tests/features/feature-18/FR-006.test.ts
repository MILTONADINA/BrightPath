// INV-VERIFY-024-CLASS: Enumerates every portal production source and asserts no offline-queue writer names a finance or aid route.
/**
 * Feature 18 FR-006 (BP-GLOBAL-AC-005): finance adjustments are online-only.
 * The portal queues, caches and replays nothing for finance or aid: no module
 * that writes to an offline queue or cache names a finance/aid route, and the
 * PWA config caches no finance/aid path. A lost response retries online under
 * the same intent (server-side idempotency), never from a client queue.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const portalRoot = path.resolve(__dirname, '../../../..');
const srcRoot = path.join(portalRoot, 'src');

function listSources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === 'tests' ? [] : listSources(full);
    return /\.(?:ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

const QUEUE_WRITERS = /\b(?:addToDB|queueOperation|enqueue(?:Operation|Request|Mutation)?|addToSyncQueue|queueMutation)\s*\(/;
const FINANCE_ROUTE = /['"`/](?:finance|financial|aid)\/(?:settlements|corrections|ledger-reports|exports|approval-policies|collection-policies|plan-agreements|payments|refunds|policies|applications|decisions|credits|appeals)\b/;

describe('FR-006 finance adjustments are online-only in the portal', () => {
  const sources = listSources(srcRoot);

  it('scans portal sources', () => {
    expect(sources.length).toBeGreaterThan(0);
  });

  it('no module that enqueues offline work names a finance or aid route', () => {
    const offenders = sources.filter((file) => {
      const text = readFileSync(file, 'utf8');
      return QUEUE_WRITERS.test(text) && FINANCE_ROUTE.test(text);
    });
    expect(offenders.map((f) => path.relative(portalRoot, f))).toEqual([]);
  });

  it('the PWA config caches no finance or aid path', () => {
    const vite = readFileSync(path.join(portalRoot, 'vite.config.ts'), 'utf8');
    expect(/runtimeCaching[\s\S]*(?:finance|\/aid\/)/.test(vite)).toBe(false);
  });
});
