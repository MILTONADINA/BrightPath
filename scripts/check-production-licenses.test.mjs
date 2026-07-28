import assert from 'node:assert/strict';
import test from 'node:test';

import { findForbiddenLicenses } from './check-production-licenses.mjs';

test('rejects versioned SPDX copyleft identifiers', () => {
  const violations = findForbiddenLicenses({
    'GPL-3.0-only': [{ name: 'gpl-package', versions: ['1.0.0'] }],
    'AGPL-3.0': [{ name: 'agpl-package', versions: ['1.0.0'] }],
    'LGPL-2.1-or-later': [{ name: 'lgpl-package', versions: ['1.0.0'] }],
    AGPLv3: [{ name: 'legacy-spelling-package', versions: ['1.0.0'] }],
  });

  assert.deepEqual(
    violations.map(({ dependency }) => dependency),
    [
      'gpl-package@1.0.0',
      'agpl-package@1.0.0',
      'lgpl-package@1.0.0',
      'legacy-spelling-package@1.0.0',
    ],
  );
});

test('rejects copyleft required by a compound or human-readable value', () => {
  const violations = findForbiddenLicenses({
    '(MIT OR GPL-2.0) AND AGPL-3.0': [
      { name: 'compound-package', versions: ['1.0.0'] },
    ],
    'GNU Affero General Public License v3': [
      { name: 'named-package', versions: ['1.0.0'] },
    ],
  });

  assert.equal(violations.length, 2);
});

test('allows a permissive choice in a dual-license SPDX expression', () => {
  const violations = findForbiddenLicenses({
    '(MIT OR GPL-3.0-or-later)': [
      { name: 'dual-package', versions: ['1.0.0'] },
    ],
  });

  assert.deepEqual(violations, []);
});

test('allows non-copyleft production licenses', () => {
  const violations = findForbiddenLicenses({
    MIT: [{ name: 'mit-package', versions: ['1.0.0'] }],
    'Apache-2.0': [{ name: 'apache-package', versions: ['1.0.0'] }],
    'BSD-3-Clause': [{ name: 'bsd-package', versions: ['1.0.0'] }],
  });

  assert.deepEqual(violations, []);
});

test('rejects a pnpm scanner error envelope instead of treating it as clean', () => {
  assert.throws(
    () => findForbiddenLicenses({
      error: { code: 'ERR_SCAN', message: 'dependency metadata unavailable' },
    }),
    /ERR_SCAN/,
  );
});

test('rejects an empty report instead of treating a scan that found nothing as clean', () => {
  assert.throws(() => findForbiddenLicenses({}), /no production dependencies/);
});
