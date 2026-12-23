/** PostgreSQL matches a uuid in any case, so the application must compare one form. */
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LmsUnlockingOverrideDto } from './dto/lms-discussion-unlocking.dto';

const LOWER = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const UPPER = LOWER.toUpperCase();

/** What the global validation pipe hands a controller. */
function bound<T extends object>(type: new () => T, body: object): T {
  const dto = plainToInstance(type, body);
  expect(validateSync(dto)).toEqual([]);
  return dto;
}

describe('LMS person ids have one form at the request boundary', () => {
  it('unlock override: learner_id arrives lower-cased', () => {
    const dto = bound(LmsUnlockingOverrideDto, {
      intent_id: LOWER,
      organization_id: LOWER,
      kind: 'completion',
      module_id: LOWER,
      learner_id: UPPER,
      corrected_version: 1,
      seen_evidence_version: 1,
      reason: 'synthetic',
    });
    expect(dto.learner_id).toBe(LOWER);
  });
});
