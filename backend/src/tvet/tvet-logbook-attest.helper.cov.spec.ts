import { NotFoundException } from '@nestjs/common';
import { attestLogbookEntry } from './tvet-logbook-attest.helper';

describe('attestLogbookEntry', () => {
  it('404s when the entry is outside the caller scope', async () => {
    const prisma = {
      attachment_logbooks: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      attestLogbookEntry(prisma as never, {} as never, {
        entryId: 'entry-1',
        tenantId: 'tenant-1',
        ctx: {
          tenantId: 'tenant-1',
          userId: 'user-1',
          userRoles: ['student'],
        } as never,
        input: { intent_id: 'idem-test-1' } as never,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.attachment_logbooks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'entry-1',
          tenant_id: 'tenant-1',
        }),
      }),
    );
  });
});

describe('attest recordAttestation race tail', () => {
  const ctx = {
    tenantId: 'tenant-1',
    userId: 'user-1',
    userRoles: ['student'],
  };
  const entry = {
    attachment_id: 'att-1',
    entry_version: 2,
    entry_date: new Date('2026-03-02T00:00:00.000Z'),
    week_number: 1,
    hours_worked: 4,
    activities_description: 'welding practice',
    skills_learned: null,
    supervisor_comments: null,
    supervisor_signature_url: null,
    industry_attachments: {
      status: 'ongoing',
      students: { organization_id: 'org-1' },
    },
  };
  const mk = () => {
    const attest = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    };
    const prisma = {
      attachment_logbooks: { findFirst: jest.fn().mockResolvedValue(entry) },
      placement_log_attestations: attest,
      $transaction: jest.fn(),
    };
    return { prisma, attest };
  };
  const args = {
    entryId: 'entry-1',
    tenantId: 'tenant-1',
    ctx,
    input: { intent_id: 'idem-test-1', entry_version: 2, signature: 'sig' },
  };

  beforeEach(() => {
    jest.resetModules();
  });

  const load = async () => {
    jest.doMock('./tvet-logbook-hold.helper', () => ({
      assertEntryAttestable: jest.fn().mockResolvedValue(undefined),
    }));
    jest.doMock('./tvet-logbook-attest-evidence.helper', () => ({
      assertAttestationMinimumEvidence: jest.fn().mockResolvedValue(undefined),
    }));
    jest.doMock('./tvet-attachments.helpers', () => ({
      assertAttachmentOwnedBySelf: jest.fn().mockResolvedValue(undefined),
      isStudentOnlyCaller: jest.fn().mockReturnValue(true),
    }));
    return import('./tvet-logbook-attest.helper');
  };

  it('returns the attestation a concurrent writer committed first', async () => {
    const { attestLogbookEntry } = await load();
    const m = mk();
    const prior = { id: 'att-prior' };
    m.attest.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(prior);
    m.prisma.$transaction.mockRejectedValue(new Error('unique'));
    await expect(
      attestLogbookEntry(m.prisma as never, {} as never, args as never),
    ).resolves.toBe(prior);
  });

  it('rethrows the transaction error when no prior attestation exists', async () => {
    const { attestLogbookEntry } = await load();
    const m = mk();
    const boom = new Error('db down');
    m.prisma.$transaction.mockRejectedValue(boom);
    await expect(
      attestLogbookEntry(m.prisma as never, {} as never, args as never),
    ).rejects.toBe(boom);
  });

  it('writes a learner attestation with a digest and audit inside one transaction', async () => {
    const { attestLogbookEntry } = await load();
    const m = mk();
    const create = jest.fn().mockResolvedValue({ id: 'att-new' });
    const logAwait = jest.fn().mockResolvedValue(undefined);
    m.prisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) =>
        fn({ placement_log_attestations: { create } }),
    );
    await expect(
      attestLogbookEntry(
        m.prisma as never,
        { logAwait } as never,
        args as never,
      ),
    ).resolves.toEqual({ id: 'att-new' });
    const data = create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      kind: 'learner',
      entry_version: 2,
      signer_id: 'user-1',
      organization_id: 'org-1',
    });
    expect(data.content_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceId: 'att-new' }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });
});
