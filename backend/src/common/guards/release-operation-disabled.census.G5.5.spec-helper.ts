import { Reflector } from '@nestjs/core';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import type { CompiledRoute } from '../testing/app-module-routes.spec-helper';

/** The G5.5 census measurer, shared by the spec and scripts/census-pins.mjs. */
export interface ReleaseDisabledCensus {
  readonly compiledBindings: number;
  /** Compiled typed (non-GENERIC_SYNC, non-probe) catalogue bindings. */
  readonly typedCatalogueBindings: number;
}

export const typedBindings = new Set(
  RELEASE_CATALOGUE_ENTRIES.filter(
    (e) => e.operation_class !== 'GENERIC_SYNC',
  ).map((e) => e.binding),
);

export const isProbe = (r: CompiledRoute) =>
  new Reflector().getAllAndOverride<boolean>(RELEASE_AUTHORITY_PROBE_KEY, [
    r.handler,
    r.controller,
  ]) === true;

export function measureReleaseDisabledCensus(
  routes: readonly CompiledRoute[],
): ReleaseDisabledCensus {
  return {
    compiledBindings: routes.length,
    typedCatalogueBindings: routes.filter(
      (r) => !isProbe(r) && typedBindings.has(r.binding),
    ).length,
  };
}
