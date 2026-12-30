import {
  Inject,
  Injectable,
  Optional,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  recordCharge,
  releaseCharges,
} from '../session-custody/budget-ledger.helper';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { AbuseBudgetService } from './abuse-budget.service';
import {
  ABUSE_BUDGET_CONFIG,
  ABUSE_BUDGET_CONFIG_TOKEN,
  type AbuseBudgetConfig,
} from './abuse-budget.config';
import {
  ABUSE_BUDGET_METADATA,
  budgetRequestFromHttp,
  retryAfterSeconds,
  type AbuseBudgetOptions,
  type BudgetHttpRequest,
} from './abuse-budget-key.helper';
import type { BudgetVerdict } from './abuse-budget-policy.helper';

/** Verdict attached to the request so a handler can skip amplification. */
export type BudgetedRequest = BudgetHttpRequest & {
  abuseBudget?: BudgetVerdict;
};

type HeaderResponse = { setHeader?: (name: string, value: string) => void };

/**
 * Feature 55 FR-006 / FR-007 - reserves the route's layered abuse budget
 * atomically (one durable transaction, AbuseBudgetService) BEFORE the handler
 * runs. Runs after the class-level auth guards, so the principal and tenant
 * are the verified identity, never client input.
 *
 * A denial is a non-revealing 429 `ABUSE.BUDGET.EXCEEDED` with `Retry-After`:
 * the response never says which dimension, identifier or limit was hit.
 */
@Injectable()
export class AbuseBudgetGuard implements CanActivate {
  private readonly config: AbuseBudgetConfig;

  constructor(
    private readonly reflector: Reflector,
    private readonly budgets: AbuseBudgetService,
    @Optional() @Inject(ABUSE_BUDGET_CONFIG_TOKEN) config?: AbuseBudgetConfig,
  ) {
    this.config = config ?? ABUSE_BUDGET_CONFIG;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<
      AbuseBudgetOptions | undefined
    >(ABUSE_BUDGET_METADATA, [context.getHandler(), context.getClass()]);
    // Deny by default: a guard bound without an operation is a wiring defect.
    if (!options?.operation) throw this.exceeded(context, 'unknown');
    const http = context.switchToHttp();
    const req = http.getRequest<BudgetedRequest>();
    const budgetRequest = budgetRequestFromHttp(req, options);
    const nowMs = this.now();
    const verdict = await this.budgets.reserve(budgetRequest, nowMs);
    req.abuseBudget = verdict;
    if (!verdict.allowed) {
      // Hand back the wider login counters earlier guards charged for it.
      await releaseCharges(req, 'pair');
      throw this.exceeded(context, options.operation);
    }
    if (this.config.operations[options.operation]?.credentialBearing) {
      // Credential-bearing: a request the handler then accepts spends nothing
      // (CTO-LOGIN-BUDGET-001); the interceptor hands the reservation back.
      recordCharge(req, {
        rank: 'pair',
        release: () => this.budgets.release(budgetRequest, nowMs),
      });
    }
    if (options.denyWhenSuppressed && verdict.suppressAmplification)
      throw this.exceeded(context, options.operation);
    return true;
  }

  protected now(): number {
    return Date.now();
  }

  private exceeded(
    context: ExecutionContext,
    operation: string,
  ): DomainException {
    const res = context.switchToHttp().getResponse<HeaderResponse>();
    res?.setHeader?.(
      'Retry-After',
      String(retryAfterSeconds(this.config, operation, this.now())),
    );
    return new DomainException(
      ErrorCode.ABUSE_BUDGET_EXCEEDED,
      'Too many requests',
    );
  }
}
