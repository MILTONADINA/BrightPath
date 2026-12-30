import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

// feature-19 FR-034 PLAN-TABLE-1: the legacy plan table is out of running code.
// INV-VERIFY-024-CLASS: Enumerates every runtime backend source file for one table.
const SRC = join(__dirname, '..');
const USE =
  /\.subscription_plans\b|\b(?:from|join|into|update)\s+(?:"?public"?\.)?"?subscription_plans\b/i;

function runtimeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return runtimeFiles(path);
    return /\.ts$/.test(entry.name) && !/\.(spec|spec-helper)\.ts$/.test(path)
      ? [path]
      : [];
  });
}

const withoutComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

describe('feature-19 FR-034 legacy subscription_plans census', () => {
  it('no runtime file under backend/src reads or writes subscription_plans', () => {
    const files = runtimeFiles(SRC);
    expect(files.length).toBeGreaterThan(1000);
    const users = files
      .filter((file) => USE.test(withoutComments(readFileSync(file, 'utf8'))))
      .map((file) => relative(SRC, file))
      .sort();
    expect(users).toEqual([]);
  });
});
