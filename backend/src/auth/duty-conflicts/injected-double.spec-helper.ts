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
 * A class as Nest builds it over test doubles: one provider per dependency. No
 * guard is scanned, so a controller built this way runs no guard.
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
