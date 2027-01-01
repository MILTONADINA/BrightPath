/**
 * Every HTTP route of wave m is refused in a release-restricted runtime, with
 * the committed catalogue and with the wave m fragment merged into it.
 */
import { HttpException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import {
  routeContext,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_DIGEST } from '../release-catalogue/release-catalogue.tokens';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import {
  ASSIGNMENT_BINDINGS,
  fragmentEntries,
  PURPOSE_BINDINGS,
  waveRoutes,
} from '../disciplinary/wave-m-catalogue.spec-helper';

const saved = process.env.NODE_ENV;
beforeAll(() => {
  process.env.NODE_ENV = 'production';
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.restoreAllMocks();
  if (saved === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = saved;
});

const routes = waveRoutes();
const BINDINGS = [...PURPOSE_BINDINGS, ...ASSIGNMENT_BINDINGS];
const route = (binding: string): CompiledRoute => {
  const found = routes.find((r) => r.binding === binding);
  if (!found) throw new Error(`route not served: ${binding}`);
  return found;
};

/** The real admission service; production admission is not accepted. */
let admission: ReleaseCatalogueAdmissionService;
let disableState: ReleaseDisableStateService;
beforeAll(async () => {
  const module = await Test.createTestingModule({
    providers: [
      ReleaseCatalogueAdmissionService,
      { provide: PrismaService, useValue: {} },
      { provide: RELEASE_CATALOGUE_DIGEST, useValue: 'catalogue-digest' },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabled: async () => false,
          isDisabledFresh: async () => false,
        },
      },
    ],
  }).compile();
  admission = module.get(ReleaseCatalogueAdmissionService);
  disableState = module.get(ReleaseDisableStateService);
});

/** What the two release guards of AppModule decide, in their APP_GUARD order. */
async function releaseDecision(
  target: CompiledRoute,
  entries: readonly CatalogueEntry[],
) {
  const gate = new ReleaseCatalogueGateService(entries, admission);
  const reflector = new Reflector();
  const context = routeContext(target);
  let refusal: unknown = 'served';
  try {
    new ReleaseAdmissionGuard(reflector).canActivate(context);
    await new ReleaseOperationGuard(reflector, disableState, gate).canActivate(
      context,
    );
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const body = error.getResponse();
    const code =
      typeof body === 'object' && 'code' in body ? body.code : undefined;
    refusal = { status: error.getStatus(), code };
  }
  const { verdict } = await gate.evaluate(context);
  return { refusal, catalogueAllows: verdict.allow };
}

const REFUSED = {
  refusal: { status: 503, code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
  catalogueAllows: false,
};

it('the built module serves exactly the six wave routes', () => {
  expect(routes.map((r) => r.binding).sort()).toEqual([...BINDINGS].sort());
});

describe.each([
  ['the committed catalogue', () => RELEASE_CATALOGUE_ENTRIES],
  [
    'the catalogue with the wave m fragment',
    () => [...RELEASE_CATALOGUE_ENTRIES, ...fragmentEntries()],
  ],
])('release-restricted runtime, %s', (_name, entries) => {
  it.each(BINDINGS)('refuses %s', async (binding) => {
    await expect(releaseDecision(route(binding), entries())).resolves.toEqual(
      REFUSED,
    );
  });
});

/** Control: the decision above can tell an admitted entry from a refused one. */
it.each(BINDINGS)('sees an admitted entry planted for %s', async (binding) => {
  const model = RELEASE_CATALOGUE_ENTRIES.find(
    (entry) => entry.binding === 'POST /api/v1/academic/calendar-years',
  );
  if (!model) throw new Error('model entry missing');
  const planted: CatalogueEntry = {
    ...model,
    catalogue_operation_id: 'conduct.planted.route',
    binding,
  };
  jest
    .spyOn(admission, 'admittedOperationIds')
    .mockResolvedValueOnce(new Set(['conduct.planted.route']));
  const decision = await releaseDecision(route(binding), [
    // The committed row of the same binding is set aside for the planted one.
    ...RELEASE_CATALOGUE_ENTRIES.filter((entry) => entry.binding !== binding),
    planted,
  ]);
  expect(decision.catalogueAllows).toBe(true);
});
