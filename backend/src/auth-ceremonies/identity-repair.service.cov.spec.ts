jest.mock('./ceremony-effect.helper', () => ({
  claimEffect: jest.fn(),
  settleEffect: jest.fn().mockResolvedValue(undefined),
  effectDigest: jest.fn().mockReturnValue('digest-1'),
}));

import { ForbiddenException } from '@nestjs/common';
import { claimEffect, settleEffect } from './ceremony-effect.helper';
import { IdentityRepairService } from './identity-repair.service';

const SRC = '30000000-0000-4000-8000-000000000081';
const REVIEWER = '30000000-0000-4000-8000-000000000082';
const TENANT = '30000000-0000-4000-8000-000000000083';
const snapshot: any = {
  tenantId: TENANT,
  subjectId: REVIEWER,
  leafSchoolId: 'leaf',
};
const input = {
  evidence_refs: ['ev-1'],
  moves: [{ record_type: 'enrolment', record_id: 'r1', settled: false }],
  intent_id: 'intent-split-01',
};

function build(sourceFound: unknown = { id: SRC }) {
  const tx: any = {
    public_users: { findFirst: jest.fn().mockResolvedValue(sourceFound) },
    $queryRaw: jest
      .fn()
      .mockResolvedValueOnce([{ id: 'case-1' }])
      .mockResolvedValue([]),
  };
  const prisma: any = {
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  const authz: any = { require: jest.fn() };
  return {
    tx,
    prisma,
    authz,
    service: new IdentityRepairService(prisma, authz),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (claimEffect as jest.Mock).mockResolvedValue({ kind: 'new' });
});

describe('IdentityRepairService.split', () => {
  it('requires the aal2 split capability in the reviewer tenant and school before anything else', async () => {
    const { service, authz } = build();
    await service.split(snapshot, SRC, input);
    expect(authz.require).toHaveBeenCalledWith(snapshot, {
      capability: 'identity.repair.split',
      tenantId: TENANT,
      leafSchoolId: 'leaf',
      minimumAssurance: 'aal2',
    });
  });

  it('records the case, fences the source principal sessions and settles the effect', async () => {
    const { service, tx } = build();
    await expect(service.split(snapshot, SRC, input)).resolves.toEqual({
      id: 'case-1',
      status: 'split_recorded',
    });
    expect(tx.public_users.findFirst).toHaveBeenCalledWith({
      where: { id: SRC, tenant_id: TENANT },
      select: { id: true },
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(settleEffect).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        operation: 'auth.identities.split',
        scope: TENANT,
      }),
      'case-1',
    );
  });

  it('refuses an invalid plan with the policy reason and opens no transaction', async () => {
    const { service, prisma } = build();
    await expect(
      service.split(snapshot, SRC, { ...input, evidence_refs: [] }),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.REFUSED' },
      details: { reason: 'EVIDENCE_REQUIRED' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('replays the same case for the same intent without a second insert', async () => {
    (claimEffect as jest.Mock).mockResolvedValue({
      kind: 'replay',
      resultRef: 'case-0',
    });
    const { service, tx } = build();
    await expect(service.split(snapshot, SRC, input)).resolves.toEqual({
      id: 'case-0',
      status: 'split_recorded',
    });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(settleEffect).not.toHaveBeenCalled();
  });

  it('refuses a source principal outside the reviewer tenant without writing or revoking', async () => {
    const { service, tx } = build(null);
    await expect(service.split(snapshot, SRC, input)).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.REFUSED' },
    });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(settleEffect).not.toHaveBeenCalled();
  });

  it('refuses a snapshot without a tenant (403) before the capability check, never coerced', async () => {
    const { service, authz, prisma } = build();
    await expect(
      service.split({ ...snapshot, tenantId: null }, SRC, input),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(authz.require).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
