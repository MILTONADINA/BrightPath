import { createHash } from 'crypto';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TvetLogbookAttestController } from './tvet-logbook-attest.controller';
import { TvetLogbookAttestService } from './tvet-logbook-attest.service';

const TENANT = 'tenant-a';
const ENTRY = 'entry-1';
const LEARNER = 'learner-profile-1';
const STUDENT = 'stu-1';
const ORG = 'org-1';
const ATTEST_INPUT = {
  entry_version: 3,
  intent_id: 'intent-logbook-attest-01',
  signature: 'I confirm this entry is accurate',
};

/** Independent re-computation of the spec'd digest: SHA-256 over the canonical entry content. */
function expectedDigest(entry: typeof ENTRY_ROW): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        entry.entry_date.toISOString().slice(0, 10),
        entry.week_number,
        entry.hours_worked,
        entry.activities_description,
        entry.skills_learned,
        entry.supervisor_comments,
        entry.supervisor_signature_url,
      ]),
    )
    .digest('hex');
}

const ENTRY_ROW = {
  attachment_id: 'att-1',
  entry_version: 3,
  entry_date: new Date('2026-01-05T00:00:00.000Z'),
  week_number: 1,
  hours_worked: 6,
  activities_description: 'Repaired the fuel pump',
  skills_learned: 'Fuel system diagnostics',
  supervisor_comments: null,
  supervisor_signature_url: null,
  industry_attachments: {
    status: 'ongoing',
    students: { organization_id: ORG },
  },
};

function request(roles: string[]): Request {
  return {
    user: { tenant_id: TENANT, sub: LEARNER },
    authorizedRoles: roles,
    authorizedRoleRows: [],
  } as unknown as Request;
}

type AttestPrisma = {
  placement_log_attestations: { findFirst: jest.Mock; create: jest.Mock };
  attachment_logbooks: { findFirst: jest.Mock; count: jest.Mock };
  placement_log_disputes: { findMany: jest.Mock };
  industry_attachments: { findFirst: jest.Mock };
  students: { findFirst: jest.Mock };
  placement_starts: { findFirst: jest.Mock };
  placement_log_evidence: { count: jest.Mock };
  $transaction: jest.Mock;
};

describe('FR-007 learner attestation of an exact log entry version', () => {
  let controller: TvetLogbookAttestController;
  let audit: { logAwait: jest.Mock };
  let prisma: AttestPrisma;

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    prisma = {
      placement_log_attestations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      attachment_logbooks: {
        findFirst: jest.fn().mockResolvedValue(ENTRY_ROW),
        count: jest.fn().mockResolvedValue(0),
      },
      placement_log_disputes: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue({ student_id: STUDENT }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ id: STUDENT }),
      },
      // FR-007/FR-008 (feature-92): attestation needs the minimum evidence
      // recorded immutably at start; this plan's started minimum is zero.
      placement_starts: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'start-1', min_evidence_items: 0 }),
      },
      placement_log_evidence: { count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetLogbookAttestController],
      providers: [
        TvetLogbookAttestService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    controller = module.get(TvetLogbookAttestController);
  });

  it('FR-007 records the learner attestation of the exact version with its digest, authority and audit in one transaction', async () => {
    prisma.placement_log_attestations.create.mockResolvedValue({
      id: 'att-row-1',
    });

    const res = await controller.attestEntry(
      ENTRY,
      ATTEST_INPUT,
      request(['student']),
    );

    expect(res).toEqual({ id: 'att-row-1' });
    expect(prisma.placement_log_attestations.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        organization_id: ORG,
        logbook_id: ENTRY,
        entry_version: 3,
        content_digest: expectedDigest(ENTRY_ROW),
        signer_id: LEARNER,
        kind: 'learner',
        signer_authority_snapshot: {
          roles: ['student'],
          basis: 'learner_of_placement',
        },
        signature: ATTEST_INPUT.signature,
        intent_id: ATTEST_INPUT.intent_id,
      },
    });
    expect(prisma.placement_starts.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT }),
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, userId: LEARNER }),
      expect.objectContaining({ tx: prisma }),
    );
  });

  it('FR-007 refuses a stale entry version with PLACEMENT.ENTRY_VERSION.STALE and writes nothing', async () => {
    await expect(
      controller.attestEntry(
        ENTRY,
        { ...ATTEST_INPUT, entry_version: 2 },
        request(['student']),
      ),
    ).rejects.toMatchObject({
      code: 'PLACEMENT.ENTRY_VERSION.STALE',
      details: { currentVersion: 3 },
    });

    expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-007 refuses a staff caller attesting as the learner with 403 and writes nothing', async () => {
    await expect(
      controller.attestEntry(ENTRY, ATTEST_INPUT, request(['teacher'])),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
  });

  it('FR-007 refuses a learner who does not own the entry attachment and returns no stored attestation', async () => {
    prisma.students.findFirst.mockResolvedValue(null);
    prisma.placement_log_attestations.findFirst.mockResolvedValue({
      id: 'other-learner-attestation',
    });

    await expect(
      controller.attestEntry(ENTRY, ATTEST_INPUT, request(['student'])),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.placement_log_attestations.findFirst).not.toHaveBeenCalled();
    expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
  });

  it('FR-007 returns the stored attestation for a retried intent without a second write', async () => {
    const stored = {
      id: 'att-row-1',
      intent_id: ATTEST_INPUT.intent_id,
      signer_id: LEARNER,
      kind: 'learner',
      entry_version: 3,
    };
    prisma.placement_log_attestations.findFirst.mockResolvedValueOnce(stored);

    const res = await controller.attestEntry(
      ENTRY,
      ATTEST_INPUT,
      request(['student']),
    );

    expect(res).toEqual(stored);
    expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-007 refuses the same intent bound to another signer or version instead of replaying it', async () => {
    prisma.placement_log_attestations.findFirst.mockResolvedValueOnce({
      id: 'att-row-9',
      intent_id: ATTEST_INPUT.intent_id,
      signer_id: 'someone-else',
      kind: 'supervisor',
      entry_version: 3,
    });

    await expect(
      controller.attestEntry(ENTRY, ATTEST_INPUT, request(['student'])),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
  });

  it('FR-007 refuses an entry outside the tenant with 404', async () => {
    prisma.attachment_logbooks.findFirst.mockResolvedValue(null);

    await expect(
      controller.attestEntry(ENTRY, ATTEST_INPUT, request(['student'])),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.attachment_logbooks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: ENTRY, tenant_id: TENANT }),
      }),
    );
    expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
  });

  it('FR-007 digest binds the exact entry content: an edit changes the stored digest', async () => {
    prisma.placement_log_attestations.create.mockResolvedValue({ id: 'a' });
    await controller.attestEntry(ENTRY, ATTEST_INPUT, request(['student']));
    prisma.attachment_logbooks.findFirst.mockResolvedValue({
      ...ENTRY_ROW,
      supervisor_comments: 'Corrected hours',
    });
    await controller.attestEntry(
      ENTRY,
      { ...ATTEST_INPUT, intent_id: 'intent-logbook-attest-02' },
      request(['student']),
    );

    const digests = prisma.placement_log_attestations.create.mock.calls.map(
      (call: [{ data: { content_digest: string } }]) =>
        call[0].data.content_digest,
    );
    expect(digests[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(digests[0]).toEqual(expectedDigest(ENTRY_ROW));
    expect(digests[1]).not.toEqual(digests[0]);
  });
});
