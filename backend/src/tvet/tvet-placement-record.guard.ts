import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TVET_PRODUCER_APPROVERS } from './competency/tvet-governed-producers.service';
import type { NamedProducerApprovers } from './competency/tvet-producer-governance.helper';
import {
  isPlacementApprover,
  placementActor,
  requireApprover,
  requireDrafter,
  requireSecondFactor,
  type PlacementRecordRequest,
} from './tvet-placement-record-authority.helper';

/**
 * Feature 92 FR-020: a decision is the named approver's; a read is the
 * approver's or a draft holder's, at the acting school. The request scope
 * becomes exactly that school. No role label is read.
 */
@Injectable()
export class TvetPlacementRecordGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TVET_PRODUCER_APPROVERS)
    private readonly approvers: NamedProducerApprovers,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<PlacementRecordRequest>();
    const asked = (req.method === 'POST' ? req.body : req.query) as {
      organization_id?: unknown;
    };
    const actor = await placementActor(
      this.prisma,
      req,
      asked?.organization_id,
    );
    if (req.method === 'POST') {
      await requireApprover(this.prisma, this.approvers, actor);
      req.placementApprover = true;
    } else {
      req.placementApprover = await isPlacementApprover(this.approvers, actor);
      if (req.placementApprover) await requireSecondFactor(this.prisma, actor);
      else await requireDrafter(this.prisma, actor);
    }
    // A scope row only, as the grant door leaves it: it is no role.
    req.authorizedRoleRows = [
      { role: 'placement_record_holder', organization_id: actor.schoolId },
    ];
    req.organizationScope = {
      tenantWide: false,
      organizationIds: [actor.schoolId],
    };
    return true;
  }
}
