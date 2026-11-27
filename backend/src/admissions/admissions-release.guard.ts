import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  admissionsOperationDisabledError,
  AdmissionsRowId,
  isAdmissionsRowAdmitted,
} from './admissions-release-profile';

export const ADMISSIONS_ROW_KEY = 'admissionsRowId';

/** Binds a handler to the admissions catalogue row that owns it. */
export const AdmissionsOperation = (row: AdmissionsRowId) =>
  SetMetadata(ADMISSIONS_ROW_KEY, row);

/**
 * Denies every admissions operation the active release profile does not admit,
 * before any pipe, interceptor or domain read runs. A handler with no catalogue
 * binding fails closed with the same denial.
 */
@Injectable()
export class AdmissionsReleaseGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const row = this.reflector.getAllAndOverride<string | undefined>(
      ADMISSIONS_ROW_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (row !== undefined && isAdmissionsRowAdmitted(row)) return true;
    throw admissionsOperationDisabledError(row);
  }
}
