import { Inject, Injectable } from '@nestjs/common';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterMarkStore,
  type OperatorRosterSource,
} from '../auth/role-grants/authority-source.ports';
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
} from './workflow-admission-record.helper';
import {
  listWorkflowAdmissions,
  type WorkflowAdmissionPage,
} from './workflow-admission-read.helper';
import { persistWorkflowAdmission } from './workflow-admission-write.helper';
import { workflowDeclarationForEntry } from './workflow-outcome-admission.helper';
import {
  operatorSchool,
  requireStillOperator,
  type WorkflowOperator,
} from './workflow-operator.helper';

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
    @Inject(OPERATOR_ROSTER_SOURCE)
    private readonly roster: OperatorRosterSource,
    @Inject(OPERATOR_ROSTER_MARK)
    private readonly marks: OperatorRosterMarkStore,
  ) {}

  private confirm(by: WorkflowOperator) {
    return (tx: Parameters<typeof requireStillOperator>[0]) =>
      requireStillOperator(
        tx,
        { roster: this.roster, marks: this.marks },
        by,
        'workflow.outcome_admission.evaluate',
      );
  }

  /** A happy-path diagram, candidate row or example submitted by a reviewer. */
  evaluateDeclaration(
    by: WorkflowOperator,
    dto: WorkflowOutcomeDeclarationDto,
  ): Promise<WorkflowAdmissionViewDto> {
    return requireAppliedSchema(
      WORKFLOW_ADMISSION_FEATURE,
      WORKFLOW_ADMISSION_MIGRATION,
      async () => {
        const school = await operatorSchool(this.prisma, dto.organization_id);
        const declaration = normalizeWorkflowDeclaration(dto);
        return persistWorkflowAdmission(
          this.prisma,
          {
            ...school,
            actorId: by.actorId,
            intentId: dto.intent_id,
            subjectKind: 'declaration',
            declaration,
            requestDigest: admissionRequestDigest(
              'declaration',
              declaration,
              PUBLISHED_WORKFLOW_CONTRACT.digest,
            ),
          },
          this.confirm(by),
        );
      },
    );
  }

  /** The declaration a published contract entry itself makes. */
  evaluateEntry(
    by: WorkflowOperator,
    dto: WorkflowEntryAdmissionDto,
  ): Promise<WorkflowAdmissionViewDto> {
    return requireAppliedSchema(
      WORKFLOW_ADMISSION_FEATURE,
      WORKFLOW_ADMISSION_MIGRATION,
      async () => {
        const school = await operatorSchool(this.prisma, dto.organization_id);
        // Unknown subject: WORKFLOW.TRANSITION.UNKNOWN, before any write.
        const entry = this.transitions.assertBound(dto.subject_transition_id);
        const declaration = workflowDeclarationForEntry(entry);
        return persistWorkflowAdmission(
          this.prisma,
          {
            ...school,
            actorId: by.actorId,
            intentId: dto.intent_id,
            subjectKind: 'contract_entry',
            declaration,
            requestDigest: admissionRequestDigest(
              'contract_entry',
              declaration,
              PUBLISHED_WORKFLOW_CONTRACT.digest,
            ),
          },
          this.confirm(by),
        );
      },
    );
  }

  list(query: WorkflowAdmissionsQueryDto): Promise<WorkflowAdmissionPage> {
    return requireAppliedSchema(
      WORKFLOW_ADMISSION_FEATURE,
      WORKFLOW_ADMISSION_MIGRATION,
      () => listWorkflowAdmissions(this.prisma, query),
    );
  }
}
