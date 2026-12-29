import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnprocessableEntityException,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export const PAYROLL_REQUEST_FIELD_REFUSED = 'payroll.request_field_refused';
const BODY_NAMES = 'payroll:body-names';

/** Runs before the validation pipe, so the refusal keeps one stable code. */
@Injectable()
export class PayrollScopeOnlyGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const names =
      this.reflector.get<string[]>(BODY_NAMES, context.getHandler()) ?? [];
    const { body } = context.switchToHttp().getRequest<{ body?: unknown }>();
    const extra = Object.keys(body ?? {}).some((k) => !names.includes(k));
    if (extra) {
      throw new UnprocessableEntityException({
        code: PAYROLL_REQUEST_FIELD_REFUSED,
      });
    }
    return true;
  }
}

/** D29-STORED-FIGURES: the body may name these fields and no other. */
export const PayrollBodyNames = (...names: string[]) =>
  applyDecorators(
    SetMetadata(BODY_NAMES, names),
    UseGuards(PayrollScopeOnlyGuard),
  );
