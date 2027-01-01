import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
// The live grant and own-record reads are proved at the routes
// (employment-ruled-acts.spec.ts); this file is about the exit's own rules.
jest.mock('./employment-write-fence.helper', () => ({
  ...jest.requireActual('./employment-write-fence.helper'),
  fenceEmploymentWrite: jest.fn().mockResolvedValue(undefined),
  isOwnStaffRecord: jest.fn().mockResolvedValue(false),
  ownCaseRefused: jest.fn(),
}));

const TENANT = '00000000-0000-4000-8000-000000000001';
const LEAF = '00000000-0000-4000-8000-0000000000aa';
const STAFF = '00000000-0000-4000-8000-000000000010';
const ACTOR = '00000000-0000-4000-8000-000000000020';
const EMP = '00000000-0000-4000-8000-000000000030';
const scope = { tenantWide: false, organizationIds: [LEAF] };

/** A transaction double that records every touch of grant/session tables. */
function makeTx() {
  return {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: STAFF, organization_id: LEAF }),
    },
    hr_employments: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: EMP, ...data }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    hr_employment_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'v1', ...data }),
        ),
    },
    hr_exit_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'x1', ...data }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    user_roles: {
      create: jest.fn(),
      createMany: jest.fn(),
      deleteMany: jest.fn(),
      updateMany: jest.fn(),
    },
    user_sessions: { deleteMany: jest.fn(), updateMany: jest.fn() },
  };
}

const prismaFor = (tx: ReturnType<typeof makeTx>) => ({
  $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
});

function expectNoGrantOrSessionTouched(tx: ReturnType<typeof makeTx>) {
  for (const fn of Object.values(tx.user_roles))
    expect(fn).not.toHaveBeenCalled();
  for (const fn of Object.values(tx.user_sessions))
    expect(fn).not.toHaveBeenCalled();
}

const activeEmployment = {
  id: EMP,
  tenant_id: TENANT,
  organization_id: LEAF,
  staff_id: STAFF,
  status: 'active',
  current_version: 1,
  current_version_id: 'v1',
};

describe('BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001 hiring and exit never grant or erase authority implicitly', () => {
  it('hires a staff member without creating any role grant or session', async () => {
    const tx = makeTx();
    const service = new EmploymentRelationshipsTermsService(
      prismaFor(tx) as never,
    );
    const result = await service.create(
      TENANT,
      scope,
      {
        intent_id: '00000000-0000-4000-8000-000000000099',
        staff_id: STAFF,
        organization_id: LEAF,
        effective_from: '2027-01-01',
        proof_class: 'paper_held_by_school',
        proof_issuer: 'School office',
        proof_date: '2026-12-01',
      },
      ACTOR,
    );
    expect(result).toMatchObject({ access_granted: false });
    expectNoGrantOrSessionTouched(tx);
  });

  it('schedules an exit for a future instant and fences nothing now', async () => {
    const tx = makeTx();
    tx.hr_employments.findFirst.mockResolvedValue(activeEmployment);
    const service = new EmploymentRelationshipsExitService(
      prismaFor(tx) as never,
    );
    const now = new Date('2027-01-10T00:00:00Z');
    const transition = await service.schedule(
      TENANT,
      scope,
      EMP,
      {
        intent_id: '00000000-0000-4000-8000-000000000097',
        effective_at: '2027-01-31T17:00:00Z',
        reason: 'Resigned',
      },
      ACTOR,
      now,
    );
    expect(transition).toMatchObject({
      state: 'scheduled',
      employment_id: EMP,
      organization_id: LEAF,
    });
    expectNoGrantOrSessionTouched(tx);
    // Employment history is retained: the relationship row is not changed.
    expect(tx.hr_employments.updateMany).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('refuses a second scheduled exit for the same employment', async () => {
    const tx = makeTx();
    tx.hr_employments.findFirst.mockResolvedValue(activeEmployment);
    tx.hr_exit_transitions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'x0' });
    const service = new EmploymentRelationshipsExitService(
      prismaFor(tx) as never,
    );
    await expect(
      service.schedule(
        TENANT,
        scope,
        EMP,
        {
          intent_id: '00000000-0000-4000-8000-000000000096',
          effective_at: '2027-02-01T00:00:00Z',
          reason: 'r',
        },
        ACTOR,
        new Date('2027-01-01T00:00:00Z'),
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.hr_exit_transitions.create).not.toHaveBeenCalled();
  });

  it('cancels before the boundary as a recorded change, and refuses at or after it', async () => {
    const tx = makeTx();
    tx.hr_employments.findFirst.mockResolvedValue(activeEmployment);
    const scheduled = {
      id: 'x1',
      employment_id: EMP,
      state: 'scheduled',
      effective_at: new Date('2027-01-31T00:00:00Z'),
    };
    tx.hr_exit_transitions.findFirst.mockImplementation(({ where }) =>
      Promise.resolve(where.cancel_intent_id ? null : scheduled),
    );
    const service = new EmploymentRelationshipsExitService(
      prismaFor(tx) as never,
    );
    const dto = {
      intent_id: '00000000-0000-4000-8000-000000000095',
      reason: 'Withdrew resignation',
    };

    await expect(
      service.cancel(
        TENANT,
        scope,
        EMP,
        dto,
        ACTOR,
        new Date('2027-01-31T00:00:00Z'),
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.hr_exit_transitions.updateMany).not.toHaveBeenCalled();

    const cancelled = await service.cancel(
      TENANT,
      scope,
      EMP,
      dto,
      ACTOR,
      new Date('2027-01-20T00:00:00Z'),
    );
    expect(cancelled).toMatchObject({
      state: 'cancelled',
      cancelled_by: ACTOR,
    });
    expect(
      tx.hr_exit_transitions.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: LEAF,
      state: 'scheduled',
    });
    expectNoGrantOrSessionTouched(tx);
  });

  it('does not reach an employment outside the caller school scope', async () => {
    const tx = makeTx();
    const service = new EmploymentRelationshipsExitService(
      prismaFor(tx) as never,
    );
    await expect(
      service.schedule(
        TENANT,
        scope,
        EMP,
        {
          intent_id: '00000000-0000-4000-8000-000000000094',
          effective_at: '2027-02-01T00:00:00Z',
          reason: 'r',
        },
        ACTOR,
        new Date('2027-01-01T00:00:00Z'),
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(tx.hr_employments.findFirst.mock.calls[0][0].where).toMatchObject({
      id: EMP,
      tenant_id: TENANT,
      organization_id: { in: [LEAF] },
    });
  });
});
