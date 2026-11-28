import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { DraftChoiceMode } from './dto/tertiary-registration-draft.dto';
import { TertiaryRegistrationDraftController } from './tertiary-registration-draft.controller';
import { UniversityRegistrationDraftDiscardService } from './university-registration-draft-discard.service';
import { UniversityRegistrationDraftReadService } from './university-registration-draft-read.service';
import { UniversityRegistrationDraftService } from './university-registration-draft.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const OFF_A = '00000001-0000-4000-8000-000000000000';
const OFF_B = '00000002-0000-4000-8000-000000000000';
const OFF_C = '00000003-0000-4000-8000-000000000000';
const SECTION_A = '55555555-5555-4555-8555-555555555555';
const leaf = { tenant_id: TENANT, organization_id: SCHOOL };

const pub = (offering: string, slot?: [string, string]) => ({
  ...leaf,
  offering_id: offering,
  programme_key: 'BSC-CS',
  period_key: '2026-S1',
  slot_starts_at: slot ? new Date(slot[0]) : null,
  slot_ends_at: slot ? new Date(slot[1]) : null,
});

const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(TertiaryRegistrationDraftController, handler, body);

/**
 * INV-CONTRACT-023: read, save and discard publish `RegistrationDraftView`,
 * covering no draft, an overlap with an unknown timetable, the replay and the
 * discarded draft.
 */
describe('INV-CONTRACT-023 tertiary registration draft responses match their published DTO', () => {
  it('read (none), save (saved, replayed), discard (discarded) and read (draft)', async () => {
    const controller = await tertiaryShapeController(
      TertiaryRegistrationDraftController,
      [
        UniversityRegistrationDraftService,
        UniversityRegistrationDraftDiscardService,
        UniversityRegistrationDraftReadService,
      ],
      {
        students: [
          {
            id: LEARNER,
            ...leaf,
            profile_id: 'learner-user',
            deleted_at: null,
          },
        ],
        programs: [{ id: 'prog-1', ...leaf, program_code: 'BSC-CS' }],
        student_program_enrollments: [
          {
            id: 'enr-1',
            tenant_id: TENANT,
            student_id: LEARNER,
            program_id: 'prog-1',
            status: 'active',
          },
        ],
        tertiary_section_policies: [
          {
            ...leaf,
            programme_key: 'BSC-CS',
            version: 1,
            mode: 'learner_choice',
            effective_from: new Date('2020-01-01'),
          },
        ],
        tertiary_offering_publications: [
          pub(OFF_A, ['2026-11-10T08:00:00.000Z', '2026-11-10T10:00:00.000Z']),
          pub(OFF_B, ['2026-11-10T09:00:00.000Z', '2026-11-10T11:00:00.000Z']),
          pub(OFF_C),
        ],
        course_offerings: [OFF_A, OFF_B, OFF_C].map((id) => ({
          id,
          ...leaf,
          courses: { credit_hours: 3, theory_hours: 2, practical_hours: 1 },
        })),
        tertiary_offering_sections: [
          {
            id: SECTION_A,
            ...leaf,
            offering_id: OFF_A,
            section_label: 'A',
          },
        ],
      },
    );
    const req = universityTestRequest(
      TENANT,
      'registrar-1',
      'registrar',
      SCHOOL,
    );
    const scope = {
      organization_id: SCHOOL,
      student_id: LEARNER,
      programme_key: 'BSC-CS',
      period_key: '2026-S1',
    };
    const none = await controller.read(scope, req);
    const body = {
      ...scope,
      intent_id: 'intent-draft-1',
      choice_mode: DraftChoiceMode.LEARNER_CHOICE,
      base_version: 0,
      selections: [
        { offering_id: OFF_A, section_id: SECTION_A },
        { offering_id: OFF_B },
        { offering_id: OFF_C },
      ],
    };
    const saved = await controller.save(body, req);
    const replay = await controller.save(body, req);
    const current = await controller.read(scope, req);
    const discarded = await controller.discard(
      { ...scope, intent_id: 'intent-draft-2', base_version: 1 },
      req,
    );
    expect(none.draft).toBeNull();
    expect(saved.advisory_conflicts).toHaveLength(1);
    expect(saved.timetable_unknown).toEqual([OFF_C]);
    expect([replay.status, discarded.status]).toEqual([
      'replayed',
      'discarded',
    ]);
    for (const result of [none, current]) {
      expect(shape('read', result)).toEqual([]);
    }
    for (const result of [saved, replay]) {
      expect(shape('save', result)).toEqual([]);
    }
    expect(shape('discard', discarded)).toEqual([]);
  });
});
