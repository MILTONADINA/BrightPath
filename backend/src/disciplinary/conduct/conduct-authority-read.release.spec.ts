/**
 * Feature 60 FR-023 / FR-024: the three reads cite pending requirements, so a
 * release-restricted runtime refuses each (no signed manifest can list them).
 */
import { HttpException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import {
  compiledRoutesOf,
  routeContext,
} from '../../common/testing/app-module-routes.spec-helper';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { PrismaService } from '../../prisma/prisma.service';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_DIGEST } from '../../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { ConductSafetyAssignmentReadModule } from './conduct-safety-assignment-read.module';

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

const routes = compiledRoutesOf(ConductSafetyAssignmentReadModule).filter(
  (route) => route.binding.includes('/disciplinary/conduct/schools/'),
);

it('serves exactly the conduct authority and assignment school routes', () => {
  // Three FR-023/FR-024 reads, three FR-029 reads, one FR-032 picker, three
  // FR-028 writes.
  expect(routes).toHaveLength(10);
});

/** The two release guards of AppModule, in their APP_GUARD order. */
it.each(routes.map((route) => [route.binding, route] as const))(
  'refuses %s in a release-restricted runtime',
  async (_binding, route) => {
    const disable = {
      isDisabled: () => Promise.resolve(false),
      isDisabledFresh: () => Promise.resolve(false),
    };
    const module = await Test.createTestingModule({
      providers: [
        ReleaseCatalogueAdmissionService,
        { provide: PrismaService, useValue: {} },
        { provide: RELEASE_CATALOGUE_DIGEST, useValue: 'catalogue-digest' },
        { provide: ReleaseDisableStateService, useValue: disable },
      ],
    }).compile();
    const reflector = new Reflector();
    const context = routeContext(route);
    const decide = async () => {
      new ReleaseAdmissionGuard(reflector).canActivate(context);
      await new ReleaseOperationGuard(
        reflector,
        module.get(ReleaseDisableStateService),
        new ReleaseCatalogueGateService(
          RELEASE_CATALOGUE_ENTRIES,
          module.get(ReleaseCatalogueAdmissionService),
        ),
      ).canActivate(context);
      return 'served';
    };
    const refusal = await decide().catch((error: HttpException) => ({
      status: error.getStatus(),
      body: error.getResponse(),
    }));
    expect(refusal).toMatchObject({
      status: 503,
      body: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
    });
  },
);
