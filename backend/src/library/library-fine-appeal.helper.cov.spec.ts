import {
  fileLibraryFineAppeal,
  decideLibraryFineAppeal,
} from './library-fine-appeal.helper';
import { auditLibraryMutation } from './library-audit.helper';

jest.mock('./library-audit.helper', () => ({
  auditLibraryMutation: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./library-intent.helper', () => ({
  libraryIntentDigest: jest.fn().mockReturnValue('digest-1'),
  runLibraryIntent: jest.fn(
    (_tx: unknown, _ctx: unknown, _digest: string, work: () => unknown) =>
      work(),
  ),
}));
jest.mock('./library-organization-scope.helper', () => ({
  resolveLibraryActorScope: jest
    .fn()
    .mockResolvedValue({ tenantWide: true, organizationIds: [] }),
  libraryBorrowingSchoolId: jest.fn().mockReturnValue('org-1'),
  libraryFineOrganizationWhere: jest.fn().mockReturnValue({}),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2026-11-10'),
}));

const TENANT = 'tenant-1';
const ASSESSED = new Date('2026-11-01T00:00:00.000Z');
const fine = {
  id: 'fine-1',
  status: 'pending',
  amount: '12.00',
  policy_version_id: 'pol-1',
  assessed_on: ASSESSED,
  assessed_by: 'assessor-1',
};
const policy = { appeal_window_days: 14, late_appeal_rule: 'refuse' };

function build() {
  const tx: any = {
    library_fines: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ library_borrowings: {}, ...fine }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    library_fine_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(policy),
    },
    library_fine_appeals: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'appeal-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const prisma: any = {
    ...tx,
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { prisma, tx };
}

const fileArgs = {
  tenantId: TENANT,
  actorUserId: 'actor-1',
  fineId: 'fine-1',
  reason: 'wrong',
  intentId: 'idem-test-1',
};

describe('fileLibraryFineAppeal', () => {
  beforeEach(() => jest.clearAllMocks());

  it('files a timely appeal, disputes the fine and audits it', async () => {
    const { prisma, tx } = build();
    const out = await fileLibraryFineAppeal(prisma, fileArgs);
    expect(out).toEqual({ id: 'appeal-1' });
    expect(tx.library_fine_appeals.create.mock.calls[0][0].data).toMatchObject({
      timely: true,
      disputed_amount: '12.00',
      organization_id: 'org-1',
    });
    expect(tx.library_fines.updateMany.mock.calls[0][0].data.status).toBe(
      'disputed',
    );
    expect(auditLibraryMutation).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        changes: { operation: 'fine.appeal.file', timely: 'true' },
      }),
    );
  });

  it('records a late appeal as untimely when the policy accepts late appeals', async () => {
    const { prisma, tx } = build();
    tx.library_fine_policy_versions.findFirst.mockResolvedValue({
      appeal_window_days: 1,
      late_appeal_rule: 'accept',
    });
    await fileLibraryFineAppeal(prisma, fileArgs);
    expect(tx.library_fine_appeals.create.mock.calls[0][0].data.timely).toBe(
      false,
    );
  });

  it('refuses an unknown fine before and inside the transaction', async () => {
    const outer = build();
    outer.prisma.library_fines.findFirst.mockResolvedValue(null);
    await expect(fileLibraryFineAppeal(outer.prisma, fileArgs)).rejects.toThrow(
      'Fine not found',
    );
    expect(outer.prisma.$transaction).not.toHaveBeenCalled();

    const inner = build();
    inner.tx.library_fines.findFirst
      .mockResolvedValueOnce({ library_borrowings: {} })
      .mockResolvedValueOnce(null);
    await expect(fileLibraryFineAppeal(inner.prisma, fileArgs)).rejects.toThrow(
      'Fine not found',
    );
  });

  it('refuses a fine that is not pending', async () => {
    const { prisma, tx } = build();
    tx.library_fines.findFirst.mockResolvedValue({ ...fine, status: 'paid' });
    await expect(fileLibraryFineAppeal(prisma, fileArgs)).rejects.toThrow(
      'Fine is not pending',
    );
  });

  it('refuses a legacy fine without a bound policy version', async () => {
    const { prisma, tx } = build();
    tx.library_fines.findFirst.mockResolvedValue({
      ...fine,
      policy_version_id: null,
    });
    await expect(fileLibraryFineAppeal(prisma, fileArgs)).rejects.toThrow(
      'Fine has no approved policy version to appeal under',
    );
  });

  it('refuses when the bound policy version cannot be found', async () => {
    const { prisma, tx } = build();
    tx.library_fine_policy_versions.findFirst.mockResolvedValue(null);
    await expect(fileLibraryFineAppeal(prisma, fileArgs)).rejects.toThrow(
      'Fine policy not found',
    );
  });

  it('refuses a late appeal when the policy says refuse', async () => {
    const { prisma, tx } = build();
    tx.library_fine_policy_versions.findFirst.mockResolvedValue({
      appeal_window_days: 1,
      late_appeal_rule: 'refuse',
    });
    await expect(fileLibraryFineAppeal(prisma, fileArgs)).rejects.toThrow(
      'Appeal window has closed under the fine policy',
    );
    expect(tx.library_fine_appeals.create).not.toHaveBeenCalled();
  });

  it('refuses a second appeal for the same fine', async () => {
    const { prisma, tx } = build();
    tx.library_fine_appeals.findFirst.mockResolvedValue({ id: 'appeal-0' });
    await expect(fileLibraryFineAppeal(prisma, fileArgs)).rejects.toThrow(
      'An appeal is already filed for this fine',
    );    // The duplicate check is tenant-predicated (no RLS backstop).
    expect(tx.library_fine_appeals.findFirst).toHaveBeenCalledWith({
      where: { fine_id: 'fine-1', tenant_id: TENANT },
      select: { id: true },
    });
  });

  it('refuses when the fine changed between read and update', async () => {
    const { prisma, tx } = build();
    tx.library_fines.updateMany.mockResolvedValue({ count: 0 });
    await expect(fileLibraryFineAppeal(prisma, fileArgs)).rejects.toThrow(
      'Fine changed; reload and retry',
    );
    expect(auditLibraryMutation).not.toHaveBeenCalled();
  });
});

describe('decideLibraryFineAppeal', () => {
  beforeEach(() => jest.clearAllMocks());
  const decideArgs = {
    tenantId: TENANT,
    actorUserId: 'reviewer-1',
    appealId: 'appeal-1',
    outcome: 'upheld' as const,
    reason: 'valid',
    intentId: 'idem-test-2',
  };
  const appeal = {
    id: 'appeal-1',
    fine_id: 'fine-1',
    organization_id: 'org-1',
    filed_by: 'appellant-1',
  };

  function buildDecide() {
    const b = build();
    b.tx.library_fine_appeals.findFirst.mockResolvedValue(appeal);
    return b;
  }

  it('upholds an appeal by returning the fine to pending', async () => {
    const { prisma, tx } = buildDecide();
    const out = await decideLibraryFineAppeal(prisma, decideArgs);
    expect(out).toBe(appeal);
    expect(tx.library_fines.updateMany.mock.calls[0][0].data.status).toBe(
      'pending',
    );
    expect(
      tx.library_fine_appeals.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      status: 'upheld',
      decided_by: 'reviewer-1',
      decided_on: new Date('2026-11-10'),
    });
  });

  it('reverses the fine when the outcome is reversed', async () => {
    const { prisma, tx } = buildDecide();
    tx.library_fine_obligations = {
      findFirst: jest.fn().mockResolvedValue({
        id: 'ob-1',
        amount_minor: 4000n,
        currency: 'KES',
      }),
    };
    tx.library_fine_obligation_corrections = {
      create: jest.fn().mockResolvedValue({}),
    };
    await decideLibraryFineAppeal(prisma, {
      ...decideArgs,
      outcome: 'reversed',
    });
    expect(tx.library_fines.updateMany.mock.calls[0][0].data.status).toBe(
      'reversed',
    );
    expect(
      tx.library_fine_obligation_corrections.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      obligation_id: 'ob-1',
      appeal_id: 'appeal-1',
      amount_minor: -4000n,
      currency: 'KES',
    });
  });

  it('appends no correction when the fine has no obligation fact to compensate', async () => {
    const { prisma, tx } = buildDecide();
    tx.library_fine_obligations = {
      findFirst: jest.fn().mockResolvedValue(null),
    };
    tx.library_fine_obligation_corrections = { create: jest.fn() };
    await decideLibraryFineAppeal(prisma, {
      ...decideArgs,
      outcome: 'reversed',
    });
    expect(
      tx.library_fine_obligation_corrections.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses an unknown appeal', async () => {
    const { prisma, tx } = buildDecide();
    tx.library_fine_appeals.findFirst.mockResolvedValue(null);
    await expect(decideLibraryFineAppeal(prisma, decideArgs)).rejects.toThrow(
      'Appeal not found',
    );
  });

  it('refuses when the fine of the appeal is missing', async () => {
    const { prisma, tx } = buildDecide();
    tx.library_fines.findFirst.mockResolvedValue(null);
    await expect(decideLibraryFineAppeal(prisma, decideArgs)).rejects.toThrow(
      'Fine not found',
    );
  });

  it('refuses the assessor and the appellant as reviewer', async () => {
    const { prisma } = buildDecide();
    await expect(
      decideLibraryFineAppeal(prisma, {
        ...decideArgs,
        actorUserId: 'assessor-1',
      }),
    ).rejects.toThrow('Reviewer must not be the assessor or the appellant');
    await expect(
      decideLibraryFineAppeal(prisma, {
        ...decideArgs,
        actorUserId: 'appellant-1',
      }),
    ).rejects.toThrow('Reviewer must not be the assessor or the appellant');
  });

  it('refuses a decision on an appeal that is not open', async () => {
    const { prisma, tx } = buildDecide();
    tx.library_fine_appeals.updateMany.mockResolvedValue({ count: 0 });
    await expect(decideLibraryFineAppeal(prisma, decideArgs)).rejects.toThrow(
      'Appeal is not open',
    );
    expect(tx.library_fines.updateMany).not.toHaveBeenCalled();
  });

  it('refuses when the fine is no longer disputed', async () => {
    const { prisma, tx } = buildDecide();
    tx.library_fines.updateMany.mockResolvedValue({ count: 0 });
    await expect(decideLibraryFineAppeal(prisma, decideArgs)).rejects.toThrow(
      'Fine changed; reload and retry',
    );
  });

  it('refuses when the decided appeal cannot be re-read', async () => {
    const { prisma, tx } = buildDecide();
    tx.library_fine_appeals.findFirst
      .mockResolvedValueOnce(appeal)
      .mockResolvedValueOnce(null);
    await expect(decideLibraryFineAppeal(prisma, decideArgs)).rejects.toThrow(
      'Appeal not found',
    );
  });
});
