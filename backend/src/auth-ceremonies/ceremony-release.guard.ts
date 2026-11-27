import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ceremonyOperationDisabledError,
  type CeremonyRowId,
  isCeremonyRowAdmitted,
} from './ceremony-catalogue';

export const CEREMONY_ROW_KEY = 'ceremonyRowId';

/** Binds a handler or controller to the ceremony catalogue row that owns it. */
export const CeremonyOperation = (row: CeremonyRowId) =>
  SetMetadata(CEREMONY_ROW_KEY, row);

/**
 * FR-016 / US-05.7: denies every ceremony the active release profile does not
 * admit before controller-level credential guards, pipes or any domain read
 * run (global APP_GUARDs still run first), so a disabled ceremony has no
 * reachable success path and never falls back to another ceremony. A handler
 * without a catalogue binding fails closed the same way. List it FIRST in
 * @UseGuards.
 */
@Injectable()
export class CeremonyReleaseGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const row = this.reflector.getAllAndOverride<string | undefined>(
      CEREMONY_ROW_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isCeremonyRowAdmitted(row)) return true;
    throw ceremonyOperationDisabledError(row);
  }
}
