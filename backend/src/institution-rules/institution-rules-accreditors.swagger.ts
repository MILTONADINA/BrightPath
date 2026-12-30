import {
  InstitutionRulesRegulatorPageDto,
  InstitutionRulesRegulatorVersionResponseDto,
  InstitutionRulesVocabularyPageDto,
  InstitutionRulesVocabularyVersionResponseDto,
} from './dto/institution-rules-responses.dto';

/** Swagger decorator arguments of InstitutionRulesAccreditorsController. */
export const CONTROLLER_NOT_FOUND = {
  description: 'Leaf, accreditor or programme not in scope',
};
export const APPEND_VOCABULARY_OP = {
  summary:
    'Append an immutable competency vocabulary version for one accreditor',
};
export const APPEND_VOCABULARY_PARAM = {
  name: 'id',
  format: 'uuid',
  description: 'Stable accreditor id',
};
export const APPEND_VOCABULARY_CREATED = {
  type: InstitutionRulesVocabularyVersionResponseDto,
};
export const APPEND_VOCABULARY_CONFLICT = {
  description:
    'INSTITUTION.RULE_VERSION.CONFLICT or INSTITUTION.RULE_INTENT.CONFLICT',
};
export const APPEND_VOCABULARY_UNPROCESSABLE = {
  description: 'INSTITUTION.RULE.INVALID',
};
export const LIST_VOCABULARY_OP = {
  summary:
    'Vocabulary version history of one accreditor (keyset, limit <= 100)',
};
export const LIST_VOCABULARY_PARAM = { name: 'id', format: 'uuid' };
export const LIST_VOCABULARY_OK = { type: InstitutionRulesVocabularyPageDto };
export const LIST_ALL_VOCABULARY_OP = {
  summary:
    'All vocabulary versions at the leaf, for the selector; nothing is pre-selected',
};
export const LIST_ALL_VOCABULARY_OK = {
  type: InstitutionRulesVocabularyPageDto,
};
export const APPEND_REGULATOR_OP = {
  summary:
    'Append a reviewed regulator authority version (none is seeded or defaulted)',
};
export const APPEND_REGULATOR_PARAM = {
  name: 'id',
  format: 'uuid',
  description: 'Stable regulator id',
};
export const APPEND_REGULATOR_CREATED = {
  type: InstitutionRulesRegulatorVersionResponseDto,
};
export const APPEND_REGULATOR_CONFLICT = {
  description:
    'INSTITUTION.RULE_VERSION.CONFLICT or INSTITUTION.RULE_INTENT.CONFLICT',
};
export const LIST_REGULATORS_OP = {
  summary:
    'All regulator authority versions at the leaf, for the selector; no default',
};
export const LIST_REGULATORS_OK = { type: InstitutionRulesRegulatorPageDto };
