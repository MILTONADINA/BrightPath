/**
 * Test support for module wiring: compile a feature module with its real
 * providers (only the database is replaced), resolve its classes inside one
 * request, and prove its new routes refuse in a release runtime.
 */
import type { Type } from '@nestjs/common';
import { ContextIdFactory, Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { PrismaService } from '../prisma/prisma.service';

export interface RequestUser {
  sub: string;
  tenant_id: string;
}

export async function compileWiring(module: Type, database: object) {
  const app = await Test.createTestingModule({ imports: [module] })
    .overrideProvider(PrismaService)
    .useValue(database)
    .compile();
  return {
    app,
    /** A fresh request: request-scoped providers are built for this user. */
    resolve<T>(type: Type<T> | symbol, user?: RequestUser): Promise<T> {
      const contextId = ContextIdFactory.create();
      app.registerRequestByContextId({ user }, contextId);
      return app.resolve<T>(type, contextId, { strict: false });
    },
  };
}

/** Route handlers of a controller, by method name. */
export function routesOf(controller: Type): string[] {
  const prototype = controller.prototype as object;
  return Object.getOwnPropertyNames(prototype).filter((name) => {
    const handler: unknown = Object.getOwnPropertyDescriptor(
      prototype,
      name,
    )?.value;
    // The constructor carries the controller's own path; it is not a route.
    return (
      name !== 'constructor' &&
      typeof handler === 'function' &&
      Reflect.getMetadata('path', handler) !== undefined
    );
  });
}

/** The HTTP status the global release guard answers for each route. */
export function releaseRefusals(controller: Type): Record<string, unknown> {
  const environment = process.env;
  process.env = { ...environment, NODE_ENV: 'production' };
  try {
    const guard = new ReleaseAdmissionGuard(new Reflector());
    return Object.fromEntries(
      routesOf(controller).map((name): [string, unknown] => {
        const handler = Object.getOwnPropertyDescriptor(
          controller.prototype as object,
          name,
        )?.value as () => void;
        try {
          const admitted = guard.canActivate(
            new ExecutionContextHost([], controller, handler),
          );
          return [name, admitted];
        } catch (error) {
          return [name, (error as { status?: number }).status];
        }
      }),
    );
  } finally {
    process.env = environment;
  }
}
