import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  ParseUUIDPipe,
} from '@nestjs/common';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicPublicationRequest } from './academic-publication-actor.helper';
import { admitAcademicPolicy } from './academic-publication-policy-actor.helper';

/** Cached signature receipts bypass the handler, never today's nomination.
 * AcademicDutyGuard runs first; the service repeats authority under lock.
 */
@Injectable()
export class PolicySignatureGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AcademicPublicationRequest>();
    const actor = await admitAcademicPolicy(this.prisma, req);
    const id = await new ParseUUIDPipe().transform(req.params?.id ?? '', {
      type: 'param',
    });
    const policy = await this.prisma.academic_publication_policies.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        id,
      },
      select: { drafted_by: true },
    });
    if (!policy)
      throw new DomainException(
        ErrorCode.ACADEMIC_POLICY_NOT_FOUND,
        'Policy draft not found',
      );
    if (!policy.drafted_by || policy.drafted_by === actor.actorId)
      throw new DomainException(
        ErrorCode.ACADEMIC_POLICY_CONFLICT,
        policy.drafted_by
          ? 'Another person must sign this draft.'
          : 'The author is unknown. Save a new draft.',
      );
    await this.approvers.requireNamedApprover(
      actor.organizationId,
      'academic.publication_policy',
      actor.actorId,
    );
    return true;
  }
}
