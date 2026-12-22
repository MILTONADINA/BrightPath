/**
 * TEST support: the route-level checks every governed record controller
 * shares: DTO refusal under the application's ValidationPipe settings and the
 * release guard over the real compiled catalogue.
 */
import 'reflect-metadata';
import { type Type, ValidationPipe } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';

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

/** The release guard's answer for one handler in a release runtime. */
export async function releaseAnswer(
  controller: Type<object>,
  handler: string,
): Promise<unknown> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseOperationGuard,
      ReleaseCatalogueGateService,
      {
        provide: ReleaseDisableStateService,
        useValue: { isDisabledFresh: () => Promise.resolve(false) },
      },
      { provide: ReleaseCatalogueAdmissionService, useValue: {} },
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
    ],
  }).compile();
  const guard = moduleRef.get(ReleaseOperationGuard);
  const prototype: unknown = controller.prototype;
  if (typeof prototype !== 'object' || !prototype)
    throw new Error(`no prototype for ${handler}`);
  const method: unknown = Reflect.get(prototype, handler);
  if (typeof method !== 'function') throw new Error(`no handler ${handler}`);
  const context = new ExecutionContextHost([{}], controller, method);
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    return await guard.canActivate(context);
  } finally {
    process.env.NODE_ENV = previous;
  }
}
