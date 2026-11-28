import {
  InstitutionRulesCertificationPageDto,
  InstitutionRulesCertificationVersionResponseDto,
  InstitutionRulesCurriculumPageDto,
  InstitutionRulesCurriculumVersionResponseDto,
} from './dto/institution-rules-responses.dto';

/** Swagger decorator arguments of InstitutionRulesProgrammesController. */
export const APPEND_CERTIFICATION_OP = {
  summary:
    'Bind certification to the exact regulator authority and vocabulary versions with a composition rule as data',
};
export const APPEND_CERTIFICATION_PARAM = {
  name: 'id',
  format: 'uuid',
  description: 'TVET programme id',
};
export const APPEND_CERTIFICATION_CREATED = {
  type: InstitutionRulesCertificationVersionResponseDto,
};
export const APPEND_CERTIFICATION_CONFLICT = {
  description:
    'INSTITUTION.RULE_VERSION.CONFLICT or INSTITUTION.RULE_INTENT.CONFLICT',
};
export const APPEND_CERTIFICATION_UNPROCESSABLE = {
  description:
    'INSTITUTION.AUTHORITY.REQUIRED, INSTITUTION.RULE.INCOMPLETE or INSTITUTION.RULE.INVALID',
};
export const LIST_CERTIFICATION_OP = {
  summary: 'Certification rule version history (keyset, limit <= 100)',
};
export const LIST_CERTIFICATION_PARAM = { name: 'id', format: 'uuid' };
export const LIST_CERTIFICATION_OK = {
  type: InstitutionRulesCertificationPageDto,
};
export const APPEND_CURRICULUM_OP = {
  summary:
    'Append a duration/credit/grading/practical/attachment curriculum rule version',
};
export const APPEND_CURRICULUM_PARAM = {
  name: 'id',
  format: 'uuid',
  description: 'University programme id',
};
export const APPEND_CURRICULUM_CREATED = {
  type: InstitutionRulesCurriculumVersionResponseDto,
};
export const APPEND_CURRICULUM_CONFLICT = {
  description:
    'INSTITUTION.RULE_VERSION.CONFLICT or INSTITUTION.RULE_INTENT.CONFLICT',
};
export const APPEND_CURRICULUM_UNPROCESSABLE = {
  description:
    'INSTITUTION.RULE.INCOMPLETE (names the missing element) or INSTITUTION.RULE.INVALID',
};
export const LIST_CURRICULUM_OP = {
  summary: 'Curriculum rule version history (keyset, limit <= 100)',
};
export const LIST_CURRICULUM_PARAM = { name: 'id', format: 'uuid' };
export const LIST_CURRICULUM_OK = { type: InstitutionRulesCurriculumPageDto };
