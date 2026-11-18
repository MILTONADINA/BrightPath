import { applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  TvetLogbookAttestationResponseDto,
  TvetLogbookCorrectedEntryResponseDto,
  TvetLogbookEvidenceAttachmentResponseDto,
  TvetPlacementAssessmentRecordResponseDto,
  TvetPlacementAssessmentRequirementsResponseDto,
  TvetPlacementAssessmentSchemaCurrentResponseDto,
  TvetPlacementAssessmentSchemaResponseDto,
  TvetPlacementConflictDeclarationResponseDto,
  TvetPlacementEvidenceVersionResponseDto,
  TvetPlacementLogClaimStateResponseDto,
  TvetPlacementLogDisputeResolutionResponseDto,
  TvetPlacementLogDisputeResponseDto,
  TvetPlacementOutcomeRecordResponseDto,
  TvetPlacementPlanObligationsResponseDto,
  TvetPlacementRequirementVersionResponseDto,
  TvetPlacementSupervisorAssignmentResponseDto,
} from './dto/tvet-placement-route-response.dto';

/** Operation summary plus the declared success schema of each placement route. */
export const ApiTvetLearnerAttestationCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Attest one exact log entry version as the placement learner (idempotent by intent_id; stale versions refused)',
    }),
    ApiCreatedResponse({
      description: 'The attestation (replayed for a repeated intent_id)',
      type: TvetLogbookAttestationResponseDto,
    }),
  );

export const ApiTvetLogbookEvidenceCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Attach a quarantined, purpose-bound photo or document to one exact log entry version (idempotent by intent_id; claims only)',
    }),
    ApiCreatedResponse({
      description: 'The quarantined evidence record',
      type: TvetLogbookEvidenceAttachmentResponseDto,
    }),
  );

export const ApiTvetLogbookCorrectionCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Correct a log entry by appending a superseding entry; the prior entry and its attestations are kept (idempotent by intent_id)',
    }),
    ApiCreatedResponse({
      description: 'The superseding log entry',
      type: TvetLogbookCorrectedEntryResponseDto,
    }),
  );

export const ApiTvetAssessmentSchemaCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Publish the next versioned placement assessment schema (capability placement.assessment.schema.publish; idempotent by intent_id)',
    }),
    ApiCreatedResponse({
      description: 'The published schema version',
      type: TvetPlacementAssessmentSchemaResponseDto,
    }),
  );

export const ApiTvetAssessmentSchemaCurrentOk = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Current published assessment schema of a programme',
    }),
    ApiOkResponse({
      description: 'The current schema with its components',
      type: TvetPlacementAssessmentSchemaCurrentResponseDto,
    }),
  );

export const ApiTvetAssessmentRequirementsOk = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Required assessment components and assessor roles for a placement',
    }),
    ApiOkResponse({
      description: 'Required components and assessor roles',
      type: TvetPlacementAssessmentRequirementsResponseDto,
    }),
  );

export const ApiTvetPlacementAssessmentCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Record the immutable component outcomes of one assessor role against the approved schema (capability placement.assessment.record per role; idempotent by intent_id)',
    }),
    ApiCreatedResponse({
      description: 'The recorded component outcomes',
      type: TvetPlacementAssessmentRecordResponseDto,
    }),
  );

export const ApiTvetPlacementConflictCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Declare an actor conflicted for a placement; that actor cannot approve it (idempotent by intent_id)',
    }),
    ApiCreatedResponse({
      description: 'The conflict declaration',
      type: TvetPlacementConflictDeclarationResponseDto,
    }),
  );

export const ApiTvetPlanObligationsCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Publish the next versioned plan obligations (duration, attendance, evidence) for a pending placement',
    }),
    ApiCreatedResponse({
      description: 'The published plan obligations version',
      type: TvetPlacementPlanObligationsResponseDto,
    }),
  );

export const ApiTvetPlacementRequirementCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Publish a versioned placement requirement for a programme version (no record = no requirement)',
    }),
    ApiCreatedResponse({
      description: 'The published requirement version',
      type: TvetPlacementRequirementVersionResponseDto,
    }),
  );

export const ApiTvetPlacementEvidenceCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Record the next append-only evidence version for a placement site or plan and evidence class',
    }),
    ApiCreatedResponse({
      description: 'The recorded evidence version',
      type: TvetPlacementEvidenceVersionResponseDto,
    }),
  );

export const ApiTvetPlacementOutcomeCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Record a reasoned completed, incomplete, suspended or terminated outcome (capability placement.outcome.record; idempotent by intent_id; checks base_version)',
    }),
    ApiCreatedResponse({
      description: 'The recorded outcome',
      type: TvetPlacementOutcomeRecordResponseDto,
    }),
  );

export const ApiTvetSupervisorAssignmentCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Assign or replace the plan supervisor of record (capability placement.supervisor.assign; idempotent by intent_id)',
    }),
    ApiCreatedResponse({
      description: 'The supervisor-of-record assignment',
      type: TvetPlacementSupervisorAssignmentResponseDto,
    }),
  );

export const ApiTvetSupervisorAttestationCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Attest one exact log entry version as the current supervisor of record (idempotent by intent_id)',
    }),
    ApiCreatedResponse({
      description: 'The attestation (replayed for a repeated intent_id)',
      type: TvetLogbookAttestationResponseDto,
    }),
  );

export const ApiTvetLogDisputeCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Dispute one exact log entry version as the learner or current supervisor; holds it until a human resolution',
    }),
    ApiCreatedResponse({
      description: 'The open dispute',
      type: TvetPlacementLogDisputeResponseDto,
    }),
  );

export const ApiTvetLogDisputeResolutionCreated = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Resolve a log dispute (placement.dispute.adjudicate)',
    }),
    ApiCreatedResponse({
      description: 'The dispute resolution',
      type: TvetPlacementLogDisputeResolutionResponseDto,
    }),
  );

export const ApiTvetLogClaimStateOk = () =>
  applyDecorators(
    ApiOperation({ summary: 'Claim state of the current entry version' }),
    ApiOkResponse({
      description: 'Claim state of the current entry version',
      type: TvetPlacementLogClaimStateResponseDto,
    }),
  );
