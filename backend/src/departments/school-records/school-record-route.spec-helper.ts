/**
 * TEST support: the route-level checks every governed record controller
 * shares: DTO refusal under the application's ValidationPipe settings and the
 * release guard over the real compiled catalogue.
 */
import 'reflect-metadata';
import { type Type, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

export const validate = (
  metatype: Type<object>,
  value: object,
  type: 'body' | 'query' = 'body',
) => pipe.transform(value, { type, metatype }) as Promise<object>;

/** The release guard's answer for one handler in a release runtime. */
export async function releaseAnswer(
  controller: Type<object>,
  handler: string,
): Promise<unknown> {
  const guard = new ReleaseOperationGuard(
    new Reflector(),
    { isDisabledFresh: () => Promise.resolve(false) } as never,
    new ReleaseCatalogueGateService(RELEASE_CATALOGUE_ENTRIES, {} as never),
  );
  const method: unknown = Reflect.get(controller.prototype as object, handler);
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
