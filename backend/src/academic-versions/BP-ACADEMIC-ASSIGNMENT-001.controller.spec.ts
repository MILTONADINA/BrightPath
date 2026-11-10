import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AcademicAssignmentVersionController } from './academic-assignment-version.controller';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import {
  AssignmentVersionBodyDto,
  ListAssignmentHistoryQueryDto,
} from './dto/assignment-version.dto';
import { versionIntentDigest } from './academic-version-intent.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { createAcademicVersionDb } from './academic-versions.spec-helper';

const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;
const ASSIGNMENT_KEY = '44444444-4444-4444-8444-444444444444';
const body: AssignmentVersionBodyDto = {
  intent_id: '55555555-5555-4555-8555-555555555555',
  organization_id: 'org-1',
  staff_id: 'staff-1',
  cohort_version_id: 'coh-1',
  subject_code: 'MTH',
  effective_from: '2026-01-12',
  effective_to: '2026-12-11',
};

const persisted = {
  id: 'asg-1',
  assignment_key: ASSIGNMENT_KEY,
  version_no: 2,
  staff_id: 'staff-1',
  cohort_version_id: 'coh-1',
  subject_code: 'MTH',
  effective_from: new Date('2026-01-12T00:00:00.000Z'),
  effective_to: new Date('2026-12-11T00:00:00.000Z'),
  status: 'published',
  published_at: new Date('2026-11-10T00:00:00.000Z'),
};

describe('BP-ACADEMIC-ASSIGNMENT-001', () => {
  let controller: AcademicAssignmentVersionController;
  let db: ReturnType<typeof createAcademicVersionDb>['db'];
  let prisma: ReturnType<typeof createAcademicVersionDb>['prisma'];

  beforeEach(async () => {
    const fixture = createAcademicVersionDb();
    db = fixture.db;
    prisma = fixture.prisma;
    db.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    db.academic_cohort_versions.findFirst.mockResolvedValue({
      status: 'published',
    });
    db.academic_assignment_versions.create.mockResolvedValue({ id: 'asg-1' });
    db.academic_assignment_versions.findFirst.mockResolvedValue(persisted);
    db.academic_assignment_versions.updateMany.mockResolvedValue({ count: 1 });
    db.academic_assignment_versions.aggregate.mockResolvedValue({
      _max: { version_no: 1 },
    });
    db.academic_version_intents.findFirst.mockResolvedValue(null);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AcademicAssignmentVersionController],
      providers: [
        AcademicAssignmentVersionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    controller = module.get(AcademicAssignmentVersionController);
  });

  afterEach(() => jest.clearAllMocks());

  it('scopes the staff, cohort, intent and assignment writes to tenant and school', async () => {
    await controller.create(body, req);
    expect(db.staff.findFirst.mock.calls[0][0].where).toEqual({
      id: 'staff-1',
      tenant_id: 't-1',
      organization_id: 'org-1',
      deleted_at: null,
    });
    expect(
      db.academic_cohort_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'coh-1',
      tenant_id: 't-1',
      organization_id: 'org-1',
    });
    expect(
      db.academic_assignment_versions.create.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        tenant_id: 't-1',
        organization_id: 'org-1',
        version_no: 1,
        status: 'published',
      }),
    );
  });

  it('refuses a staff member outside the school or soft-deleted, and writes nothing', async () => {
    db.staff.findFirst.mockResolvedValue(null);
    await expect(controller.create(body, req)).rejects.toThrow(
      NotFoundException,
    );
    expect(db.academic_assignment_versions.create).not.toHaveBeenCalled();
  });

  it('refuses an assignment to a superseded cohort version', async () => {
    db.academic_cohort_versions.findFirst.mockResolvedValue({
      status: 'superseded',
    });
    await expect(controller.create(body, req)).rejects.toThrow(
      ConflictException,
    );
    expect(db.academic_assignment_versions.create).not.toHaveBeenCalled();
  });

  it('refuses an overlapping assignment that the database rejects, with no intent recorded', async () => {
    db.academic_assignment_versions.create.mockRejectedValueOnce(
      new Error('ERROR: academic.assignment_overlap'),
    );
    await expect(controller.create(body, req)).rejects.toThrow(
      new ConflictException('academic.assignment_overlap'),
    );
    expect(db.academic_version_intents.create).not.toHaveBeenCalled();
  });

  it('refuses an end date before the start date', async () => {
    await expect(
      controller.create({ ...body, effective_to: '2025-12-31' }, req),
    ).rejects.toThrow(BadRequestException);
    expect(db.academic_assignment_versions.create).not.toHaveBeenCalled();
  });

  it('refuses an impossible local date', async () => {
    await expect(
      controller.create({ ...body, effective_from: '2026-02-31' }, req),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates an open-ended assignment when effective_to is absent', async () => {
    const { effective_to: _omit, ...open } = body;
    await controller.create(open, req);
    expect(
      db.academic_assignment_versions.create.mock.calls[0][0].data.effective_to,
    ).toBeNull();
  });

  it('replays the same intent without a second assignment', async () => {
    db.academic_version_intents.findFirst.mockResolvedValue({
      operation: 'ASSIGNMENT_CREATE',
      request_digest: versionIntentDigest('ASSIGNMENT_CREATE', 'org-1', {
        staff_id: 'staff-1',
        cohort_version_id: 'coh-1',
        subject_code: 'MTH',
        effective_from: '2026-01-12',
        effective_to: '2026-12-11',
      }),
      result_id: 'asg-1',
    });
    const result = await controller.create(body, req);
    expect(db.academic_assignment_versions.create).not.toHaveBeenCalled();
    expect(result.id).toBe('asg-1');
  });

  it('refuses an intent reused with a different payload', async () => {
    db.academic_version_intents.findFirst.mockResolvedValue({
      operation: 'ASSIGNMENT_CREATE',
      request_digest: 'c'.repeat(64),
      result_id: 'asg-1',
    });
    await expect(controller.create(body, req)).rejects.toThrow(
      ConflictException,
    );
    expect(db.academic_assignment_versions.create).not.toHaveBeenCalled();
  });

  it('supersedes the prior version without deleting it and keeps the assignment key', async () => {
    db.academic_assignment_versions.findFirst
      .mockResolvedValueOnce({ id: 'asg-0', version_no: 1 })
      .mockResolvedValue(persisted);
    await controller.supersede(ASSIGNMENT_KEY, body, req);
    expect(db.academic_assignment_versions.updateMany.mock.calls[0][0]).toEqual(
      {
        where: {
          id: 'asg-0',
          tenant_id: 't-1',
          organization_id: 'org-1',
          status: 'published',
        },
        data: { status: 'superseded' },
      },
    );
    expect(
      db.academic_assignment_versions.create.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        assignment_key: ASSIGNMENT_KEY,
        version_no: 2,
        status: 'published',
      }),
    );
  });

  it('a lost supersession race creates no second current version', async () => {
    db.academic_assignment_versions.findFirst.mockResolvedValueOnce({
      id: 'asg-0',
      version_no: 1,
    });
    db.academic_assignment_versions.updateMany.mockResolvedValueOnce({
      count: 0,
    });
    await expect(
      controller.supersede(ASSIGNMENT_KEY, body, req),
    ).rejects.toThrow(ConflictException);
    expect(db.academic_assignment_versions.create).not.toHaveBeenCalled();
  });

  it('lists the assignment history scoped to tenant, school and key, capped at 100', async () => {
    db.academic_assignment_versions.findMany.mockResolvedValue([persisted]);
    db.academic_assignment_versions.count.mockResolvedValue(1);
    await controller.history(
      ASSIGNMENT_KEY,
      { organization_id: 'org-1', page: 1, limit: 100 },
      req,
    );
    expect(db.academic_assignment_versions.findMany.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        where: {
          tenant_id: 't-1',
          organization_id: 'org-1',
          assignment_key: ASSIGNMENT_KEY,
        },
        take: 100,
        skip: 0,
      }),
    );
    const over = plainToInstance(ListAssignmentHistoryQueryDto, {
      organization_id: 'org-1',
      limit: 101,
    });
    expect(validateSync(over).map((e) => e.property)).toContain('limit');
  });

  it('rejects a malformed effective date at the DTO boundary', () => {
    const bad = plainToInstance(AssignmentVersionBodyDto, {
      ...body,
      effective_from: '12/01/2026',
    });
    expect(validateSync(bad).map((e) => e.property)).toContain(
      'effective_from',
    );
  });
});
