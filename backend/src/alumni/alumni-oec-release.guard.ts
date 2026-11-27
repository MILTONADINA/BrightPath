import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ALUMNI_OEC_FLAG_READER,
  type AlumniOecFlag,
  type AlumniOecFlagReader,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';

export const ALUMNI_OEC_FLAG_KEY = 'alumni_oec_flag';

/** Names the server-evaluated flag that admits a feature-48 operation. */
export const AlumniOecFlagGate = (flag: AlumniOecFlag) =>
  SetMetadata(ALUMNI_OEC_FLAG_KEY, flag);

/**
 * O-53-4: a compiled but unadmitted operation answers 404
 * RELEASE.OPERATION.DISABLED before any domain read. A route with no flag
 * metadata is treated as unadmitted (fail closed).
 */
@Injectable()
export class AlumniOecReleaseGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(ALUMNI_OEC_FLAG_READER) private readonly flags: AlumniOecFlagReader,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const flag = this.reflector.getAllAndOverride<AlumniOecFlag | undefined>(
      ALUMNI_OEC_FLAG_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!flag || !this.flags.isEnabled(flag)) {
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available.',
      );
    }
    return true;
  }
}
