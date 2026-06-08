import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateWelfareRecordDto,
  WelfareCategory,
  WelfareSeverity,
} from './create-welfare-record.dto';

const STUDENT = '11111111-1111-4111-8111-111111111111';

async function errorsFor(payload: Record<string, unknown>) {
  const dto = plainToInstance(CreateWelfareRecordDto, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.flatMap((e) =>
    Object.keys(e.constraints ?? {}).map(() => e.property),
  );
}

describe('CreateWelfareRecordDto', () => {
  it('accepts a minimal valid payload', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        category: WelfareCategory.MENTAL_HEALTH,
        severity: WelfareSeverity.LOW,
      }),
    ).toEqual([]);
  });

  it('accepts a full valid payload', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        category: WelfareCategory.FAMILY,
        severity: WelfareSeverity.CRITICAL,
        description: 'Details',
        reported_by: 'Mrs. Counselor',
      }),
    ).toEqual([]);
  });

  it('requires student_id to be a UUID', async () => {
    expect(
      await errorsFor({
        student_id: 'x',
        category: WelfareCategory.OTHER,
        severity: WelfareSeverity.LOW,
      }),
    ).toContain('student_id');
  });

  it('rejects an unknown category', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        category: 'bogus',
        severity: WelfareSeverity.LOW,
      }),
    ).toContain('category');
  });

  it('rejects an unknown severity', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        category: WelfareCategory.HEALTH,
        severity: 'extreme',
      }),
    ).toContain('severity');
  });

  it('rejects an over-long reported_by', async () => {
    expect(
      await errorsFor({
        student_id: STUDENT,
        category: WelfareCategory.SOCIAL,
        severity: WelfareSeverity.MEDIUM,
        reported_by: 'x'.repeat(256),
      }),
    ).toContain('reported_by');
  });

  it('rejects non-whitelisted fields', async () => {
    expect(
      (
        await errorsFor({
          student_id: STUDENT,
          category: WelfareCategory.OTHER,
          severity: WelfareSeverity.LOW,
          tenant_id: STUDENT,
        })
      ).length,
    ).toBeGreaterThan(0);
  });
});
