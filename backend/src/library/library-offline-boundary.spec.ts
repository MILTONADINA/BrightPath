import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';

/**
 * FR-010 (BP-GLOBAL-AC-005): the first-school profile is online-only for the
 * library. No native or mobile client carries a library journey, no offline
 * queue or Drift table names a library operation, and the Prisma schema has no
 * offline intent record for library. Absence is asserted against the source
 * tree, so adding a library offline journey later must fail this spec until a
 * release profile names it and its allowlisted operations are reviewed.
 */
const REPO_ROOT = resolve(__dirname, '..', '..', '..');

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === 'build' || entry === '.dart_tool') continue;
      walk(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

const dartFiles = (dir: string) =>
  walk(join(REPO_ROOT, dir)).filter((file) => file.endsWith('.dart'));

describe('FR-010 BP-GLOBAL-AC-005 library is online-only for the first-school profile', () => {
  it('has no library feature folder or library-named file in the Flutter app', () => {
    expect(
      existsSync(
        join(REPO_ROOT, 'apps', 'flutter', 'lib', 'features', 'library'),
      ),
    ).toBe(false);
    const named = walk(join(REPO_ROOT, 'apps', 'flutter', 'lib')).filter(
      (file) =>
        /library/i.test(file.split(/[\\/]/).pop() ?? '') &&
        !file.includes(`${join('lib', 'l10n')}`),
    );
    expect(named).toEqual([]);
  });

  it('queues no library operation in any Flutter or mobile Dart source', () => {
    const offending = [
      ...dartFiles(join('apps', 'flutter', 'lib')),
      ...dartFiles(join('packages', 'dart-sdk', 'mobile')),
    ]
      .filter((file) => !file.includes(`${join('lib', 'l10n')}`))
      .filter((file) =>
        /\/library\/|library_api|LibraryApi/.test(readFileSync(file, 'utf8')),
      );
    expect(offending).toEqual([]);
  });

  it('declares no library offline intent or queue model in the Prisma schema', () => {
    const schema = readFileSync(
      join(REPO_ROOT, 'backend', 'prisma', 'schema.prisma'),
      'utf8',
    );
    const models = [...schema.matchAll(/^model (\w+) \{/gm)].map((m) => m[1]);
    // FR-003 (feature-23): `library_intents` is the server-side idempotency
    // ledger (one row per applied mutation, replay returns the same resource).
    // It is not an offline queue, so it is the only name allowed to match, and
    // only while it carries no queue state (see the next test).
    const serverIdempotencyLedgers = new Set(['library_intents']);
    const offlineLibrary = models.filter(
      (name) =>
        /library/i.test(name) &&
        /offline|queue|intent/i.test(name) &&
        !serverIdempotencyLedgers.has(name),
    );
    expect(offlineLibrary).toEqual([]);
  });

  it('keeps the library_intents idempotency ledger free of queue state (FR-010 vs FR-003)', () => {
    const schema = readFileSync(
      join(REPO_ROOT, 'backend', 'prisma', 'schema.prisma'),
      'utf8',
    );
    const body = /^model library_intents \{([\s\S]*?)^\}/m.exec(schema)?.[1];
    expect(body).toBeDefined();
    const columns = [...(body ?? '').matchAll(/^\s{2}(\w+)\s+\S+/gm)].map(
      (m) => m[1],
    );
    // A queued offline record would carry a lifecycle state, a payload or a
    // device/sync marker; the ledger stores only the applied-effect binding.
    expect(
      columns.filter((name) =>
        /status|state|payload|queue|device|sync|conflict|attempt/i.test(name),
      ),
    ).toEqual([]);
    expect(columns).toEqual(
      expect.arrayContaining(['intent_id', 'digest', 'resource_id']),
    );
  });
});
