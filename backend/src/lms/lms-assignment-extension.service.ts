import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { LMS_ASSIGNMENT_MODEL_CAPABILITIES } from '../common/capabilities/lms-assignment-model.capabilities';
import { LmsAssignmentModelExtensionDto } from './dto/lms-assignment-model.dto';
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
  changedFields,
  mergeExtensionInput,
} from './lms-assignment-extension-input.helper';
import {
  loadPublishView,
  replayTransition,
  type LmsPublishView,
} from './lms-assignment-publish-view.helper';
import { writePolicyTransition } from './lms-assignment-transition-write.helper';
import { lmsRequestDigest } from './lms-policy-write.helper';

/**
 * US-65.2: a change after publication is a reasoned superseding version (extension or
 * correction) with actor, authority, base version and time. The original policy version is
 * never edited and no mutable penalty or percentage is introduced.
 */
@Injectable()
export class LmsAssignmentExtensionService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(LMS_ASSIGNMENT_FILE_PROFILE)
    private readonly fileProfile: LmsAssignmentFileProfile = LMS_FILE_PROFILE_DISABLED,
  ) {}

  async extend(
    userId: string,
    assignmentId: string,
    dto: LmsAssignmentModelExtensionDto,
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
    const digest = lmsRequestDigest('extend', assignmentId, dto);
    const replay = await replayTransition(
      this.prisma,
      tenantId,
      assignmentId,
      dto.intent_id,
      digest,
    );
    if (replay) return replay;
    if (
      assignment.lifecycle_state !== 'published' ||
      assignment.policy_version === null
    ) {
      throw new DomainException(
        ErrorCode.ASSIGNMENT_NOT_OPEN,
        'Only a published assignment can be extended or corrected. Edit the draft instead.',
      );
    }
    const baseVersion = assignment.assignment_version;
    if (dto.base_version !== baseVersion) {
      throw versionConflict(tenantId, assignmentId, baseVersion);
    }
    const current =
      await this.prisma.lms_assignment_policy_versions.findFirstOrThrow({
        where: {
          tenant_id: tenantId,
          assignment_id: assignmentId,
          version: assignment.policy_version,
        },
      });
    if (changedFields(dto).length === 0 || dto.reason.trim() === '') {
      throw new DomainException(
        ErrorCode.ASSIGNMENT_POLICY_INVALID,
        'An extension or correction needs a reason and at least one changed term.',
        { failing_inputs: [{ input: 'changes', reason: 'required' }] },
      );
    }
    const resolved = await resolvePolicyOrRefuse(
      this.prisma,
      tenantId,
      assignment,
      mergeExtensionInput(current, dto),
      this.fileProfile,
    );
    if (
      dto.kind === 'extension' &&
      resolved.due_instant.getTime() < current.due_instant.getTime()
    ) {
      throw new DomainException(
        ErrorCode.ASSIGNMENT_POLICY_INVALID,
        'An extension cannot bring the due time forward. Record a correction with a reason instead.',
        {
          failing_inputs: [{ input: 'due_local', reason: 'not_an_extension' }],
        },
      );
    }
    const policyVersion = current.version + 1;
    const written = await raceToNull(() =>
      this.prisma.$transaction((tx) =>
        writePolicyTransition(tx, {
          tenantId,
          organizationId: assignment.organization_id ?? null,
          assignmentId,
          userId,
          kind: dto.kind,
          baseVersion,
          policyVersion,
          reason: dto.reason.trim(),
          intentId: dto.intent_id,
          digest,
          authority: LMS_ASSIGNMENT_MODEL_CAPABILITIES.EXTEND,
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
      throw versionConflict(tenantId, assignmentId, baseVersion);
    }
    return loadPublishView(this.prisma, tenantId, assignmentId, policyVersion);
  }
}
