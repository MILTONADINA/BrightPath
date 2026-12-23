/**
 * TEST support: the route-level checks every governed record controller
 * shares: DTO refusal under the application's ValidationPipe settings and the
 * release guard over the real compiled catalogue.
 */
import 'reflect-metadata';
import { type Type, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { PrismaService } from '../../prisma/prisma.service';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

export const validate = (
  metatype: Type<object>,
  value: object,
  type: 'body' | 'query' = 'body',
): Promise<object> => pipe.transform(value, { type, metatype });

/**
 * What the release controls answer for one handler, in two parts.
 * `catalogue`: the catalogue's own verdict through the real admission service,
 * `ADMITTED` or the refusal code. `request`: what a release runtime answers,
 * through the admission guard and the operation guard in the application's
 * order; the operation guard defers a catalogued entry (INV-AUTHZ-028), so a
 * request is refused there by the admission guard.
 */
export async function releaseAnswer(
  controller: Type<object>,
  handler: string,
): Promise<{ catalogue: string; request: unknown }> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseOperationGuard,
      ReleaseCatalogueGateService,
      {
        provide: ReleaseDisableStateService,
        useValue: { isDisabledFresh: () => Promise.resolve(false) },
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: new ReleaseCatalogueAdmissionService(new PrismaService(), ''),
      },
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
    ],
  }).compile();
  const guard = moduleRef.get(ReleaseOperationGuard);
  const gate = moduleRef.get(ReleaseCatalogueGateService);
  const prototype: unknown = controller.prototype;
  if (typeof prototype !== 'object' || !prototype)
    throw new Error(`no prototype for ${handler}`);
  const method: unknown = Reflect.get(prototype, handler);
  if (typeof method !== 'function') throw new Error(`no handler ${handler}`);
  const context = new ExecutionContextHost([{}], controller, method);
  const admission = new ReleaseAdmissionGuard(new Reflector());
  const { verdict } = await gate.evaluate(context);
  const catalogue = verdict.allow ? 'ADMITTED' : verdict.code;
  const serve = async () =>
    (await admission.canActivate(context)) &&
    (await guard.canActivate(context));
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const request = await serve().then(
      () => 'SERVED',
      (error: unknown) => error,
    );
    return { catalogue, request };
  } finally {
    process.env.NODE_ENV = previous;
  }
}
