import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeRole } from '../auth/app-roles';
import {
  rolesForJobsCapability,
  type JobsCapability,
} from '../common/capabilities/workflow-files-offline-jobs.capabilities';
import {
  createScheduleVersion,
  disableSchedule,
  listSchedulePolicies,
} from './workflow-files-offline-jobs.helper';
import type {
  WorkflowJobsCreateScheduleVersionDto,
  WorkflowJobsDisableScheduleDto,
  WorkflowJobsSchedulePageDto,
  WorkflowJobsSchedulePolicyResponseDto,
} from './dto/workflow-files-offline-jobs.dto';

export interface ScheduleActor {
  userId?: string;
  /** Normalized roles RolesGuard attached (server-derived, never client input). */
  roles?: readonly string[];
}

/**
 * Control-plane service for versioned schedule policies (FR-007, FR-009,
 * FR-010). Only the platform operator may read, version, disable or roll back;
 * the control plane holds no school-content capability and policy rows are
 * never tenant-editable.
 */
@Injectable()
export class JobSchedulePolicyService {
  private readonly logger = new Logger(JobSchedulePolicyService.name);

  constructor(private readonly prisma: PrismaService) {}

  private authorize(actor: ScheduleActor, capability: JobsCapability): string {
    const granted = new Set(rolesForJobsCapability(capability));
    const holds = (actor.roles ?? []).some((r) => {
      const n = normalizeRole(r);
      return n !== null && granted.has(n);
    });
    if (!actor.userId || !holds) {
      this.logger.warn(
        `Schedule control-plane denied capability=${capability}`,
      );
      throw new ForbiddenException('Platform operator capability required');
    }
    return actor.userId;
  }

  list(
    actor: ScheduleActor,
    capability: JobsCapability,
    limit = 25,
    after?: string,
  ): Promise<WorkflowJobsSchedulePageDto> {
    this.authorize(actor, capability);
    return listSchedulePolicies(this.prisma, limit, after);
  }

  createVersion(
    actor: ScheduleActor,
    capability: JobsCapability,
    policyKey: string,
    dto: WorkflowJobsCreateScheduleVersionDto,
  ): Promise<WorkflowJobsSchedulePolicyResponseDto> {
    const userId = this.authorize(actor, capability);
    return createScheduleVersion(this.prisma, policyKey, dto, userId);
  }

  disable(
    actor: ScheduleActor,
    capability: JobsCapability,
    policyKey: string,
    dto: WorkflowJobsDisableScheduleDto,
  ): Promise<WorkflowJobsSchedulePolicyResponseDto> {
    const userId = this.authorize(actor, capability);
    return disableSchedule(this.prisma, policyKey, dto, userId);
  }
}
