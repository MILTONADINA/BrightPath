import { ValidationPipe } from '@nestjs/common';
import { Feature96LearnerBatchCreateDto } from './dto/learner-batch-create.dto';
import { INTENT, SCHOOL, YEAR, rosterItem } from './learner-batch.spec-helper';
import { LearnerBatchController } from './learner-batch.controller';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const meta = {
  type: 'body' as const,
  metatype: Feature96LearnerBatchCreateDto,
};

function withItem(item: Record<string, unknown>) {
  return {
    intent_id: INTENT,
    organization_id: SCHOOL,
    academic_year_id: YEAR,
    items: [item],
  };
}

describe('Feature 96 FR-006 (BP-BLUEPRINT-0472-001): minimum roster data only, no file', () => {
  it('accepts name, learner number, period, cohort and status', async () => {
    const { date_of_birth: _d, gender: _g, ...minimum } = rosterItem(1);
    await expect(
      pipe.transform(withItem(minimum), meta),
    ).resolves.toBeDefined();
  });

  it.each([
    ['national_id', 'A123'],
    ['guardian_email', 'g@example.org'],
    ['photo_url', 'https://example.org/p.jpg'],
    ['medical_notes', 'asthma'],
    ['address', '1 Road'],
    ['history', [{ year: 2020 }]],
    ['password', 'secret'],
    ['notify', true],
  ])('refuses extra data field %s before any effect', async (field, value) => {
    await expect(
      pipe.transform(withItem({ ...rosterItem(1), [field]: value }), meta),
    ).rejects.toThrow();
  });

  it('refuses a row without a learner number', async () => {
    const { learner_number: _n, ...row } = rosterItem(1);
    await expect(pipe.transform(withItem(row), meta)).rejects.toThrow();
  });

  it('the batch route declares JSON only and registers no file interceptor', () => {
    const consumes = Reflect.getMetadata(
      'swagger/apiConsumes',
      LearnerBatchController,
    );
    expect(consumes).toEqual(['application/json']);
    const interceptors =
      Reflect.getMetadata(
        '__interceptors__',
        LearnerBatchController.prototype.create,
      ) ?? [];
    expect(interceptors).toHaveLength(0);
  });
});
