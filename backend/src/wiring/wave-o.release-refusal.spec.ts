/**
 * Wiring wave o (AC4): every HTTP route of the wave is refused in a
 * release-restricted runtime, with and without the catalogue fragment. Both
 * global release guards are real; only the stores they read are doubles.
 */
import { HttpException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { releaseAuthorityUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import {
  gateOperation,
  type CatalogueEntry,
} from '../common/release-operation-catalogue.helper';
import {
  compiledRoutesOf,
  routeContext,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import { WAVE_O_CATALOGUE_ENTRIES } from '../release-catalogue/fragments/wave-o.entries';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { buildGateIndex } from '../release-catalogue/release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { WaveOWiringModule } from './wave-o.wiring.module';

const BASE = '/api/v1/academic-publication/policy';
const WAVE_ROUTES = [
  `GET ${BASE}/current`,
  `GET ${BASE}/drafts/pending`,
  `GET ${BASE}/template`,
  `POST ${BASE}/drafts`,
  `POST ${BASE}/drafts/:id/sign`,
];
/** What an activated manifest admits for this wave: nothing is approved. */
const ADMITTED: ReadonlySet<string> = new Set<string>();

const routes = compiledRoutesOf(WaveOWiringModule).filter((r) =>
  r.binding.includes(`${BASE}/`),
);
const routeOf = (binding: string): CompiledRoute => {
  const route = routes.find((r) => r.binding === binding);
  if (!route) throw new Error(`the module serves no ${binding}`);
  return route;
};

/** `SERVED`, or the status of the refusing guard. */
async function decide(
  binding: string,
  entries: readonly CatalogueEntry[],
  admitted: ReadonlySet<string>,
): Promise<'SERVED' | number> {
  const compiled = await Test.createTestingModule({
    providers: [
      ReleaseOperationGuard,
      ReleaseCatalogueGateService,
      { provide: RELEASE_CATALOGUE_ENTRIES_TOKEN, useValue: entries },
      { provide: ReleaseCatalogueAdmissionService, useValue: {} },
      {
        provide: ReleaseDisableStateService,
        useValue: { isDisabledFresh: () => Promise.resolve(false) },
      },
    ],
  }).compile();
  const index = buildGateIndex(entries);
  const admission = new ReleaseAdmissionGuard(
    new Reflector(),
    undefined,
    undefined,
    {
      admitRestricted: (context: ExecutionContext) => {
        const at = compiled.get(ReleaseCatalogueGateService).bindingOf(context);
        const verdict = gateOperation({
          binding: at ?? '',
          catalogue: index,
          admitted,
        });
        return verdict.allow
          ? Promise.resolve(true)
          : Promise.reject(releaseAuthorityUnavailable());
      },
    },
  );
  const context = routeContext(routeOf(binding));
  try {
    await compiled.get(ReleaseOperationGuard).canActivate(context);
    await admission.canActivate(context);
    return 'SERVED';
  } catch (error) {
    if (error instanceof HttpException) return error.getStatus();
    throw error;
  }
}

const withFragment = [
  ...RELEASE_CATALOGUE_ENTRIES,
  ...WAVE_O_CATALOGUE_ENTRIES,
];

describe('AC4 wave o routes in a release-restricted runtime', () => {
  const saved = { ...process.env };
  beforeAll(() => {
    process.env.NODE_ENV = 'production';
  });
  afterAll(() => {
    process.env = saved;
  });

  it('covers every policy route the module serves', () => {
    expect(routes.map((r) => r.binding).sort()).toEqual(WAVE_ROUTES);
  });

  it.each(WAVE_ROUTES)('refuses %s with the compiled catalogue', async (b) => {
    const listed = RELEASE_CATALOGUE_ENTRIES.some((e) => e.binding === b);

    await expect(decide(b, RELEASE_CATALOGUE_ENTRIES, ADMITTED)).resolves.toBe(
      listed ? 503 : 404,
    );
  });

  it.each(WAVE_ROUTES)('refuses %s once the fragment lists it', async (b) => {
    await expect(decide(b, withFragment, ADMITTED)).resolves.not.toBe('SERVED');
  });

  it('would see a planted admission: the same check then reports SERVED', async () => {
    const current = `GET ${BASE}/current`;

    await expect(
      decide(
        current,
        RELEASE_CATALOGUE_ENTRIES,
        new Set(['publication.policy.current.read']),
      ),
    ).resolves.toBe('SERVED');
  });
});
