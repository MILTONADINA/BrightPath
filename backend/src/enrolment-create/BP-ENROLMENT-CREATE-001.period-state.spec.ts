// The grant and second factor read inside the writing transaction has its own
// real-database proof (cohort-section-link.round3.repo-contract.test.ts).
jest.mock('../enrolment-read/section-link-authority.helper', () => ({
  ...jest.requireActual('../enrolment-read/section-link-authority.helper'),
  assertEnrolmentWriteAuthority: jest.fn(),
}));
import { EnrolmentCreateService } from './enrolment-create.service';
import { enrolmentShapeTx } from './enrolment-shape.spec-helper';
import { asPrisma } from '../common/testing/in-memory-where';
import { randomUUID } from 'crypto';

let mockTx: unknown;
/** A client whose serializable transaction is the fake one. */
const lockingPrisma = () =>
  asPrisma({
    $transaction: (run: (tx: unknown) => unknown) => run(mockTx),
    // A refused create re-reads its intent outside the transaction (FR-023).
    enrolment_memberships: { findFirst: () => Promise.resolve(null) },
  });
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: jest.fn(async () => [{ organizationId: SCHOOL }]),
}));
const TENANT = randomUUID();
const SCHOOL = randomUUID();
const YEAR = randomUUID();
const CALENDAR = randomUUID();
const COHORT = randomUUID();
const LEARNER = randomUUID();
const PREREQ = randomUUID();
const dto = {
  organization_id: SCHOOL,
  learner_id: LEARNER,
  cohort_version_id: COHORT,
  prerequisite_record_id: PREREQ,
  intent_id: randomUUID(),
  effective_from: '2026-01-02',
};
function harness(status = 'active', end = '2026-12-02') {
  const scope = { tenant_id: TENANT, organization_id: SCHOOL };
  const h = enrolmentShapeTx({
    tenants: [{ id: TENANT, timezone: 'Africa/Nairobi' }],
    organizations: [{ id: SCHOOL, tenant_id: TENANT }],
    academic_years: [
      { id: YEAR, tenant_id: TENANT, status, end_date: new Date(end) },
    ],
    academic_calendar_versions: [
      { ...scope, id: CALENDAR, academic_year_id: YEAR, status: 'published' },
    ],
    academic_cohort_versions: [
      {
        ...scope,
        id: COHORT,
        calendar_version_id: CALENDAR,
        status: 'published',
      },
    ],
    students: [
      { ...scope, id: LEARNER, current_status: 'active', deleted_at: null },
    ],
    enrolment_prerequisite_policy_versions: [
      {
        ...scope,
        id: randomUUID(),
        status: 'published',
        configuration: { prerequisite_kinds: ['EXISTING_ROSTER'] },
      },
    ],
    enrolment_prerequisite_records: [
      {
        ...scope,
        id: PREREQ,
        learner_id: LEARNER,
        prerequisite_kind: 'EXISTING_ROSTER',
        consumed_at: null,
        consumed_by_membership_id: null,
      },
    ],
  });
  mockTx = h.tx;
  return {
    ...h,
    create: () =>
      new EnrolmentCreateService(lockingPrisma()).create(
        TENANT,
        randomUUID(),
        dto,
      ),
  };
}
describe('BP-ENROLMENT-CREATE-001 / BP-ENROLMENT-CREATE-AC-001 PROFILE-R2 Q15 period state', () => {
  beforeEach(() =>
    jest.useFakeTimers().setSystemTime(new Date('2026-12-02T12:00:00Z')),
  );
  afterEach(() => jest.useRealTimers());
  it('open period on its inclusive end day creates one membership and consumes its prerequisite', async () => {
    const h = harness();
    const lock = jest.spyOn(h.tx, '$executeRaw');
    const calendar = jest.spyOn(h.tx.academic_calendar_versions, 'findFirst');
    const year = jest.spyOn(h.tx.academic_years, 'findFirst');
    await expect(h.create()).resolves.toMatchObject({ learner_id: LEARNER });
    expect(JSON.stringify(lock.mock.calls)).toContain('FOR SHARE');
    expect(calendar).toHaveBeenCalledWith({
      where: { id: CALENDAR, tenant_id: TENANT, organization_id: SCHOOL },
      select: { academic_year_id: true },
    });
    expect(year).toHaveBeenCalledWith({
      where: { id: YEAR, tenant_id: TENANT },
      select: { status: true, end_date: true },
    });
    expect(h.tables.enrolment_memberships).toHaveLength(1);
    expect(
      h.tables.enrolment_prerequisite_records[0].consumed_by_membership_id,
    ).toBe(h.tables.enrolment_memberships[0].id);
  });
  it.each([
    ['active', '2026-12-01'],
    ['archived', '2026-12-31'],
  ])(
    '%s period ending %s refuses without a row or consumed prerequisite',
    async (status, end) => {
      const h = harness(status, end);
      const before = structuredClone(h.tables);
      await expect(h.create()).rejects.toMatchObject({
        response: { code: 'ENROLMENT_PERIOD_NOT_OPEN' },
      });
      expect(h.tables).toEqual(before);
      expect(h.tables.enrolment_memberships ?? []).toHaveLength(0);
      expect(h.tables.enrolment_prerequisite_records[0].consumed_at).toBeNull();
    },
  );
  it('replays the stored membership after the period ended without another effect', async () => {
    const h = harness();
    const first = await h.create();
    jest.setSystemTime(new Date('2026-12-03T12:00:00Z'));
    await expect(h.create()).resolves.toEqual(first);
    expect(h.tables.enrolment_memberships).toHaveLength(1);
  });
  it('uses the school civil day rather than UTC near midnight', async () => {
    const h = harness();
    jest.setSystemTime(new Date('2026-12-02T22:00:00Z'));
    await expect(h.create()).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PERIOD_NOT_OPEN' },
    });
    expect(h.tables.enrolment_memberships ?? []).toHaveLength(0);
  });
});
