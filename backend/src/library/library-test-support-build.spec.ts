import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Library test fakes carry only test callers. They must be named
 * `*.spec-helper.ts` so the production build excludes them, and no shipped
 * library source may import one.
 */
describe('library test-support files stay out of the production build', () => {
  const backendRoot = join(__dirname, '..', '..');
  const files = readdirSync(__dirname);

  it('tsconfig.build.json excludes every *.spec-helper.ts file', () => {
    const config = JSON.parse(
      readFileSync(join(backendRoot, 'tsconfig.build.json'), 'utf8'),
    ) as { exclude: string[] };
    expect(config.exclude).toContain('**/*.spec-helper.ts');
  });

  it('keeps the fine test database fake under the excluded suffix', () => {
    expect(files).toContain('library-fine-test-db.spec-helper.ts');
    expect(files).not.toContain('library-fine-test-db.helper.ts');
  });

  it('no shipped library source imports a spec-helper', () => {
    const shipped = files.filter(
      (f) =>
        f.endsWith('.ts') &&
        !f.endsWith('.spec.ts') &&
        !f.endsWith('.spec-helper.ts'),
    );
    const offenders = shipped.filter((f) =>
      readFileSync(join(__dirname, f), 'utf8').includes('.spec-helper'),
    );
    expect(offenders).toEqual([]);
  });
});
