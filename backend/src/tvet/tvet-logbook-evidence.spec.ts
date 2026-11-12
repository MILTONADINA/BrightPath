import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { validate } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AttachLogbookEvidenceDto,
  CorrectLogbookEntryDto,
} from './dto/logbook-evidence.dto';
import { TvetLogbookEvidenceController } from './tvet-logbook-evidence.controller';
import { TvetLogbookEvidenceService } from './tvet-logbook-evidence.service';

const TENANT = 'tenant-a';
const ENTRY = 'entry-1';
const LEARNER = 'learner-profile-1';
const STUDENT = 'stu-1';
const ORG = 'org-1';
const EVIDENCE_INTENT = 'intent-logbook-evidence-01';
const CORRECT_INTENT = 'intent-logbook-correct-01';
const PHOTO_PATH = 'tenant-a/placement-logs/entry-1/photo-01.jpg';

const EVIDENCE_INPUT = {
  entry_version: 3,
  intent_id: EVIDENCE_INTENT,
  purpose: 'timestamped_photo',
  storage_path: PHOTO_PATH,
};
const CORRECT_INPUT = {
  entry_version: 3,
  intent_id: CORRECT_INTENT,
  entry_date: '2026-01-05',
  activities_description: 'Replaced the fuel filter, not the pump',
  skills_learned: 'Fuel system diagnostics',
  hours_worked: 5,
};

const ENTRY_ROW = {
  id: ENTRY,
  attachment_id: 'att-1',
  entry_version: 3,
  entry_date: new Date('2026-01-05T00:00:00.000Z'),
  week_number: 1,
  hours_worked: 6,
  activities_description: 'Repaired the fuel pump',
  skills_learned: 'Fuel system diagnostics',
  superseding_entries: [],
  industry_attachments: { students: { organization_id: ORG } },
};

function request(roles: string[]): Request {
  return {
    user: { tenant_id: TENANT, sub: LEARNER },
    authorizedRoles: roles,
    authorizedRoleRows: [],
  } as unknown as Request;
}

type EvidencePrisma = {
  attachment_logbooks: { findFirst: jest.Mock; create: jest.Mock };
  placement_log_evidence: { findFirst: jest.Mock; create: jest.Mock };
  placement_log_attestations: { findFirst: jest.Mock; create: jest.Mock };
  file_upload_intents: { findFirst: jest.Mock };
  industry_attachments: { findFirst: jest.Mock };
  students: { findFirst: jest.Mock };
  $transaction: jest.Mock;
};

describe('FR-008 quarantined evidence and superseding log entries', () => {
  let controller: TvetLogbookEvidenceController;
  let audit: { logAwait: jest.Mock };
  let prisma: EvidencePrisma;

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    prisma = {
      attachment_logbooks: {
        findFirst: jest.fn().mockResolvedValue(ENTRY_ROW),
        create: jest.fn(),
      },
      placement_log_evidence: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      placement_log_attestations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      file_upload_intents: {
        findFirst: jest.fn().mockResolvedValue({ id: 'intent-row-1' }),
      },
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue({ student_id: STUDENT }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ id: STUDENT }),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetLogbookEvidenceController],
      providers: [
        TvetLogbookEvidenceService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    controller = module.get(TvetLogbookEvidenceController);
  });

  it('FR-008 attaches a photo as a quarantined claim in one audited transaction and attests nothing', async () => {
    prisma.placement_log_evidence.create.mockResolvedValue({ id: 'ev-1' });

    const res = await controller.attachEvidence(
      ENTRY,
      EVIDENCE_INPUT,
      request(['student']),
    );

    expect(res).toEqual({ id: 'ev-1' });
    expect(prisma.placement_log_evidence.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        organization_id: ORG,
        logbook_id: ENTRY,
        entry_version: 3,
        purpose: 'timestamped_photo',
        storage_path: PHOTO_PATH,
        scan_state: 'quarantined',
        attached_by: LEARNER,
        intent_id: EVIDENCE_INTENT,
      },
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, userId: LEARNER }),
      expect.objectContaining({ tx: prisma }),
    );
    expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
  });

  it('FR-008 refuses a storage path not issued to this learner by an unexpired upload intent', async () => {
    prisma.file_upload_intents.findFirst.mockResolvedValue(null);

    await expect(
      controller.attachEvidence(ENTRY, EVIDENCE_INPUT, request(['student'])),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.file_upload_intents.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          path: PHOTO_PATH,
          requested_by: LEARNER,
        }),
      }),
    );
    expect(prisma.placement_log_evidence.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-008 refuses evidence against a stale entry version and writes nothing', async () => {
    await expect(
      controller.attachEvidence(
        ENTRY,
        { ...EVIDENCE_INPUT, entry_version: 2 },
        request(['student']),
      ),
    ).rejects.toMatchObject({
      code: 'PLACEMENT.ENTRY_VERSION.STALE',
      details: { currentVersion: 3 },
    });

    expect(prisma.placement_log_evidence.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-008 refuses evidence on a superseded entry with PLACEMENT.ENTRY.SUPERSEDED', async () => {
    prisma.attachment_logbooks.findFirst.mockResolvedValue({
      ...ENTRY_ROW,
      superseding_entries: [{ id: 'entry-2' }],
    });

    await expect(
      controller.attachEvidence(ENTRY, EVIDENCE_INPUT, request(['student'])),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ENTRY.SUPERSEDED' });

    expect(prisma.placement_log_evidence.create).not.toHaveBeenCalled();
  });

  it('FR-008 returns the stored evidence item for a retried intent without a second write', async () => {
    prisma.placement_log_evidence.findFirst.mockResolvedValueOnce({
      id: 'ev-1',
      intent_id: EVIDENCE_INTENT,
    });

    const res = await controller.attachEvidence(
      ENTRY,
      EVIDENCE_INPUT,
      request(['student']),
    );

    expect(res).toEqual({ id: 'ev-1', intent_id: EVIDENCE_INTENT });
    expect(prisma.placement_log_evidence.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-008 refuses staff acting as the learner with 403 and writes nothing', async () => {
    await expect(
      controller.attachEvidence(ENTRY, EVIDENCE_INPUT, request(['teacher'])),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.placement_log_evidence.create).not.toHaveBeenCalled();
  });

  it('FR-008 rejects a purpose outside the approved purposes at the DTO boundary', async () => {
    const dto = Object.assign(new AttachLogbookEvidenceDto(), {
      ...EVIDENCE_INPUT,
      purpose: 'unbound',
    });

    const errors = await validate(dto);

    expect(errors.map((e) => e.property)).toContain('purpose');
  });

  it('FR-008 appends a superseding entry, never updates the prior entry, and keeps its attribution', async () => {
    prisma.attachment_logbooks.create.mockResolvedValue({
      id: 'entry-2',
      supersedes_id: ENTRY,
    });

    const res = await controller.correctEntry(
      ENTRY,
      CORRECT_INPUT,
      request(['student']),
    );

    expect(res).toEqual({ id: 'entry-2', supersedes_id: ENTRY });
    expect(prisma.attachment_logbooks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        attachment_id: 'att-1',
        supersedes_id: ENTRY,
        correction_intent_id: CORRECT_INTENT,
        activities_description: CORRECT_INPUT.activities_description,
      }),
    });
    expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, userId: LEARNER }),
      expect.objectContaining({ tx: prisma }),
    );
  });

  it('FR-008 refuses a correction against a stale entry version and writes nothing', async () => {
    await expect(
      controller.correctEntry(
        ENTRY,
        { ...CORRECT_INPUT, entry_version: 2 },
        request(['student']),
      ),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ENTRY_VERSION.STALE' });

    expect(prisma.attachment_logbooks.create).not.toHaveBeenCalled();
  });

  it('FR-008 refuses a second, different correction of an already-superseded entry', async () => {
    prisma.attachment_logbooks.findFirst
      .mockResolvedValueOnce({
        ...ENTRY_ROW,
        superseding_entries: [{ id: 'entry-2' }],
      })
      .mockResolvedValueOnce({
        id: 'entry-2',
        supersedes_id: ENTRY,
        correction_intent_id: 'intent-logbook-correct-00',
      });

    await expect(
      controller.correctEntry(ENTRY, CORRECT_INPUT, request(['student'])),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ENTRY.SUPERSEDED' });

    expect(prisma.attachment_logbooks.create).not.toHaveBeenCalled();
  });

  it('FR-008 returns the stored successor for a retried correction intent without a second write', async () => {
    prisma.attachment_logbooks.findFirst
      .mockResolvedValueOnce({
        ...ENTRY_ROW,
        superseding_entries: [{ id: 'entry-2' }],
      })
      .mockResolvedValueOnce({
        id: 'entry-2',
        supersedes_id: ENTRY,
        correction_intent_id: CORRECT_INTENT,
      });

    const res = await controller.correctEntry(
      ENTRY,
      CORRECT_INPUT,
      request(['student']),
    );

    expect(res).toEqual({
      id: 'entry-2',
      supersedes_id: ENTRY,
      correction_intent_id: CORRECT_INTENT,
    });
    expect(prisma.attachment_logbooks.create).not.toHaveBeenCalled();
  });

  it('FR-008 refuses staff correcting as the learner with 403', async () => {
    await expect(
      controller.correctEntry(ENTRY, CORRECT_INPUT, request(['teacher'])),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.attachment_logbooks.create).not.toHaveBeenCalled();
  });

  it('FR-008 correction DTO rejects a missing intent identity', async () => {
    const dto = Object.assign(new CorrectLogbookEntryDto(), {
      ...CORRECT_INPUT,
      intent_id: '',
    });

    const errors = await validate(dto);

    expect(errors.map((e) => e.property)).toContain('intent_id');
  });
});
