import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  Optional,
  RequestMethod,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { OPERATION_DISABLED_MESSAGE } from '../../identity/identity-requirement-gate';
import { RELEASE_ADMISSION_SET } from '../../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../../release-authority/staging-boot-policy.loader';
import { FINANCE_COLLECTION_REQUIREMENT_KEY } from '../applicability/finance-collection-applicability.guard';
import { isFinanceReleaseRowSigned } from '../applicability/finance-collection-release-admission.helper';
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
 * row matches the handler's own row. An undeclared or unimplemented contract
 * answers the single registered disabled-operation response (O-53-4 / DC-5:
 * 404 `RELEASE.OPERATION.DISABLED`) before any domain read; 503
 * `RELEASE.AUTHORITY.UNAVAILABLE` is the authority-outage response owned by
 * the global release-admission gate, never a contract disposition. A declared
 * session mutation must carry a well-formed Idempotency-Key header. Reads pass
 * through (their bounds are FR-002's).
 *
 * E9 (ADR-007 section 2a, INV-AUTHZ-045): the resolved staging admission set is
 * consulted only to report whether the contract's row was signed into this
 * build's staging profile. It can never rescue a SPECIFIED contract: a signed
 * cell override is an applicability input, not evidence that a reviewed
 * handler exists, and in production the set is the frozen empty default. The
 * log line carries the route template, refusal class and that flag only: no
 * tenant, actor, resource id or payload.
 */
@Injectable()
export class FinanceCollectionOperationContractGuard implements CanActivate {
  private readonly logger = new Logger('finance.access.denied');

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const route = handlerRoute(context.getClass(), context.getHandler());
    if (!route) return this.deny('UNROUTED', 'unknown');
    if (!isFinanceMutationMethod(route.method)) return true;
    const contract = findFinanceOperationContract(route.method, route.path);
    if (!contract)
      return this.deny('UNDECLARED_CONTRACT', `${route.method} ${route.path}`);
    if (contract.status !== 'IMPLEMENTED') {
      return this.deny(
        'CONTRACT_NOT_IMPLEMENTED',
        `${route.method} ${route.path}`,
        isFinanceReleaseRowSigned(contract.requirementId, this.release.finance),
      );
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
      .getRequest<{
        headers?: Record<string, string | string[] | undefined>;
      }>();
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

  private deny(
    refusal: string,
    routeTemplate: string,
    signedRow?: boolean,
  ): never {
    const staging =
      signedRow === undefined ? '' : ` signed_row_admitted=${signedRow}`;
    this.logger.warn(
      `denied operation-contract refusal=${refusal} route=${routeTemplate}${staging}`,
    );
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      OPERATION_DISABLED_MESSAGE,
    );
  }
}
