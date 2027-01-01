// The census classifies every control-plane table it can meet (feature 36 FR-031).
// Run: node --test scripts/preflight-g3-4-census.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { controlPlaneClasses } from './lib/preflight-g3-4-census.mjs';

test('knows platform_pricing_publications and the other price catalogue tables', () => {
  const classes = controlPlaneClasses([]);
  for (const table of [
    'platform_pricing_publications',
    'platform_price_drafts',
    'platform_price_approvals',
    'platform_price_list_versions',
    'platform_region_map_versions',
    'platform_trial_term_versions',
  ])
    assert.equal(classes.get(table), 'PLATFORM_CATALOGUE', table);
});

test('an allowlist row wins over the built-in class', () => {
  const classes = controlPlaneClasses([{ table: 'platform_pricing_publications', class: 'PUBLIC' }]);
  assert.equal(classes.get('platform_pricing_publications'), 'PUBLIC');
});
