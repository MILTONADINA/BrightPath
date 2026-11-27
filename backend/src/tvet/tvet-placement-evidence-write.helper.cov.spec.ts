import { ConflictException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import {
  assertSiteInTenant,
  publishPlacementRequirement,
  recordPlacementEvidence,
} from './tvet-placement-evidence-write.helper';

const base = {
  owner_user_id: null,
  owner_role: 'site',
  subject_kind: 'site',
  subject_id: 'site-1',
  evidence_class: 'licence',
  valid_from: '2026-01-01',
  valid_until: '2026-02-01',
  digest: 'new',
  version: 1,
};

describe('placement evidence writes', () => {
  it('404s a missing site and refuses an ownerless or inverted window', async () => {
    const prisma = {
      industry_partners: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      assertSiteInTenant(prisma as never, 'tenant-1', 'site-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      recordPlacementEvidence(prisma as never, {} as never, {
        tenantId: 'tenant-1',
        actorId: 'actor-1',
        input: { ...base, owner_role: null } as never,
      }),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      recordPlacementEvidence(prisma as never, {} as never, {
        tenantId: 'tenant-1',
        actorId: 'actor-1',
        input: { ...base, valid_until: '2025-01-01' } as never,
      }),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('conflicts when the same version has a different digest', async () => {
    const prisma = {
      industry_partners: {
        findFirst: jest.fn().mockResolvedValue({ id: 'site-1' }),
      },
      placement_evidence_records: {
        findFirst: jest.fn().mockResolvedValue({ digest: 'old', version: 1 }),
      },
    };
    await expect(
      recordPlacementEvidence(prisma as never, {} as never, {
        tenantId: 'tenant-1',
        actorId: 'actor-1',
        input: base as never,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('placement evidence writes (full paths)', () => {
  const rec = { id: 'rec-1', digest: 'new', version: 1 };
  const mk = (over: Record<string, unknown> = {}) => {
    const create = jest.fn().mockResolvedValue(rec);
    const evidenceFind = jest.fn();
    const logAwait = jest.fn().mockResolvedValue(undefined);
    const prisma: Record<string, unknown> = {
      industry_partners: {
        findFirst: jest.fn().mockResolvedValue({ id: 'site-1' }),
      },
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'plan-1' }),
      },
      placement_evidence_records: { findFirst: evidenceFind, create },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
        fn({ placement_evidence_records: { create } }),
      ),
      ...over,
    };
    return { prisma, create, evidenceFind, audit: { logAwait } };
  };
  const call = (
    m: ReturnType<typeof mk>,
    input: Record<string, unknown> = {},
  ) =>
    recordPlacementEvidence(m.prisma as never, m.audit as never, {
      tenantId: 'tenant-1',
      actorId: 'actor-1',
      input: { ...base, ...input } as never,
    });

  it('returns the stored record on an idempotent replay', async () => {
    const m = mk();
    m.evidenceFind.mockResolvedValueOnce({ ...rec });
    await expect(call(m)).resolves.toEqual(rec);
    expect(m.create).not.toHaveBeenCalled();
  });

  it('rejects a version that skips the next number and reports the current one', async () => {
    const m = mk();
    m.evidenceFind
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 3 });
    await expect(call(m, { version: 9 })).rejects.toMatchObject({
      response: expect.anything(),
    });
    m.evidenceFind.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    await expect(call(m, { version: 2 })).rejects.toBeInstanceOf(
      DomainException,
    );
  });

  it('creates version 1 for a site subject and audits inside the transaction', async () => {
    const m = mk();
    m.evidenceFind.mockResolvedValue(null);
    await expect(call(m)).resolves.toEqual(rec);
    expect(m.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 'tenant-1',
      version: 1,
      owner_user_id: null,
      owner_role: 'site',
      recorded_by: 'actor-1',
    });
    expect(m.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'placement_evidence',
        resourceId: 'rec-1',
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('validates a plan subject and 404s a missing plan', async () => {
    const m = mk();
    m.evidenceFind.mockResolvedValue(null);
    await expect(
      call(m, {
        subject_kind: 'plan',
        subject_id: 'plan-1',
        owner_user_id: 'u-1',
        owner_role: undefined,
      }),
    ).resolves.toEqual(rec);
    expect(m.create.mock.calls[0][0].data.owner_user_id).toBe('u-1');
    expect(m.create.mock.calls[0][0].data.owner_role).toBeNull();
    const missing = mk({
      industry_attachments: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      call(missing, { subject_kind: 'plan' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps a transaction failure to a concurrency conflict', async () => {
    const m = mk({
      $transaction: jest.fn().mockRejectedValue(new Error('unique violation')),
    });
    m.evidenceFind.mockResolvedValue(null);
    await expect(call(m)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('publishPlacementRequirement', () => {
  const input = {
    program_id: 'prog-1',
    requirement_version: 1,
    placement_required: true,
  };
  const mk = () => {
    const create = jest.fn().mockResolvedValue({ id: 'req-1' });
    const find = jest.fn();
    const logAwait = jest.fn().mockResolvedValue(undefined);
    const prisma = {
      programs: { findFirst: jest.fn().mockResolvedValue({ id: 'prog-1' }) },
      placement_requirements: { findFirst: find, create },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
        fn({ placement_requirements: { create } }),
      ),
    };
    return { prisma, create, find, audit: { logAwait } };
  };
  const run = (m: ReturnType<typeof mk>, i = input) =>
    publishPlacementRequirement(m.prisma as never, m.audit as never, {
      tenantId: 'tenant-1',
      actorId: 'actor-1',
      input: i as never,
    });

  it('404s an unknown programme', async () => {
    const m = mk();
    m.prisma.programs.findFirst.mockResolvedValue(null);
    await expect(run(m)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('replays an identical version and conflicts on a differing value', async () => {
    const m = mk();
    m.find.mockResolvedValueOnce({ placement_required: true });
    await expect(run(m)).resolves.toEqual({ placement_required: true });
    m.find.mockResolvedValueOnce({ placement_required: false });
    await expect(run(m)).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a non-sequential version', async () => {
    const m = mk();
    m.find
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ requirement_version: 2 });
    await expect(run(m)).rejects.toBeInstanceOf(DomainException);
  });

  it('creates and audits the next version', async () => {
    const m = mk();
    m.find.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    await expect(run(m)).resolves.toEqual({ id: 'req-1' });
    expect(m.create.mock.calls[0][0].data).toMatchObject({
      requirement_version: 1,
      created_by: 'actor-1',
    });
    expect(m.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'placement_requirement',
        resourceId: 'req-1',
      }),
      expect.anything(),
    );
  });
});
