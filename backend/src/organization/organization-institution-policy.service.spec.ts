import { Prisma } from '@prisma/client';
import { OrganizationInstitutionPolicyService } from './organization-institution-policy.service';
import { semanticDigest } from './organization-institutions-scope.helper';
import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';

jest.mock('./organization-activation-applicability.helper', () => ({
  ...jest.requireActual('./organization-activation-applicability.helper'),
  assertInstitutionOperationAdmitted: jest.fn(),
}));
jest.mock('./organization-institutions-scope.helper', () => ({
  ...jest.requireActual('./organization-institutions-scope.helper'),
  authorizeSetup: jest.fn().mockResolvedValue(undefined),
  loadLeaf: jest.fn().mockResolvedValue(undefined),
  auditSetup: jest.fn().mockResolvedValue(undefined),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const scope = require('./organization-institutions-scope.helper');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const admission = require('./organization-activation-applicability.helper');

const T = 'tenant-1';
const ORG = 'org-1';
const actor = { tenantId: T, userId: 'u1' } as never;
const policyDto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'intent-1',
    effective_from: '2026-02-01T00:00:00.000Z',
    age: { age_of_majority_years: 18 },
    guardian: { minor_requires_guardian: true, adult_guardian_access: 'none' },
    calendar: { calendar_ref: 'c', timezone: 'Africa/Nairobi' },
    grading: { grading_scheme_ref: 'g' },
    attendance: {
      attendance_mode: 'daily',
      notify_guardian_of_minor_absence: true,
    },
    ...over,
  }) as never;

function setup() {
  const tx = { institution_policy_versions: { create: jest.fn() } };
  const prisma = {
    institution_policy_versions: { findFirst: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const svc = new OrganizationInstitutionPolicyService(
    prisma as never,
    {} as never,
    {} as never,
  );
  return { prisma, tx, svc };
}
const row = (over: Record<string, unknown> = {}) => ({
  id: 'p1',
  organization_id: ORG,
  version_no: 1,
  effective_from: new Date('2026-01-01'),
  effective_to: null,
  age_policy: {},
  guardian_policy: {},
  calendar_policy: {},
  grading_policy: {},
  attendance_policy: {},
  created_at: new Date(),
  ...over,
});
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

beforeEach(() => jest.clearAllMocks());

describe('OrganizationInstitutionPolicyService.publish', () => {
  it('admits and authorizes the operation inside the leaf before anything else', async () => {
    const { prisma, svc } = setup();
    scope.authorizeSetup.mockRejectedValueOnce(new Error('denied'));
    await expect(svc.publish(actor, ORG, policyDto(), 'k')).rejects.toThrow(
      'denied',
    );
    expect(admission.assertInstitutionOperationAdmitted).toHaveBeenCalledWith(
      expect.objectContaining({ operation: CAP.POLICY_PUBLISH }),
      expect.anything(),
      ORG,
    );
    expect(prisma.institution_policy_versions.findFirst).not.toHaveBeenCalled();
  });

  it('names every missing element and field', async () => {
    const { svc } = setup();
    await expect(
      svc.publish(
        actor,
        ORG,
        policyDto({
          guardian: undefined,
          age: { age_of_majority_years: null },
        }),
        'k',
      ),
    ).rejects.toMatchObject({
      code: 'INSTITUTION.POLICY.INCOMPLETE',
      details: { missing: ['age.age_of_majority_years', 'guardian'] },
    });
  });

  it('rejects a window that ends before it starts', async () => {
    const { svc } = setup();
    await expect(
      svc.publish(
        actor,
        ORG,
        policyDto({ effective_to: '2026-02-01T00:00:00.000Z' }),
        'k',
      ),
    ).rejects.toMatchObject({
      code: 'VALIDATION.FIELD_INVALID',
    });
  });

  it('publishes version 1 within tenant and leaf, with audit and idempotency key', async () => {
    const { prisma, tx, svc } = setup();
    prisma.institution_policy_versions.findFirst.mockResolvedValue(null);
    tx.institution_policy_versions.create.mockResolvedValue(row());
    const out = await svc.publish(
      actor,
      ORG,
      policyDto({ effective_to: '2027-02-01T00:00:00.000Z' }),
      'idem-1',
    );
    expect(out).toMatchObject({ id: 'p1', version_no: 1 });
    const data = tx.institution_policy_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      version_no: 1,
      intent_id: 'intent-1',
      idempotency_key: 'idem-1',
      created_by: 'u1',
      effective_to: new Date('2027-02-01T00:00:00.000Z'),
    });
    expect(scope.auditSetup).toHaveBeenCalledWith(
      tx,
      expect.anything(),
      'policy.version.published',
      'institution_policy_version',
      'p1',
      expect.objectContaining({ version_no: 1 }),
    );
  });

  it('replays a prior publish with the same digest and conflicts with a different one', async () => {
    const { prisma, svc } = setup();
    const dto = policyDto();
    const digest = semanticDigest(CAP.POLICY_PUBLISH, {
      organization_id: ORG,
      base_version_no: null,
      effective_from: '2026-02-01T00:00:00.000Z',
      effective_to: null,
      elements: JSON.stringify({
        age_policy: { age_of_majority_years: 18 },
        guardian_policy: {
          minor_requires_guardian: true,
          adult_guardian_access: 'none',
        },
        calendar_policy: { calendar_ref: 'c', timezone: 'Africa/Nairobi' },
        grading_policy: { grading_scheme_ref: 'g' },
        attendance_policy: {
          attendance_mode: 'daily',
          notify_guardian_of_minor_absence: true,
        },
      }),
    });
    prisma.institution_policy_versions.findFirst.mockResolvedValueOnce(
      row({ intent_digest: digest }),
    );
    await expect(svc.publish(actor, ORG, dto, 'k')).resolves.toMatchObject({
      id: 'p1',
    });
    prisma.institution_policy_versions.findFirst.mockResolvedValueOnce(
      row({ intent_digest: 'other' }),
    );
    await expect(svc.publish(actor, ORG, dto, 'k')).rejects.toMatchObject({
      code: 'IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('refuses a stale base version and reports the current one', async () => {
    const { prisma, svc } = setup();
    prisma.institution_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row({ version_no: 3 }));
    await expect(
      svc.publish(actor, ORG, policyDto({ base_version_no: 2 }), 'k'),
    ).rejects.toMatchObject({
      code: 'INSTITUTION.VERSION.CONFLICT',
      details: { current_version_no: 3 },
    });
  });

  it('refuses a new version that does not start after the current one', async () => {
    const { prisma, svc } = setup();
    prisma.institution_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(
        row({
          version_no: 1,
          effective_from: new Date('2026-02-01T00:00:00.000Z'),
        }),
      );
    await expect(
      svc.publish(actor, ORG, policyDto({ base_version_no: 1 }), 'k'),
    ).rejects.toMatchObject({
      code: 'INSTITUTION.POLICY.WINDOW_OVERLAP',
    });
  });

  it('publishes version n+1 after the current version', async () => {
    const { prisma, tx, svc } = setup();
    prisma.institution_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row({ version_no: 4 }));
    tx.institution_policy_versions.create.mockResolvedValue(
      row({ version_no: 5 }),
    );
    await svc.publish(actor, ORG, policyDto({ base_version_no: 4 }), 'k');
    expect(
      tx.institution_policy_versions.create.mock.calls[0][0].data.version_no,
    ).toBe(5);
  });

  describe('unique violation race', () => {
    const raced = async (priorRow: unknown, latest: unknown) => {
      const { prisma, tx, svc } = setup();
      prisma.institution_policy_versions.findFirst
        .mockResolvedValueOnce(null) // first prior lookup
        .mockResolvedValueOnce(null) // latest
        .mockResolvedValueOnce(priorRow) // raced prior
        .mockResolvedValueOnce(latest); // latest after race
      tx.institution_policy_versions.create.mockRejectedValue(unique());
      return { svc, prisma };
    };
    it('rethrows non-unique errors', async () => {
      const { prisma, tx, svc } = setup();
      prisma.institution_policy_versions.findFirst.mockResolvedValue(null);
      tx.institution_policy_versions.create.mockRejectedValue(
        new Error('boom'),
      );
      await expect(svc.publish(actor, ORG, policyDto(), 'k')).rejects.toThrow(
        'boom',
      );
    });
    it('returns the raced row when it carries the same digest', async () => {
      const { prisma, tx, svc } = setup();
      let digest: string | undefined;
      prisma.institution_policy_versions.findFirst.mockImplementation(
        async (arg: { where: { intent_id?: string } }) => {
          if (arg.where.intent_id && digest)
            return row({ id: 'raced', intent_digest: digest });
          return null;
        },
      );
      tx.institution_policy_versions.create.mockImplementation(
        async (arg: { data: { intent_digest: string } }) => {
          digest = arg.data.intent_digest;
          throw unique();
        },
      );
      await expect(
        svc.publish(actor, ORG, policyDto(), 'k'),
      ).resolves.toMatchObject({ id: 'raced' });
    });
    it('conflicts when the raced row has another digest', async () => {
      const { svc } = await raced(row({ intent_digest: 'x' }), null);
      await expect(
        svc.publish(actor, ORG, policyDto(), 'k'),
      ).rejects.toMatchObject({
        code: 'IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST',
      });
    });
    it('reports a version conflict when a different intent won the version', async () => {
      const { svc } = await raced(null, row({ version_no: 7 }));
      await expect(
        svc.publish(actor, ORG, policyDto(), 'k'),
      ).rejects.toMatchObject({
        code: 'INSTITUTION.VERSION.CONFLICT',
        details: { current_version_no: 7 },
      });
    });
    it('reports a null current version when none exists after the race', async () => {
      const { svc } = await raced(null, null);
      await expect(
        svc.publish(actor, ORG, policyDto(), 'k'),
      ).rejects.toMatchObject({
        code: 'INSTITUTION.VERSION.CONFLICT',
        details: { current_version_no: null },
      });
    });
  });
});

describe('OrganizationInstitutionPolicyService.history/resolveForSubject', () => {
  it('pages history newest first with a before cursor and tenant/leaf scope', async () => {
    const { prisma, svc } = setup();
    prisma.institution_policy_versions.findMany.mockResolvedValue([
      row({ version_no: 3 }),
      row({ version_no: 2 }),
      row({ version_no: 1 }),
    ]);
    const out = await svc.history(actor, ORG, {
      limit: 2,
      before_version_no: 4,
    } as never);
    expect(out.items.map((i) => i.version_no)).toEqual([3, 2]);
    expect(out.next_before_version_no).toBe(2);
    expect(
      prisma.institution_policy_versions.findMany.mock.calls[0][0],
    ).toMatchObject({
      where: { tenant_id: T, organization_id: ORG, version_no: { lt: 4 } },
      take: 3,
    });
  });

  it('resolves against no versions when none is effective', async () => {
    const { prisma, svc } = setup();
    prisma.institution_policy_versions.findFirst.mockResolvedValue(null);
    const at = new Date('2026-05-01');
    const out = await svc.resolveForSubject(
      actor,
      ORG,
      { isMinor: false } as never,
      at,
    );
    expect(
      prisma.institution_policy_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: T,
      organization_id: ORG,
      effective_from: { lte: at },
    });
    expect(out).toBeDefined();
  });
});
