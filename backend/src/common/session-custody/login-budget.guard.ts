/**
 * BPA-SESSION-CUSTODY FR-006 - global login and ceremony budget guard.
 *
 * Enforces the per-submitted-identifier budget, the coarse per-address ceiling
 * and the global login ceiling on `auth/...` login and ceremony routes. Every
 * number is read from the environment on each request through
 * readBudgetConfig (D3-SESSION-NAT-BUDGETS), so an operator changes a limit
 * without a code change or redeploy of code. Transition routes (current, csrf,
 * refresh, logout) stay keyed on the cookie principal and are never counted
 * here. The per-address ceiling is report-only until
 * AUTH_BUDGET_ADDRESS_MEASUREMENT_ID names the recorded LB-34 measurement.
 *
 * Unconfigured budgets fail closed (503 AUTH.BUDGET.UNCONFIGURED). An
 * exhausted budget answers 429 AUTH.RATE_LIMITED with Retry-After and one
 * fixed message: the budget is evaluated before any account lookup, so the
 * response cannot depend on whether the identifier exists (INV-SEC-020). Log
 * lines carry the route class and ceiling only, never an identifier, address
 * or digest.
 *
 * Spec: features/feature-34-session-custody.md (FR-006, Abuse limits).
 */
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectThrottlerStorage, ThrottlerStorage } from '@nestjs/throttler';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  evaluateBudget,
  readBudgetConfig,
} from '../graph-session-custody-policy-helper';
import {
  budgetRouteClassOf,
  countBudgetAttempt,
  LOGIN_BUDGET_DENIED_MESSAGE,
  LOGIN_BUDGET_UNCONFIGURED_MESSAGE,
  type BudgetRequest,
} from './login-budget-guard.helper';

interface BudgetResponse {
  setHeader?(name: string, value: string): unknown;
}

@Injectable()
export class LoginBudgetGuard implements CanActivate {
  private readonly logger = new Logger(LoginBudgetGuard.name);

  constructor(
    @InjectThrottlerStorage() private readonly storage: ThrottlerStorage,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const http = context.switchToHttp();
    const req = http.getRequest<BudgetRequest>();
    const routeClass = budgetRouteClassOf(req);
    if (routeClass === null || routeClass === 'transition') return true;

    const config = readBudgetConfig(process.env);
    const ceilings = routeClass === 'login' ? config.login : config.ceremony;
    if (ceilings === null) {
      // Names only (never values): which variables the operator must bind.
      this.logger.error(
        `login budget unconfigured: class=${routeClass} unbound=${config.unbound.join(',')}`,
      );
      throw new DomainException(
        ErrorCode.AUTH_BUDGET_UNCONFIGURED,
        LOGIN_BUDGET_UNCONFIGURED_MESSAGE,
      );
    }

    const counts = await countBudgetAttempt(
      this.storage,
      routeClass,
      ceilings,
      req,
    );
    const verdict = evaluateBudget(routeClass, config, counts);
    if (verdict.allowed) {
      if (
        verdict.addressReportOnly &&
        counts.address > ceilings.addressLimitPerMinute
      ) {
        this.logger.warn(
          `login budget address ceiling exceeded (report-only until LB-34): class=${routeClass}`,
        );
      }
      return true;
    }

    this.logger.warn(
      `login budget denied: class=${routeClass} ceiling=${verdict.ceiling}`,
    );
    if (verdict.ceiling === 'unconfigured') {
      throw new DomainException(
        ErrorCode.AUTH_BUDGET_UNCONFIGURED,
        LOGIN_BUDGET_UNCONFIGURED_MESSAGE,
      );
    }
    if (verdict.retryAfterSeconds !== null) {
      http
        .getResponse<BudgetResponse>()
        .setHeader?.('Retry-After', String(verdict.retryAfterSeconds));
    }
    throw new DomainException(
      ErrorCode.AUTH_RATE_LIMITED,
      LOGIN_BUDGET_DENIED_MESSAGE,
    );
  }
}
