import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import {
  ACADEMIC_PROGRAMME_APPROVER_FAMILY,
  ACADEMIC_PROGRAMME_APPROVERS,
  type AcademicProgrammeApprovers,
} from './academic-programme.ports';
import { InstitutionRulesCapabilityGuard } from './institution-rules-capability.guard';
import type { InstitutionRulesRequest } from './institution-rules-scope.helper';

/**
 * Feature 41 FR-009f: the programme reads admit the route's capability and,
 * beside it, the person the school named to approve programmes, at that school
 * only. A support session is refused by the named-approver check itself.
 */
@Injectable()
export class ProgrammeReaderGuard implements CanActivate {
  constructor(
    private readonly capability: InstitutionRulesCapabilityGuard,
    @Inject(ACADEMIC_PROGRAMME_APPROVERS)
    private readonly approvers: AcademicProgrammeApprovers,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      return await this.capability.canActivate(context);
    } catch (refusal) {
      if (!(refusal instanceof DomainException)) throw refusal;
      const request = context
        .switchToHttp()
        .getRequest<
          InstitutionRulesRequest & { query?: { organization_id?: unknown } }
        >();
      const tenantId = request.user?.tenant_id;
      const actorId = request.user?.sub;
      const organizationId = request.query?.organization_id;
      if (
        !tenantId ||
        !actorId ||
        typeof organizationId !== 'string' ||
        !(await this.approvers.isNamedApprover(
          organizationId,
          ACADEMIC_PROGRAMME_APPROVER_FAMILY,
          actorId,
        ))
      )
        throw refusal;
      request.institutionRulesScope = {
        tenantId,
        organizationIds: [organizationId],
      };
      return true;
    }
  }
}
