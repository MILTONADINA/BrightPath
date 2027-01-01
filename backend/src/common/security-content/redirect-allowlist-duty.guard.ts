import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { requestGrantPrincipalId } from '../request-identity';
import {
  PLATFORM_OPERATORS,
  versionRefusal,
  type PlatformOperatorPort,
} from './governed-record.helper';
import {
  OperatorGrantPlatformOperators,
  REDIRECT_DRAFT_DUTY,
  REDIRECT_PUBLISH_DUTY,
} from './redirect-allowlist-operators';

/** The roster duties that open each write handler; none means refused. */
const DUTIES: Record<string, readonly string[]> = {
  draft: [REDIRECT_DRAFT_DUTY],
  publish: [REDIRECT_PUBLISH_DUTY],
  end: [REDIRECT_DRAFT_DUTY, REDIRECT_PUBLISH_DUTY],
};

/**
 * Feature 33 FR-032: the roster duty and live operator grant asked in front of
 * every write, so a stored answer is released only while they still hold. It
 * records nothing; the act reads again in its own transaction.
 */
@Injectable()
export class RedirectOperatorDutyGuard implements CanActivate {
  constructor(
    // With no port bound it refuses.
    @Optional()
    @Inject(PLATFORM_OPERATORS)
    private readonly operators?: PlatformOperatorPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const person = requestGrantPrincipalId(req);
    const duties = DUTIES[context.getHandler().name] ?? [];
    if (
      person &&
      this.operators instanceof OperatorGrantPlatformOperators &&
      (await this.operators.previews(person, duties))
    ) {
      return true;
    }
    throw versionRefusal(
      'OPERATOR_REQUIRED',
      'A named platform operator is required for this step',
      { family: 'platform.redirect_allowlist' },
    );
  }
}
