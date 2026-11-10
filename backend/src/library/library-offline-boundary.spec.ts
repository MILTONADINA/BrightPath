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
    const offlineLibrary = models.filter(
      (name) => /library/i.test(name) && /offline|queue|intent/i.test(name),
    );
    // library_intents (FR-003 idempotency record) and library_intent_conflicts
    // (FR-013 stored losing intents) are server-side records written by the
    // online API; neither is a client offline queue.
    expect([...offlineLibrary].sort()).toEqual([
      'library_intent_conflicts',
      'library_intents',
    ]);
    for (const model of offlineLibrary) {
      const body =
        schema.match(
          new RegExp(`^model ${model} \\{([\\s\\S]*?)^\\}`, 'm'),
        )?.[1] ?? '';
      const columns = [...body.matchAll(/^\s{2}(\w+)\s/gm)].map((m) => m[1]);
      expect(columns.length).toBeGreaterThan(0);
      expect(
        columns.filter((c) => /payload|body|queue|retry|attempt/i.test(c)),
      ).toEqual([]);
    }
  });
});
