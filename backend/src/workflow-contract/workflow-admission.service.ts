import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PUBLISHED_WORKFLOW_CONTRACT } from '../common/workflow-contract/workflow-contract.registry';
import { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  WorkflowAdmissionsQueryDto,
  WorkflowAdmissionViewDto,
  WorkflowEntryAdmissionDto,
  WorkflowOutcomeDeclarationDto,
} from './dto/workflow-outcome-admission.dto';
import {
  admissionRequestDigest,
  normalizeWorkflowDeclaration,
  WORKFLOW_ADMISSION_FEATURE,
  WORKFLOW_ADMISSION_MIGRATION,
  workflowAdmissionSchool,
} from './workflow-admission-record.helper';
import {
  listWorkflowAdmissions,
  type WorkflowAdmissionPage,
} from './workflow-admission-read.helper';
import { persistWorkflowAdmission } from './workflow-admission-write.helper';
import { workflowDeclarationForEntry } from './workflow-outcome-admission.helper';

/**
 * Admission of a workflow declaration as an atomic outcome (BP-BLUEPRINT-0464-001,
 * FR-001..FR-003). Evaluating records a specification verdict; it never enables an
 * outcome in any profile, and a refusal names each unapproved element.
 */
@Injectable()
export class WorkflowAdmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transitions: WorkflowTransitionService,
  ) {}

  /** A happy-path diagram, candidate row or example submitted by a reviewer. */
  evaluateDeclaration(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: WorkflowOutcomeDeclarationDto,
  ): Promise<WorkflowAdmissionViewDto> {
    return requireAppliedSchema(
      WORKFLOW_ADMISSION_FEATURE,
      WORKFLOW_ADMISSION_MIGRATION,
      async () => {
        const organizationId = await workflowAdmissionSchool(
          this.prisma,
          tenantId,
          scope,
          dto.organization_id,
        );
        const declaration = normalizeWorkflowDeclaration(dto);
        return persistWorkflowAdmission(this.prisma, {
          tenantId,
          organizationId,
          actorId,
          intentId: dto.intent_id,
          subjectKind: 'declaration',
          declaration,
          requestDigest: admissionRequestDigest(
            'declaration',
            declaration,
            PUBLISHED_WORKFLOW_CONTRACT.digest,
          ),
        });
      },
    );
  }

  /** The declaration a published contract entry itself makes. */
  evaluateEntry(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: WorkflowEntryAdmissionDto,
  ): Promise<WorkflowAdmissionViewDto> {
    return requireAppliedSchema(
      WORKFLOW_ADMISSION_FEATURE,
      WORKFLOW_ADMISSION_MIGRATION,
      async () => {
        const organizationId = await workflowAdmissionSchool(
          this.prisma,
          tenantId,
          scope,
          dto.organization_id,
        );
        // Unknown subject: WORKFLOW.TRANSITION.UNKNOWN, before any write.
        const entry = this.transitions.assertBound(dto.subject_transition_id);
        const declaration = workflowDeclarationForEntry(entry);
        return persistWorkflowAdmission(this.prisma, {
          tenantId,
          organizationId,
          actorId,
          intentId: dto.intent_id,
          subjectKind: 'contract_entry',
          declaration,
          requestDigest: admissionRequestDigest(
            'contract_entry',
            declaration,
            PUBLISHED_WORKFLOW_CONTRACT.digest,
          ),
        });
      },
    );
  }

  list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: WorkflowAdmissionsQueryDto,
  ): Promise<WorkflowAdmissionPage> {
    return requireAppliedSchema(
      WORKFLOW_ADMISSION_FEATURE,
      WORKFLOW_ADMISSION_MIGRATION,
      () => listWorkflowAdmissions(this.prisma, tenantId, scope, query),
    );
  }
}
