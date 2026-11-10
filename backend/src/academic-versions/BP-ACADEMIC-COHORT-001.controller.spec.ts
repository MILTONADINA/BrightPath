import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AcademicCohortVersionController } from './academic-cohort-version.controller';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import {
  CohortVersionBodyDto,
  ListCohortHistoryQueryDto,
} from './dto/cohort-version.dto';
import { versionIntentDigest } from './academic-version-intent.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { createAcademicVersionDb } from './academic-versions.spec-helper';

const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;
const COHORT_KEY = '22222222-2222-4222-8222-222222222222';
const body: CohortVersionBodyDto = {
  intent_id: '33333333-3333-4333-8333-333333333333',
  organization_id: 'org-1',
  calendar_version_id: 'cal-1',
  name: 'Grade 7 North',
  level_code: 'G7',
  capacity: 40,
};

const persisted = {
  id: 'coh-1',
  cohort_key: COHORT_KEY,
  version_no: 2,
  calendar_version_id: 'cal-1',
  name: 'Grade 7 North',
  level_code: 'G7',
  capacity: 40,
  status: 'published',
  published_at: new Date('2026-11-10T00:00:00.000Z'),
};

describe('BP-ACADEMIC-COHORT-001', () => {
  let controller: AcademicCohortVersionController;
  let db: ReturnType<typeof createAcademicVersionDb>['db'];
  let prisma: ReturnType<typeof createAcademicVersionDb>['prisma'];

  beforeEach(async () => {
    const fixture = createAcademicVersionDb();
    db = fixture.db;
    prisma = fixture.prisma;
    db.academic_calendar_versions.findFirst.mockResolvedValue({
      status: 'published',
    });
    db.academic_cohort_versions.findFirst.mockResolvedValue(persisted);
    db.academic_cohort_versions.create.mockResolvedValue({ id: 'coh-1' });
    db.academic_cohort_versions.updateMany.mockResolvedValue({ count: 1 });
    db.academic_cohort_versions.aggregate.mockResolvedValue({
      _max: { version_no: 1 },
    });
    db.academic_version_intents.findFirst.mockResolvedValue(null);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AcademicCohortVersionController],
      providers: [
        AcademicCohortVersionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    controller = module.get(AcademicCohortVersionController);
  });

  afterEach(() => jest.clearAllMocks());

  it('scopes the period check, the intent and the cohort write to tenant and school', async () => {
    await controller.create(body, req);
    expect(
      db.academic_calendar_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'cal-1',
      tenant_id: 't-1',
      organization_id: 'org-1',
    });
    expect(
      db.academic_version_intents.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't-1',
      organization_id: 'org-1',
      intent_id: body.intent_id,
    });
    expect(db.academic_cohort_versions.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: 't-1',
        organization_id: 'org-1',
        status: 'published',
      }),
    );
  });

  it('refuses a period that belongs to another school', async () => {
    db.academic_calendar_versions.findFirst.mockResolvedValue(null);
    await expect(controller.create(body, req)).rejects.toThrow(
      NotFoundException,
    );
    expect(db.academic_cohort_versions.create).not.toHaveBeenCalled();
  });

  it('refuses a cohort in a draft period (not published)', async () => {
    db.academic_calendar_versions.findFirst.mockResolvedValue({
      status: 'draft',
    });
    await expect(controller.create(body, req)).rejects.toThrow(
      ConflictException,
    );
    expect(db.academic_cohort_versions.create).not.toHaveBeenCalled();
  });

  it('refuses a caller with no role row for the school', async () => {
    db.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
    ]);
    await expect(controller.create(body, req)).rejects.toThrow(
      ForbiddenException,
    );
    expect(db.academic_cohort_versions.create).not.toHaveBeenCalled();
  });

  it('replays the same intent without creating a second cohort', async () => {
    db.academic_version_intents.findFirst.mockResolvedValue({
      operation: 'COHORT_CREATE',
      request_digest: versionIntentDigest('COHORT_CREATE', 'org-1', {
        calendar_version_id: 'cal-1',
        name: 'Grade 7 North',
        level_code: 'G7',
        capacity: 40,
      }),
      result_id: 'coh-1',
    });
    const result = await controller.create(body, req);
    expect(db.academic_cohort_versions.create).not.toHaveBeenCalled();
    expect(result.id).toBe('coh-1');
  });

  it('refuses an intent reused with a different payload', async () => {
    db.academic_version_intents.findFirst.mockResolvedValue({
      operation: 'COHORT_CREATE',
      request_digest: 'b'.repeat(64),
      result_id: 'coh-1',
    });
    await expect(controller.create(body, req)).rejects.toThrow(
      ConflictException,
    );
    expect(db.academic_cohort_versions.create).not.toHaveBeenCalled();
  });

  it('supersedes the current version, keeps it, and creates the next version number', async () => {
    db.academic_cohort_versions.findFirst
      .mockResolvedValueOnce({ id: 'coh-0', version_no: 1 })
      .mockResolvedValue(persisted);
    await controller.supersede(COHORT_KEY, body, req);
    expect(db.academic_cohort_versions.updateMany.mock.calls[0][0]).toEqual({
      where: {
        id: 'coh-0',
        tenant_id: 't-1',
        organization_id: 'org-1',
        status: 'published',
      },
      data: { status: 'superseded' },
    });
    expect(db.academic_cohort_versions.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        cohort_key: COHORT_KEY,
        version_no: 2,
        status: 'published',
      }),
    );
  });

  it('refuses to supersede a cohort that has no current published version', async () => {
    db.academic_cohort_versions.findFirst.mockResolvedValueOnce(null);
    await expect(controller.supersede(COHORT_KEY, body, req)).rejects.toThrow(
      NotFoundException,
    );
    expect(db.academic_cohort_versions.create).not.toHaveBeenCalled();
  });

  it('a lost supersession race matches zero rows and creates no second current version', async () => {
    db.academic_cohort_versions.findFirst.mockResolvedValueOnce({
      id: 'coh-0',
      version_no: 1,
    });
    db.academic_cohort_versions.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(controller.supersede(COHORT_KEY, body, req)).rejects.toThrow(
      ConflictException,
    );
    expect(db.academic_cohort_versions.create).not.toHaveBeenCalled();
    expect(db.academic_version_intents.create).not.toHaveBeenCalled();
  });

  it('lists the cohort history scoped to tenant, school and cohort, capped at 100', async () => {
    db.academic_cohort_versions.findMany.mockResolvedValue([persisted]);
    db.academic_cohort_versions.count.mockResolvedValue(1);
    await controller.history(
      COHORT_KEY,
      { organization_id: 'org-1', page: 1, limit: 100 },
      req,
    );
    expect(db.academic_cohort_versions.findMany.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        where: {
          tenant_id: 't-1',
          organization_id: 'org-1',
          cohort_key: COHORT_KEY,
        },
        take: 100,
        skip: 0,
      }),
    );
    const over = plainToInstance(ListCohortHistoryQueryDto, {
      organization_id: 'org-1',
      limit: 101,
    });
    expect(validateSync(over).map((e) => e.property)).toContain('limit');
  });

  it('rejects a level code or capacity outside the allowed shape', () => {
    const bad = plainToInstance(CohortVersionBodyDto, {
      ...body,
      level_code: 'G 7!',
      capacity: 0,
    });
    const props = validateSync(bad).map((e) => e.property);
    expect(props).toEqual(expect.arrayContaining(['level_code', 'capacity']));
  });
});
