import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CounselingCreateSessionDto,
  SessionStatus,
} from './create-counseling-session.dto';

const STUDENT = '11111111-1111-4111-8111-111111111111';

async function errorsFor(payload: Record<string, unknown>) {
  const dto = plainToInstance(CounselingCreateSessionDto, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.flatMap((e) =>
    Object.keys(e.constraints ?? {}).map(() => e.property),
  );
}

describe('CounselingCreateSessionDto', () => {
  it('accepts the lean portal "schedule" payload', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        counselor_id: null,
        date: '2026-06-04T14:30:00.000Z',
        type: 'academic',
        notes: 'Initial chat',
      }),
    ).toEqual([]);
  });

  it('accepts a full rich payload', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        counselor_id: STUDENT,
        session_date: '2026-06-04',
        session_time: '14:30',
        session_type: 'behavioral',
        duration_minutes: 45,
        summary: 'Summary',
        reason: 'Reason',
        notes: 'n',
        recommendations: 'r',
        follow_up_required: true,
        follow_up_date: '2026-06-18',
        confidential: false,
        is_confidential: true,
        parent_notified: true,
        status: SessionStatus.COMPLETED,
      }),
    ).toEqual([]);
  });

  it('requires student_id to be a UUID', async () => {
    expect(await errorsFor({ student_id: 'nope' })).toContain('student_id');
  });

  it('allows a null counselor_id but rejects a non-UUID one', async () => {
    expect(
      await errorsFor({ student_id: STUDENT, counselor_id: null }),
    ).toEqual([]);
    expect(
      await errorsFor({ student_id: STUDENT, counselor_id: 'x' }),
    ).toContain('counselor_id');
  });

  it('rejects a malformed session_time', async () => {
    expect(
      await errorsFor({ student_id: STUDENT, session_time: '25:00' }),
    ).toContain('session_time');
    expect(
      await errorsFor({ student_id: STUDENT, session_time: 'noon' }),
    ).toContain('session_time');
  });

  it('rejects a non-ISO date', async () => {
    expect(
      await errorsFor({ student_id: STUDENT, date: '04/06/2026' }),
    ).toContain('date');
  });

  it('rejects out-of-range duration_minutes', async () => {
    expect(
      await errorsFor({ student_id: STUDENT, duration_minutes: 5000 }),
    ).toContain('duration_minutes');
  });

  it('rejects an unknown status', async () => {
    expect(await errorsFor({ student_id: STUDENT, status: 'bogus' })).toContain(
      'status',
    );
  });

  it('rejects unknown (non-whitelisted) fields like tenant_id', async () => {
    expect(
      (await errorsFor({ student_id: STUDENT, tenant_id: STUDENT })).length,
    ).toBeGreaterThan(0);
  });
});
