import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { financeForbidden } from './finance-refusal';

/** Preserve the finance refusal contract without changing grant decisions. */
@Injectable()
export class FinanceStudentStatementGuard extends SchoolCapabilityGuard {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      return await super.canActivate(context);
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw financeForbidden(error.message);
      }
      throw error;
    }
  }
}
