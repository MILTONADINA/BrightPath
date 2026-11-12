import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlacementLogDisputeDto,
  PlacementLogDisputeResolutionDto,
  PlacementSupervisorAssignmentDto,
} from './dto/placement-supervision.dto';
import { AttestLogbookEntryDto } from './dto/logbook-attest.dto';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import { logbookClaimState } from './tvet-logbook-claim-state.helper';
import {
  raiseLogbookDispute,
  resolveLogbookDispute,
} from './tvet-logbook-dispute.helper';
import { attestLogbookEntryAsSupervisor } from './tvet-logbook-attest.helper';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { assignPlacementSupervisor } from './tvet-placement-supervisor.helper';

/** feature-92 FR-009: supervisor of record, supervisor attestation and disputed-entry hold. */
@Injectable()
export class TvetPlacementSupervisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly grants: PlacementGrantSource,
  ) {}

  assignSupervisor(
    placementId: string,
    tenantId: string,
    actorId: string,
    input: PlacementSupervisorAssignmentDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    return assignPlacementSupervisor(this.prisma, this.audit, this.grants, {
      placementId,
      tenantId,
      actorId,
      input,
      organizationScope,
    });
  }

  attestAsSupervisor(
    entryId: string,
    ctx: AttachmentOwnershipContext,
    input: AttestLogbookEntryDto,
  ) {
    return attestLogbookEntryAsSupervisor(this.prisma, this.audit, {
      entryId,
      tenantId: ctx.tenantId,
      ctx,
      input,
    });
  }

  raiseDispute(
    entryId: string,
    ctx: AttachmentOwnershipContext,
    input: PlacementLogDisputeDto,
  ) {
    return raiseLogbookDispute(this.prisma, this.audit, {
      entryId,
      ctx,
      input,
    });
  }

  resolveDispute(
    disputeId: string,
    tenantId: string,
    actorId: string,
    input: PlacementLogDisputeResolutionDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    return resolveLogbookDispute(this.prisma, this.audit, this.grants, {
      disputeId,
      tenantId,
      actorId,
      input,
      organizationScope,
    });
  }

  claimState(entryId: string, ctx: AttachmentOwnershipContext) {
    return logbookClaimState(this.prisma, { entryId, ctx });
  }
}
