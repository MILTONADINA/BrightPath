/** AC5: every lifecycle route is uncatalogued, so a release runtime refuses it. */
import 'reflect-metadata';
import {
  RequestMethod,
  type ExecutionContext,
  type Type,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  MODULE_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import type { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import type { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { LmsAccessGrantsModule } from './access-grants/lms-access-grants.module';
import { LmsEvidenceModule } from './evidence/lms-evidence.module';
import { LmsGovernanceModule } from './governance/lms-governance.module';
import { LmsGovernedRecordsModule } from './governed-records/lms-governed-records.module';

const routes = [
  LmsGovernanceModule,
  LmsAccessGrantsModule,
  LmsEvidenceModule,
  LmsGovernedRecordsModule,
]
  .flatMap(
    (module) =>
      Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, module) as Type[],
  )
  .flatMap((controller) =>
    Object.getOwnPropertyNames(controller.prototype)
      .map((name) => ({
        controller,
        name,
        handler: Object.getOwnPropertyDescriptor(controller.prototype, name)
          ?.value as () => unknown,
      }))
      .filter(
        (route) =>
          route.name !== 'constructor' &&
          Reflect.hasMetadata(PATH_METADATA, route.handler),
      )
      .map((route) => ({
        ...route,
        title: `${controller.name}.${route.name}`,
        path: `/${String(Reflect.getMetadata(PATH_METADATA, controller))}/${String(Reflect.getMetadata(PATH_METADATA, route.handler))}`,
      })),
  );

const catalogue = new ReleaseCatalogueGateService(RELEASE_CATALOGUE_ENTRIES, {
  admittedOperationIds: () => Promise.resolve(new Set<string>()),
} as ReleaseCatalogueAdmissionService);
const guard = new ReleaseOperationGuard(
  new Reflector(),
  {
    isDisabled: () => Promise.resolve(false),
    isDisabledFresh: () => Promise.resolve(false),
  } as ReleaseDisableStateService,
  catalogue,
);

const previous = process.env.NODE_ENV;
beforeAll(() => {
  process.env.NODE_ENV = 'production';
});
afterAll(() => {
  process.env.NODE_ENV = previous;
});

it('release sentinel census: covers all 36 lifecycle routes', () => {
  expect(routes).toHaveLength(36);
});

/** Catalogued DISABLED; only the discussion-policy routes have no spec row. */
const catalogued = (path: string) =>
  !path.startsWith('/lms/evidence/discussion-policies');

it('release sentinel census: thirty-two of them are catalogued', () => {
  expect(routes.filter(({ path }) => catalogued(path))).toHaveLength(32);
});

it.each(routes)(
  'release sentinel $title is refused',
  async ({ controller, handler, path }) => {
    const context = {
      getType: () => 'http',
      getClass: () => controller,
      getHandler: () => handler,
      switchToHttp: () => ({
        getRequest: () => ({ route: { path: `/api/v1${path}` } }),
      }),
    } as ExecutionContext;
    // A null binding is refused too: prove this route resolves its own one.
    const method =
      RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as number];
    expect(catalogue.bindingOf(context)).toBe(`${method} /api/v1${path}`);
    if (catalogued(path)) {
      // The operation guard defers a compiled entry to manifest admission;
      // no manifest admits it, so the catalogue gate still refuses it.
      await expect(catalogue.evaluate(context)).resolves.toMatchObject({
        verdict: { allow: false, code: 'RELEASE.OPERATION.DISABLED' },
      });
      return;
    }
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    });
  },
);
