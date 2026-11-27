import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { assertProviderDataExchangeCapability } from '../common/capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { ProviderDataExchangeSubmissionService } from './provider-data-exchange-submission.service';
import { ProviderDataExchangeReceiptService } from './provider-data-exchange-receipt.service';
import {
  evaluateExchangeSubmission,
  persistExchangeSubmission,
} from './provider-data-exchange-submission.helper';
import {
  writeExchangeAudit,
  canonicalJson,
  sha256Hex,
} from './provider-data-exchange.helper';

jest.mock('../common/capabilities/provider-data-exchange.capabilities', () => ({
  ...jest.requireActual(
    '../common/capabilities/provider-data-exchange.capabilities',
  ),
  assertProviderDataExchangeCapability: jest.fn(),
}));
jest.mock('../common/organization-tenant-guard', () => ({
  resolveActorCapabilityOrganizationId: jest.fn(),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn(),
}));
jest.mock('./provider-data-exchange-submission.helper', () => ({
  evaluateExchangeSubmission: jest.fn(),
  persistExchangeSubmission: jest.fn(),
}));
jest.mock('./provider-data-exchange.helper', () => ({
  ...jest.requireActual('./provider-data-exchange.helper'),
  writeExchangeAudit: jest.fn(),
}));

const T = 'tenant-1';
const S = 'school-1';
const at = new Date('2026-02-01T00:00:00Z');
const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

const sdto: any = {
  intent_id: 'i-1',
  connection: 'c',
  schema_version: 'v1',
  purpose: 'p',
  records: [{ a: 1 }],
};
const digestOf = (d: any) =>
  sha256Hex(
    canonicalJson({
      connection: d.connection,
      schema_version: d.schema_version,
      purpose: d.purpose,
      corrects_submission_id: d.corrects_submission_id ?? null,
      records: d.records,
    }),
  );
const srow = (o: object = {}) => ({
  id: 'sub-1',
  intent_id: 'i-1',
  connection: 'c',
  requested_version: 'v1',
  purpose: 'p',
  status: 'pending',
  refusal_code: null,
  corrections: [],
  record_count: 1,
  accepted_count: 1,
  is_partial: false,
  payload_digest: digestOf(sdto),
  corrects_submission_id: null,
  created_at: at,
  ...o,
});

beforeEach(() => {
  jest.clearAllMocks();
  (resolveActorCapabilityOrganizationId as jest.Mock).mockResolvedValue(S);
});

describe('ProviderDataExchangeSubmissionService', () => {
  function build() {
    const prisma: any = {
      exchange_submissions: {
        findFirst: jest.fn().mockResolvedValue(null),
        findFirstOrThrow: jest.fn(),
      },
      exchange_receipts: { findMany: jest.fn().mockResolvedValue([]) },
    };
    return { prisma, svc: new ProviderDataExchangeSubmissionService(prisma) };
  }
  beforeEach(() => {
    (resolveTenantLocalDate as jest.Mock).mockResolvedValue('2026-02-01');
    (evaluateExchangeSubmission as jest.Mock).mockResolvedValue({
      verdict: true,
    });
  });

  it('persists an admitted submission as pending', async () => {
    const { svc, prisma } = build();
    (persistExchangeSubmission as jest.Mock).mockResolvedValue(srow());
    const out = await svc.submit('u', T, ['r'], sdto);
    expect(out).toMatchObject({
      id: 'sub-1',
      status: 'pending',
      schema_version: 'v1',
      receipts: [],
    });
    expect(prisma.exchange_submissions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, organization_id: S, intent_id: 'i-1' },
      }),
    );
    expect(evaluateExchangeSubmission).toHaveBeenCalledWith(
      prisma,
      { tenantId: T, organizationId: S },
      sdto,
      '2026-02-01',
    );
    expect(persistExchangeSubmission).toHaveBeenCalledWith(
      prisma,
      { actorId: 'u', tenantId: T, organizationId: S },
      sdto,
      digestOf(sdto),
      { verdict: true },
    );
  });

  it('replays an identical admitted intent without persisting again', async () => {
    const { svc, prisma } = build();
    prisma.exchange_submissions.findFirst.mockResolvedValue(srow());
    expect((await svc.submit('u', T, ['r'], sdto)).id).toBe('sub-1');
    expect(persistExchangeSubmission).not.toHaveBeenCalled();
  });

  it('refuses reuse of an intent with different content', async () => {
    const { svc, prisma } = build();
    prisma.exchange_submissions.findFirst.mockResolvedValue(
      srow({ payload_digest: 'other' }),
    );
    await expect(svc.submit('u', T, ['r'], sdto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('answers a replayed refusal with the typed refusal, never a receipt', async () => {
    const { svc, prisma } = build();
    prisma.exchange_submissions.findFirst.mockResolvedValue(
      srow({
        status: 'refused',
        refusal_code: ErrorCode.EXCHANGE_SUBMISSION_NOT_FOUND,
        corrections: [{ field: 'x' }],
      }),
    );
    await expect(svc.submit('u', T, ['r'], sdto)).rejects.toMatchObject({
      code: ErrorCode.EXCHANGE_SUBMISSION_NOT_FOUND,
    });
  });

  it('requires the corrected submission to exist in this tenant and school', async () => {
    const { svc, prisma } = build();
    const dto = { ...sdto, corrects_submission_id: 'orig' };
    prisma.exchange_submissions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(svc.submit('u', T, ['r'], dto)).rejects.toMatchObject({
      code: ErrorCode.EXCHANGE_SUBMISSION_NOT_FOUND,
    });
    expect(prisma.exchange_submissions.findFirst).toHaveBeenLastCalledWith({
      where: { id: 'orig', tenant_id: T, organization_id: S },
      select: { id: true },
    });
    expect(persistExchangeSubmission).not.toHaveBeenCalled();
  });

  it('accepts a correction whose original exists', async () => {
    const { svc, prisma } = build();
    const dto = { ...sdto, corrects_submission_id: 'orig' };
    prisma.exchange_submissions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'orig' });
    (persistExchangeSubmission as jest.Mock).mockResolvedValue(
      srow({ corrects_submission_id: 'orig' }),
    );
    expect((await svc.submit('u', T, ['r'], dto)).corrects_submission_id).toBe(
      'orig',
    );
  });

  it('returns the concurrent winner on a unique violation', async () => {
    const { svc, prisma } = build();
    (persistExchangeSubmission as jest.Mock).mockRejectedValue(p2002());
    prisma.exchange_submissions.findFirstOrThrow.mockResolvedValue(
      srow({ id: 'win' }),
    );
    expect((await svc.submit('u', T, ['r'], sdto)).id).toBe('win');
    prisma.exchange_submissions.findFirstOrThrow.mockResolvedValue(
      srow({ payload_digest: 'zzz' }),
    );
    await expect(svc.submit('u', T, ['r'], sdto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rethrows non-unique persistence errors', async () => {
    const { svc } = build();
    const boom = new Error('db down');
    (persistExchangeSubmission as jest.Mock).mockRejectedValue(boom);
    await expect(svc.submit('u', T, ['r'], sdto)).rejects.toBe(boom);
  });

  describe('get', () => {
    it('is 404 for another tenant or school', async () => {
      const { svc, prisma } = build();
      await expect(svc.get('u', T, ['r'], 'sub-9')).rejects.toMatchObject({
        code: ErrorCode.EXCHANGE_SUBMISSION_NOT_FOUND,
      });
      expect(prisma.exchange_submissions.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'sub-9', tenant_id: T, organization_id: S },
        }),
      );
    });
    it('returns the receipt chain scoped to the submission', async () => {
      const { svc, prisma } = build();
      prisma.exchange_submissions.findFirst.mockResolvedValue(
        srow({ status: 'sent' }),
      );
      prisma.exchange_receipts.findMany.mockResolvedValue([
        {
          id: 'r1',
          kind: 'accepted',
          external_reference: null,
          corrections: [],
          received_at: at,
          recorded_at: at,
        },
        {
          id: 'r2',
          kind: 'rejected',
          external_reference: 'x',
          corrections: [],
          received_at: at,
          recorded_at: at,
        },
      ]);
      const out = await svc.get('u', T, ['r'], 'sub-1');
      expect(out.latest_receipt_kind).toBe('rejected');
      expect(out.receipts).toHaveLength(2);
      expect(prisma.exchange_receipts.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: T, organization_id: S, submission_id: 'sub-1' },
        }),
      );
    });
    it('checks the read capability', async () => {
      const { svc } = build();
      (
        assertProviderDataExchangeCapability as jest.Mock
      ).mockImplementationOnce(() => {
        throw new Error('nope');
      });
      await expect(svc.get('u', T, ['r'], 'x')).rejects.toThrow('nope');
    });
  });
});

describe('ProviderDataExchangeReceiptService', () => {
  const rdto: any = {
    intent_id: 'ri-1',
    kind: 'accepted',
    external_reference: 'ext',
    corrections: [{ field: 'f' }],
    received_at: '2026-02-01T00:00:00.000Z',
  };
  const rrow = (o: object = {}) => ({
    id: 'rc-1',
    submission_id: 'sub-1',
    kind: 'accepted',
    external_reference: 'ext',
    corrections: [{ field: 'f' }],
    received_at: at,
    recorded_at: at,
    ...o,
  });
  function build() {
    const prisma: any = {
      exchange_receipts: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      exchange_submissions: { findFirst: jest.fn() },
    };
    prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
    return { prisma, svc: new ProviderDataExchangeReceiptService(prisma) };
  }

  it('records a receipt for a sent submission and audits it', async () => {
    const { svc, prisma } = build();
    prisma.exchange_submissions.findFirst.mockResolvedValue({
      id: 'sub-1',
      status: 'sent',
    });
    prisma.exchange_receipts.create.mockResolvedValue(rrow());
    const out = await svc.record('u', T, ['r'], 'sub-1', rdto);
    expect(out).toMatchObject({
      id: 'rc-1',
      kind: 'accepted',
      external_reference: 'ext',
    });
    expect(prisma.exchange_submissions.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: T, organization_id: S, id: 'sub-1' },
      select: { id: true, status: true },
    });
    expect(prisma.exchange_receipts.create.mock.calls[0][0].data).toMatchObject(
      {
        tenant_id: T,
        organization_id: S,
        submission_id: 'sub-1',
        recorded_by: 'u',
      },
    );
    expect(writeExchangeAudit).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        action: 'exchange.receipt.recorded',
        facts: {
          submission_id: 'sub-1',
          kind: 'accepted',
          correction_count: 1,
        },
      }),
    );
  });

  it('defaults an absent external reference to null', async () => {
    const { svc, prisma } = build();
    prisma.exchange_submissions.findFirst.mockResolvedValue({
      id: 'sub-1',
      status: 'indeterminate',
    });
    prisma.exchange_receipts.create.mockResolvedValue(
      rrow({ external_reference: null }),
    );
    await svc.record('u', T, ['r'], 'sub-1', {
      ...rdto,
      external_reference: undefined,
    });
    expect(
      prisma.exchange_receipts.create.mock.calls[0][0].data.external_reference,
    ).toBeNull();
  });

  it('404s an unknown submission and refuses a never-transmitted one', async () => {
    const { svc, prisma } = build();
    prisma.exchange_submissions.findFirst.mockResolvedValueOnce(null);
    await expect(svc.record('u', T, ['r'], 'x', rdto)).rejects.toMatchObject({
      code: ErrorCode.EXCHANGE_SUBMISSION_NOT_FOUND,
    });
    prisma.exchange_submissions.findFirst.mockResolvedValueOnce({
      id: 'x',
      status: 'pending',
    });
    await expect(svc.record('u', T, ['r'], 'x', rdto)).rejects.toMatchObject({
      code: ErrorCode.EXCHANGE_SUBMISSION_NOT_SENT,
    });
    expect(prisma.exchange_receipts.create).not.toHaveBeenCalled();
  });

  it('replays an identical intent and refuses a changed one', async () => {
    const { svc, prisma } = build();
    prisma.exchange_receipts.findFirst.mockResolvedValue(rrow());
    expect((await svc.record('u', T, ['r'], 'sub-1', rdto)).id).toBe('rc-1');
    expect(prisma.exchange_submissions.findFirst).not.toHaveBeenCalled();
    prisma.exchange_receipts.findFirst.mockResolvedValue(
      rrow({ kind: 'rejected' }),
    );
    await expect(
      svc.record('u', T, ['r'], 'sub-1', rdto),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns the concurrent winner; rethrows when there is none or on other errors', async () => {
    const { svc, prisma } = build();
    prisma.exchange_submissions.findFirst.mockResolvedValue({
      id: 'sub-1',
      status: 'sent',
    });
    prisma.exchange_receipts.create.mockRejectedValue(p2002());
    prisma.exchange_receipts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(rrow());
    expect((await svc.record('u', T, ['r'], 'sub-1', rdto)).id).toBe('rc-1');
    const dup = p2002();
    prisma.exchange_receipts.create.mockRejectedValue(dup);
    prisma.exchange_receipts.findFirst.mockResolvedValue(null);
    await expect(svc.record('u', T, ['r'], 'sub-1', rdto)).rejects.toBe(dup);
    const boom = new Error('x');
    prisma.exchange_receipts.create.mockRejectedValue(boom);
    await expect(svc.record('u', T, ['r'], 'sub-1', rdto)).rejects.toBe(boom);
  });
});
