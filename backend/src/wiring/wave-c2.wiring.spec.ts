/** Wave c2 wiring: the aggregate module boots and resolves every provider and
 * controller it brings, every route of the wave has one catalogue entry, the
 * application catalogue holds those entries, and listing admits nothing.
 */
import { RequestMethod, type Type } from '@nestjs/common';
import {
  METHOD_METADATA,
  MODULE_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { BoardingAssignmentsModule } from '../boarding/boarding-assignments.module';
import { BoardingPlacementAssignmentsController } from '../boarding/boarding-placement-assignments.controller';
import { BoardingWelfareAssignmentsController } from '../boarding/boarding-welfare-assignments.controller';
import {
  validateCatalogue,
  type CompiledBinding,
} from '../common/release-operation-catalogue.helper';
import { PrismaService } from '../prisma/prisma.service';
import { WAVE_C2_CATALOGUE_ENTRIES } from '../release-catalogue/fragments/wave-c2.entries';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { HrStaffAssignmentsController } from '../staff/hr-staff-assignments.controller';
import { HrStaffAssignmentsModule } from '../staff/hr-staff-assignments.module';
import { ExaminationPoliciesModule } from '../university/examination-policies/examination-policies.module';
import {
  ids,
  lifecycleDatabase,
} from '../university/university-lifecycles-http.spec-helper';
import { UniversityLifecyclesModule } from '../university/university-lifecycles.module';
import { UniversityQualificationFactsController } from '../university/university-qualification-facts.controller';
import { UniversityQualificationPoliciesController } from '../university/university-qualification-policies.controller';
import { UniversityRegistrationPoliciesController } from '../university/university-registration-policies.controller';
import { UniversityResearchDecisionsController } from '../university/university-research-decisions.controller';
import { UniversityResearchPoliciesController } from '../university/university-research-policies.controller';
import { universityTestRequest } from '../university/university-test-context.spec-helper';
import { WaveC2WiringModule } from './wave-c2.wiring.module';

const MODULES = [
  ApproverGrantsModule,
  ExaminationPoliciesModule,
  UniversityLifecyclesModule,
  BoardingAssignmentsModule,
  HrStaffAssignmentsModule,
];

const CONTROLLERS: Type<object>[] = [
  UniversityResearchPoliciesController,
  UniversityRegistrationPoliciesController,
  UniversityResearchDecisionsController,
  UniversityQualificationPoliciesController,
  UniversityQualificationFactsController,
  BoardingWelfareAssignmentsController,
  BoardingPlacementAssignmentsController,
  HrStaffAssignmentsController,
];

type Token = string | symbol | Type<object>;
type Declared = Type<object> | { provide: Token };

const tokens = (key: string, module: object): Token[] =>
  ((Reflect.getMetadata(key, module) as Declared[] | undefined) ?? []).map(
    (entry) => (typeof entry === 'function' ? entry : entry.provide),
  );

/** `METHOD /api/v1/path` of every handler, read from the controller itself. */
function routes(controller: Type<object>): string[] {
  const root = String(Reflect.getMetadata(PATH_METADATA, controller));
  const prototype = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    const handler = prototype[name];
    // `constructor` is the class itself and carries the controller's path.
    if (name === 'constructor' || typeof handler !== 'function') return [];
    const path = Reflect.getMetadata(PATH_METADATA, handler) as
      string | undefined;
    if (path === undefined) return [];
    const method =
      RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as number];
    const suffix = path === '/' ? '' : `/${path}`;
    return [`${method} /api/v1/${root}${suffix}`];
  });
}

const sorted = (values: readonly string[]) => [...values].sort();
const waveIds = new Set(
  WAVE_C2_CATALOGUE_ENTRIES.map((entry) => entry.catalogue_operation_id),
);

it('the aggregate module imports every module of the wave', () => {
  expect(
    Reflect.getMetadata(MODULE_METADATA.IMPORTS, WaveC2WiringModule),
  ).toEqual(expect.arrayContaining(MODULES));
});

it('boots and resolves every provider and controller of the wave', async () => {
  const module = await Test.createTestingModule({
    imports: [WaveC2WiringModule],
  })
    .overrideProvider(PrismaService)
    .useValue(lifecycleDatabase().prisma)
    .compile();
  try {
    const context = ContextIdFactory.create();
    module.registerRequestByContextId(
      universityTestRequest(ids.tenant, ids.publisher, 'admin', ids.school),
      context,
    );
    const wanted = MODULES.flatMap((entry) => [
      ...tokens(MODULE_METADATA.PROVIDERS, entry),
      ...tokens(MODULE_METADATA.CONTROLLERS, entry),
    ]);
    expect(wanted.length).toBeGreaterThan(MODULES.length);
    for (const token of wanted)
      await expect(
        module.resolve(token, context, { strict: false }),
      ).resolves.toBeDefined();
  } finally {
    await module.close();
  }
});

it('every route of the wave has exactly one entry, and every entry a route', () => {
  expect(
    sorted(WAVE_C2_CATALOGUE_ENTRIES.map((entry) => entry.binding)),
  ).toEqual(sorted(CONTROLLERS.flatMap(routes)));
  expect(waveIds.size).toBe(29);
});

it("the entries pass the catalogue's own validation", () => {
  const compiled: CompiledBinding[] = CONTROLLERS.flatMap(routes).map(
    (binding) => ({ binding, artifact_member: 'backend' }),
  );
  expect(
    validateCatalogue(WAVE_C2_CATALOGUE_ENTRIES, compiled, ['backend']),
  ).toMatchObject({ ok: true, findings: [] });
});

it('the application catalogue holds each entry once, as written in the fragment', () => {
  expect(
    RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
      waveIds.has(entry.catalogue_operation_id),
    ),
  ).toEqual(WAVE_C2_CATALOGUE_ENTRIES);
  expect(
    new Set(RELEASE_CATALOGUE_ENTRIES.map((entry) => entry.binding)).size,
  ).toBe(RELEASE_CATALOGUE_ENTRIES.length);
});
