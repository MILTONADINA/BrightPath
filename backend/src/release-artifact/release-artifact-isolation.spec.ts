import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * LB-06-F15 / ADR-007 section 3: the release artifact entry replaces
 * `ConfigModule.forRoot` for its whole process (neutralizeEnvValidation) so the
 * module graph loads without reading secrets. That is safe only while nothing
 * but the release-observe script loads it: a server import would switch off
 * environment validation for the running application.
 */
const SRC = join(__dirname, '..');
const OWN = join(SRC, 'release-artifact');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.ts$/.test(name) && !/\.spec\.ts$/.test(name) ? [path] : [];
  });
}

describe('release artifact isolation (LB-06-F15)', () => {
  it('RELEASE-AUTH-AC-001 LB-06-F15: no application source imports the release artifact entry or builder', () => {
    const importers = sources(SRC)
      .filter((path) => !path.startsWith(OWN))
      .filter((path) =>
        /from\s+['"][^'"]*release-artifact\/|require\(\s*['"][^'"]*release-artifact\/|import\(\s*['"][^'"]*release-artifact\//.test(
          readFileSync(path, 'utf8'),
        ),
      )
      .map((path) => relative(SRC, path));
    expect(importers).toEqual([]);
  });
});
