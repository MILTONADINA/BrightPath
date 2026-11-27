import { ErrorCode } from '../common/errors/error-codes';
import { requireCaseAccess } from './counseling-case-access.helper';
import { referrerRelatesToLearner } from './counseling-referral.helper';
import { shareDigest } from './counseling-support-plan.helper';
import { CounselingSupportActionService } from './counseling-support-action.service';

jest.mock('./counseling-case-access.helper', () => ({
  requireCaseAccess: jest.fn(),
}));
jest.mock('./counseling-referral.helper', () => ({
  ...jest.requireActual('./counseling-referral.helper'),
  referrerRelatesToLearner: jest.fn(),
}));

const actor = { tenantId: 'tenant-1', actorId: 'counsellor-1' } as never;
const dto = {
  intent_id: 'idem-test-1',
  recipient_principal_id: 'teacher-1',
  action: 'check in weekly',
  consent_ref: 'consent-1',
} as never;
const digest = shareDigest('case-1', dto);

function mk(txOver: Record<string, unknown> = {}) {
  const tx = {
    counseling_cases: {
      findFirst: jest.fn().mockResolvedValue({ referral_id: 'ref-1' }),
    },
    counseling_referrals: {
      findFirst: jest.fn().mockResolvedValue({ learner_id: 'lrn-1' }),
    },
    counseling_support_actions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    ...txOver,
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  const encryption = { encrypt: jest.fn((v: string) => `enc:${v}`) };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  return {
    tx,
    audit,
    encryption,
    service: new CounselingSupportActionService(
      prisma as never,
      encryption as never,
      audit as never,
      {} as never,
    ),
  };
}

beforeEach(() => {
  (requireCaseAccess as jest.Mock)
    .mockReset()
    .mockResolvedValue({ id: 'case-1', organization_id: 'org-1' });
  (referrerRelatesToLearner as jest.Mock).mockReset().mockResolvedValue(true);
});

describe('CounselingSupportActionService.share write path', () => {
  it('404s when the case has no referral or the referral has no learner', async () => {
    const noReferral = mk({
      counseling_cases: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      noReferral.service.share(actor, 'case-1', dto),
    ).rejects.toMatchObject({ status: 404 });
    expect(noReferral.tx.counseling_referrals.findFirst).not.toHaveBeenCalled();
    const noLearner = mk({
      counseling_referrals: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      noLearner.service.share(actor, 'case-1', dto),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('refuses and audits a recipient who is not related to the learner', async () => {
    (referrerRelatesToLearner as jest.Mock).mockResolvedValue(false);
    const m = mk();
    await expect(m.service.share(actor, 'case-1', dto)).rejects.toBeDefined();
    expect(referrerRelatesToLearner).toHaveBeenCalledWith(
      m.tx,
      'tenant-1',
      'org-1',
      'teacher-1',
      'lrn-1',
    );
    expect(m.audit.log).toHaveBeenCalledTimes(1);
    expect(m.tx.counseling_support_actions.create).not.toHaveBeenCalled();
  });

  it('replays the stored share for the same intent and digest', async () => {
    const m = mk({
      counseling_support_actions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: 'sa-1',
            recipient_principal_id: 'teacher-1',
            revoked_at: null,
            request_digest: digest,
          }),
        create: jest.fn(),
      },
    });
    await expect(m.service.share(actor, 'case-1', dto)).resolves.toEqual({
      id: 'sa-1',
      recipient_principal_id: 'teacher-1',
      state: 'SHARED',
    });
    expect(m.tx.counseling_support_actions.create).not.toHaveBeenCalled();
  });

  it('reports a withdrawn state when the replayed share was revoked', async () => {
    const m = mk({
      counseling_support_actions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: 'sa-1',
            recipient_principal_id: 'teacher-1',
            revoked_at: new Date('2026-11-01T00:00:00.000Z'),
            request_digest: digest,
          }),
        create: jest.fn(),
      },
    });
    await expect(m.service.share(actor, 'case-1', dto)).resolves.toMatchObject({
      state: 'WITHDRAWN',
    });
  });

  it('conflicts when the intent was used for a different request', async () => {
    const m = mk({
      counseling_support_actions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'sa-1', request_digest: 'other' }),
        create: jest.fn(),
      },
    });
    await expect(m.service.share(actor, 'case-1', dto)).rejects.toMatchObject({
      code: ErrorCode.COUNSELING_INTENT_CONFLICT,
    });
  });

  it('stores the action encrypted and audits the share in the transaction', async () => {
    const create = jest
      .fn()
      .mockResolvedValue({
        id: 'sa-2',
        recipient_principal_id: 'teacher-1',
        revoked_at: null,
      });
    const m = mk({
      counseling_support_actions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
      },
    });
    await expect(m.service.share(actor, 'case-1', dto)).resolves.toEqual({
      id: 'sa-2',
      recipient_principal_id: 'teacher-1',
      state: 'SHARED',
    });
    const data = create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      case_id: 'case-1',
      organization_id: 'org-1',
      action_text_encrypted: 'enc:check in weekly',
      request_digest: digest,
      shared_by: 'counsellor-1',
    });
    expect(JSON.stringify(data)).not.toContain('"check in weekly"');
    expect(m.audit.logAwait).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ tx: m.tx }),
    );
  });
});
