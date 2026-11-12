import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { LMS_ASSIGNMENT_MODEL_CAPABILITIES } from '../common/capabilities/lms-assignment-model.capabilities';
import { LmsAssignmentModelPublishDto } from './dto/lms-assignment-model.dto';
import {
  LMS_ASSIGNMENT_FILE_PROFILE,
  LMS_FILE_PROFILE_DISABLED,
  type LmsAssignmentFileProfile,
} from './lms-assignment-file-profile';
import {
  loadAssignmentForStaff,
  raceToNull,
  versionConflict,
} from './lms-assignment-model-access.helper';
import { resolvePolicyOrRefuse } from './lms-assignment-policy-resolve.helper';
import {
  loadPublishView,
  replayTransition,
  type LmsPublishView,
} from './lms-assignment-publish-view.helper';
import { writePolicyTransition } from './lms-assignment-transition-write.helper';
import { currentCreatorAssignmentVersion } from './lms-creator-assignment-version.helper';
import { lmsRequestDigest } from './lms-policy-write.helper';

/**
 * US-65.2 / FR-002 / FR-003: publication binds an immutable policy version in one
 * transaction with the lifecycle transition and its audit row. A failing policy input
 * answers 422 with the list; a stale creator or a version race leaves the draft untouched.
 */
@Injectable()
export class LmsAssignmentPublishService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(LMS_ASSIGNMENT_FILE_PROFILE)
    private readonly fileProfile: LmsAssignmentFileProfile = LMS_FILE_PROFILE_DISABLED,
  ) {}

  async publish(
    userId: string,
    assignmentId: string,
    dto: LmsAssignmentModelPublishDto,
    roleRows: readonly ActorRoleRow[],
  ): Promise<LmsPublishView> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = profile?.tenant_id;
    if (!tenantId) {
      throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
    }
    const assignment = await loadAssignmentForStaff(
      this.prisma,
      tenantId,
      assignmentId,
      roleRows,
    );
    const digest = lmsRequestDigest('publish', assignmentId, dto);
    const replay = await replayTransition(
      this.prisma,
      tenantId,
      assignmentId,
      dto.intent_id,
      digest,
    );
    if (replay) return replay;

    if (assignment.lifecycle_state === 'published') {
      throw new DomainException(
        ErrorCode.ASSIGNMENT_PUBLISHED_IMMUTABLE,
        'This assignment is already published.',
        { current_version: assignment.assignment_version },
      );
    }
    const current = assignment.assignment_version;
    if (dto.base_version !== current) {
      throw versionConflict(tenantId, assignmentId, current);
    }
    const creatorNow = await currentCreatorAssignmentVersion(
      this.prisma,
      tenantId,
      assignment,
    );
    if (creatorNow !== assignment.creator_assignment_version) {
      throw new DomainException(
        ErrorCode.ASSIGNMENT_CREATOR_STALE,
        "The creator's staff assignment changed. The draft is kept; ask a current staff member to review and publish it.",
      );
    }
    const resolved = await resolvePolicyOrRefuse(
      this.prisma,
      tenantId,
      assignment,
      dto,
      this.fileProfile,
    );
    const written = await raceToNull(() =>
      this.prisma.$transaction((tx) =>
        writePolicyTransition(tx, {
          tenantId,
          organizationId: assignment.organization_id ?? null,
          assignmentId,
          userId,
          kind: 'publish',
          baseVersion: dto.base_version,
          policyVersion: 1,
          reason: null,
          intentId: dto.intent_id,
          digest,
          authority: LMS_ASSIGNMENT_MODEL_CAPABILITIES.PUBLISH,
          resolved,
        }),
      ),
    );
    if (written === null) {
      const raced = await replayTransition(
        this.prisma,
        tenantId,
        assignmentId,
        dto.intent_id,
        digest,
      );
      if (raced) return raced;
      throw versionConflict(tenantId, assignmentId, current);
    }
    return loadPublishView(this.prisma, tenantId, assignmentId, 1);
  }
}
