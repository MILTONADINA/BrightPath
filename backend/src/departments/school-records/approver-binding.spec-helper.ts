import type { Type } from '@nestjs/common';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TENANT } from '../../approver-grants/approver-grants.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Compiles a feature module with its real providers; only the database is
 * replaced. Providers that take the tenant from the request (the named
 * approver adapter and everything bound to it) are resolved for one request.
 */
export async function compileForRequest(
  module: Type,
  db: object,
  /**
   * Only for a module that needs app-wide global services: supplies them, and
   * answers undefined for the dependency whose registration is under test.
   */
  globals?: (token: unknown) => object | undefined,
) {
  const builder = Test.createTestingModule({ imports: [module] })
    .overrideProvider(PrismaService)
    .useValue(db);
  if (globals) builder.useMocker(globals);
  const moduleRef = await builder.compile();
  const contextId = ContextIdFactory.create();
  moduleRef.registerRequestByContextId(
    { user: { tenant_id: TENANT } },
    contextId,
  );
  return {
    moduleRef,
    resolve: <T>(token: Type<T> | string | symbol) =>
      moduleRef.resolve<Type<T> | string | symbol, T>(token, contextId, {
        strict: false,
      }),
  };
}
