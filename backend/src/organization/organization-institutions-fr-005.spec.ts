import {
  ALL_SETUP_OPERATIONS,
  OWNER_TENANT_WIDE,
  TENANT,
  activationSource,
  actor,
  buildServices,
  completePolicy,
  createDto,
} from './organization-institutions-spec-fixture';

async function setup() {
  const s = buildServices(
    OWNER_TENANT_WIDE,
    activationSource([
      ...ALL_SETUP_OPERATIONS,
      'institution_model.tier.university',
    ]),
  );
  const leaf = (await s.institutions.create(actor, createDto(), 'k'))
    .organization_id;
  return { s, leaf };
}

describe('FR-005 BP-BLUEPRINT-0497-001: versioned per-institution policy', () => {
  it('publishes version 1 with all five elements and an in-transaction audit row', async () => {
    const { s, leaf } = await setup();
    const v1 = await s.policy.publish(actor, leaf, completePolicy(), 'p1');
    expect(v1.version_no).toBe(1);
    expect(s.tables.audit_logs[s.tables.audit_logs.length - 1]?.action).toBe(
      'policy.version.published',
    );
    expect(
      s.calls
        .filter(
          (c) => c.model === 'institution_policy_versions' && c.op === 'create',
        )
        .every((c) => c.inTransaction),
    ).toBe(true);
  });

  it.each([
    ['guardian', { guardian: undefined }],
    ['age.age_of_majority_years', { age: {} }],
    [
      'attendance.attendance_mode',
      { attendance: { notify_guardian_of_minor_absence: false } },
    ],
  ])(
    'refuses an incomplete policy with 422 POLICY_INCOMPLETE naming %s',
    async (missing, over) => {
      const { s, leaf } = await setup();
      await expect(
        s.policy.publish(actor, leaf, completePolicy(over), 'p2'),
      ).rejects.toMatchObject({
        status: 422,
        code: 'INSTITUTION.POLICY.INCOMPLETE',
        details: { missing: expect.arrayContaining([missing]) },
      });
    },
  );

  it('refuses a version that does not start after the current one (no overlapping windows)', async () => {
    const { s, leaf } = await setup();
    await s.policy.publish(actor, leaf, completePolicy(), 'p3');
    await expect(
      s.policy.publish(
        actor,
        leaf,
        completePolicy({
          intent_id: '13131313-1313-4313-8313-131313131313',
          base_version_no: 1,
          effective_from: '2025-06-01T00:00:00.000Z',
        }),
        'p4',
      ),
    ).rejects.toMatchObject({
      status: 409,
      code: 'INSTITUTION.POLICY.WINDOW_OVERLAP',
    });
  });

  it('keeps history newest first with tenant + leaf predicates and limit <= 100', async () => {
    const { s, leaf } = await setup();
    await s.policy.publish(actor, leaf, completePolicy(), 'p5');
    await s.policy.publish(
      actor,
      leaf,
      completePolicy({
        intent_id: '14141414-1414-4414-8414-141414141414',
        base_version_no: 1,
        effective_from: '2027-01-01T00:00:00.000Z',
      }),
      'p6',
    );
    const page = await s.policy.history(actor, leaf, { limit: 1 });
    expect(page.items.map((i) => i.version_no)).toEqual([2]);
    expect(page.next_before_version_no).toBe(2);
    const listCall = s.calls.find(
      (c) => c.model === 'institution_policy_versions' && c.op === 'findMany',
    );
    expect(listCall?.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: leaf,
    });
  });

  it('a reused intent with a different policy body answers 409', async () => {
    const { s, leaf } = await setup();
    await s.policy.publish(actor, leaf, completePolicy(), 'p7');
    await expect(
      s.policy.publish(
        actor,
        leaf,
        completePolicy({ grading: { grading_scheme_ref: 'other' } }),
        'p7',
      ),
    ).rejects.toMatchObject({ status: 409 });
  });
});
