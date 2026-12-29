import { ErrorCode } from '../common/errors';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { auditOver } from './alumni-doubles.spec-helper';
import { UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS } from './alumni-jobs-community.ports';
import {
  ALUMNI_DISPATCH_BATCH_MAX,
  enqueuePurposeMessage,
  runAlumniDispatchBatch,
} from './alumni-consent-dispatch.helper';
import {
  activeConsent,
  newsletterRow,
  ORG,
  T,
  APPROVER,
  NOW,
} from './alumni-dispatch-worker-fixture.spec-helper';
import {
  ADMITTED_PORTS,
  quietReceipt,
} from './governed-policies/governed-policy.spec-helper';

const job = { tenantId: T, organizationId: ORG, approverUserId: APPROVER };

function harness(
  rows: unknown[],
  over: {
    consent?: unknown;
    claim?: number;
    dropCount?: number;
    outcome?: string;
  } = {},
) {
  const dispatches = {
    findMany: jest.fn(async () => rows),
    count: jest.fn(async () => 0),
    updateMany: jest.fn(async ({ data }: { data: { status: string } }) => ({
      count:
        data.status === 'SENDING'
          ? (over.claim ?? 1)
          : data.status === 'DROPPED'
            ? (over.dropCount ?? 1)
            : 1,
    })),
  };
  const prisma = {
    alumni_newsletter_dispatches: dispatches,
    alumni_governed_policy_receipts: {
      findFirst: jest.fn(async () => quietReceipt(0, 0)),
    },
    alumni_purpose_consents: {
      findFirst: jest.fn(async () =>
        'consent' in over ? over.consent : activeConsent(),
      ),
    },
    alumni_newsletters: {
      findFirst: jest.fn(async () => ({ status: 'APPROVED' })),
    },
    alumni_cost_owner_approvals: {
      findFirst: jest.fn(async () => ({ id: 'a' })),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  const ports = {
    flagEnabled: jest.fn(async () => true),
    providerApproved: jest.fn(async () => true),
    deliver: jest.fn(async () => (over.outcome ?? 'SENT') as never),
    hasCapability: jest.fn(async () => true),
  };
  const deps: Parameters<typeof runAlumniDispatchBatch>[0] = {
    prisma: prismaClientDouble(prisma),
    audit: auditOver(audit.logAwait),
    ports: { ...UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS, ...ports },
    policyPorts: ADMITTED_PORTS,
  };
  return {
    deps,
    dispatches,
    audit,
    ports,
  };
}

describe('runAlumniDispatchBatch edge outcomes', () => {
  it('sends an eligible dispatch exactly once with tenant and school predicates', async () => {
    const h = harness([newsletterRow()]);
    expect(await runAlumniDispatchBatch(h.deps, job, NOW)).toEqual({
      sent: 1,
      dropped: 0,
      indeterminate: 0,
      skipped: 0,
    });
    expect(h.dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          organization_id: ORG,
          id: 'd1',
          status: 'QUEUED',
        }),
      }),
    );
  });

  it('records a provider timeout as INDETERMINATE, never SENT', async () => {
    const h = harness([newsletterRow()], { outcome: 'INDETERMINATE' });
    expect(await runAlumniDispatchBatch(h.deps, job, NOW)).toEqual({
      sent: 0,
      dropped: 0,
      indeterminate: 1,
      skipped: 0,
    });
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'alumni.dispatch.indeterminate',
      }),
      expect.anything(),
    );
  });

  it('skips a dispatch another trigger already claimed and never calls the provider', async () => {
    const h = harness([newsletterRow()], { claim: 0 });
    expect(await runAlumniDispatchBatch(h.deps, job, NOW)).toEqual({
      sent: 0,
      dropped: 0,
      indeterminate: 0,
      skipped: 1,
    });
    expect(h.ports.deliver).not.toHaveBeenCalled();
  });

  it('counts a drop another run already recorded as skipped, not dropped', async () => {
    const h = harness([newsletterRow({ consent_id: null })], { dropCount: 0 });
    expect(await runAlumniDispatchBatch(h.deps, job, NOW)).toEqual({
      sent: 0,
      dropped: 0,
      indeterminate: 0,
      skipped: 1,
    });
    expect(h.ports.deliver).not.toHaveBeenCalled();
    expect(h.audit.logAwait).not.toHaveBeenCalled();
  });

  it('drops a dispatch with no consent, with an audited reason', async () => {
    const h = harness([newsletterRow({ consent_id: null })]);
    expect(await runAlumniDispatchBatch(h.deps, job, NOW)).toMatchObject({
      dropped: 1,
      sent: 0,
    });
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'alumni.dispatch.dropped',
        resourceId: 'd1',
      }),
      expect.anything(),
    );
  });
});

describe('enqueuePurposeMessage bound', () => {
  it('refuses more recipients than one batch allows before any write', async () => {
    const h = harness([]);
    await expect(
      enqueuePurposeMessage(
        h.deps,
        { tenantId: T, userId: 'u1' } as never,
        {
          organization_id: ORG,
          purpose: 'REMINDER',
          channel: 'EMAIL',
          urgent: false,
          reference_id: 'r',
          alumni_ids: Array.from(
            { length: ALUMNI_DISPATCH_BATCH_MAX + 1 },
            (_, i) => `a${i}`,
          ),
        } as never,
        NOW,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.VALIDATION_FIELD_INVALID,
      }),
    });
    expect(h.dispatches.updateMany).not.toHaveBeenCalled();
  });
});
