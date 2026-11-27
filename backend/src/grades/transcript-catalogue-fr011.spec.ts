import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TRANSCRIPT_FIELD_CATALOGUE } from './transcript-minimization.helper';
import {
  ApproveIssuerSchemaDto,
  MinimizedTranscriptDto,
} from './dto/transcript-issuer.dto';

/**
 * FR-011 / US-90.6 (BP-BLUEPRINT-0584-001): the closed transcript field catalogue is
 * the validation source on the approve-schema route. An approved allowlist cannot
 * name a field outside the catalogue (400 at the route, coded 422 in the service),
 * while an issuer's request may still ask for sensitive fields, which are omitted.
 */

const INTENT = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const STUDENT = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';

const approve = (allowed_fields: string[]) =>
  plainToInstance(ApproveIssuerSchemaDto, {
    intent_id: INTENT,
    issuer_id: 'uni-issuer-1',
    allowed_fields,
  });

describe('FR-011 approve-schema DTO is validated against the closed transcript catalogue', () => {
  it('FR-011 accepts an allowlist made only of catalogue fields', async () => {
    const errors = await validate(
      approve([...TRANSCRIPT_FIELD_CATALOGUE].slice(0, 4)),
    );
    expect(errors).toEqual([]);
  });

  it('FR-011 rejects an allowlist naming a sensitive field outside the catalogue', async () => {
    const errors = await validate(approve(['learner_name', 'national_id']));
    expect(errors.map((error) => error.property)).toEqual(['allowed_fields']);
  });

  it('FR-011 keeps the catalogue as the only accepted allowlist vocabulary', async () => {
    expect(TRANSCRIPT_FIELD_CATALOGUE).toEqual([
      'learner_name',
      'student_number',
      'programme_name',
      'courses',
      'credits_earned',
      'cumulative_gpa',
      'completion_status',
      'issue_date',
    ]);
  });
});

describe('FR-011 minimized-document request still accepts sensitive fields to be omitted', () => {
  it('FR-011 accepts a request for a field the issuer does not approve (it is omitted, not refused)', async () => {
    const dto = plainToInstance(MinimizedTranscriptDto, {
      student_id: STUDENT,
      issuer_id: 'uni-issuer-1',
      requested_fields: ['learner_name', 'national_id'],
    });
    expect(await validate(dto)).toEqual([]);
  });
});
