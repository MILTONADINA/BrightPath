import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  FinanceAdjustmentsPrincipal,
  FinanceAdjustmentsRequest,
} from './finance-adjustments-admission.guard';

/**
 * The principal the admission guard derived from the verified JWT and the
 * capability-granting role row. Fails closed if the guard did not run.
 */
export const FinanceAdjustmentsActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): FinanceAdjustmentsPrincipal => {
    const req = ctx.switchToHttp().getRequest<FinanceAdjustmentsRequest>();
    const principal = req.financeAdjustmentsPrincipal;
    if (!principal) {
      throw new DomainException(
        ErrorCode.FINANCE_CAPABILITY_DENIED,
        'Not permitted',
      );
    }
    return principal;
  },
);
