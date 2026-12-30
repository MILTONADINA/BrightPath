import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
} from '@nestjs/common';
import { ProductionSignalService } from '../audit/production-signal.service';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { clientAddressKey } from '../common/guards/client-address-key.helper';
import { PasswordLoginBudget } from './password-login-budget.helper';

/**
 * FR-002 / US-05.2: charges the durable password-login budgets (per submitted
 * identifier, per source address, global) before the handler can reach the
 * provider password ceremony. Runs before DTO validation on purpose: a
 * malformed attempt still consumes budget. It reads the identifier only to
 * key a hash and never touches the password field.
 *
 * Configuration is read once at construction; missing configuration denies
 * every attempt with the generic throttle (no code defaults).
 */
@Injectable()
export class PasswordLoginBudgetGuard implements CanActivate {
  private readonly budget: PasswordLoginBudget;

  constructor(
    prisma: PrismaService,
    @Optional() signals?: ProductionSignalService,
  ) {
    this.budget = PasswordLoginBudget.fromPrisma(prisma, process.env, signals);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const body = (req.body ?? {}) as Record<string, unknown>;
    // Unknown sources share one conservative bucket rather than going unbudgeted.
    const source = clientAddressKey(req);
    await this.budget.admit(
      body.email,
      source,
      req,
      http.getResponse?.<{ setHeader?: (n: string, v: string) => unknown }>(),
    );
    return true;
  }
}
