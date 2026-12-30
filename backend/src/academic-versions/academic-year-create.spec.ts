import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { validate } from 'class-validator';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  ADMIN,
  STAFF,
  TENANT_A,
  SCHOOL_A,
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { AcademicYearsService } from '../academic/academic-years.service';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import { academicIntentDigest } from './academic-version-common.helper';
import { AcademicYearCreateController } from './academic-year-create.controller';
import { AcademicSetupReadsService } from './academic-setup-reads.service';
import { AcademicYearCreateDto } from './dto/academic-year-create.dto';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  YEAR,
} from './academic-versions-fixture.spec-helper';

const dto: AcademicYearCreateDto = {
  intent_id: INTENT,
  name: '2027',
  start_date: '2027-01-01',
  end_date: '2027-12-31',
  is_current: true,
};
const view = {
  id: YEAR,
  name: dto.name,
  start_date: dto.start_date,
  end_date: dto.end_date,
  is_current: true,
};
function fixture() {
  let receipt: { effect_digest: string; response: Prisma.JsonValue } | null =
    null;
  const db = {
    assessments: {},
    profiles: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ tenant_id: TENANT, organization_id: SCHOOL }),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: SCHOOL }]),
    academic_years: {
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({
        ...view,
        start_date: new Date('2027-01-01'),
        end_date: new Date('2027-12-31'),
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    academic_effect_intents: {
      findUnique: jest.fn(async () => receipt),
      create: jest.fn(
        async ({
          data,
        }: {
          data: { effect_digest: string; response: Prisma.JsonValue };
        }) => {
          receipt = data;
        },
      ),
    },
    schools: { findFirst: jest.fn().mockResolvedValue({ level: 'secondary' }) },
    academic_calendar_versions: {
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'calendar-1' }),
    },
    academic_calendar_terms: {
      findMany: jest.fn().mockResolvedValue([]),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) =>
    fn(db),
  );
  const prisma = Object.assign(new PrismaService(), db);
  const service = new AcademicYearsService(prisma);
  return {
    db,
    prisma,
    service,
    create: (body = dto) =>
      service.createWithIntent(ACTOR, TENANT, SCHOOL_SCOPE, body),
  };
}

describe('INV-TENANCY-098 standalone academic year create', () => {
  it('admits the grant-only standalone administrator and refuses a principal without the grant', async () => {
    const db = grantStoreFake();
    const guard = new SchoolCapabilityGuard(
      new Reflector(),
      Object.assign(new PrismaService(), db),
    );
    const request: SchoolCapabilityRequest = {
      user: { sub: STAFF, tenant_id: TENANT_A },
    };
    const context = new ExecutionContextHost(
      [request],
      AcademicYearCreateController,
      AcademicYearCreateController.prototype.create,
    );
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    seedGrant(db, {
      principal_id: STAFF,
      role: 'school_administrator',
      granted_by: ADMIN,
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_A],
    });
  });

  it('creates a calendar draft for the newly created tenant year', async () => {
    const f = fixture();
    const year = await f.create();
    const draft = {
      intent_id: INTENT,
      academic_year_id: year.id,
      terms: [
        {
          term_no: 1,
          label: 'Term 1',
          starts_on: '2027-01-01',
          ends_on: '2027-04-01',
        },
      ],
    };
    f.db.academic_years.findFirst.mockResolvedValue({
      start_date: new Date(year.start_date),
      end_date: new Date(year.end_date),
    });
    f.db.academic_calendar_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'calendar-1',
        academic_year_id: year.id,
        version_no: 1,
        status: 'draft',
        published_at: null,
        intent_digest: academicIntentDigest(draft),
      });
    const result = await new AcademicCalendarVersionService(
      f.prisma,
    ).createDraft(ACTOR, TENANT, SCHOOL_SCOPE, draft);
    expect(result).toMatchObject({
      id: 'calendar-1',
      academic_year_id: year.id,
      status: 'draft',
    });
    expect(f.db.academic_calendar_versions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          academic_year_id: year.id,
        }),
      }),
    );
  });

  it('creates and replays the exact response without a second year or current reset', async () => {
    const f = fixture();
    await expect(f.create()).resolves.toEqual(view);
    await expect(f.create()).resolves.toEqual(view);
    expect(f.db.academic_years.create).toHaveBeenCalledTimes(1);
    expect(f.db.academic_years.updateMany).toHaveBeenCalledTimes(1);
    expect(f.db.academic_years.updateMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, is_current: true },
      data: { is_current: false },
    });
    expect(f.db.academic_effect_intents.findUnique).toHaveBeenCalledWith({
      where: {
        tenant_id_organization_id_operation_idempotency_key: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          operation: 'ACADEMIC_YEAR_CREATE',
          idempotency_key: INTENT,
        },
      },
      select: { effect_digest: true, response: true },
    });
    const [sql, tenant, school] = f.db.$queryRaw.mock.calls[0];
    expect(tenant).toBe(TENANT);
    expect(school).toBe(SCHOOL);
    expect(sql.join('')).toContain(
      "parent_organization_id IS NULL AND type = 'school'",
    );
    expect(sql.join('')).toContain('FOR UPDATE');
  });

  it('refuses changed content under the same intent', async () => {
    const f = fixture();
    await f.create();
    await expect(f.create({ ...dto, name: 'changed' })).rejects.toMatchObject({
      response: { code: 'ACADEMIC_VERSION_INTENT_REUSED' },
    });
    expect(f.db.academic_years.create).toHaveBeenCalledTimes(1);
  });

  it('returns a typed conflict for a duplicate name', async () => {
    const f = fixture();
    f.db.academic_years.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: '7',
      }),
    );
    await expect(f.create()).rejects.toMatchObject({
      response: { code: 'ACADEMIC_YEAR_NAME_CONFLICT' },
    });
    expect(f.db.academic_effect_intents.create).not.toHaveBeenCalled();
  });

  it('refuses a granted leaf inside a group before any tenant year write', async () => {
    const f = fixture();
    f.db.$queryRaw.mockResolvedValue([]);
    await expect(f.create()).rejects.toMatchObject({
      response: { code: 'ACADEMIC_YEAR_GROUP_TENANT_UNSUPPORTED' },
    });
    expect(f.db.academic_years.create).not.toHaveBeenCalled();
    expect(f.db.academic_effect_intents.findUnique).not.toHaveBeenCalled();
  });

  it('refuses an out-of-grant profile and a foreign tenant profile', async () => {
    const f = fixture();
    await expect(
      f.service.createWithIntent(
        ACTOR,
        TENANT,
        { tenantWide: false, organizationIds: [] },
        dto,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    f.db.profiles.findUnique.mockResolvedValue({
      tenant_id: 'other',
      organization_id: SCHOOL,
    });
    await expect(f.create()).rejects.toBeInstanceOf(ForbiddenException);
    expect(f.db.$transaction).not.toHaveBeenCalled();
  });

  it('defaults is_current to false and never resets the existing year', async () => {
    const f = fixture();
    const { is_current: _ignored, ...body } = dto;
    f.db.academic_years.create.mockResolvedValue({
      ...view,
      is_current: false,
      start_date: new Date(dto.start_date),
      end_date: new Date(dto.end_date),
    });
    await expect(f.create(body)).resolves.toEqual({
      ...view,
      is_current: false,
    });
    expect(f.db.academic_years.updateMany).not.toHaveBeenCalled();
    expect(f.db.academic_years.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      is_current: false,
    });
  });

  it('propagates storage failures without recording an intent', async () => {
    const f = fixture();
    f.db.academic_years.create.mockRejectedValue(new Error('storage failed'));
    await expect(f.create()).rejects.toThrow('storage failed');
    expect(f.db.academic_effect_intents.create).not.toHaveBeenCalled();
  });

  it.each([
    null,
    [],
    {},
    { ...view, id: 1 },
    { ...view, name: 1 },
    { ...view, start_date: 1 },
    { ...view, end_date: 1 },
    { ...view, is_current: 1 },
  ])('fails closed on a malformed stored projection %j', async (response) => {
    const f = fixture();
    await f.create();
    const stored = await f.db.academic_effect_intents.findUnique();
    if (!stored) throw new Error('Expected the committed intent receipt');
    f.db.academic_effect_intents.findUnique.mockResolvedValue({
      ...stored,
      response,
    });
    await expect(f.create()).rejects.toThrow(
      'Invalid academic year intent response',
    );
  });

  it('validates the date range before writes', async () => {
    const f = fixture();
    await expect(
      f.create({ ...dto, end_date: '2026-12-31' }),
    ).rejects.toThrow();
    expect(f.db.$transaction).not.toHaveBeenCalled();
  });

  it('the controller derives actor, tenant and capability scope from the request', async () => {
    const f = fixture();
    const controller = new AcademicYearCreateController(
      f.service,
      new AcademicSetupReadsService(f.prisma),
    );
    await expect(
      controller.create(
        {
          user: { sub: ACTOR, tenant_id: TENANT },
          organizationScope: SCHOOL_SCOPE,
        },
        dto,
      ),
    ).resolves.toEqual(view);
  });

  it('rejects invalid DTO fields and accepts valid school-local calendar days', async () => {
    await expect(
      validate(Object.assign(new AcademicYearCreateDto(), dto)),
    ).resolves.toEqual([]);
    const errors = await validate(
      Object.assign(new AcademicYearCreateDto(), {
        intent_id: 'bad',
        name: ' ',
        start_date: '2027-02-30',
        end_date: 'bad',
        is_current: 'true',
      }),
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'end_date',
      'intent_id',
      'is_current',
      'name',
      'start_date',
    ]);
    expect(new ConflictException().getStatus()).toBe(409);
  });
});
