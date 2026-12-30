import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlacementResultAppealOpenDto,
  PlacementResultAppealResolveDto,
  PlacementResultHistoryQueryDto,
  PlacementResultPublishDto,
} from './dto/placement-result.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import {
  openPlacementResultAppeal,
  resolvePlacementResultAppeal,
} from './tvet-placement-result-appeal.helper';
import { PlacementAppealPolicySource } from './tvet-placement-result-policy';
import { publishPlacementResult } from './tvet-placement-result-publish.helper';
import {
  listPlacementResultVersions,
  readPlacementResultProjection,
} from './tvet-placement-result-read.helper';

interface Caller {
  tenantId: string;
  actorId: string;
  organizationScope: ActorOrganizationScope | undefined;
}

/** feature-92 FR-013: published, appealable placement result versions. */
@Injectable()
export class TvetPlacementResultService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly grants: PlacementGrantSource,
    private readonly policy: PlacementAppealPolicySource,
  ) {}

  private get deps() {
    return {
      prisma: this.prisma,
      audit: this.audit,
      grants: this.grants,
      policy: this.policy,
    };
  }

  publish(
    placementId: string,
    caller: Caller,
    input: PlacementResultPublishDto,
  ) {
    return publishPlacementResult(this.prisma, this.audit, this.grants, {
      placementId,
      ...caller,
      input,
    });
  }

  openAppeal(
    placementId: string,
    caller: Caller,
    input: PlacementResultAppealOpenDto,
  ) {
    return openPlacementResultAppeal(this.deps, {
      placementId,
      ...caller,
      input,
    });
  }

  resolveAppeal(
    placementId: string,
    appealId: string,
    caller: Caller,
    input: PlacementResultAppealResolveDto,
  ) {
    return resolvePlacementResultAppeal(this.deps, {
      placementId,
      appealId,
      ...caller,
      input,
    });
  }

  history(
    placementId: string,
    caller: Omit<Caller, 'actorId'>,
    query: PlacementResultHistoryQueryDto,
  ) {
    return listPlacementResultVersions(this.prisma, {
      placementId,
      tenantId: caller.tenantId,
      organizationScope: caller.organizationScope,
      limit: query.limit,
      beforeVersion: query.before_version,
    });
  }

  projection(placementId: string, caller: Omit<Caller, 'actorId'>) {
    return readPlacementResultProjection(
      this.prisma,
      caller.tenantId,
      placementId,
      caller.organizationScope,
    );
  }
}
