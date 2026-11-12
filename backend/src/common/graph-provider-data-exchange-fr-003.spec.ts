/**
 * FR-003: a regulator rejection or correction is a typed receipt linked to
 * the original submission, append-only; a correction is a new submission.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { ConflictException } from '@nestjs/common';
import * as capabilities from './capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from './errors/error-codes';
import * as orgGuard from './organization-tenant-guard';
import { ProviderDataExchangeReceiptService } from '../export/provider-data-exchange-receipt.service';
import { ProviderDataExchangeRecordReceiptDto } from '../export/dto/provider-data-exchange.dto';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const SUB = '44444444-4444-4444-8444-444444444444';

function makePrisma(status = 'sent') {
  const prisma: any = {
    exchange_submissions: {
      findFirst: jest.fn().mockResolvedValue({ id: SUB, status }),
    },
    exchange_receipts: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({
            id: `r-${data.intent_id}`,
            recorded_at: new Date('2026-11-10T01:00:00Z'),
            ...data,
          }),
        ),
      update: jest.fn(),
      delete: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
  return prisma;
}

const receipt = (
  o: Partial<ProviderDataExchangeRecordReceiptDto> = {},
): ProviderDataExchangeRecordReceiptDto => ({
  intent_id: '55555555-5555-4555-8555-555555555555',
  kind: 'accepted',
  corrections: [],
  received_at: '2026-11-10T00:30:00Z',
  ...o,
});

describe('FR-003 typed, append-only regulator receipts', () => {
  beforeEach(() => {
    jest
      .spyOn(capabilities, 'assertProviderDataExchangeCapability')
      .mockImplementation(() => undefined);
    jest
      .spyOn(orgGuard, 'resolveActorCapabilityOrganizationId')
      .mockResolvedValue(ORG);
  });
  afterEach(() => jest.restoreAllMocks());

  it('appends a typed receipt linked to the submission inside tenant + school scope, with an audit fact', async () => {
    const prisma = makePrisma();
    const view: any = await new ProviderDataExchangeReceiptService(
      prisma,
    ).record(ACTOR, T, ['admin'], SUB, receipt());
    expect(view.kind).toBe('accepted');
    expect(
      prisma.exchange_submissions.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T, organization_id: ORG, id: SUB });
    expect(prisma.exchange_receipts.create.mock.calls[0][0].data).toMatchObject(
      { tenant_id: T, organization_id: ORG, submission_id: SUB },
    );
    expect(prisma.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'exchange.receipt.recorded',
    );
  });

  it('a later rejection after acceptance appends a second receipt and never edits the first', async () => {
    const prisma = makePrisma();
    const svc = new ProviderDataExchangeReceiptService(prisma);
    await svc.record(ACTOR, T, ['admin'], SUB, receipt());
    await svc.record(
      ACTOR,
      T,
      ['admin'],
      SUB,
      receipt({
        intent_id: '66666666-6666-4666-8666-666666666666',
        kind: 'rejected',
        corrections: [
          { field: 'candidate_number', reason: 'unknown candidate' },
        ],
      }),
    );
    expect(prisma.exchange_receipts.create).toHaveBeenCalledTimes(2);
    expect(prisma.exchange_receipts.update).not.toHaveBeenCalled();
    expect(prisma.exchange_receipts.delete).not.toHaveBeenCalled();
  });

  it('a refused or untransmitted submission cannot carry a receipt', async () => {
    for (const status of ['refused', 'pending']) {
      const prisma = makePrisma(status);
      await expect(
        new ProviderDataExchangeReceiptService(prisma).record(
          ACTOR,
          T,
          ['admin'],
          SUB,
          receipt(),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.EXCHANGE_SUBMISSION_NOT_SENT });
    }
  });

  it('a replayed receipt intent returns the original; different content conflicts', async () => {
    const prisma = makePrisma();
    const prior = {
      id: 'r1',
      submission_id: SUB,
      kind: 'accepted',
      external_reference: null,
      corrections: [],
      received_at: new Date('2026-11-10T00:30:00Z'),
      recorded_at: new Date('2026-11-10T01:00:00Z'),
    };
    prisma.exchange_receipts.findFirst.mockResolvedValue(prior);
    const svc = new ProviderDataExchangeReceiptService(prisma);
    await expect(
      svc.record(ACTOR, T, ['admin'], SUB, receipt()),
    ).resolves.toMatchObject({ id: 'r1' });
    await expect(
      svc.record(ACTOR, T, ['admin'], SUB, receipt({ kind: 'rejected' })),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.exchange_receipts.create).not.toHaveBeenCalled();
  });

  it('the migration makes receipts append-only and links corrections to the original submission', () => {
    const sql = readFileSync(
      join(
        __dirname,
        '../../../supabase/migrations/20261110180908_74_provider_data_exchange.sql',
      ),
      'utf8',
    );
    expect(sql).toMatch(
      /CREATE TRIGGER exchange_receipts_append_only\s+BEFORE UPDATE OR DELETE ON public\.exchange_receipts/,
    );
    expect(sql).toMatch(
      /exchange_submissions_corrects_fk FOREIGN KEY \(corrects_submission_id, tenant_id, organization_id\)/,
    );
    expect(sql).toMatch(
      /exchange_receipts_intent_key UNIQUE \(tenant_id, intent_id\)/,
    );
  });
});
