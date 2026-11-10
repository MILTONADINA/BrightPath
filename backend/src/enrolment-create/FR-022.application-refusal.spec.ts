import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';

// FR-022 (BP-ENROLMENT-CREATE-001): moving an application from submitted to
// enrolled with an opaque score MUST be refused. The enrolment create contract
// has no application-status or score input, and the global whitelist with
// forbidNonWhitelisted rejects any such field before the service runs, so a
// client cannot feed the enrolment path an application decision.

const SCHOOL = '22222222-2222-4222-8222-222222222222';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const COHORT = '66666666-6666-4666-8666-666666666666';
const PREREQ = '88888888-8888-4888-8888-888888888888';
const INTENT = '99999999-9999-4999-8999-999999999999';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

function body(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    organization_id: SCHOOL,
    learner_id: LEARNER,
    cohort_version_id: COHORT,
    effective_from: '2026-01-19',
    prerequisite_record_id: PREREQ,
    intent_id: INTENT,
    ...extra,
  };
}

describe('BP-ENROLMENT-CREATE-001 FR-022 submitted-to-enrolled refusal', () => {
  it('accepts the membership contract with only its own fields', async () => {
    const dto = await pipe.transform(body(), {
      type: 'body',
      metatype: CreateEnrolmentMembershipDto,
    });
    expect(dto).toBeInstanceOf(CreateEnrolmentMembershipDto);
  });

  it.each([
    ['application_status', 'ENROLLED'],
    ['application_id', '12121212-1212-4121-8121-121212121212'],
    ['admission_score', 0.93],
    ['offer_status', 'ACCEPTED'],
  ])(
    'refuses an enrolment body carrying the application field %s with 400',
    async (field, value) => {
      await expect(
        pipe.transform(body({ [field]: value }), {
          type: 'body',
          metatype: CreateEnrolmentMembershipDto,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );
});
