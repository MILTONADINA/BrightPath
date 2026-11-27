import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  DenyAllExamCapabilityGrants,
  ExamCapabilityGrants,
} from './university-exam-capability.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { UniversityExamReportsController } from './university-exam-reports.controller';
import { UniversityExamReportsService } from './university-exam-reports.service';
import { UniversityExamReportsSittingsService } from './university-exam-reports-sittings.service';
import { UniversityExamReportPolicyService } from './university-exam-report-policy.service';
import {
  ExamReportKindParamDto,
  ExamReportPageQueryDto,
} from './dto/university-exam-report.dto';
import { REPORT_KINDS } from './university-exam-report.helper';
import {
  universityTestContext,
  universityTestRequest,
} from './university-test-context.spec-helper';

describe('FR-020 report kinds wired to the single report route', () => {
  const TENANT = 'tenant-1';
  const context = universityTestContext(TENANT, 'user-1');
  let controller: UniversityExamReportsController;
  let service: UniversityExamReportsService;
  const registration = { report_kind: 'registration' };
  const venue = { report_kind: 'venue-utilisation' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UniversityExamReportsController],
      providers: [
        UniversityExamReportsService,
        UniversityExamReportsSittingsService,
        UniversityExamReportPolicyService,
        { provide: PrismaService, useValue: {} },
        {
          provide: ExamCapabilityGrants,
          useClass: DenyAllExamCapabilityGrants,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(UniversityExamReportsController);
    service = module.get(UniversityExamReportsService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('FR-020 the catalogue names exactly the four built reports', () => {
    expect([...REPORT_KINDS]).toEqual([
      'registration',
      'venue-utilisation',
      'sitting-attendance',
      'grading-version',
    ]);
  });

  it('FR-020 the route dispatches a registration request to the registration report only', async () => {
    const registrationSpy = jest
      .spyOn(service, 'registrationReport')
      .mockResolvedValue(registration as never);
    const venueSpy = jest
      .spyOn(service, 'venueUtilisationReport')
      .mockResolvedValue(venue as never);

    const params = plainToInstance(ExamReportKindParamDto, {
      kind: 'registration',
    });
    const query = plainToInstance(ExamReportPageQueryDto, {});
    const result = await controller.report(
      params,
      query,
      universityTestRequest(TENANT, 'user-1'),
    );

    expect(result).toBe(registration);
    expect(registrationSpy).toHaveBeenCalledTimes(1);
    expect(venueSpy).not.toHaveBeenCalled();
  });

  it('FR-020 the venue-utilisation kind carries the validated page size into the bounded read', async () => {
    const venueSpy = jest
      .spyOn(service, 'venueUtilisationReport')
      .mockResolvedValue(venue as never);
    const registrationSpy = jest.spyOn(service, 'registrationReport');

    const params = plainToInstance(ExamReportKindParamDto, {
      kind: 'venue-utilisation',
    });
    const query = plainToInstance(ExamReportPageQueryDto, { limit: '40' });
    const result = await controller.report(
      params,
      query,
      universityTestRequest(TENANT, 'user-1'),
    );

    expect(result).toBe(venue);
    expect(venueSpy).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT }),
      40,
    );
    expect(registrationSpy).not.toHaveBeenCalled();
  });

  it('FR-020 a kind outside the catalogue is refused by route validation before any read', async () => {
    const registrationSpy = jest.spyOn(service, 'registrationReport');
    const venueSpy = jest.spyOn(service, 'venueUtilisationReport');

    const errors = await validate(
      plainToInstance(ExamReportKindParamDto, { kind: 'attendance' }),
    );

    expect(errors.length).toBeGreaterThan(0);
    expect(registrationSpy).not.toHaveBeenCalled();
    expect(venueSpy).not.toHaveBeenCalled();
  });

  it('FR-020 the service itself refuses an unknown kind that reaches it', async () => {
    await expect(
      service.report(context, 'attendance' as never),
    ).rejects.toThrow(BadRequestException);
  });

  it('FR-020 a page size above 100 is refused by validation', async () => {
    const errors = await validate(
      plainToInstance(ExamReportPageQueryDto, { limit: '500' }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });
});
