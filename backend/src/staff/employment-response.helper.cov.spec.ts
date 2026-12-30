import {
  recordWaiverInTransaction,
  submitResponseInTransaction,
} from './employment-response.helper';

const TENANT = 'tenant-a';
const ORG = 'org-1';
const STAFF = 'staff-1';
const ACTOR = 'user-1';
const SCOPE = { tenantWide: false, organizationIds: [ORG] };

function tx(overrides: Record<string, unknown> = {}) {
  const base: Record<string, { findFirst: jest.Mock; create: jest.Mock }> = {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: STAFF, organization_id: ORG }),
      create: jest.fn(),
    },
    employment_responses: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }) => Promise.resolve({ id: 'resp-1', ...data })),
    },
    employment_response_waivers: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }) =>
        Promise.resolve({ id: 'waiver-1', ...data }),
      ),
    },
    employment_findings: {
      findFirst: jest.fn().mockResolvedValue({ id: 'finding-1' }),
      create: jest.fn(),
    },
    employment_redundancy_proposals: {
      findFirst: jest.fn().mockResolvedValue({ id: 'prop-1' }),
      create: jest.fn(),
    },
    employment_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'policy-1',
        rules: { response_waiver_step: true },
      }),
      create: jest.fn(),
    },
    audit_logs: {
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  return { ...base, ...overrides } as never;
}

const responseDto = {
  intent_id: 'idem-test-1',
  finding_id: 'finding-1',
  response_kind: 'written',
  response_ref: 'ref-1',
} as never;

describe('submitResponseInTransaction', () => {
  it('stores the subject response against the school and audits the kind only', async () => {
    const db = tx();
    const saved = await submitResponseInTransaction(
      db,
      STAFF,
      TENANT,
      responseDto,
      ACTOR,
    );
    expect(saved).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF,
      finding_id: 'finding-1',
      redundancy_proposal_id: null,
      response_kind: 'written',
    });
    expect(db.staff.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: STAFF,
          tenant_id: TENANT,
          user_id: ACTOR,
        }),
      }),
    );
    expect(db.employment_findings.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          id: 'finding-1',
        }),
      }),
    );
    expect(db.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          school_id: ORG,
          action: 'employment_response.received',
        }),
      }),
    );
  });

  it('checks a redundancy proposal when the response names one', async () => {
    const db = tx();
    await submitResponseInTransaction(
      db,
      STAFF,
      TENANT,
      {
        intent_id: 'idem-test-1',
        redundancy_proposal_id: 'prop-1',
        response_kind: 'written',
        response_ref: 'ref-1',
      } as never,
      ACTOR,
    );
    expect(db.employment_redundancy_proposals.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'prop-1', organization_id: ORG }),
      }),
    );
  });

  it('replays the same intent and refuses a different body or a missing subject or matter', async () => {
    const stored = {
      staff_id: STAFF,
      finding_id: 'finding-1',
      redundancy_proposal_id: null,
      response_kind: 'written',
      response_ref: 'ref-1',
    };
    const replay = tx();
    replay.employment_responses.findFirst.mockResolvedValue(stored);
    await expect(
      submitResponseInTransaction(replay, STAFF, TENANT, responseDto, ACTOR),
    ).resolves.toBe(stored);

    const clash = tx();
    clash.employment_responses.findFirst.mockResolvedValue({
      ...stored,
      response_ref: 'other',
    });
    await expect(
      submitResponseInTransaction(clash, STAFF, TENANT, responseDto, ACTOR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.INTENT.CONFLICT' },
    });

    const missing = tx();
    missing.staff.findFirst.mockResolvedValue(null);
    await expect(
      submitResponseInTransaction(missing, STAFF, TENANT, responseDto, ACTOR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.RECORD.NOT_FOUND' },
    });

    const noMatter = tx();
    noMatter.employment_findings.findFirst.mockResolvedValue(null);
    await expect(
      submitResponseInTransaction(noMatter, STAFF, TENANT, responseDto, ACTOR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.RECORD.NOT_FOUND' },
    });
  });
});

describe('recordWaiverInTransaction', () => {
  const waiverDto = {
    intent_id: 'idem-test-1',
    finding_id: 'finding-1',
    jurisdiction: 'ZA',
    reason_ref: 'reason-1',
  } as never;

  it('records a waiver under the published policy for a different actor', async () => {
    const db = tx();
    db.staff.findFirst
      .mockResolvedValueOnce({ id: STAFF, organization_id: ORG })
      .mockResolvedValueOnce({ id: 'other-staff' });
    const saved = await recordWaiverInTransaction(
      db,
      STAFF,
      TENANT,
      SCOPE,
      waiverDto,
      ACTOR,
    );
    expect(saved).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      policy_version_id: 'policy-1',
      waived_by: ACTOR,
    });
    expect(db.staff.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: STAFF,
          tenant_id: TENANT,
          users: { is: { tenant_id: TENANT } },
        }),
      }),
    );
    expect(db.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'employment_response.waived',
          school_id: ORG,
        }),
      }),
    );
  });

  it('replays a matching waiver and refuses a clash, a self-waiver, and a policy without a waiver step', async () => {
    const stored = {
      staff_id: STAFF,
      finding_id: 'finding-1',
      redundancy_proposal_id: null,
    };
    const replay = tx();
    replay.employment_response_waivers.findFirst.mockResolvedValue(stored);
    await expect(
      recordWaiverInTransaction(replay, STAFF, TENANT, SCOPE, waiverDto, ACTOR),
    ).resolves.toBe(stored);

    const clash = tx();
    clash.employment_response_waivers.findFirst.mockResolvedValue({
      ...stored,
      finding_id: 'other',
    });
    await expect(
      recordWaiverInTransaction(clash, STAFF, TENANT, SCOPE, waiverDto, ACTOR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.INTENT.CONFLICT' },
    });

    const self = tx();
    await expect(
      recordWaiverInTransaction(self, STAFF, TENANT, SCOPE, waiverDto, ACTOR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.ACTOR.CONFLICTED' },
    });

    const closed = tx();
    closed.staff.findFirst
      .mockResolvedValueOnce({ id: STAFF, organization_id: ORG })
      .mockResolvedValueOnce(null);
    closed.employment_policy_versions.findFirst.mockResolvedValue({
      id: 'policy-1',
      rules: { response_waiver_step: false },
    });
    await expect(
      recordWaiverInTransaction(closed, STAFF, TENANT, SCOPE, waiverDto, ACTOR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.WAIVER.NOT_DEFINED' },
    });

    const gone = tx();
    gone.staff.findFirst.mockResolvedValueOnce(null);
    await expect(
      recordWaiverInTransaction(gone, STAFF, TENANT, SCOPE, waiverDto, ACTOR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.RECORD.NOT_FOUND' },
    });
  });
});
