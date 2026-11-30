import { serviceDriver } from '../lms-quiz-acceptance.spec-helper';
import { ac0644 } from '../lms-quiz-acceptance-scenarios.spec-helper';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateAssessmentDto, AssessmentType } from './create-assessment.dto';

// Valid v4 UUIDs (version nibble 4, variant nibble 8) — @IsUUID rejects the
// all-same-digit form because its variant nibble must be one of [89ab].
const baseValid = {
  tenant_id: '11111111-1111-4111-8111-111111111111',
  name: 'Midterm',
  type: AssessmentType.EXAM,
  subject_id: '22222222-2222-4222-8222-222222222222',
  class_section_id: '33333333-3333-4333-8333-333333333333',
  term_id: '44444444-4444-4444-8444-444444444444',
  course_id: '55555555-5555-4555-8555-555555555555',
};

describe('CreateAssessmentDto', () => {
  it('passes with an integer total_marks', async () => {
    const dto = plainToInstance(CreateAssessmentDto, {
      ...baseValid,
      total_marks: 100,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('accepts the portal course, passing mark, and date contract', async () => {
    const dto = plainToInstance(CreateAssessmentDto, {
      ...baseValid,
      total_marks: 100,
      passing_marks: 40.5,
      date: '2026-08-20',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects malformed course, passing mark, and date values', async () => {
    const dto = plainToInstance(CreateAssessmentDto, {
      ...baseValid,
      course_id: 'not-a-uuid',
      passing_marks: 40.555,
      date: 'not-a-date',
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['course_id', 'passing_marks', 'date']),
    );
  });

  // R14-08 (sibling): total_marks maps to assessments.max_marks (Int column).
  // A fractional value must be rejected by @IsInt before it reaches the Int
  // column / the @IsInt grade-write path.
  it('rejects a fractional total_marks (e.g. 7.5)', async () => {
    const dto = plainToInstance(CreateAssessmentDto, {
      ...baseValid,
      total_marks: 7.5,
    });
    const errors = await validate(dto);
    const marksError = errors.find((e) => e.property === 'total_marks');
    expect(marksError).toBeDefined();
    expect(marksError?.constraints).toHaveProperty('isInt');
  });

  // weight is a fractional weighting (assessments.weight Decimal) and must stay
  // @IsNumber — a fractional weight is valid and must NOT be rejected.
  it('accepts a fractional weight', async () => {
    const dto = plainToInstance(CreateAssessmentDto, {
      ...baseValid,
      total_marks: 100,
      weight: 0.25,
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'weight')).toHaveLength(0);
  });

  // assessments-14: the weight column is Decimal(5,2). A value with more than
  // two decimal places cannot be stored exactly, so the DTO must reject it at
  // the boundary (passing_marks in this DTO already enforces maxDecimalPlaces: 2).
  it('assessments-14 rejects a weight with more than two decimal places', async () => {
    const dto = plainToInstance(CreateAssessmentDto, {
      ...baseValid,
      total_marks: 100,
      weight: 12.345,
    });
    const errors = await validate(dto);
    const weightError = errors.find((e) => e.property === 'weight');
    expect(weightError).toBeDefined();
    expect(weightError?.constraints).toHaveProperty('isNumber');
  });

  // name maps to assessments.name VarChar(255). Over-length input must 400 at
  // the boundary, not 500 inside the insert (Postgres 22001 string-too-long).
  it('accepts a name of exactly 255 chars', async () => {
    const dto = plainToInstance(CreateAssessmentDto, {
      ...baseValid,
      name: 'n'.repeat(255),
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'name')).toHaveLength(0);
  });

  it('rejects a name longer than 255 chars', async () => {
    const dto = plainToInstance(CreateAssessmentDto, {
      ...baseValid,
      name: 'n'.repeat(256),
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'name');
    expect(err?.constraints).toHaveProperty('maxLength');
  });

  // Privilege-escalation / mass-assignment guard: the create surface may only
  // EXPRESS a non-privileged initial state. verified/released are the
  // role-gated TERMINAL states of the HOD/exam-officer approval chain and MUST
  // NOT be expressible on create — defense-in-depth alongside the service-layer
  // clamp (clampCreateAssessmentStatus).
  for (const s of ['draft', 'published']) {
    it(`accepts the creatable status "${s}"`, async () => {
      const dto = plainToInstance(CreateAssessmentDto, {
        ...baseValid,
        status: s,
      });
      const errors = await validate(dto);
      expect(errors.filter((e) => e.property === 'status')).toHaveLength(0);
    });
  }

  for (const s of ['verified', 'released', 'submitted']) {
    it(`rejects the role-gated/non-creatable status "${s}"`, async () => {
      const dto = plainToInstance(CreateAssessmentDto, {
        ...baseValid,
        status: s,
      });
      const errors = await validate(dto);
      const err = errors.find((e) => e.property === 'status');
      expect(err?.constraints).toHaveProperty('isIn');
    });
  }
});

/**
 * BPB-LMS-QUIZ-MODEL D3 server primitives (features/feature-71-lms-quiz-model.md, Test
 * Coverage Map): each case drives the real lms-quiz services on mocked Prisma
 * and asserts every sentence of its Gherkin scenario.
 */
describe('BPB-LMS-QUIZ-MODEL D3 server primitives', () => {
  it('BP-BLUEPRINT-0644-AC-001: Use a matching question with multiple-choice options and fractional totals that exceed the maximum', () =>
    ac0644(serviceDriver));
});
