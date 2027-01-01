import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { legacyOperationRetired } from '../platform/platform-legacy-bypass.helper';

export function retiredRename() {
  return legacyOperationRetired('school name PATCH', [
    'POST /organization/schools/:id/name-versions',
  ]);
}

// Reject before idempotency, including attempts to replay a former success.
@Injectable()
export class RetiredSchoolCreation implements CanActivate {
  canActivate(): never {
    throw legacyOperationRetired('legacy school creation', [
      'POST /organization/schools',
    ]);
  }
}

@Injectable()
export class RetiredSchoolDeletion implements CanActivate {
  canActivate(): never {
    throw legacyOperationRetired('DELETE /owner/schools/:id', [
      'POST /organization/schools/:id/archive',
    ]);
  }
}

@Injectable()
export class RetiredSchoolRename implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { body } = context
      .switchToHttp()
      .getRequest<{ body?: { name?: unknown } }>();
    if (body?.name !== undefined) throw retiredRename();
    return true;
  }
}
