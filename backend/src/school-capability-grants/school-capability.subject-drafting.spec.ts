/** Feature 62 SR-002: a school can give the subject assignment drafting grant. */
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { SCHOOL_CAPABILITY_LABELS } from '../auth/role-grants/school-capability.labels';
import { GrantSchoolCapabilityDto } from './dto/school-capability-grants.dto';

const ID = 'staffing.subject_assignment.version.draft';

describe('SR-002 the subject assignment drafting grant', () => {
  it('is a capability the named-permissions grant accepts, with words', () => {
    const refused = validateSync(
      plainToInstance(GrantSchoolCapabilityDto, { capability: ID }),
    ).map((error) => error.property);
    expect(refused).not.toContain('capability');
    expect(SCHOOL_CAPABILITY_LABELS[ID]?.label).toEqual(expect.any(String));
  });
});
