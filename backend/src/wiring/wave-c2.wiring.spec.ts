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
import { APP_FILTER, APP_GUARD, ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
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

const isToken = (value: unknown): value is Token =>
  typeof value === 'string' ||
  typeof value === 'symbol' ||
  typeof value === 'function';

/** The provider or controller tokens a module declares under `key`. */
function tokens(key: string, module: object): Token[] {
  const declared: unknown = Reflect.getMetadata(key, module);
  if (!Array.isArray(declared)) return [];
  return declared
    .map((entry: unknown) =>
      typeof entry === 'object' && entry !== null && 'provide' in entry
        ? entry.provide
        : entry,
    )
    .filter(isToken);
}

/** `METHOD /api/v1/path` of every handler, read from the controller itself. */
function routes(controller: Type<object>): string[] {
  const root = String(Reflect.getMetadata(PATH_METADATA, controller));
  const prototype: object = controller.prototype;
  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    const handler: unknown = Object.getOwnPropertyDescriptor(
      prototype,
      name,
    )?.value;
    // `constructor` is the class itself and carries the controller's path.
    if (name === 'constructor' || typeof handler !== 'function') return [];
    const path: unknown = Reflect.getMetadata(PATH_METADATA, handler);
    const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
    if (typeof path !== 'string' || typeof method !== 'number') return [];
    const suffix = path === '/' ? '' : `/${path}`;
    return [`${RequestMethod[method]} /api/v1/${root}${suffix}`];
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

/** The application's two release guards in AppModule order, its authority
 * gate over the production uninstalled boot source and the real catalogue
 * (the composition of common/guards/release-enforce-answers.e2e.spec.ts).
 */
async function enforcingApp() {
  const module = await Test.createTestingModule({
    // As UniversityModule does, the university controllers take their services
    // from the lifecycles module; the wave module mounts boarding and HR.
    imports: [WaveC2WiringModule, UniversityLifecyclesModule],
    controllers: [
      UniversityResearchPoliciesController,
      UniversityRegistrationPoliciesController,
      UniversityResearchDecisionsController,
      UniversityQualificationPoliciesController,
      UniversityQualificationFactsController,
    ],
    providers: [
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      {
        provide: RELEASE_AUTHORITY_BOOT,
        useValue: uninstalledBootSource({ NODE_ENV: 'production' }),
      },
      { provide: ReleaseAuthorityStore, useValue: {} },
      {
        provide: ReleaseDisableStateService,
        useValue: { isDisabledFresh: () => Promise.resolve(false) },
      },
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: {
          admittedOperationIds: () => Promise.resolve(new Set<string>()),
        },
      },
      ReleaseCatalogueGateService,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(lifecycleDatabase().prisma)
    .compile();
  const app = module.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

it('every wave route refuses under the release guards and authority gate of a restricted runtime', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const app = await enforcingApp();
  try {
    const admit = jest.spyOn(ReleaseAuthorityGate.prototype, 'admitRestricted');
    const answers: string[] = [];
    const bindings = WAVE_C2_CATALOGUE_ENTRIES.map((entry) => entry.binding);
    for (const binding of bindings) {
      const [method, pattern] = binding.split(' ');
      const path = pattern
        .replace(':schoolId', ids.school)
        .replace(':family', 'lecturer_qualification')
        .replace(':id', ids.programme);
      const call = request(app.getHttpServer());
      const response = await (
        method === 'POST' ? call.post(path) : call.get(path)
      ).send();
      answers.push(`${binding} ${response.status} ${response.body.error.code}`);
    }
    expect(answers).toEqual(
      bindings.map((binding) => `${binding} 503 RELEASE_AUTHORITY_UNAVAILABLE`),
    );
    // The gate decided each one; this is not the guard's no-gate fallback.
    expect(admit).toHaveBeenCalledTimes(29);
    admit.mockRestore();
  } finally {
    await app.close();
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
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
