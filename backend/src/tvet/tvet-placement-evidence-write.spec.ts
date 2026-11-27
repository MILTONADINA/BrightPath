import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TvetPlacementEvidenceService } from './tvet-placement-evidence.service';

const TENANT = 'tenant-a';
const ACTOR = 'coordinator-1';
const SITE = '11111111-1111-4111-8111-111111111111';
const PLAN = '22222222-2222-4222-8222-222222222222';
const PROGRAM = '33333333-3333-4333-8333-333333333333';
const OWNER = '44444444-4444-4444-8444-444444444444';

const evidenceInput = (overrides: Record<string, unknown> = {}) => ({
  subject_kind: 'site',
  subject_id: SITE,
  evidence_class: 'insurance',
  version: 1,
  owner_user_id: OWNER,
  valid_from: '2026-01-01T00:00:00.000Z',
  valid_until: '2099-01-01T00:00:00.000Z',
  digest: 'sha256-insurance-v1',
  ...overrides,
});

describe('FR-001/FR-002 placement evidence and requirement writes', () => {
  let service: TvetPlacementEvidenceService;
  let audit: { logAwait: jest.Mock };
  let prisma: Record<string, unknown> & {
    industry_partners: { findFirst: jest.Mock };
    industry_attachments: { findFirst: jest.Mock };
    placement_evidence_records: {
      findFirst: jest.Mock;
      create: jest.Mock;
    };
    programs: { findFirst: jest.Mock };
    placement_requirements: { findFirst: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    prisma = {
      industry_partners: {
        findFirst: jest.fn().mockResolvedValue({ id: SITE }),
      },
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue({ id: PLAN }),
      },
      placement_evidence_records: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      programs: { findFirst: jest.fn().mockResolvedValue({ id: PROGRAM }) },
      placement_requirements: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetPlacementEvidenceService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();
    service = module.get(TvetPlacementEvidenceService);
  });

  it('FR-002 records the next evidence version in one transaction with its audit row', async () => {
    prisma.placement_evidence_records.create.mockResolvedValue({ id: 'ev-1' });

    await service.recordEvidence(TENANT, ACTOR, evidenceInput() as never);

    expect(prisma.placement_evidence_records.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        subject_kind: 'site',
        subject_id: SITE,
        evidence_class: 'insurance',
        version: 1,
        owner_user_id: OWNER,
        digest: 'sha256-insurance-v1',
        recorded_by: ACTOR,
      }),
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, userId: ACTOR }),
      expect.objectContaining({ tx: prisma }),
    );
  });

  it('FR-002 replays the stored record when the same version and digest is retried', async () => {
    prisma.placement_evidence_records.findFirst.mockResolvedValue({
      id: 'ev-1',
      digest: 'sha256-insurance-v1',
    });

    const res = await service.recordEvidence(
      TENANT,
      ACTOR,
      evidenceInput() as never,
    );

    expect(res).toEqual({ id: 'ev-1', digest: 'sha256-insurance-v1' });
    expect(prisma.placement_evidence_records.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-002 refuses a reused version with a different digest as a conflict', async () => {
    prisma.placement_evidence_records.findFirst.mockResolvedValue({
      id: 'ev-1',
      digest: 'sha256-other',
    });

    await expect(
      service.recordEvidence(TENANT, ACTOR, evidenceInput() as never),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.placement_evidence_records.create).not.toHaveBeenCalled();
  });

  it('FR-002 refuses a version that does not follow the current one with WORKFLOW.VERSION.STALE', async () => {
    prisma.placement_evidence_records.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 2 });

    await expect(
      service.recordEvidence(
        TENANT,
        ACTOR,
        evidenceInput({ version: 2 }) as never,
      ),
    ).rejects.toMatchObject({
      code: 'WORKFLOW.VERSION.STALE',
      response: { details: { currentVersion: 2 } },
    });
    expect(prisma.placement_evidence_records.create).not.toHaveBeenCalled();
  });

  it('FR-002 refuses evidence without a named owner and writes nothing', async () => {
    await expect(
      service.recordEvidence(
        TENANT,
        ACTOR,
        evidenceInput({ owner_user_id: undefined }) as never,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    expect(prisma.placement_evidence_records.create).not.toHaveBeenCalled();
  });

  it('FR-002 refuses a validity window that ends before it starts', async () => {
    await expect(
      service.recordEvidence(
        TENANT,
        ACTOR,
        evidenceInput({ valid_until: '2025-01-01T00:00:00.000Z' }) as never,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
  });

  it('FR-002 refuses evidence for a site outside the caller tenant with a uniform 404', async () => {
    prisma.industry_partners.findFirst.mockResolvedValue(null);

    await expect(
      service.recordEvidence(TENANT, ACTOR, evidenceInput() as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.industry_partners.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: SITE, tenant_id: TENANT }),
      }),
    );
  });

  it('FR-001 publishes the first requirement version for a programme with an audit row', async () => {
    prisma.placement_requirements.create.mockResolvedValue({ id: 'req-1' });
    prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(prisma),
    );

    await service.publishRequirement(TENANT, ACTOR, {
      program_id: PROGRAM,
      requirement_version: 1,
      placement_required: true,
    });

    expect(prisma.placement_requirements.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        program_id: PROGRAM,
        requirement_version: 1,
        placement_required: true,
      }),
    });
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('FR-001 refuses to publish a requirement for a programme outside the tenant', async () => {
    prisma.programs.findFirst.mockResolvedValue(null);

    await expect(
      service.publishRequirement(TENANT, ACTOR, {
        program_id: PROGRAM,
        requirement_version: 1,
        placement_required: true,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.placement_requirements.create).not.toHaveBeenCalled();
  });
});
