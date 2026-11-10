import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { ThrottlerException, type ThrottlerStorage } from '@nestjs/throttler';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import { payrollLimitsFromConfig } from './payroll-limits';

/** Shared counter for payroll principal limits (PostgresThrottlerStorage in production). */
export const PAYROLL_PRINCIPAL_COUNTER = Symbol('PAYROLL_PRINCIPAL_COUNTER');

export type PayrollLimitOperation = 'approve' | 'initiate';

const LIMIT_METADATA = 'payroll:principal-limit';
const HOUR_MS = 60 * 60 * 1000;

/**
 * Marks a route with the configured per-principal hourly limit it consumes
 * (FR-032). Place it above PayrollStepUpGuard so step-up is checked first.
 */
export const PayrollLimited = (operation: PayrollLimitOperation) =>
  applyDecorators(
    UseGuards(PayrollPrincipalLimitGuard),
    SetMetadata(LIMIT_METADATA, operation),
  );

/**
 * Counts each verified principal's payroll operations per hour against the
 * configured limit. The count is keyed by tenant and principal, so one
 * principal cannot spend another's allowance. The limit is read per request,
 * so a configuration change moves the refusal point.
 */
@Injectable()
export class PayrollPrincipalLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
    @Inject(PAYROLL_PRINCIPAL_COUNTER)
    private readonly counter: ThrottlerStorage,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const operation = this.reflector.get<PayrollLimitOperation | undefined>(
      LIMIT_METADATA,
      context.getHandler(),
    );
    if (!operation) return true;
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const tenantId = request.user?.tenant_id;
    const principalId = request.user?.sub;
    if (!tenantId || !principalId) throw new UnauthorizedException();
    const limits = payrollLimitsFromConfig((key) => this.config.get(key));
    const max = operation === 'approve' ? limits.approve : limits.initiate;
    const record = await this.counter.increment(
      `payroll:${operation}:${tenantId}:${principalId}`,
      HOUR_MS,
      max,
      0,
      `payroll-${operation}`,
    );
    if (record.totalHits > max) throw new ThrottlerException();
    return true;
  }
}
