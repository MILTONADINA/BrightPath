import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ConductLegalHoldService } from './conduct-legal-hold.service';
import * as custody from './conduct-evidence-custody.helper';
import * as intake from './conduct-intake.helper';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';

jest.mock('./conduct-evidence-custody.helper', () => ({
  loadScopedEvidenceItem: jest.fn(),
  resolveEvidenceScope: jest.fn(),
}));
jest.mock('./conduct-intake.helper', () => ({
  intakeRequestDigest: jest.fn(),
}));

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
const dto = { intent_id: 'intent-1', reason: 'litigation' } as never;

describe('ConductLegalHoldService.place', () => {
  const prisma = {
    conduct_legal_holds: { findFirst: jest.fn(), create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new ConductLegalHoldService(prisma as never);

  beforeEach(() => {
    jest.resetAllMocks();
    (custody.resolveEvidenceScope as jest.Mock).mockResolvedValue('scope');
    (custody.loadScopedEvidenceItem as jest.Mock).mockResolvedValue({
      id: 'item-1',
      organization_id: 'o1',
    });
    (intake.intakeRequestDigest as jest.Mock).mockReturnValue('digest-1');
    prisma.conduct_legal_holds.findFirst.mockResolvedValue(null);
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    prisma.conduct_legal_holds.create.mockResolvedValue({ id: 'hold-1' });
  });

  it('places a hold scoped to the item school and audits it', async () => {
    await expect(service.place('t1', 'a1', 'item-1', dto)).resolves.toEqual({
      id: 'hold-1',
      evidence_id: 'item-1',
      replayed: false,
    });
    expect(custody.resolveEvidenceScope).toHaveBeenCalledWith(
      prisma,
      't1',
      'a1',
      DISCIPLINE_MANAGE_ROLES,
    );
    expect(custody.loadScopedEvidenceItem).toHaveBeenCalledWith(
      prisma,
      't1',
      'scope',
      'item-1',
    );
    expect(
      prisma.conduct_legal_holds.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      item_id: 'item-1',
      request_digest: 'digest-1',
      placed_by: 'a1',
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'conduct.legal_hold.placed',
      school_id: 'o1',
      resource_id: 'item-1',
    });
  });

  it('replays an identical earlier hold without writing', async () => {
    prisma.conduct_legal_holds.findFirst.mockResolvedValue({
      id: 'hold-0',
      request_digest: 'digest-1',
    });
    await expect(service.place('t1', 'a1', 'item-1', dto)).resolves.toEqual({
      id: 'hold-0',
      evidence_id: 'item-1',
      replayed: true,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an intent reused for a different request', async () => {
    prisma.conduct_legal_holds.findFirst.mockResolvedValue({
      id: 'hold-0',
      request_digest: 'other',
    });
    await expect(
      service.place('t1', 'a1', 'item-1', dto),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps a concurrent unique violation to a conflict and rethrows other errors', async () => {
    prisma.$transaction.mockRejectedValue(unique());
    await expect(
      service.place('t1', 'a1', 'item-1', dto),
    ).rejects.toBeInstanceOf(ConflictException);
    const boom = new Error('db');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(service.place('t1', 'a1', 'item-1', dto)).rejects.toBe(boom);
  });

  it('does not write when the evidence item is outside the caller scope', async () => {
    (custody.loadScopedEvidenceItem as jest.Mock).mockRejectedValue(
      new Error('not found'),
    );
    await expect(service.place('t1', 'a1', 'item-9', dto)).rejects.toThrow(
      'not found',
    );
    expect(prisma.conduct_legal_holds.findFirst).not.toHaveBeenCalled();
  });
});
