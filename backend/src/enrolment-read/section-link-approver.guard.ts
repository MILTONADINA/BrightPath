import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { canonicalSchoolId } from '../auth/canonical-ids.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import {
  SECTION_LINK_APPROVER_FAMILY,
  SectionLinkApprovers,
  notNamedApprover,
} from './section-link-approvers.port';

/**
 * Feature 96 FR-013: publish and end take a person the path school names now.
 * A guard, so it is asked before the request is reserved and before a stored
 * answer is given; the writing transaction asks again.
 */
@Injectable()
export class SectionLinkApproverGuard implements CanActivate {
  constructor(private readonly approvers: SectionLinkApprovers) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      user?: { sub?: string | null };
      params: Record<string, string | undefined>;
    }>();
    const person = requestGrantPrincipalId(request);
    const school = request.params.organizationId;
    if (
      !school ||
      !isUUID(school) ||
      !(await this.approvers.isNamedApprover(
        canonicalSchoolId(school),
        SECTION_LINK_APPROVER_FAMILY,
        person,
      ))
    )
      throw notNamedApprover();
    return true;
  }
}
