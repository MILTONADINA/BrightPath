import { type Type } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedRequest } from '../authenticated-request.interface';

/** A request as the HTTP context hands it to a handler. */
export function handlerRequest(request: object): AuthenticatedRequest {
  return new ExecutionContextHost([request])
    .switchToHttp()
    .getRequest<AuthenticatedRequest>();
}

/**
 * A client double handed out as the PrismaService, the way Nest injects any
 * provider a test overrides. The container does not check the double's shape
 * against the Prisma client: the test that uses it does, by its expectations.
 */
export async function injectedPrisma(double: object): Promise<PrismaService> {
  const moduleRef = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: double }],
  }).compile();
  return moduleRef.get(PrismaService);
}

/**
 * A controller as Nest builds it, its class guard replaced by one that admits:
 * for asking what a handler passes on, never who may call it.
 */
export async function builtController<T>(
  controller: Type<T>,
  guard: Type<unknown>,
  ...doubles: readonly [token: Type<unknown>, value: unknown][]
): Promise<T> {
  const moduleRef = await Test.createTestingModule({
    controllers: [controller],
    providers: doubles.map(([provide, useValue]) => ({ provide, useValue })),
  })
    .overrideGuard(guard)
    .useValue({ canActivate: () => true })
    .compile();
  return moduleRef.get(controller);
}

/**
 * A service or guard as Nest builds it over test doubles: one provider per
 * dependency. Not for a controller: Nest would also build its route guards.
 */
export async function built<T>(
  target: Type<T>,
  ...doubles: readonly [token: Type<unknown> | symbol, value: unknown][]
): Promise<T> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      target,
      ...doubles.map(([provide, useValue]) => ({ provide, useValue })),
    ],
  }).compile();
  return moduleRef.get(target);
}
