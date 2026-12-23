import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorCode } from '../common/errors/error-codes';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { moduleControllers } from '../common/testing/feature-route-dto-census.spec-helper';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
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

/**
 * Every progression policy route is refused in a release-restricted runtime,
 * with or without the wave's catalogue fragment. Each refusal is paired with a
 * planted admission of the same route, so a route that stopped being refused
 * would fail here.
 */
const ROUTES = ['draft', 'approve', 'list', 'read'] as const;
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
  const [controller] = moduleControllers(ProgressionPolicyModule);
  expect(controller).toBeDefined();
  const handler: unknown = Object.getOwnPropertyDescriptor(
    controller.prototype,
    name,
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

describe('progression policy routes stay refused in a release runtime', () => {
  it('has exactly these four routes', () => {
    const [controller] = moduleControllers(ProgressionPolicyModule);
    expect(
      controller
        ? Object.getOwnPropertyNames(controller.prototype)
            .filter((name) => name !== 'constructor')
            .sort()
        : [],
    ).toEqual([...ROUTES].sort());
  });

  it.each(ROUTES)(
    'release guard refuses %s with the compiled catalogue, and would admit a planted entry',
    async (name) => {
      const { binding, context } = route(name);
      const compiled = await releaseGuard(RELEASE_CATALOGUE_ENTRIES);
      await expect(compiled.canActivate(context)).rejects.toMatchObject(
        disabled,
      );
      const withPlanted = await releaseGuard([
        ...RELEASE_CATALOGUE_ENTRIES,
        planted(binding),
      ]);
      await expect(withPlanted.canActivate(context)).resolves.toBe(true);
    },
  );

  it.each(ROUTES)(
    'release guard still refuses %s with the wave fragment added',
    async (name) => {
      const { context } = route(name);
      const guard = await releaseGuard([
        ...RELEASE_CATALOGUE_ENTRIES,
        ...fragment(),
      ]);
      await expect(guard.canActivate(context)).rejects.toMatchObject(disabled);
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
