import { Test, TestingModule } from '@nestjs/testing';
import { UnprocessableEntityException } from '@nestjs/common';
import { AcademicCalendarVersionController } from './academic-calendar-version.controller';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { createAcademicVersionDb } from './academic-versions.spec-helper';

// Row FR-004 (BP-ACADEMIC-CALENDAR-001): example curricula and term shapes must
// not configure an unrelated tertiary or TVET institution. The calendar draft
// path admits only a primary/secondary school organization.
const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;
const draftBody = {
  intent_id: '22222222-2222-4222-8222-222222222222',
  organization_id: 'org-1',
  academic_year_id: 'year-1',
  terms: [
    {
      term_no: 1,
      label: 'Term 1',
      starts_on: '2026-01-12',
      ends_on: '2026-04-03',
    },
  ],
};

describe('FR-004 calendar draft institution guard', () => {
  let controller: AcademicCalendarVersionController;
  let db: ReturnType<typeof createAcademicVersionDb>['db'];
  let prisma: ReturnType<typeof createAcademicVersionDb>['prisma'];

  beforeEach(async () => {
    const fixture = createAcademicVersionDb();
    db = fixture.db;
    prisma = fixture.prisma;
    db.academic_years.findFirst.mockResolvedValue({ id: 'year-1' });
    db.academic_calendar_versions.aggregate.mockResolvedValue({
      _max: { version_no: 0 },
    });
    db.academic_calendar_versions.create.mockResolvedValue({ id: 'v-1' });
    db.academic_calendar_versions.findFirst.mockResolvedValue({
      id: 'v-1',
      organization_id: 'org-1',
      academic_year_id: 'year-1',
      version_no: 1,
      status: 'draft',
      created_at: new Date('2026-11-10T00:00:00.000Z'),
      published_at: null,
    });
    db.academic_calendar_terms.findMany.mockResolvedValue([]);
    db.academic_version_intents.findFirst.mockResolvedValue(null);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AcademicCalendarVersionController],
      providers: [
        AcademicCalendarVersionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    controller = module.get(AcademicCalendarVersionController);
  });

  afterEach(() => jest.clearAllMocks());

  it('drafts a calendar for a primary/secondary school organization', async () => {
    db.organizations.findFirst.mockResolvedValue({
      id: 'org-1',
      type: 'school',
    });
    await controller.createDraft(draftBody, req);
    expect(db.academic_calendar_versions.create).toHaveBeenCalledTimes(1);
    expect(db.academic_calendar_terms.create).toHaveBeenCalledTimes(1);
  });

  it.each(['university', 'college', 'polytechnic', 'tvet'])(
    'refuses a %s organization and writes no version or term',
    async (organizationType) => {
      db.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
        type: organizationType,
      });
      await expect(controller.createDraft(draftBody, req)).rejects.toThrow(
        UnprocessableEntityException,
      );
      await expect(controller.createDraft(draftBody, req)).rejects.toThrow(
        'academic.calendar_institution_unsupported',
      );
      expect(db.academic_calendar_versions.create).not.toHaveBeenCalled();
      expect(db.academic_calendar_terms.create).not.toHaveBeenCalled();
      expect(db.academic_version_intents.findFirst).not.toHaveBeenCalled();
    },
  );
});
