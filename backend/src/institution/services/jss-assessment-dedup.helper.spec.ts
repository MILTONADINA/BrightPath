import { duplicateAssessmentWhere } from './jss-assessment-dedup.helper';
import { CreatePracticalAssessmentDto } from '../dto/institution.dto';

const T = 'tenant-1';

describe('duplicateAssessmentWhere', () => {
  const prisma = {
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
  } as any;

  afterEach(() => jest.clearAllMocks());

  it('honours an explicit due_date verbatim', async () => {
    const where = await duplicateAssessmentWhere(prisma, T, {
      name: 'Lab 1',
      subject: 'Physics',
      due_date: '2026-03-15',
    } as CreatePracticalAssessmentDto);
    expect(where).toMatchObject({
      tenant_id: T,
      subject: 'Physics',
      assessment_name: 'Lab 1',
    });
    expect((where.assessment_date as Date).getTime()).toBe(
      new Date('2026-03-15').getTime(),
    );
  });

  it('no-due_date dedup date == tenant-local calendar day (matches the create side), not the current instant', async () => {
    // Locks the @db.Date off-by-one: the create writes
    // new Date(resolveTenantLocalDate(...)) — tenant-local midnight. The dedup
    // WHERE must produce the SAME value or a duplicate slips through near
    // tenant-midnight. Old code used `new Date()` (current instant, nonzero
    // time-of-day) which never matches the stored midnight-UTC date.
    const where = await duplicateAssessmentWhere(prisma, T, {
      name: 'Lab 2',
      subject: 'Chemistry',
    } as CreatePracticalAssessmentDto);
    const d = where.assessment_date as Date;
    expect(d.getUTCHours()).toBe(0);
    expect(d.getUTCMinutes()).toBe(0);
    expect(d.getUTCSeconds()).toBe(0);
    expect(d.getUTCMilliseconds()).toBe(0);
    // Exactly the create-side value: new Date(tenant-local YYYY-MM-DD).
    const expected = new Date(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(new Date()),
    );
    expect(d.getTime()).toBe(expected.getTime());
  });
});
