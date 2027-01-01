import {
  CanActivate,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * J160 (INV-AUTHZ-600): one person never publishes a regulator authority,
 * accreditor vocabulary or certification rule version. The single-write routes
 * of FR-006 and FR-007 refuse; the draft and publication routes replace them.
 */
@Injectable()
export class SingleWriterVersionRefusedGuard implements CanActivate {
  private readonly logger = new Logger(SingleWriterVersionRefusedGuard.name);

  canActivate(): boolean {
    this.logger.warn('single-person rule version write denied');
    throw new ForbiddenException({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
      message: 'Draft the version and have a second person publish it',
    });
  }
}
