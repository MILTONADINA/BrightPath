import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  TvetPlacementLogPageQueryDto,
  TvetPlacementLogSyncEntryDto,
} from './logbook-sync.dto';
import {
  PlacementCaseListQueryDto,
  PlacementCaseOpenDto,
  PlacementCaseRouteDto,
} from './placement-case.dto';
import { PlacementAssessmentSubmissionDto } from './placement-assessment.dto';
import { PlacementAssessmentSchemaDto } from './placement-assessment-schema.dto';
import { PlacementOutcomeDto } from './placement-outcome.dto';
import { PlacementSupervisorAssignmentDto } from './placement-supervision.dto';
import {
  PlacementResultAppealResolveDto,
  PlacementResultHistoryQueryDto,
} from './placement-result.dto';
import {
  TvetCompetencyCreateUnitVersionDto,
  TvetCompetencySchoolQueryDto,
} from './tvet-competency-versions.dto';
import { TvetPlacementReadsPageQueryDto } from './tvet-placement-reads.dto';

const UUID = '11111111-1111-4111-8111-111111111111';
const errorsOf = <T extends object>(cls: new () => T, plain: object) =>
  validateSync(plainToInstance(cls, plain) as object).map((e) => e.property);

describe('TVET placement DTO transforms and conditional validation', () => {
  it('coerces query-string numbers and enforces their bounds', () => {
    const q = plainToInstance(TvetPlacementLogPageQueryDto, {
      page: '2',
      limit: '10',
    });
    expect(q).toMatchObject({ page: 2, limit: 10 });
    expect(errorsOf(TvetPlacementLogPageQueryDto, { limit: '101' })).toEqual([
      'limit',
    ]);
    expect(errorsOf(PlacementCaseListQueryDto, { limit: '5' })).toEqual([]);
    expect(errorsOf(PlacementCaseListQueryDto, { limit: '0' })).toEqual([
      'limit',
    ]);
    expect(
      errorsOf(PlacementResultHistoryQueryDto, {
        limit: '3',
        before_version: '1',
      }),
    ).toEqual(['before_version']);
    expect(errorsOf(TvetPlacementReadsPageQueryDto, { limit: '100' })).toEqual(
      [],
    );
    expect(
      errorsOf(TvetCompetencySchoolQueryDto, {
        organization_id: UUID,
        page: '1',
        limit: 'x',
      }),
    ).toEqual(['limit']);
  });

  it('coerces the device sequence of a log sync entry', () => {
    const e = plainToInstance(TvetPlacementLogSyncEntryDto, {
      device_seq: '7',
    });
    expect(e.device_seq).toBe(7);
  });

  it('accepts explicit null for nullable case fields but validates values', () => {
    const open = {
      intent_id: 'i',
      kind: 'concern',
      base_version: 1,
      owner_id: UUID,
      reason: 'r',
    };
    const props = (plain: object) =>
      errorsOf(PlacementCaseOpenDto, plain).filter((p) => p !== 'kind');
    expect(
      props({ ...open, subject_id: null, declared_unsynced_count: null }),
    ).toEqual([]);
    expect(
      props({ ...open, subject_id: 'nope', declared_unsynced_count: -1 }),
    ).toEqual(['subject_id', 'declared_unsynced_count']);
    const route = {
      intent_id: 'i',
      base_case_version: 1,
      reason: 'r',
    };
    const routeProps = (plain: object) =>
      errorsOf(PlacementCaseRouteDto, plain).filter((p) => p !== 'route');
    expect(routeProps({ ...route, outcome_id: null })).toEqual([]);
    expect(routeProps({ ...route, outcome_id: 'bad' })).toEqual(['outcome_id']);
  });

  it('validates nested assessment outcomes and schema components', () => {
    const sub = plainToInstance(PlacementAssessmentSubmissionDto, {
      intent_id: 'i',
      schema_version: 1,
      role: 'assessor',
      outcomes: [{ component_key: 'c1', outcome: 'pass' }],
    });
    expect(sub.outcomes[0].constructor.name).toBe(
      'PlacementAssessmentOutcomeDto',
    );
    expect(validateSync(sub)).toEqual([]);
    expect(
      errorsOf(PlacementAssessmentSubmissionDto, {
        intent_id: 'i',
        schema_version: 1,
        role: 'assessor',
        outcomes: [{ component_key: 1 }],
      }),
    ).toEqual(['outcomes']);
    const schema = plainToInstance(PlacementAssessmentSchemaDto, {
      components: [{ component_key: 'c' }],
    });
    expect(schema.components[0].constructor.name).toBe(
      'PlacementAssessmentSchemaComponentDto',
    );
  });

  it('validates nested outcome evidence references', () => {
    const base = {
      intent_id: 'i',
      base_version: 1,
      reason: 'r',
    };
    const props = (refs: object[]) =>
      errorsOf(PlacementOutcomeDto, { ...base, evidence_refs: refs }).filter(
        (p) => p !== 'outcome_kind',
      );
    expect(props([{ kind: 'log_entry', id: UUID }])).toEqual([]);
    expect(props([{ kind: 'other', id: 'x' }])).toEqual(['evidence_refs']);
  });

  it('requires the field matching the supervisor kind only', () => {
    expect(
      errorsOf(PlacementSupervisorAssignmentDto, {
        intent_id: 'i',
        kind: 'staff',
      }),
    ).toContain('staff_user_id');
    const ext = errorsOf(PlacementSupervisorAssignmentDto, {
      intent_id: 'i',
      kind: 'external_contact',
    });
    expect(ext).toContain('external_contact_name');
    expect(ext).not.toContain('staff_user_id');
  });

  it('requires an outcome kind only for a varied appeal decision', () => {
    const base = { intent_id: 'i', base_result_version: 1, reason: 'r' };
    expect(
      errorsOf(PlacementResultAppealResolveDto, {
        ...base,
        decision: 'varied',
      }),
    ).toContain('outcome_kind');
    expect(
      errorsOf(PlacementResultAppealResolveDto, {
        ...base,
        decision: 'upheld',
      }),
    ).not.toContain('outcome_kind');
  });

  it('builds nested competency unit version members', () => {
    const dto = plainToInstance(TvetCompetencyCreateUnitVersionDto, {
      required_evidence: [{ component_key: 'c', evidence_forms: ['photo'] }],
      hours: [{ component_key: 'c', required: 5, unit: 'hours' }],
      provenance: { source: 's', reference: 'r' },
    });
    expect(dto.required_evidence[0].constructor.name).toBe(
      'TvetCompetencyEvidenceDto',
    );
    expect(dto.hours?.[0].constructor.name).toBe('TvetCompetencyHoursDto');
    expect(dto.provenance?.constructor.name).toBe(
      'TvetCompetencyProvenanceDto',
    );
  });
});
