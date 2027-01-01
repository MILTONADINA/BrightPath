/**
 * Feature 30 FR-072: a capability that takes a second factor is held only on
 * this session's own proof. The stored readers are handed ids, not requests, so
 * the request of the running call is carried here. Outside a request (a queue or
 * schedule), for another person or in a support session the answer is no.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { isImpersonatedRequest } from '../../common/request-identity';
import { requireRequestSnapshot } from '../request-authorization-snapshot.helper';

type Carried = Parameters<typeof isImpersonatedRequest>[0] & {
  user?: { sub?: string | null };
};

const requests = new AsyncLocalStorage<Carried>();

export function carryRequest(
  request: object,
  _response: unknown,
  next: () => void,
): void {
  requests.run(request, next);
}

/** True only when this session's one snapshot proved a second factor. */
export function secondFactorProven(req: {
  user?: { sub?: string | null };
}): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return (
      snapshot.subjectId === req.user?.sub &&
      snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/** True inside a request, where a refusal can ask for the factor. */
export function inSession(): boolean {
  return requests.getStore() !== undefined;
}

/**
 * The request of the running call when it is this person's own: none outside a
 * request, for another person or in a support session.
 */
export function ownRequestOf(personId: string): object | null {
  const request = requests.getStore();
  return request &&
    request.user?.sub === personId &&
    !isImpersonatedRequest(request)
    ? request
    : null;
}

export function sessionFactorProven(personId: string): boolean {
  const request = requests.getStore();
  return (
    !!request &&
    request.user?.sub === personId &&
    !isImpersonatedRequest(request) &&
    secondFactorProven(request)
  );
}

@Module({})
export class SessionSecondFactorModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(carryRequest).forRoutes('{*path}');
  }
}
