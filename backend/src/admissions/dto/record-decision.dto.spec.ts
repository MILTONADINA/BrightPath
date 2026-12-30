import 'reflect-metadata';
import {
  AdmissionsDecisionCandidateWarningDto,
  AdmissionsDecisionResponseDto,
  AdmissionsDecisionScoreEvidenceDto,
  AdmissionsDecisionScoreEvidenceViewDto,
  DecisionBaseVersionsDto,
  RecordDecisionDto,
} from './record-decision.dto';

function swaggerType(cls: { prototype: object }, prop: string) {
  const meta = Reflect.getMetadata(
    'swagger/apiModelProperties',
    cls.prototype,
    prop,
  );
  return typeof meta.type === 'function'
    ? (meta.type as () => unknown)()
    : meta.type;
}

describe('record-decision DTO swagger type thunks', () => {
  it('resolve the nested request DTO classes', () => {
    expect(swaggerType(RecordDecisionDto, 'base_versions')).toBe(
      DecisionBaseVersionsDto,
    );
    expect(swaggerType(RecordDecisionDto, 'score_evidence')).toBe(
      AdmissionsDecisionScoreEvidenceDto,
    );
  });

  it('resolve the nested response DTO classes', () => {
    expect(swaggerType(AdmissionsDecisionResponseDto, 'score_evidence')).toBe(
      AdmissionsDecisionScoreEvidenceViewDto,
    );
    expect(
      swaggerType(AdmissionsDecisionResponseDto, 'candidate_warning'),
    ).toBe(AdmissionsDecisionCandidateWarningDto);
  });
});
