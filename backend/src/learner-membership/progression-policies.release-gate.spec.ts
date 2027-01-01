import {
  Logger,
  ServiceUnavailableException,
  type INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue/release-catalogue-gate.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { moduleControllers } from '../common/testing/feature-route-dto-census.spec-helper';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { PrismaService } from '../prisma/prisma.service';
import { requestBinding } from '../release-catalogue/release-catalogue-binding.helper';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { LearnerMembershipOperationGuard } from './learner-membership-operation.guard';
import {
  ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
  LEARNER_MEMBERSHIP_OPERATION_KEY,
} from './learner-membership-operations';
import { ProgressionPolicyModule } from './progression-policy.module';
import {
  buildProgressionPolicyWorld,
  sessionGuard,
} from './testing/progression-policy-world';

/**
 * Every progression policy route is refused in a release-restricted runtime,
 * with or without the wave's catalogue fragment. Each refusal is paired with a
 * planted admission of the same route, so a route that stopped being refused
 * would fail here.
 */
const ROUTES = [
  'ProgressionPoliciesController.draft',
  'ProgressionPoliciesController.approve',
  'ProgressionPoliciesController.list',
  'ProgressionPoliciesController.read',
  'ProgressionPolicyReferencesController.add',
  'ProgressionPolicyReferencesController.list',
] as const;
const fragmentPath = join(
  __dirname,
  '../release-catalogue/fragments/wave-n.entries',
);
const fragment = (): readonly CatalogueEntry[] =>
  existsSync(`${fragmentPath}.ts`)
    ? jest.requireActual<{
        WAVE_N_RELEASE_CATALOGUE_ENTRIES: readonly CatalogueEntry[];
      }>(fragmentPath).WAVE_N_RELEASE_CATALOGUE_ENTRIES
    : [];

const originalEnv = process.env.NODE_ENV;
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  process.env.NODE_ENV = 'production';
});
afterAll(() => {
  process.env.NODE_ENV = originalEnv;
  jest.restoreAllMocks();
});

function route(name: string) {
  const [owner, method] = name.split('.');
  const controller = moduleControllers(ProgressionPolicyModule).find(
    (one) => one.name === owner,
  );
  if (!controller) throw new Error(`no controller ${owner}`);
  const handler: unknown = Object.getOwnPropertyDescriptor(
    controller.prototype,
    method,
  )?.value;
  if (typeof handler !== 'function') throw new Error(`no handler ${name}`);
  const binding = requestBinding(controller, handler, undefined);
  if (!binding) throw new Error(`no binding for ${name}`);
  const context = new ExecutionContextHost(
    [{ route: { path: binding.slice(binding.indexOf(' ') + 1) } }, {}],
    controller,
    handler,
  );
  return { binding, handler, context };
}

async function releaseGuard(entries: readonly CatalogueEntry[]) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseOperationGuard,
      ReleaseCatalogueGateService,
      Reflector,
      { provide: RELEASE_CATALOGUE_ENTRIES_TOKEN, useValue: entries },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: { admittedOperationIds: () => Promise.resolve(new Set()) },
      },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabled: () => Promise.resolve(false),
          isDisabledFresh: () => Promise.resolve(false),
        },
      },
    ],
  }).compile();
  return moduleRef.get(ReleaseOperationGuard);
}

function planted(binding: string): CatalogueEntry {
  const template = RELEASE_CATALOGUE_ENTRIES.find(
    (entry) =>
      entry.operation_class === 'BUSINESS_HTTP' &&
      entry.deny_only !== true &&
      entry.scheduled_control_plane === undefined,
  );
  if (!template) throw new Error('no template entry');
  return { ...template, catalogue_operation_id: 'planted.wave-n', binding };
}

const disabled = { code: ErrorCode.RELEASE_OPERATION_DISABLED };

const admissionGuard = () => new ReleaseAdmissionGuard(new Reflector());

describe('progression policy routes stay refused in a release runtime', () => {
  it('has exactly these six routes', () => {
    expect(
      moduleControllers(ProgressionPolicyModule)
        .flatMap((controller) =>
          Object.getOwnPropertyNames(controller.prototype)
            .filter((name) => name !== 'constructor')
            .map((name) => `${controller.name}.${name}`),
        )
        .sort(),
    ).toEqual([...ROUTES].sort());
  });

  it.each(ROUTES)(
    'release guard refuses %s with the compiled catalogue, and would admit a planted entry',
    async (name) => {
      const { binding, context } = route(name);
      // The route has a pending-registration row, so no manifest admits it and
      // the release admission guard refuses.
      expect(() => admissionGuard().canActivate(context)).toThrow(
        ServiceUnavailableException,
      );
      expect(
        decideCatalogueGate({
          binding,
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: disabled.code });
      // The operation guard alone refuses only a route with no row at all.
      const without = RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => entry.binding !== binding,
      );
      await expect(
        (await releaseGuard(without)).canActivate(context),
      ).rejects.toMatchObject(disabled);
      await expect(
        (await releaseGuard([...without, planted(binding)])).canActivate(
          context,
        ),
      ).resolves.toBe(true);
    },
  );

  it.each(ROUTES)(
    'release guard still refuses %s with the wave fragment added',
    (name) => {
      const { context } = route(name);
      // The wave fragment still adds no row of its own.
      expect(fragment()).toEqual([]);
      expect(() => admissionGuard().canActivate(context)).toThrow(
        ServiceUnavailableException,
      );
    },
  );

  it.each(ROUTES)(
    'the feature operation guard refuses %s with the compiled enabled set',
    (name) => {
      const { handler, context } = route(name);
      const operation: unknown = Reflect.getMetadata(
        LEARNER_MEMBERSHIP_OPERATION_KEY,
        handler,
      );
      expect(typeof operation).toBe('string');
      const compiled = new LearnerMembershipOperationGuard(
        new Reflector(),
        ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
      );
      expect(() => compiled.canActivate(context)).toThrow(
        expect.objectContaining(disabled),
      );
    },
  );
});

/**
 * FR-005: the feature's own default-deny, through the guards the controller is
 * actually bound to. Only the session guard is replaced; no release guard is
 * installed globally, so only the feature operation guard can refuse here.
 */
describe('the built module refuses every policy route with the compiled set', () => {
  let app: INestApplication;
  const world = buildProgressionPolicyWorld();
  const caller = world.person();
  world.name(caller);
  const id = randomUUID();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ProgressionPolicyModule],
    })
      .overrideProvider(PrismaService)
      .useValue(world.world.prisma)
      .overrideGuard(SupabaseGuard)
      .useValue(sessionGuard(new Map([['caller', caller]])))
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(() => app.close());

  it.each([
    ['post', '/progression/policy-versions'],
    ['post', `/progression/policy-versions/${id}/approve`],
    ['get', '/progression/policy-versions'],
    ['get', `/progression/policy-versions/${id}`],
    ['post', '/progression/policy-references'],
    ['get', '/progression/policy-references'],
  ] as const)('answers disabled to %s %s', async (method, path) => {
    const response = await request(app.getHttpServer())
      [method](path)
      .set('x-test-person', 'caller')
      .set('Idempotency-Key', randomUUID())
      .send({});
    expect(response.body.error?.code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
  });
});
