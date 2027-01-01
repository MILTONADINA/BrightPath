import { fenceRaw } from './research-fence.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { UniversityResearchEthicsService } from './university-research-ethics.service';
import {
  approvalDigest,
  loadProjectInWriteScope,
} from './university-research-ethics.helper';

jest.mock('./university-research-ethics.helper', () => ({
  ...jest.requireActual('./university-research-ethics.helper'),
  loadProjectInWriteScope: jest.fn(),
}));

const ctx = {
  tenantId: 't1',
  userId: 'u1',
  sessionId: 'session-1',
  organizationScope: { tenantWide: false, organizationIds: ['s1'] },
} as never;
const dto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    scope: ['adults', 'minors'],
    site_ids: ['b', 'a'],
    valid_from: '2026-01-01T00:00:00Z',
    valid_to: '2026-12-31T00:00:00Z',
    ...over,
  }) as never;
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const digest = approvalDigest(
  'p1',
  ['adults', 'minors'],
  ['b', 'a'],
  '2026-01-01T00:00:00Z',
  '2026-12-31T00:00:00Z',
);
const stored = (over: Record<string, unknown> = {}) => ({
  id: 'ap1',
  project_id: 'p1',
  scope: ['adults'],
  site_ids: [],
  valid_from: new Date('2026-01-01T00:00:00Z'),
  valid_to: null,
  state: 'active',
  state_changed_at: null,
  intent_digest: digest,
  recorded_by: 'u1',
  ...over,
});

function setup() {
  const tx = {
    research_ethics_approvals: { create: jest.fn() },
    ...auditFactsFake(),
    ...fenceRaw(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    research_ethics_approvals: { findFirst: jest.fn().mockResolvedValue(null) },
    // FR-064: the stored researcher account the approver is compared with.
    staff: { findFirst: jest.fn().mockResolvedValue(null) },
    students: {
      findFirst: jest.fn().mockResolvedValue({ profile_id: 'u-researcher' }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const capability = {
    requireIndependentApproval: jest.fn().mockResolvedValue(undefined),
    fence: jest.fn().mockResolvedValue(undefined),
  };
  return {
    tx,
    prisma,
    capability,
    svc: new UniversityResearchEthicsService(
      prisma as never,
      capability as never,
    ),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (loadProjectInWriteScope as jest.Mock).mockResolvedValue({
    id: 'p1',
    organizationId: 's1',
  });
});

describe('UniversityResearchEthicsService.recordApproval', () => {
  it('requires ETHICS_APPROVE in the project school before anything else', async () => {
    const { capability, prisma, svc } = setup();
    capability.requireIndependentApproval.mockRejectedValue(
      new Error('denied'),
    );
    await expect(svc.recordApproval(ctx, 'p1', dto())).rejects.toThrow(
      'denied',
    );
    expect(capability.requireIndependentApproval).toHaveBeenCalledWith(
      ctx,
      expect.anything(),
      's1',
      'u-researcher',
    );
    expect(prisma.research_ethics_approvals.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a validity interval that ends at or before it starts', async () => {
    const { svc, prisma } = setup();
    for (const valid_to of ['2026-01-01T00:00:00Z', '2025-06-01T00:00:00Z']) {
      await expect(
        svc.recordApproval(ctx, 'p1', dto({ valid_to })),
      ).rejects.toMatchObject({ code: expect.stringContaining('INTERVAL') });
    }
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('records within tenant and school with an audit row in the same transaction', async () => {
    const { tx, svc } = setup();
    tx.research_ethics_approvals.create.mockResolvedValue(stored());
    const out = await svc.recordApproval(ctx, 'p1', dto());
    expect(out).toMatchObject({ id: 'ap1', project_id: 'p1' });
    expect(
      tx.research_ethics_approvals.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 's1',
      project_id: 'p1',
      scope: ['adults', 'minors'],
      site_ids: ['b', 'a'],
      intent_id: 'i1',
      intent_digest: digest,
      recorded_by: 'u1',
      valid_to: new Date('2026-12-31T00:00:00Z'),
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      school_id: 's1',
      action: 'research.ethics.changed',
      resource_id: 'ap1',
      changes: { change: 'recorded', scope: ['adults', 'minors'] },
    });
  });

  it('records an open-ended approval with no sites', async () => {
    const { tx, svc } = setup();
    tx.research_ethics_approvals.create.mockResolvedValue(stored());
    await svc.recordApproval(
      ctx,
      'p1',
      dto({ site_ids: undefined, valid_to: undefined }),
    );
    expect(
      tx.research_ethics_approvals.create.mock.calls[0][0].data,
    ).toMatchObject({ site_ids: [], valid_to: null });
  });

  it('replays an identical committed intent and refuses a different one', async () => {
    const { prisma, svc } = setup();
    prisma.research_ethics_approvals.findFirst.mockResolvedValue(stored());
    await expect(svc.recordApproval(ctx, 'p1', dto())).resolves.toMatchObject({
      id: 'ap1',
    });
    expect(
      prisma.research_ethics_approvals.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't1', intent_id: 'i1' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    prisma.research_ethics_approvals.findFirst.mockResolvedValue(
      stored({ intent_digest: 'other' }),
    );
    await expect(svc.recordApproval(ctx, 'p1', dto())).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('turns a unique race into an intent conflict and rethrows other errors', async () => {
    const { tx, svc } = setup();
    tx.research_ethics_approvals.create.mockRejectedValue(unique());
    await expect(svc.recordApproval(ctx, 'p1', dto())).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    tx.research_ethics_approvals.create.mockRejectedValue(new Error('boom'));
    await expect(svc.recordApproval(ctx, 'p1', dto())).rejects.toThrow('boom');
  });
});
