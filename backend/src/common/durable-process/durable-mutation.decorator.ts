import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiHeader } from '@nestjs/swagger';
import { isUUID } from 'class-validator';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { DURABLE_PROCESS_OPERATION_KEY } from './durable-process-admission.guard';
import { isDurableProcessGatedOperation } from './durable-process-operations';

/**
 * FR-016 durable idempotency/effect contract for one effectful mutation.
 *
 *  - INTERCEPTOR: the route is covered by the shared, globally registered
 *    IdempotencyInterceptor (APP_INTERCEPTOR in app.module.ts; the single
 *    store is `idempotency_keys`). This decorator makes the Idempotency-Key
 *    header MANDATORY (the interceptor alone no-ops without one) and binds
 *    the key to the catalogue_operation_id, the authenticated actor/scope and
 *    the semantic digest of body+params+query, which includes `intent_id`.
 *    A replay with a different body answers 409
 *    IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
 *  - INTENT_ONLY: the response carries a one-purpose credential (FR-007) and
 *    must never enter the shared response cache, so the route keeps
 *    @SkipIdempotency and its replay safety is the server-side intent/CAS
 *    claim. `intent_id` is still mandatory.
 *
 * The interceptor is NOT re-applied with @UseInterceptors: a second instance
 * would reserve the same storage key twice and refuse every first request.
 */
export type DurableMutationMode = 'INTERCEPTOR' | 'INTENT_ONLY';

export interface DurableMutationContract {
  catalogueOperationId: string;
  mode: DurableMutationMode;
}

export const DURABLE_MUTATION_KEY = 'durableMutationContract';

type ContractRequest = {
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
};

function headerKey(req: ContractRequest): string | undefined {
  const raw =
    req.headers['idempotency-key'] ?? req.headers['x-idempotency-key'];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value.trim().length > 0
    ? value
    : undefined;
}

/**
 * Runs after authentication (method-level guard) and BEFORE the global
 * interceptor reserves anything, so a request that cannot be bound is refused
 * without leaving an idempotency row behind.
 */
@Injectable()
export class DurableMutationContractGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const contract = this.reflector.get<DurableMutationContract | undefined>(
      DURABLE_MUTATION_KEY,
      context.getHandler(),
    );
    if (!contract) return true;
    const req = context.switchToHttp().getRequest<ContractRequest>();
    const body = (req.body ?? {}) as { intent_id?: unknown };
    if (typeof body.intent_id !== 'string' || !isUUID(body.intent_id)) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_INTENT_REQUIRED,
        'This mutation requires a UUID intent_id in the body.',
        { catalogue_operation_id: contract.catalogueOperationId },
      );
    }
    if (contract.mode === 'INTERCEPTOR' && !headerKey(req)) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_KEY_REQUIRED,
        'This mutation requires an Idempotency-Key header.',
        { catalogue_operation_id: contract.catalogueOperationId },
      );
    }
    return true;
  }
}

/** Declare one effectful mutation's durable contract (FR-016). */
export function DurableMutation(
  catalogueOperationId: string,
  mode: DurableMutationMode = 'INTERCEPTOR',
) {
  const contract: DurableMutationContract = { catalogueOperationId, mode };
  return applyDecorators(
    SetMetadata(DURABLE_MUTATION_KEY, contract),
    ...(isDurableProcessGatedOperation(catalogueOperationId)
      ? [SetMetadata(DURABLE_PROCESS_OPERATION_KEY, catalogueOperationId)]
      : []),
    UseGuards(DurableMutationContractGuard),
    ...(mode === 'INTERCEPTOR'
      ? [
          ApiHeader({
            name: 'Idempotency-Key',
            required: true,
            description: 'Bound to this operation, caller and body (FR-016)',
          }),
        ]
      : []),
  );
}
