import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  RecordBoundaryOperation,
  recordBoundaryRoles,
} from '../common/capabilities/record-boundaries.capabilities';
import { assertTransferApproved } from '../record-boundaries/transfers/transfer-access.helper';

const TRANSFER_PROFILE_OPERATION_KEY = 'transferInternalProfileOperation';

/**
 * Refuses a transfer write with TRANSFER.INTERNAL.NOT_APPROVED while the
 * release profile keeps the record-boundary transfer operation off.
 */
@Injectable()
export class TransferInternalProfileGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.get<RecordBoundaryOperation | undefined>(
      TRANSFER_PROFILE_OPERATION_KEY,
      context.getHandler(),
    );
    if (operation) assertTransferApproved(operation);
    return true;
  }
}

/**
 * `/transfers` was bound twice (feature 22 saga and feature 31 internal
 * transfer); Express served only the feature 31 handler. Feature 22 owns the
 * route, and the surviving handler keeps every refusal the removed one
 * enforced: the record-boundary role grant (empty under OWNER-GRANT-001, so
 * RolesGuard denies) and, for writes, the release-profile approval.
 */
export const RecordBoundaryTransferGate = (
  operation: RecordBoundaryOperation,
  options: { write: boolean },
) =>
  applyDecorators(
    ...(options.write
      ? [SetMetadata(TRANSFER_PROFILE_OPERATION_KEY, operation)]
      : []),
    UseGuards(RolesGuard, TransferInternalProfileGuard),
    Roles(...recordBoundaryRoles(operation)),
  );
