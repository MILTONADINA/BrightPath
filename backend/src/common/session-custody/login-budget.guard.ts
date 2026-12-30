/**
 * BPA-SESSION-CUSTODY FR-006 - global login and ceremony budget guard.
 *
 * Enforces, narrow to wide and stopping at the first refusal (INV-SEC-123),
 * the strict (identifier, address) budget, the per-address ceiling, the
 * identifier-only ceiling and the global login ceiling on `auth/...` login and
 * ceremony routes. Every number is read from the environment on each request
 * through readBudgetConfig (D3-SESSION-NAT-BUDGETS), so an operator changes a
 * limit without a code change. Transition routes (current, csrf, refresh,
 * logout) stay keyed on the cookie principal and are never counted here. The
 * per-address ceiling is ENFORCED in every runtime that is not an explicit
 * development or test one; there it is report-only unless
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
  Optional,
} from '@nestjs/common';
import { InjectThrottlerStorage, ThrottlerStorage } from '@nestjs/throttler';
import { ProductionSignalService } from '../../audit/production-signal.service';
import { releaseCharges, type BudgetRank } from './budget-ledger.helper';
import { recordBudgetRefusal } from './budget-refusal-signal.helper';
import { recordLockoutEvent } from './budget-lockout-event.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { clientAddressKey } from '../guards/client-address-key.helper';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  evaluateBudget,
  readBudgetConfig,
} from '../graph-session-custody-policy-helper';
import {
  budgetRouteClassOf,
  chargeBudgetAttempt,
  submittedIdentifier,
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
    @Optional() private readonly signals?: ProductionSignalService,
    @Optional() private readonly prisma?: PrismaService,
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

    const step = await chargeBudgetAttempt(
      this.storage,
      routeClass,
      ceilings,
      req,
      (counts) => evaluateBudget(routeClass, config, counts),
    );
    const counts = step.counts;
    const verdict = evaluateBudget(routeClass, config, counts);
    if (verdict.allowed) {
      if (
        verdict.addressReportOnly &&
        counts.address > ceilings.addressLimitPerMinute
      ) {
        this.logger.warn(
          `login budget address ceiling exceeded (report-only in development and test): class=${routeClass}`,
        );
      }
      return true;
    }

    // Names only (INV-SEC-020): which ceiling refused, never who. The
    // identifier-ceiling line is the lockout signal (CTO-LOGIN-BUDGET-001).
    this.logger.warn(
      `login budget denied: class=${routeClass} ceiling=${verdict.ceiling}`,
    );
    // The caller's request is refused; give back what it charged beyond the
    // counter that refused it, so a refused attempt never spends a shared one.
    const refusedRank: BudgetRank =
      verdict.ceiling === 'identifier'
        ? 'pair'
        : verdict.ceiling === 'address'
          ? 'address'
          : verdict.ceiling === 'identifier-ceiling'
            ? 'ceiling'
            : 'global';
    // The account ceiling counts ADMITTED attempts only: a request it refuses
    // gives back its own charge too, so a trickle of refused requests cannot
    // hold the lock up and Retry-After stays true.
    await releaseCharges(
      req,
      refusedRank === 'ceiling' ? 'address' : refusedRank,
    );
    if (verdict.ceiling !== 'unconfigured') {
      recordBudgetRefusal(this.signals, refusedRank);
      await recordLockoutEvent(
        { storage: this.storage, prisma: this.prisma },
        {
          routeClass,
          ceiling: refusedRank,
          identifier: submittedIdentifier(req.body),
          address: clientAddressKey(req),
          windowSeconds:
            step.windowSeconds ??
            (refusedRank === 'address' || refusedRank === 'global'
              ? 60
              : refusedRank === 'ceiling'
                ? ceilings.identifierCeilingWindowSeconds *
                  ceilings.identifierCeilingBuckets
                : ceilings.identifierWindowSeconds),
        },
      );
    }
    if (verdict.ceiling === 'unconfigured') {
      throw new DomainException(
        ErrorCode.AUTH_BUDGET_UNCONFIGURED,
        LOGIN_BUDGET_UNCONFIGURED_MESSAGE,
      );
    }
    if (verdict.retryAfterSeconds !== null) {
      // The true time left on the refusing counter, never the window length.
      http
        .getResponse<BudgetResponse>()
        .setHeader?.('Retry-After', String(step.retryAfterSeconds));
    }
    throw new DomainException(
      ErrorCode.AUTH_RATE_LIMITED,
      LOGIN_BUDGET_DENIED_MESSAGE,
    );
  }
}
