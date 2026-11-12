import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  RequestMethod,
  ServiceUnavailableException,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { FINANCE_COLLECTION_REQUIREMENT_KEY } from '../applicability/finance-collection-applicability.guard';
import {
  findFinanceOperationContract,
  isFinanceMutationMethod,
  normaliseRoutePath,
  type FinanceOperationContract,
} from './finance-collection-operation.catalogue';

/** Longest accepted Idempotency-Key value (matches the shared interceptor). */
export const FINANCE_IDEMPOTENCY_KEY_MAX_LENGTH = 128;
const IDEMPOTENCY_KEY_SHAPE = /^[A-Za-z0-9._:-]{1,128}$/;

function firstPath(value: unknown): string {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : '';
  return typeof value === 'string' ? value : '';
}

/** The declared Nest route of one handler: `{ method, path }`. */
export function handlerRoute(
  controller: Function,
  handler: Function,
): { method: string; path: string } | null {
  const methodValue: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
  if (typeof methodValue !== 'number') return null;
  const method = RequestMethod[methodValue];
  if (typeof method !== 'string') return null;
  const path = normaliseRoutePath(
    firstPath(Reflect.getMetadata(PATH_METADATA, controller)),
    firstPath(Reflect.getMetadata(PATH_METADATA, handler)),
  );
  return { method, path };
}

/**
 * FR-003 deny-by-default. A feature-19 mutation handler runs only when its
 * route is declared in the operation catalogue and the declared requirement
 * row matches the handler's own row. An undeclared mutation answers the single
 * registered disabled-operation response before any domain read. A declared
 * session mutation must carry a well-formed Idempotency-Key header. Reads pass
 * through (their bounds are FR-002's). The log line carries the route
 * template and refusal class only: no tenant, actor, resource id or payload.
 */
@Injectable()
export class FinanceCollectionOperationContractGuard implements CanActivate {
  private readonly logger = new Logger('finance.access.denied');

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const route = handlerRoute(context.getClass(), context.getHandler());
    if (!route) return this.deny('UNROUTED', 'unknown');
    if (!isFinanceMutationMethod(route.method)) return true;
    const contract = findFinanceOperationContract(route.method, route.path);
    if (!contract) return this.deny('UNDECLARED_CONTRACT', `${route.method} ${route.path}`);
    if (contract.status !== 'IMPLEMENTED') {
      return this.deny('CONTRACT_NOT_IMPLEMENTED', `${route.method} ${route.path}`);
    }
    const requirement = this.reflector.getAllAndOverride<string | undefined>(
      FINANCE_COLLECTION_REQUIREMENT_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (
      contract.binding.scope === 'PRINCIPAL_CAPABILITY_SCHOOLS' &&
      requirement !== contract.requirementId
    ) {
      return this.deny('REQUIREMENT_MISMATCH', `${route.method} ${route.path}`);
    }
    this.assertIdempotencyKey(contract, context);
    return true;
  }

  private assertIdempotencyKey(
    contract: FinanceOperationContract,
    context: ExecutionContext,
  ): void {
    if (contract.binding.idempotencyHeader !== 'REQUIRED') return;
    const req = context
      .switchToHttp()
      .getRequest<{ headers?: Record<string, string | string[] | undefined> }>();
    const raw =
      req.headers?.['idempotency-key'] ?? req.headers?.['x-idempotency-key'];
    const key = Array.isArray(raw) ? raw[0] : raw;
    if (typeof key !== 'string' || !IDEMPOTENCY_KEY_SHAPE.test(key)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_REQUIRED,
        'An Idempotency-Key header of at most 128 safe characters is required for this operation',
      );
    }
  }

  private deny(refusal: string, routeTemplate: string): never {
    this.logger.warn(`denied operation-contract refusal=${refusal} route=${routeTemplate}`);
    throw new ServiceUnavailableException({
      statusCode: 503,
      error: 'Service Unavailable',
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
      message: 'This operation is not enabled for this school.',
    });
  }
}
