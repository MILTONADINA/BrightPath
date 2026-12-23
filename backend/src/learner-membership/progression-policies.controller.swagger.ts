import {
  ProgressionPolicyPageDto,
  ProgressionPolicyViewDto,
} from './dto/progression-policy.dto';

/** OpenAPI text of the progression policy routes. */
export const DRAFT_OPERATION = {
  summary: 'Draft a progression policy version for the school',
  description:
    'Needs a person the school named for progression.policy, or the school-issued progression.policy.approve operation grant. The server records the caller as the drafter; tenant and school come from the session. A replay of intent_id answers the stored result.',
};
export const DRAFT_CREATED = {
  description: 'The draft version',
  type: ProgressionPolicyViewDto,
};

export const APPROVE_OPERATION = {
  summary: 'Approve a drafted progression policy version',
  description:
    'Only a person the school named as an approver for progression.policy, never the drafter: APPROVER_NOT_NAMED_YET, APPROVER_NOT_NAMED, APPROVER_OWN_WORK or APPROVER_WORK_AUTHOR_UNKNOWN (403). No role or administrator grants it.',
};
export const APPROVE_PARAM = { name: 'id', format: 'uuid' };
export const APPROVE_CREATED = {
  description: 'The approved version',
  type: ProgressionPolicyViewDto,
};

export const LIST_OPERATION = {
  summary: 'List the school progression policy versions',
  description:
    'Ascending version order, at most 100 a page. Needs a person the school named for progression.policy, or the school-issued progression.policy.approve operation grant.',
};
export const LIST_OK = {
  description: 'One page of versions',
  type: ProgressionPolicyPageDto,
};

export const READ_OPERATION = {
  summary: 'Read one progression policy version of the school',
  description:
    'Needs a person the school named for progression.policy, or the school-issued progression.policy.approve operation grant. A version outside the school reads as not found.',
};
export const READ_PARAM = { name: 'id', format: 'uuid' };
export const READ_OK = {
  description: 'The version',
  type: ProgressionPolicyViewDto,
};
