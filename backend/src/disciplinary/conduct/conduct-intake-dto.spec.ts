import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateConductAllegationDto } from '../dto/conduct-allegation.dto';

const validBody = {
  intent_id: '44444444-4444-4444-8444-444444444444',
  student_id: '22222222-2222-4222-8222-222222222222',
  incident_type: 'fighting',
  severity: 'major',
  narrative: 'Learner pushed a peer during the break.',
  occurred_at: '2026-11-09T13:15:00+02:00',
  reported_at: '2026-11-09T15:00:00Z',
  school_time_zone: 'Africa/Nairobi',
  vocabulary_version: 'vocab-2026.1',
  policy_version: 'conduct-policy-7',
  reporter_contact_permitted: true,
  immediate_danger: false,
};

/** The global ValidationPipe settings from app-setup.ts, applied to the body. */
const globalPipe = () =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

const transformBody = (body: Record<string, unknown>) =>
  globalPipe().transform(body, {
    type: 'body',
    metatype: CreateConductAllegationDto,
  });

/**
 * FR-020 — intake takes only a validated DTO. A client-supplied tenant_id,
 * status, finding or sanction field is refused with 400 before any service runs.
 */
describe('FR-020 intake DTO rejects tenant, status and outcome fields', () => {
  it('accepts a valid intake body', async () => {
    await expect(transformBody({ ...validBody })).resolves.toMatchObject({
      intent_id: validBody.intent_id,
      narrative: validBody.narrative,
    });
  });

  it.each([
    ['tenant_id', '00000000-0000-4000-8000-00000000000a'],
    ['status', 'finding_upheld'],
    ['finding', 'substantiated'],
    ['sanction', 'suspension'],
    ['reported_by', '11111111-1111-4111-8111-111111111111'],
    ['guilt', true],
  ])('rejects the client-supplied %s field', async (field, value) => {
    await expect(
      transformBody({ ...validBody, [field]: value }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an intent_id that is not a UUID (replay key must be stable)', async () => {
    await expect(
      transformBody({ ...validBody, intent_id: 'not-a-uuid' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
