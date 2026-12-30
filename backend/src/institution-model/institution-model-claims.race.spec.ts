import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { InstitutionModelClaimsService } from './institution-model-claims.service';
import { intentDigest } from './institution-model-scope.helper';
import { evaluateClassificationPromotion } from '../common/graph-institution-model-policy-helper';

jest.mock('./institution-model-scope.helper', () => ({
  ...jest.requireActual('./institution-model-scope.helper'),
  assertInstitutionScope: jest.fn().mockResolvedValue(undefined),
  auditInstitutionModel: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../common/graph-institution-model-policy-helper', () => ({
  ...jest.requireActual('../common/graph-institution-model-policy-helper'),
  evaluateClassificationPromotion: jest.fn(),
}));

const ctx = { tenantId: 't1', organizationId: 'o1', userId: 'u1' } as never;
const dto = {
  intent_id: 'i1',
  claim_id: 'c1',
  source_class: 'regulator',
  source_trace: 'trace',
  requested_status: undefined,
  matrix_evidence_ref: undefined,
} as never;
const digest = intentDigest({
  claim_id: 'c1',
  source_class: 'regulator',
  source_trace: 'trace',
  requested_status: null,
  matrix_evidence_ref: null,
});
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function setup() {
  const tx = { institution_source_claims: { create: jest.fn() } };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    institution_source_claims: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  return {
    tx,
    prisma,
    svc: new InstitutionModelClaimsService(prisma as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (evaluateClassificationPromotion as jest.Mock).mockReturnValue({
    allowed: true,
  });
});

describe('InstitutionModelClaimsService.recordClaim', () => {
  it('stores an allowed claim and audits it', async () => {
    const { tx, svc } = setup();
    tx.institution_source_claims.create.mockResolvedValue({ id: 'cl1' });
    await expect(svc.recordClaim(ctx, dto)).resolves.toEqual({ id: 'cl1' });
    expect(
      tx.institution_source_claims.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      claim_id: 'c1',
      requested_status: null,
      matrix_evidence_ref: null,
      intent_digest: digest,
      created_by: 'u1',
    });
  });

  it('refuses a disallowed promotion without storing it, naming the rule', async () => {
    const { tx, svc } = setup();
    (evaluateClassificationPromotion as jest.Mock).mockReturnValue({
      allowed: false,
      refusal: 'NEEDS_EVIDENCE',
      sourceClass: 'regulator',
    });
    await expect(svc.recordClaim(ctx, dto)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    await expect(svc.recordClaim(ctx, dto)).rejects.toMatchObject({
      response: {
        code: 'INSTITUTION_MODEL.CLASSIFICATION.REFUSED',
        refusal: 'NEEDS_EVIDENCE',
        source_class: 'regulator',
      },
    });
    expect(tx.institution_source_claims.create).not.toHaveBeenCalled();
  });

  it('replays a committed identical intent and refuses a changed one', async () => {
    const { prisma, svc } = setup();
    const prior = { id: 'p1', intent_digest: digest };
    prisma.institution_source_claims.findFirst.mockResolvedValue(prior);
    await expect(svc.recordClaim(ctx, dto)).resolves.toBe(prior);
    prisma.institution_source_claims.findFirst.mockResolvedValue({
      id: 'p1',
      intent_digest: 'other',
    });
    await expect(svc.recordClaim(ctx, dto)).rejects.toMatchObject({
      response: { code: 'INSTITUTION_MODEL.INTENT.CONFLICT' },
    });
  });

  it('on a unique race returns the winner of the same intent, otherwise reports an intent conflict', async () => {
    const { tx, prisma, svc } = setup();
    tx.institution_source_claims.create.mockRejectedValue(unique());
    const winner = { id: 'w', intent_digest: digest };
    prisma.institution_source_claims.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    await expect(svc.recordClaim(ctx, dto)).resolves.toBe(winner);
    prisma.institution_source_claims.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'w', intent_digest: 'other' });
    await expect(svc.recordClaim(ctx, dto)).rejects.toMatchObject({
      response: { code: 'INSTITUTION_MODEL.INTENT.CONFLICT' },
    });
    prisma.institution_source_claims.findFirst.mockResolvedValue(null);
    await expect(svc.recordClaim(ctx, dto)).rejects.toMatchObject({
      response: { code: 'INSTITUTION_MODEL.INTENT.CONFLICT' },
    });
    const boom = new Error('boom');
    tx.institution_source_claims.create.mockRejectedValue(boom);
    await expect(svc.recordClaim(ctx, dto)).rejects.toBe(boom);
  });
});
