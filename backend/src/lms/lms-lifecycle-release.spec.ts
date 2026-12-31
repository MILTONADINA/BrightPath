/** AC5: every lifecycle route is catalogued DISABLED, so a release runtime
 * refuses it: no manifest admits it.
 */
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
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import type { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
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

const previous = process.env.NODE_ENV;
beforeAll(() => {
  process.env.NODE_ENV = 'production';
});
afterAll(() => {
  process.env.NODE_ENV = previous;
});

it('release sentinel census: covers all 37 lifecycle routes', () => {
  expect(routes).toHaveLength(37);
  expect(routes.map(({ path }) => path)).toContain(
    '/lms/governed/:family/pending',
  );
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
    // No manifest admits the typed entry, so the catalogue gate refuses it.
    await expect(catalogue.evaluate(context)).resolves.toMatchObject({
      verdict: { allow: false, code: 'RELEASE.OPERATION.DISABLED' },
    });
  },
);
