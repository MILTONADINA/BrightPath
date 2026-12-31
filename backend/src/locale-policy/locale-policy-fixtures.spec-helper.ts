/**
 * Test-only fixtures for the feature 24 specs: ids, an actor in one school and a
 * jest-mocked Prisma client whose `$transaction` runs the callback on itself, so
 * a spec can assert that the effect and its audit share one transaction client.
 */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
export const SCHOOL = '33333333-3333-4333-8333-333333333333';
export const SIBLING_SCHOOL = '44444444-4444-4444-8444-444444444444';
export const ACTOR = '55555555-5555-4555-8555-555555555555';
export const OTHER_ACTOR = '66666666-6666-4666-8666-666666666666';
export const VARIANT = '77777777-7777-4777-8777-777777777777';
export const STRUCTURE = '88888888-8888-4888-8888-888888888888';
export const SUBJECT = '99999999-9999-4999-8999-999999999999';
export const CASE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

/**
 * A version that starts after today is refused (BM-085). Cases that publish
 * fixed later dates to prove something else pin today after them; only `Date`
 * is faked, so timers and promises behave as usual.
 */
export function pinToday(now = '2030-01-01T12:00:00.000Z'): void {
  beforeAll(() => {
    jest.useFakeTimers({
      now: new Date(now),
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
  });
  afterAll(() => {
    jest.useRealTimers();
  });
}

export const actorInSchool = (organizationId = SCHOOL) => ({
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [organizationId] },
});

const model = () => ({
  findUnique: jest.fn().mockResolvedValue(null),
  findFirst: jest.fn().mockResolvedValue(null),
  findMany: jest.fn().mockResolvedValue([]),
  count: jest.fn().mockResolvedValue(0),
  create: jest.fn(),
  update: jest.fn(),
  updateMany: jest.fn().mockResolvedValue({ count: 1 }),
});

export type MockModel = ReturnType<typeof model>;

export function mockPrisma() {
  const db = {
    tenants: model(),
    organizations: model(),
    institution_taxonomy_versions: model(),
    institution_schema_variants: model(),
    institution_schema_variant_publications: model(),
    academic_level_structures: model(),
    academic_levels: model(),
    academic_subject_versions: model(),
    jurisdiction_profiles: model(),
    jurisdiction_profile_publications: model(),
    locale_policy_effect_intents: model(),
    privacy_rights_cases: model(),
    privacy_rights_case_requests: model(),
    privacy_erasure_plans: model(),
    privacy_erasure_work_items: model(),
    privacy_legal_holds: model(),
    privacy_correction_facts: model(),
    students: model(),
    audit_logs: model(),
    // Publishing also writes the rows the journeys read (BM-085).
    grade_levels: model(),
    subjects: model(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) =>
    fn(db),
  );
  return db;
}

export type MockPrisma = ReturnType<typeof mockPrisma>;

/** A school of institution type `type` and one admitted variant for it. */
export function withSchoolAndVariant(
  db: MockPrisma,
  type = 'primary_school',
  variantTypes = [type],
) {
  db.organizations.findFirst.mockResolvedValue({ id: SCHOOL, type });
  // SV-7: level writes read the taxonomy; subject writes still read the above.
  db.institution_taxonomy_versions.findFirst.mockResolvedValue({
    institution_type: type,
  });
  db.institution_schema_variants.findUnique.mockResolvedValue({
    id: VARIANT,
    kind: 'curriculum',
    code: 'SCHOOL-OWN',
    name: "School's own curriculum",
    version: '1',
    institution_types: variantTypes,
    status: 'admitted',
    admitted_by_decision: 'LB-07-ACADEMIC',
  });
}

/** The provisional neutral variant (feature 24 VR-1), for a `school` leaf. */
export const neutralVariantRow = (over: Record<string, unknown> = {}) => ({
  id: VARIANT,
  kind: 'curriculum',
  code: 'SCHOOL-DEFINED',
  name: 'School-defined structure',
  version: '1',
  institution_types: ['school'],
  status: 'admitted',
  admitted_by_decision:
    'CTO provisional decision 2026-12-23, ledger BM-092, owner confirms before main',
  ...over,
});

export const structureRow = (over: Record<string, unknown> = {}) => ({
  id: STRUCTURE,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  institution_type: 'primary_school',
  schema_variant_id: VARIANT,
  version_no: 1,
  status: 'current',
  effective_from: new Date('2027-01-01T00:00:00.000Z'),
  effective_to: null,
  prior_version_id: null,
  created_by: ACTOR,
  created_at: new Date('2026-11-10T00:00:00.000Z'),
  academic_levels: [{ id: 'l1', code: 'L1', name: 'Level one', ordinal: 1 }],
  ...over,
});

export const subjectRow = (over: Record<string, unknown> = {}) => ({
  id: SUBJECT,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  subject_key: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  code: 'MATH',
  code_normalized: 'math',
  name: 'Mathematics',
  name_normalized: 'mathematics',
  curriculum_version: '2027',
  schema_variant_id: VARIANT,
  status: 'active',
  version_no: 1,
  prior_version_id: null,
  created_by: ACTOR,
  created_at: new Date('2026-11-10T00:00:00.000Z'),
  ...over,
});

export const levelBody = (over: Record<string, unknown> = {}) => ({
  intent_id: 'intent-level-0001',
  organization_id: SCHOOL,
  schema_variant_id: VARIANT,
  effective_from: '2027-01-01',
  levels: [
    { code: 'L1', name: 'Level one', ordinal: 1 },
    { code: 'L2', name: 'Level two', ordinal: 2 },
  ],
  ...over,
});

/** An erasure case that is open (verified, subject resolved) with an approved jurisdiction. */
export function openErasureCase(db: MockPrisma) {
  db.privacy_rights_cases.findFirst.mockResolvedValue({
    id: CASE,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    subject_ref: 'subject-1',
    right_kind: 'erasure',
    state: 'open',
    clock_origin: new Date('2026-11-10T00:00:00.000Z'),
    deadline_policy_ref: 'matrix:M-1#rights',
    matrix_version: 'M-1',
    privacy_erasure_work_items: [],
    _count: { privacy_rights_case_requests: 1 },
  });
  db.jurisdiction_profiles.findFirst.mockResolvedValue({
    country_code: 'XX',
    matrix_version: 'M-1',
    rights_deadline_policy_ref: 'matrix:M-1#rights',
    retention_policy_ref: 'matrix:M-1#retention',
  });
  db.privacy_erasure_plans.create.mockResolvedValue({
    id: 'plan-1',
    approved_by: 'approver',
  });
  let n = 0;
  db.privacy_erasure_work_items.create.mockImplementation(() =>
    Promise.resolve({ id: `item-${++n}` }),
  );
}
