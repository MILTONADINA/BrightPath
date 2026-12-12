import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCaseFactDto } from '../dto/conduct-case-fact.dto';
import { intakeRequestDigest } from './conduct-intake.helper';
import {
  ConductCaseFactService,
  FACT_REUSED_MESSAGE,
} from './conduct-case-fact.service';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const ACTOR = '11111111-1111-4111-8111-111111111111';
const INCIDENT = '66666666-6666-4666-8666-666666666666';
const STUDENT = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const INTENT = '77777777-7777-4777-8777-777777777777';

const dto = (overrides: Partial<Record<string, unknown>> = {}) =>
  Object.assign(new CreateCaseFactDto(), {
    intent_id: INTENT,
    fact_kind: 'protective_measure',
    reason_code: 'safety_interim',
    ...overrides,
  });

const digestFor = (d: CreateCaseFactDto) =>
  intakeRequestDigest({ ...d, incident_id: INCIDENT, actor_id: ACTOR });

describe('FR-003 versioned case facts wired through the service and route', () => {
  let service: ConductCaseFactService;

  const tx = {
    conduct_case_facts: { findFirst: jest.fn(), create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    // CONDUCT-SCOPE: the caller manages/reads discipline at the case school.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'principal', organization_id: SCHOOL }]),
    },
    behavior_incidents: { findFirst: jest.fn(), update: jest.fn() },
    students: { findFirst: jest.fn() },
    conduct_case_facts: { findFirst: jest.fn(), findMany: jest.fn() },
    ...auditFactsFake(),
    audit_logs: tx.audit_logs,
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConductCaseFactService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ConductCaseFactService);

    prisma.behavior_incidents.findFirst.mockResolvedValue({
      student_id: STUDENT,
    });
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: SCHOOL },
    ]);
    prisma.conduct_case_facts.findFirst.mockResolvedValue(null);
    tx.conduct_case_facts.findFirst.mockResolvedValue(null);
    tx.conduct_case_facts.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'fact-1',
        ...data,
      }),
    );
    prisma.$transaction.mockImplementation((fn: (t: typeof tx) => unknown) =>
      fn(tx),
    );
  });

  it('FR-003: records version 1 of a kind and audits it in the same transaction', async () => {
    const result = await service.recordFact(TENANT, ACTOR, INCIDENT, dto());

    expect(result).toEqual({
      fact_id: 'fact-1',
      fact_kind: 'protective_measure',
      fact_version: 1,
      replayed: false,
    });
    expect(tx.conduct_case_facts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        incident_id: INCIDENT,
        fact_kind: 'protective_measure',
        fact_version: 1,
        authority_actor: ACTOR,
      }),
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        action: 'conduct.case_fact.recorded',
      }),
    });
  });

  it('FR-003: a new version of a kind continues that kind sequence only', async () => {
    tx.conduct_case_facts.findFirst.mockResolvedValueOnce({ fact_version: 2 });

    const result = await service.recordFact(
      TENANT,
      ACTOR,
      INCIDENT,
      dto({ fact_kind: 'protective_measure' }),
    );

    expect(result.fact_version).toBe(3);
    expect(tx.conduct_case_facts.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          incident_id: INCIDENT,
          fact_kind: 'protective_measure',
        },
      }),
    );
  });

  it('FR-003: a fact never writes the incident status or any other case record', async () => {
    await service.recordFact(
      TENANT,
      ACTOR,
      INCIDENT,
      dto({ fact_kind: 'finding' }),
    );

    expect(prisma.behavior_incidents.update).not.toHaveBeenCalled();
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('FR-003: an incident outside the caller tenant is refused without writing', async () => {
    prisma.behavior_incidents.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.recordFact(TENANT, ACTOR, INCIDENT, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.behavior_incidents.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: INCIDENT, tenant_id: TENANT }),
      }),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-003: a replayed intent with the same request returns the stored fact', async () => {
    prisma.conduct_case_facts.findFirst.mockResolvedValueOnce({
      id: 'fact-1',
      fact_kind: 'protective_measure',
      fact_version: 1,
      request_digest: digestFor(dto()),
    });

    const result = await service.recordFact(TENANT, ACTOR, INCIDENT, dto());

    expect(result.replayed).toBe(true);
    expect(result.fact_id).toBe('fact-1');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-003: a reused intent with a different request is a conflict', async () => {
    prisma.conduct_case_facts.findFirst.mockResolvedValueOnce({
      id: 'fact-1',
      fact_kind: 'protective_measure',
      fact_version: 1,
      request_digest: 'f'.repeat(64),
    });

    await expect(
      service.recordFact(TENANT, ACTOR, INCIDENT, dto()),
    ).rejects.toThrow(FACT_REUSED_MESSAGE);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-003: a concurrent replay that wins the unique intent key returns the winner', async () => {
    prisma.conduct_case_facts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'fact-winner',
        fact_kind: 'protective_measure',
        fact_version: 1,
        request_digest: digestFor(dto()),
      });
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    const result = await service.recordFact(TENANT, ACTOR, INCIDENT, dto());

    expect(result).toEqual(
      expect.objectContaining({ fact_id: 'fact-winner', replayed: true }),
    );
  });

  it('FR-003: a version race with no winner asks the caller to retry', async () => {
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      service.recordFact(TENANT, ACTOR, INCIDENT, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-003: listing is tenant-predicated and capped at 100 facts per page', async () => {
    prisma.conduct_case_facts.findMany.mockResolvedValueOnce([]);

    await service.listFacts(TENANT, ACTOR, INCIDENT, 'finding', 5000);

    expect(prisma.conduct_case_facts.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          incident_id: INCIDENT,
          fact_kind: 'finding',
        },
        take: 100,
        orderBy: { fact_version: 'desc' },
      }),
    );
  });

  it('FR-003: a status or version field in the request is refused by the DTO', () => {
    const errors = validateSync(
      plainToInstance(CreateCaseFactDto, {
        intent_id: INTENT,
        fact_kind: 'finding',
        reason_code: 'ok',
        status: 'finding',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.length).toBeGreaterThan(0);

    const unknownKind = validateSync(
      plainToInstance(CreateCaseFactDto, {
        intent_id: INTENT,
        fact_kind: 'case_status',
        reason_code: 'ok',
      }),
    );
    expect(unknownKind.map((e) => e.property)).toContain('fact_kind');
  });
  it('CONDUCT-SCOPE-case-fact-B: a school-B discipline manager cannot record a fact (404, no write)', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
    ]);
    await expect(
      service.recordFact(TENANT, ACTOR, INCIDENT, dto()),
    ).rejects.toThrow(NotFoundException);
    expect(tx.conduct_case_facts.create).not.toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-case-fact-ROLE: a teacher at the case school cannot record a fact', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
      { role: 'teacher', organization_id: SCHOOL },
    ]);
    await expect(
      service.recordFact(TENANT, ACTOR, INCIDENT, dto()),
    ).rejects.toThrow(NotFoundException);
    expect(tx.conduct_case_facts.create).not.toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-case-fact-A: a school-A discipline manager records a fact', async () => {
    await service.recordFact(TENANT, ACTOR, INCIDENT, dto());
    expect(tx.conduct_case_facts.create).toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-case-fact-list-B: a school-B reader cannot list facts (404, no read)', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'org-2' },
    ]);
    await expect(
      service.listFacts(TENANT, ACTOR, INCIDENT, 'finding', 10),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_case_facts.findMany).not.toHaveBeenCalled();
  });

  it('CONDUCT-SCOPE-case-fact-list-A: a discipline reader at the case school lists facts', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: SCHOOL },
    ]);
    prisma.conduct_case_facts.findMany.mockResolvedValueOnce([]);
    await service.listFacts(TENANT, ACTOR, INCIDENT, 'finding', 10);
    expect(prisma.conduct_case_facts.findMany).toHaveBeenCalled();
  });
});
