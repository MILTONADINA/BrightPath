import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AcademicCalendarVersionController } from './academic-calendar-version.controller';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import { ListCalendarVersionsQueryDto } from './dto/calendar-version.dto';
import { versionIntentDigest } from './academic-version-intent.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { createAcademicVersionDb } from './academic-versions.spec-helper';

const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;
const draftBody = {
  intent_id: '11111111-1111-4111-8111-111111111111',
  organization_id: 'org-1',
  academic_year_id: 'year-1',
  terms: [
    {
      term_no: 1,
      label: 'Term 1',
      starts_on: '2026-01-12',
      ends_on: '2026-04-03',
    },
    {
      term_no: 2,
      label: 'Term 2',
      starts_on: '2026-04-20',
      ends_on: '2026-08-07',
    },
  ],
};

/** Calls that invoke the publish function (the advisory lock also uses $executeRaw). */
function publishCallsOn(executeRaw: jest.Mock): unknown[] {
  return executeRaw.mock.calls.filter((call) =>
    String(call[0]?.strings?.join('') ?? '').includes(
      'academic_calendar_publish',
    ),
  );
}

const persistedVersion = {
  id: 'v-1',
  organization_id: 'org-1',
  academic_year_id: 'year-1',
  version_no: 3,
  status: 'draft',
  created_at: new Date('2026-11-10T00:00:00.000Z'),
  published_at: null,
};

describe('BP-ACADEMIC-CALENDAR-001', () => {
  let controller: AcademicCalendarVersionController;
  let db: ReturnType<typeof createAcademicVersionDb>['db'];
  let prisma: ReturnType<typeof createAcademicVersionDb>['prisma'];

  beforeEach(async () => {
    const fixture = createAcademicVersionDb();
    db = fixture.db;
    prisma = fixture.prisma;
    db.academic_years.findFirst.mockResolvedValue({ id: 'year-1' });
    db.academic_calendar_versions.aggregate.mockResolvedValue({
      _max: { version_no: 2 },
    });
    db.academic_calendar_versions.create.mockResolvedValue({ id: 'v-1' });
    db.academic_calendar_versions.findFirst.mockResolvedValue(persistedVersion);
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

  const publishCalls = () => publishCallsOn(db.$executeRaw);

  it('scopes every version read and write to the tenant and the school', async () => {
    await controller.createDraft(draftBody, req);
    expect(
      db.academic_calendar_versions.aggregate.mock.calls[0][0].where,
    ).toEqual(
      expect.objectContaining({ tenant_id: 't-1', organization_id: 'org-1' }),
    );
    expect(
      db.academic_version_intents.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't-1',
      organization_id: 'org-1',
      intent_id: draftBody.intent_id,
    });
    expect(
      db.academic_calendar_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'v-1',
      tenant_id: 't-1',
      organization_id: 'org-1',
    });
  });

  it('refuses a school the caller holds no role row for and writes nothing', async () => {
    db.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-2' },
    ]);
    await expect(controller.createDraft(draftBody, req)).rejects.toThrow(
      ForbiddenException,
    );
    expect(db.academic_calendar_versions.create).not.toHaveBeenCalled();
  });

  it('creates the next draft version number and never publishes on create', async () => {
    await controller.createDraft(draftBody, req);
    const created = db.academic_calendar_versions.create.mock.calls[0][0].data;
    expect(created).toEqual(
      expect.objectContaining({
        tenant_id: 't-1',
        organization_id: 'org-1',
        version_no: 3,
        status: 'draft',
      }),
    );
    expect(db.academic_calendar_terms.create).toHaveBeenCalledTimes(2);
    expect(publishCalls()).toHaveLength(0);
  });

  it('replays the same intent with the same payload without a second version', async () => {
    db.academic_version_intents.findFirst.mockResolvedValue({
      operation: 'CALENDAR_DRAFT_CREATE',
      request_digest: versionIntentDigest('CALENDAR_DRAFT_CREATE', 'org-1', {
        academic_year_id: 'year-1',
        terms: draftBody.terms,
      }),
      result_id: 'v-1',
    });
    const result = await controller.createDraft(draftBody, req);
    expect(db.academic_calendar_versions.create).not.toHaveBeenCalled();
    expect(db.academic_calendar_terms.create).not.toHaveBeenCalled();
    expect(result.id).toBe('v-1');
  });

  it('refuses an intent reused with a different payload', async () => {
    db.academic_version_intents.findFirst.mockResolvedValue({
      operation: 'CALENDAR_DRAFT_CREATE',
      request_digest: 'a'.repeat(64),
      result_id: 'v-1',
    });
    await expect(controller.createDraft(draftBody, req)).rejects.toThrow(
      ConflictException,
    );
    expect(db.academic_calendar_versions.create).not.toHaveBeenCalled();
  });

  it('refuses a term whose end precedes its start', async () => {
    const bad = {
      ...draftBody,
      terms: [
        {
          term_no: 1,
          label: 'Term 1',
          starts_on: '2026-04-03',
          ends_on: '2026-01-12',
        },
      ],
    };
    await expect(controller.createDraft(bad, req)).rejects.toThrow(
      BadRequestException,
    );
    expect(db.academic_calendar_versions.create).not.toHaveBeenCalled();
  });

  it('refuses a calendar term with an impossible local date', async () => {
    const bad = {
      ...draftBody,
      terms: [
        {
          term_no: 1,
          label: 'Term 1',
          starts_on: '2026-02-30',
          ends_on: '2026-03-01',
        },
      ],
    };
    await expect(controller.createDraft(bad, req)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('publish reads a version in another school as not found', async () => {
    db.academic_calendar_versions.findFirst.mockResolvedValue(null);
    await expect(
      controller.publish(
        'v-9',
        { intent_id: draftBody.intent_id, organization_id: 'org-1' },
        req,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(
      db.academic_calendar_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'v-9',
      tenant_id: 't-1',
      organization_id: 'org-1',
    });
    expect(publishCalls()).toHaveLength(0);
  });

  it('refuses to publish a draft with no terms and records no intent', async () => {
    db.academic_calendar_versions.findFirst.mockResolvedValueOnce({
      academic_year_id: 'year-1',
    });
    db.$executeRaw.mockRejectedValueOnce(
      new Error('ERROR: academic.calendar_no_terms'),
    );
    await expect(
      controller.publish(
        'v-1',
        { intent_id: draftBody.intent_id, organization_id: 'org-1' },
        req,
      ),
    ).rejects.toThrow(ConflictException);
    expect(db.academic_version_intents.create).not.toHaveBeenCalled();
  });

  it('a publish replay with the same intent does not publish twice', async () => {
    db.academic_calendar_versions.findFirst.mockResolvedValueOnce({
      academic_year_id: 'year-1',
    });
    db.academic_version_intents.findFirst.mockResolvedValue({
      operation: 'CALENDAR_PUBLISH',
      request_digest: versionIntentDigest('CALENDAR_PUBLISH', 'org-1', {
        version_id: 'v-1',
      }),
      result_id: 'v-1',
    });
    await controller.publish(
      'v-1',
      { intent_id: draftBody.intent_id, organization_id: 'org-1' },
      req,
    );
    expect(publishCalls()).toHaveLength(0);
  });

  it('caps the calendar list at 100 per page', async () => {
    db.academic_calendar_versions.findMany.mockResolvedValue([]);
    db.academic_calendar_versions.count.mockResolvedValue(0);
    await controller.list(
      {
        organization_id: 'org-1',
        academic_year_id: 'year-1',
        page: 1,
        limit: 100,
      },
      req,
    );
    expect(db.academic_calendar_versions.findMany.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        where: {
          tenant_id: 't-1',
          organization_id: 'org-1',
          academic_year_id: 'year-1',
        },
        take: 100,
        skip: 0,
      }),
    );
    const over = plainToInstance(ListCalendarVersionsQueryDto, {
      organization_id: 'org-1',
      academic_year_id: 'year-1',
      limit: 101,
    });
    expect(validateSync(over).map((e) => e.property)).toContain('limit');
  });
});
