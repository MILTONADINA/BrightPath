import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync, type ValidationError } from 'class-validator';
import {
  IssueResearchResultDto,
  ResultReasonDto,
} from './university-research-result.dto';
import { SubmitTertiaryRegistrationDto } from './tertiary-registration-submit.dto';
import { TertiaryRegistrationAccommodationClaimDto } from './tertiary-registration-evaluate.dto';
import { InstitutionModelAppointmentListQueryDto } from './university-appointments.dto';
import { InstitutionModelVersionPageQueryDto } from './university-structure-versions.dto';
import { ListIntegrityIncidentsQueryDto } from './university-exam-integrity.dto';

const UUID = '11111111-1111-4111-8111-111111111111';
const props = (errors: ValidationError[]) => errors.map((e) => e.property);

/** Nested bodies and query numbers are transformed, so their rules really run. */
describe('university DTO transforms', () => {
  it('research result reasons become ResultReasonDto and are validated each', () => {
    const good = plainToInstance(IssueResearchResultDto, {
      intent_id: UUID,
      outcome_label: 'Pass',
      reasons: [{ text: 'Met criteria', source_ref: 'minute-4' }],
    });
    expect(good.reasons[0]).toBeInstanceOf(ResultReasonDto);
    expect(validateSync(good)).toHaveLength(0);
    const bad = plainToInstance(IssueResearchResultDto, {
      intent_id: UUID,
      outcome_label: 'Pass',
      reasons: [{ text: '', source_ref: 'minute-4' }],
    });
    expect(props(validateSync(bad))).toEqual(['reasons']);
  });

  it('submit accommodations become claim DTOs and a malformed claim is refused', () => {
    const body = (accommodations: unknown) =>
      plainToInstance(SubmitTertiaryRegistrationDto, {
        validated_versions: { catalogue: 1, achievement: 1, timetable: 1 },
        accommodations,
      });
    const good = body([{ offering_id: UUID, accommodation_id: UUID }]);
    expect(good.accommodations?.[0]).toBeInstanceOf(
      TertiaryRegistrationAccommodationClaimDto,
    );
    expect(props(validateSync(good))).not.toContain('accommodations');
    expect(
      props(
        validateSync(body([{ offering_id: 'nope', accommodation_id: UUID }])),
      ),
    ).toContain('accommodations');
  });

  it.each([
    [
      'appointment list',
      InstitutionModelAppointmentListQueryDto,
      { organization_id: UUID },
    ],
    ['structure version page', InstitutionModelVersionPageQueryDto, {}],
    ['integrity incident list', ListIntegrityIncidentsQueryDto, {}],
  ])(
    '%s query parses limit from a string and caps it at 100',
    (_n, Dto, base) => {
      const ok = plainToInstance(Dto as never, { ...base, limit: '25' }) as {
        limit?: number;
      };
      expect(ok.limit).toBe(25);
      expect(props(validateSync(ok as object))).not.toContain('limit');
      const over = plainToInstance(Dto as never, { ...base, limit: '101' });
      expect(props(validateSync(over as object))).toContain('limit');
    },
  );
});
