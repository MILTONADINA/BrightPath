import { plainToInstance } from 'class-transformer';
import { getMetadataStorage, validate } from 'class-validator';
import { SyncPushAttendanceDto } from './sync-push-attendance.dto';
import { SyncPushClinicVisitDto } from './sync-push-clinic.dto';
import { SyncGradeClientIntent, SyncPushGradeDto } from './sync-push-grade.dto';
import {
  definedSyncPushPayload,
  SyncPushRecordDto,
} from './sync-push-record.dto';
import { SyncPushSecurityRoundDto } from './sync-push-security-round.dto';

const ID = '11111111-1111-4111-8111-111111111111';
const SECOND_ID = '22222222-2222-4222-8222-222222222222';
// Relative to now, never a fixed year: the calendar-day fields are bounded by
// IsReasonableDate (last 2 years, never future beyond UTC-today+1).
const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

const validateBody = (body: Record<string, unknown>) =>
  validate(plainToInstance(SyncPushRecordDto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

describe('SyncPushRecordDto dynamic route boundary', () => {
  it('declares exactly the union of all strict table DTO properties', () => {
    const propertiesOf = (target: new () => object) =>
      new Set(
        getMetadataStorage()
          .getTargetValidationMetadatas(target, '', false, false)
          .map(({ propertyName }) => propertyName),
      );
    const strictUnion = new Set(
      [
        SyncPushAttendanceDto,
        SyncPushGradeDto,
        SyncPushClinicVisitDto,
        SyncPushSecurityRoundDto,
      ].flatMap((target) => [...propertiesOf(target)]),
    );
    expect([...propertiesOf(SyncPushRecordDto)].sort()).toEqual(
      [...strictUnion].sort(),
    );
  });

  it.each([
    {
      id: ID,
      class_id: SECOND_ID,
      date: yesterday,
      status: 'submitted',
      entries: [{ student_id: SECOND_ID, status: 'present' }],
    },
    {
      id: ID,
      student_id: SECOND_ID,
      subject_id: ID,
      assessment_id: SECOND_ID,
      class_section_id: ID,
      term_id: SECOND_ID,
      marks_obtained: 72.5,
      max_marks: 100,
      _client_intent: SyncGradeClientIntent.Create,
    },
    {
      id: ID,
      student_id: SECOND_ID,
      complaint: 'Headache',
      visit_date: yesterday,
      visit_time: '14:30',
      temperature: 37.2,
      status: 'observation',
    },
    {
      id: ID,
      checkpoint: 'North gate',
      round_time: '2026-08-22T19:30:00.000Z',
      status: 'clear',
    },
  ])('accepts a valid member of the per-table payload union', async (body) => {
    await expect(validateBody(body)).resolves.toEqual([]);
  });

  it('rejects server-owned and unknown properties at the controller boundary', async () => {
    const errors = await validateBody({ id: ID, tenant_id: SECOND_ID });
    expect(errors.map(({ property }) => property)).toContain('tenant_id');
  });

  // Regression: the aggregate used @IsDateString for the two @db.Date fields,
  // so an ISO instant passed the dispatcher boundary (the strict per-table DTO
  // rejected it later, but only after the aggregate had said it was valid).
  it.each(['date', 'visit_date'] as const)(
    'rejects a timestamp offset instant for %s at the aggregate boundary',
    async (field) => {
      for (const value of [
        '2026-03-20T23:00:00-05:00',
        '2026-03-20T00:00:00.000Z',
      ]) {
        const errors = await validateBody({ id: ID, [field]: value });
        const error = errors.find(({ property }) => property === field);
        expect(error?.constraints).toHaveProperty('isCalendarDate');
      }
    },
  );

  it.each(['date', 'visit_date'] as const)(
    'rejects an impossible calendar day for %s',
    async (field) => {
      const errors = await validateBody({ id: ID, [field]: '2026-02-30' });
      const error = errors.find(({ property }) => property === field);
      expect(error?.constraints).toHaveProperty('isCalendarDate');
    },
  );

  it.each(['date', 'visit_date'] as const)(
    'accepts a relative calendar day for %s',
    async (field) => {
      const errors = await validateBody({ id: ID, [field]: yesterday });
      expect(errors.filter(({ property }) => property === field)).toEqual([]);
    },
  );

  it('enforces shared field bounds before table dispatch', async () => {
    const errors = await validateBody({
      id: 'not-a-uuid',
      temperature: 99,
      visit_time: '29:75',
    });
    expect(errors.map(({ property }) => property).sort()).toEqual([
      'id',
      'temperature',
      'visit_time',
    ]);
  });

  it('leaves required-field enforcement to the selected strict per-table DTO', async () => {
    await expect(validateBody({})).resolves.toEqual([]);
  });

  it('removes undefined aggregate placeholders before strict table validation', () => {
    const transformed = plainToInstance(SyncPushRecordDto, {
      id: ID,
      class_id: SECOND_ID,
      date: yesterday,
    });
    expect(definedSyncPushPayload(transformed)).toEqual({
      id: ID,
      class_id: SECOND_ID,
      date: yesterday,
    });
  });
});
