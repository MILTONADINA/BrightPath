import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  RequestMethod,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  findLegacyFinanceWriter,
  type LegacyFinanceWriter,
} from '../finance-legacy-writers.inventory';

/** Route identity read from the Nest route metadata, never from the request. */
export interface LegacyFinanceRoute {
  method: string;
  path: string;
}

function singlePath(value: unknown): string | null {
  if (value === undefined || value === '') return '';
  return typeof value === 'string' ? value : null;
}

/**
 * Resolve `METHOD /controller-path/handler-path` from the decorators. An
 * array or object path (versioned/host routes) is not resolvable and yields
 * null, which the guard treats as "not inventoried".
 */
export function resolveLegacyFinanceRoute(
  controller: object,
  handler: object,
): LegacyFinanceRoute | null {
  const methodCode = Reflect.getMetadata(METHOD_METADATA, handler) as
    | RequestMethod
    | undefined;
  const classPath = singlePath(Reflect.getMetadata(PATH_METADATA, controller));
  const handlerPath = singlePath(Reflect.getMetadata(PATH_METADATA, handler));
  if (methodCode === undefined || classPath === null || handlerPath === null) {
    return null;
  }
  const method = RequestMethod[methodCode];
  if (typeof method !== 'string') return null;
  return { method, path: `/${classPath}/${handlerPath}` };
}

/**
 * FR-028 enforcement of the legacy school-fee writer inventory.
 *
 * Bound by `@LegacyFinanceWriterRoute()` as the first method-level guard, so
 * it runs before any entitlement, relationship or domain read. It looks up
 * the handler's inventory entry by method and path:
 *  - DISABLED: answers the same registered `404 RELEASE.OPERATION.DISABLED`
 *    as FinanceAdjustmentsAdmissionGuard;
 *  - no entry (or an unresolvable route): fails closed with the same answer;
 *  - LIVE / DELEGATED: passes to the handler's existing guards.
 * Denials are logged with the inventoried route template and a reason code
 * only: no tenant, school, actor, resource id or payload (FR-001, FR-004).
 */
@Injectable()
export class LegacyFinanceWriterGuard implements CanActivate {
  private readonly logger = new Logger('FinanceAdjustmentsDenial');

  canActivate(context: ExecutionContext): boolean {
    const route = resolveLegacyFinanceRoute(
      context.getClass(),
      context.getHandler(),
    );
    const writer = route
      ? findLegacyFinanceWriter(route.method, route.path)
      : undefined;
    if (!writer) {
      this.deny('legacy:unresolved', 'not_inventoried');
      throw disabledOperation();
    }
    if (writer.disposition === 'DISABLED') {
      this.deny(legacyOperationId(writer), 'legacy_disabled');
      throw disabledOperation();
    }
    return true;
  }

  private deny(operationId: string, reason: string): void {
    this.logger.warn(
      JSON.stringify({ event: 'finance.access.denied', operationId, reason }),
    );
  }
}

/** Route template only (`:id` placeholders), never a concrete identifier. */
export function legacyOperationId(writer: LegacyFinanceWriter): string {
  return `legacy:${writer.method} ${writer.path}`;
}

/** The single registered disabled-operation answer shared with feature 18. */
export function disabledOperation(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled',
  );
}
