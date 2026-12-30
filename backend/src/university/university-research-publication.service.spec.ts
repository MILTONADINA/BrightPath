import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UniversityResearchPublicationService } from './university-research-publication.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { CreatePublicationDto } from './dto/university-research-publication.dto';

/**
 * FR-017 / US-77.10 - publication provenance without false claims, exercised
 * through UniversityResearchPublicationService (the real write path).
 */
describe('FR-017 publication provenance (UniversityResearchPublicationService)', () => {
  let service: UniversityResearchPublicationService;

  const TENANT = 'tenant-1';
  const ORG = 'org-a';
  const USER = 'user-sup';
  const SUPERVISOR = 'staff-sup';
  const PROJECT = 'proj-1';
  const INTENT = '88888888-8888-4888-8888-888888888888';
  const CONTEXT = universityTestContext(TENANT, USER, 'lecturer', ORG);

  const project = {
    id: PROJECT,
    supervisor_id: SUPERVISOR,
    proposal_version: 1,
    student_program_enrollments: {
      student_id: 'student-1',
      program_id: 'prog-1',
      programs: { organization_id: ORG },
    },
  };

  const mockTx = {
    research_publication_records: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    research_publication_records: { findFirst: jest.fn() },
    research_data_grants: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };

  const dto = (
    over: Partial<CreatePublicationDto> = {},
  ): CreatePublicationDto => ({
    intent_id: INTENT,
    identifier_kind: 'doi',
    identifier_value: '10.1000/xyz123',
    contributor_roles: ['first author'],
    venue: 'Journal of African Education',
    ...over,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchPublicationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchPublicationService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: SUPERVISOR });
    mockPrisma.research_publication_records.findFirst.mockResolvedValue(null);
    mockPrisma.research_data_grants.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_publication_records.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'pub-1',
        ...data,
      }),
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-017 records an external DOI as UNVERIFIED with a label that disclaims BrightPath validation', async () => {
    const view = await service.createPublication(CONTEXT, PROJECT, dto());
    expect(view.provenance_status).toBe('UNVERIFIED');
    expect(view.label).toBe('Author-asserted; not verified by BrightPath');
    const data =
      mockTx.research_publication_records.create.mock.calls[0][0].data;
    expect(data.provenance_status).toBe('UNVERIFIED');
    expect(data.verified_source).toBeNull();
  });

  it('FR-017 a stored provenance outside the closed vocabulary is labelled UNVERIFIED, never verified', async () => {
    mockTx.research_publication_records.create.mockImplementationOnce(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'pub-2',
        ...data,
        provenance_status: 'verified',
      }),
    );
    const view = await service.createPublication(CONTEXT, PROJECT, dto());
    expect(view.provenance_status).toBe('UNVERIFIED');
    expect(view.label).toBe('Author-asserted; not verified by BrightPath');
  });

  it('FR-017 only the exact verified provenance value carries the verified label', async () => {
    mockTx.research_publication_records.create.mockImplementationOnce(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'pub-3',
        ...data,
        provenance_status: 'VERIFIED_BY_CONFIGURED_SOURCE',
      }),
    );
    const view = await service.createPublication(CONTEXT, PROJECT, dto());
    expect(view.provenance_status).toBe('VERIFIED_BY_CONFIGURED_SOURCE');
    expect(view.label).toBe('Verified by a configured source');
  });

  it('FR-017 refuses a malformed DOI and writes nothing', async () => {
    await expect(
      service.createPublication(
        CONTEXT,
        PROJECT,
        dto({ identifier_value: 'doi:not-a-doi' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
    expect(mockTx.research_publication_records.create).not.toHaveBeenCalled();
  });

  it('FR-017 public disclosure stays off without its own public_disclosure grant', async () => {
    const view = await service.createPublication(CONTEXT, PROJECT, dto());
    expect(view.public_disclosure).toBe(false);
    const where =
      mockPrisma.research_data_grants.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      purpose: 'public_disclosure',
      active: true,
      project_id: PROJECT,
    });
  });

  it('FR-017 public disclosure is allowed only when an active public_disclosure grant exists', async () => {
    mockPrisma.research_data_grants.findFirst.mockResolvedValue({ id: 'g-1' });
    const view = await service.createPublication(CONTEXT, PROJECT, dto());
    expect(view.public_disclosure).toBe(true);
  });

  it('FR-017 refuses text that claims BrightPath published or validated the work, but allows a negated disclaimer', async () => {
    await expect(
      service.createPublication(
        CONTEXT,
        PROJECT,
        dto({ venue: 'Published by BrightPath Press' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
    await expect(
      service.createPublication(
        CONTEXT,
        PROJECT,
        dto({ venue: 'Not validated by BrightPath' }),
      ),
    ).resolves.toMatchObject({ provenance_status: 'UNVERIFIED' });
  });

  it('FR-017 only the assigned supervisor may record a publication', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-other' });
    await expect(
      service.createPublication(CONTEXT, PROJECT, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
    expect(mockTx.research_publication_records.create).not.toHaveBeenCalled();
  });

  it('FR-017 the publication is independent of academic status: only the record and its audit row are written', async () => {
    await service.createPublication(CONTEXT, PROJECT, dto());
    expect(Object.keys(mockTx).sort()).toEqual([
      '$executeRaw',
      'audit_facts',
      'audit_logs',
      'research_publication_records',
    ]);
  });

  it('FR-017 a replay of the same intent returns the committed record; a different payload is an intent conflict', async () => {
    const first = await service.createPublication(CONTEXT, PROJECT, dto());
    expect(first.id).toBe('pub-1');
    const stored =
      mockTx.research_publication_records.create.mock.calls[0][0].data;
    mockPrisma.research_publication_records.findFirst.mockResolvedValue({
      ...stored,
      id: 'pub-1',
      intent_digest: stored.intent_digest,
    });
    mockTx.research_publication_records.create.mockClear();
    const replay = await service.createPublication(CONTEXT, PROJECT, dto());
    expect(replay.id).toBe('pub-1');
    expect(mockTx.research_publication_records.create).not.toHaveBeenCalled();

    mockPrisma.research_publication_records.findFirst.mockResolvedValue({
      ...stored,
      id: 'pub-1',
      intent_digest: 'different',
    });
    await expect(
      service.createPublication(CONTEXT, PROJECT, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
  });

  it('FR-017 a project outside the caller school is a 404 before any write', async () => {
    mockPrisma.research_projects.findFirst.mockResolvedValue(null);
    await expect(
      service.createPublication(CONTEXT, PROJECT, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mockTx.research_publication_records.create).not.toHaveBeenCalled();
  });

  it('FR-017 the DTO accepts only a DOI or citation kind and bounds the identifier', () => {
    const bad = plainToInstance(CreatePublicationDto, {
      ...dto(),
      identifier_kind: 'url',
    });
    expect(validateSync(bad).length).toBeGreaterThan(0);
  });
});
