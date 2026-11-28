import type {
  ApiOperationOptions,
  ApiParamOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import { LearnerMembershipReentryResultDto } from './dto/learner-membership-batch-reentry.dto';
import {
  LearnerMembershipCorrectionViewDto,
  LearnerMembershipDecisionPageDto,
  LearnerMembershipDecisionViewDto,
  LearnerMembershipHistoryDto,
} from './dto/learner-membership.dto';

/** Swagger decorator arguments of ProgressionDecisionsController. */
export const RECORD_OPERATION: ApiOperationOptions = {
  summary:
    'Record one reasoned human promote, repeat or graduate decision (idempotent by intent_id)',
};
export const RECORD_CREATED: ApiResponseNoStatusOptions = {
  type: LearnerMembershipDecisionViewDto,
  description:
    'The decision; a replay of the same intent returns the same decision and effect',
};
export const RECORD_UNPROCESSABLE: ApiResponseNoStatusOptions = {
  description:
    'PROGRESSION.POLICY.MISSING, PROGRESSION.POLICY.NOT_CURRENT, PROGRESSION.EVIDENCE.INCOMPLETE, or PROGRESSION.PROGRAMME.UNAVAILABLE (unavailable pending its own schema and acceptance)',
};
export const CORRECT_OPERATION: ApiOperationOptions = {
  summary:
    'Append a correction or appeal outcome to a decision; the original is never edited',
};
export const CORRECT_PARAM: ApiParamOptions = { name: 'id', format: 'uuid' };
export const CORRECT_CREATED: ApiResponseNoStatusOptions = {
  type: LearnerMembershipCorrectionViewDto,
  description: 'The appended correction',
};
export const REENTER_OPERATION: ApiOperationOptions = {
  summary: 'Create one new membership after a prior withdrawal or graduation',
};
export const REENTER_CREATED: ApiResponseNoStatusOptions = {
  type: LearnerMembershipReentryResultDto,
  description: 'The re-entry with its new membership as effect_id',
};
export const LIST_OPERATION: ApiOperationOptions = {
  summary: 'Keyset page of decisions at the caller leaf (limit <= 100)',
};
export const LIST_OK: ApiResponseNoStatusOptions = {
  type: LearnerMembershipDecisionPageDto,
  description: 'data, next_cursor and complete',
};
export const HISTORY_OPERATION: ApiOperationOptions = {
  summary: 'Membership, decision and correction timeline of one learner',
};
export const HISTORY_PARAM: ApiParamOptions = {
  name: 'learnerId',
  format: 'uuid',
};
export const HISTORY_OK: ApiResponseNoStatusOptions = {
  type: LearnerMembershipHistoryDto,
  description: 'Bounded timeline with completeness flags',
};
