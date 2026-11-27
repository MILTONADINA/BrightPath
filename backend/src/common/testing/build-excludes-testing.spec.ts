import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Test-support code under `src/**\/testing/**` must not ship in the production
 * build: `tsconfig.build.json` has to exclude it.
 */
describe('tsconfig.build.json', () => {
  it('excludes every src/**/testing/** directory from the production build', () => {
    const config = JSON.parse(
      readFileSync(
        join(__dirname, '..', '..', '..', 'tsconfig.build.json'),
        'utf8',
      ),
    ) as { exclude: string[] };
    expect(config.exclude).toContain('src/**/testing/**');
  });
});
