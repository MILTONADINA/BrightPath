import {
  InstitutionRulesRegulatorVersionDto,
  InstitutionRulesVocabularyVersionDto,
} from './dto/institution-rules-tvet.dto';
import { InstitutionRulesRegulatorService } from './institution-rules-regulator.service';
import {
  InstitutionRulesRequest,
  requireIdempotencyKey,
  rulesContextOf,
} from './institution-rules-scope.helper';
import { InstitutionRulesVocabularyService } from './institution-rules-vocabulary.service';

/** Body of InstitutionRulesAccreditorsController.appendVocabulary. */
export function appendVocabulary(
  vocabularies: InstitutionRulesVocabularyService,
  req: InstitutionRulesRequest,
  accreditorId: string,
  dto: InstitutionRulesVocabularyVersionDto,
) {
  requireIdempotencyKey(req);
  return vocabularies.appendVersion(
    rulesContextOf(req, dto.organization_id),
    accreditorId,
    dto,
  );
}

/** Body of InstitutionRulesAccreditorsController.appendRegulator. */
export function appendRegulator(
  regulators: InstitutionRulesRegulatorService,
  req: InstitutionRulesRequest,
  regulatorId: string,
  dto: InstitutionRulesRegulatorVersionDto,
) {
  requireIdempotencyKey(req);
  return regulators.appendVersion(
    rulesContextOf(req, dto.organization_id),
    regulatorId,
    dto,
  );
}
