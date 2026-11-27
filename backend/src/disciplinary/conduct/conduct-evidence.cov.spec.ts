jest.mock('./conduct-evidence-custody.helper', () => ({
  ...jest.requireActual('./conduct-evidence-custody.helper'),
  resolveEvidenceScope: jest
    .fn()
    .mockResolvedValue({ tenantWide: true, organizationIds: [] }),
  loadScopedEvidenceItem: jest
    .fn()
    .mockResolvedValue({ id: 'ev1', organization_id: 'org' }),
  loadChain: jest.fn().mockResolvedValue([]),
  assertChainIntact: jest.fn(),
  toPolicyChain: jest.fn().mockReturnValue([]),
  toCustodyView: jest.fn((row: any) => ({ id: row.id })),
}));
jest.mock('./conduct-evidence-custody.policy', () => ({
  appendCustodyEvent: jest
    .fn()
    .mockReturnValue([
      { seq: 1, kind: 'ingested', objectDigest: 'od', chainDigest: 'cd' },
    ]),
}));

import { Prisma } from '@prisma/client';
import { ConductEvidenceChainService } from './conduct-evidence-chain.service';
import { ConductEvidenceCustodyService } from './conduct-evidence-custody.service';
import { intakeRequestDigest } from './conduct-intake.helper';

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('u', {
    code: 'P2002',
    clientVersion: 'x',
  });
const dto: any = { intent_id: 'i1', kind: 'transferred', object_digest: 'od' };

describe('ConductEvidenceChainService.appendCustody edge paths', () => {
  function build(replay: unknown = null) {
    const tx: any = {
      conduct_custody_events: {
        create: jest.fn().mockResolvedValue({ id: 'e1' }),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma: any = {
      conduct_custody_events: {
        findFirst: jest.fn().mockResolvedValue(replay),
      },
      $transaction: jest.fn(async (fn: any) => fn(tx)),
    };
    return { tx, prisma, service: new ConductEvidenceChainService(prisma) };
  }

  it('replays an identical intent without appending', async () => {
    const digest = intakeRequestDigest({
      ...dto,
      evidence_id: 'ev1',
      actor_id: 'actor',
    });
    const { service, prisma } = build({ id: 'old', request_digest: digest });
    await expect(
      service.appendCustody('tn', 'actor', 'ev1', dto),
    ).resolves.toEqual({ id: 'old', replayed: true });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an intent reused with a different request', async () => {
    const { service, prisma } = build({ id: 'old', request_digest: 'other' });
    await expect(
      service.appendCustody('tn', 'actor', 'ev1', dto),
    ).rejects.toThrow('intent_id was already used');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses rather than forks the chain when a concurrent append wins, and rethrows other errors', async () => {
    const a = build();
    a.prisma.$transaction.mockRejectedValue(unique());
    await expect(
      a.service.appendCustody('tn', 'actor', 'ev1', dto),
    ).rejects.toThrow('intent_id was already used');
    const b = build();
    const boom = new Error('db down');
    b.prisma.$transaction.mockRejectedValue(boom);
    await expect(
      b.service.appendCustody('tn', 'actor', 'ev1', dto),
    ).rejects.toBe(boom);
  });
});

describe('ConductEvidenceCustodyService.register edge paths', () => {
  const reg: any = {
    intent_id: 'i1',
    reference_type: 'photo',
    object_digest: 'od',
  };
  function build(over: Record<string, any> = {}) {
    const tx: any = {
      conduct_evidence_items: {
        create: jest
          .fn()
          .mockResolvedValue({
            id: 'ev1',
            reference_type: 'photo',
            object_digest: 'od',
          }),
      },
      conduct_custody_events: {
        create: jest.fn().mockResolvedValue({ id: 'e1' }),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma: any = {
      behavior_incidents: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            'incident' in over ? over.incident : { student_id: 's1' },
          ),
      },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 's1', organization_id: 'org' }),
      },
      conduct_evidence_items: { findFirst: jest.fn().mockResolvedValue(null) },
      conduct_custody_events: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(async (fn: any) => fn(tx)),
    };
    return { tx, prisma, service: new ConductEvidenceCustodyService(prisma) };
  }

  it('404s an unknown incident without querying students', async () => {
    const { service, prisma } = build({ incident: null });
    await expect(service.register('tn', 'actor', 'inc', reg)).rejects.toThrow(
      'Incident not found',
    );
    expect(prisma.behavior_incidents.findFirst.mock.calls[0][0].where).toEqual({
      id: 'inc',
      tenant_id: 'tn',
      deleted_at: null,
    });
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('conflicts when the unique violation has no winner to replay, and rethrows other errors', async () => {
    const a = build();
    a.prisma.$transaction.mockRejectedValue(unique());
    await expect(a.service.register('tn', 'actor', 'inc', reg)).rejects.toThrow(
      'intent_id was already used',
    );
    const b = build();
    const boom = new Error('db down');
    b.prisma.$transaction.mockRejectedValue(boom);
    await expect(b.service.register('tn', 'actor', 'inc', reg)).rejects.toBe(
      boom,
    );
  });

  it('returns the winning registration as a replay when a concurrent identical intent took the key', async () => {
    const { prisma, service } = build();
    prisma.$transaction.mockRejectedValue(unique());
    const digest = intakeRequestDigest({
      ...reg,
      incident_id: 'inc',
      actor_id: 'actor',
    });
    prisma.conduct_evidence_items.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'ev0',
        reference_type: 'photo',
        object_digest: 'od',
        request_digest: digest,
      });
    await expect(service.register('tn', 'actor', 'inc', reg)).resolves.toEqual({
      id: 'ev0',
      reference_type: 'photo',
      object_digest: 'od',
      custody: [],
      replayed: true,
    });
  });
});
