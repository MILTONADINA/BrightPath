import { writeFileSync } from 'node:fs';
import { measureReleaseDisabledCensus } from '../guards/release-operation-disabled.census.G5.5.spec-helper';
import {
  cataloguedTenantRoutesOf,
  measureCatalogueScopeCensus,
} from '../tenancy/G3.3.catalogue-scope-census.spec-helper';
import {
  compiledRoutesOf,
  loadAppModule,
} from './app-module-routes.spec-helper';

/**
 * Not a proof and not matched by the normal testRegex: scripts/census-pins.mjs
 * names this file to run the specs' measuring functions over the real graph.
 */
it('measures the census counts for scripts/census-pins.mjs', () => {
  const out = process.env.CENSUS_PINS_OUT;
  if (!out) throw new Error('CENSUS_PINS_OUT is not set');
  const compiled = compiledRoutesOf(loadAppModule({ fullSurface: true }));
  writeFileSync(
    out,
    JSON.stringify({
      g55: measureReleaseDisabledCensus(compiled),
      g33: measureCatalogueScopeCensus(cataloguedTenantRoutesOf(compiled)),
    }),
  );
}, 180_000);
