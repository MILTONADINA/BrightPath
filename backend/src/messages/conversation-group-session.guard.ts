import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { isImpersonatedRequest } from '../common/request-identity';
import { ConversationType } from './dto/conversation-crud.dto';

type GuardedRequest = Parameters<typeof isImpersonatedRequest>[0] & {
  method: string;
  path: string;
  body?: { type?: unknown };
};

/**
 * features/feature-31 FR-029 rule 1: a support session neither creates nor
 * manages a group. Direct conversations are not decided here.
 */
@Injectable()
export class ConversationGroupSessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<GuardedRequest>();
    const manages =
      /\/participants(\/|$)/.test(req.path) ||
      req.body?.type === ConversationType.GROUP;
    if (manages && isImpersonatedRequest(req)) {
      throw new ForbiddenException(
        'Group management is not available in a support session.',
      );
    }
    return true;
  }
}
