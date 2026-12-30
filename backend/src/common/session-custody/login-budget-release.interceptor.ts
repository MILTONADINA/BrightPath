/**
 * CTO-LOGIN-BUDGET-001: "successes never consume a budget". The login budgets
 * are charged before the provider is asked (so parallel guesses cannot all
 * pass a peek); when the handler then returns, the credentials were accepted
 * and every counter the attempt charged is handed back. A thrown error
 * (wrong password, provider refusal, outage) leaves the charges in place.
 *
 * An accepted sign-in on the login route also makes its address FAMILIAR to
 * that account for 30 days (login-familiar-address.helper.ts), whether or not
 * the address was familiar before: that is how an owner on a new address stops
 * being a stranger. The marker is written only here, so an attacker's guesses
 * and unknown accounts never create one.
 */
import {
  Injectable,
  Optional,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { InjectThrottlerStorage, ThrottlerStorage } from '@nestjs/throttler';
import { mergeMap, type Observable } from 'rxjs';
import { releaseCharges } from './budget-ledger.helper';
import { markFamiliarAddress } from './login-familiar-address.helper';
import {
  budgetRouteClassOf,
  submittedIdentifier,
  type BudgetRequest,
} from './login-budget-guard.helper';

@Injectable()
export class LoginBudgetReleaseInterceptor implements NestInterceptor {
  constructor(
    @Optional()
    @InjectThrottlerStorage()
    private readonly storage?: ThrottlerStorage,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<BudgetRequest>();
    return next.handle().pipe(
      mergeMap(async (value: unknown) => {
        await releaseCharges(req);
        const identifier = submittedIdentifier(req.body);
        if (
          this.storage &&
          identifier !== null &&
          budgetRouteClassOf(req) === 'login'
        ) {
          await markFamiliarAddress(this.storage, identifier, req);
        }
        return value;
      }),
    );
  }
}
