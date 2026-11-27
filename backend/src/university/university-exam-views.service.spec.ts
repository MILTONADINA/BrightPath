import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityExamViewsService } from './university-exam-views.service';
import { RecordViewCachePolicyDto } from './dto/university-exam-view-cache.dto';
import { universityTestContext } from './university-test-context.spec-helper';

const INTENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const NOW = new Date('2026-11-10T12:00:00Z');

function policyBody(overrides: Record<string, unknown> = {}) {
  return plainToInstance(RecordViewCachePolicyDto, {
    view_key: 'exam_timetable',
    expected_version: 0,
    cache_enabled: true,
    max_stale_seconds: 900,
    max_exposure_seconds: 3600,
    intent_id: INTENT,
    ...overrides,
  });
}

describe('FR-021 cached exam views', () => {
  let views: UniversityExamViewsService;
  let prisma: any;
  let tx: any;
  const context = universityTestContext('t1', 'u1');

  beforeEach(async () => {
    tx = {
      university_exam_view_cache_policies: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
    };
    prisma = {
      university_exam_view_cache_policies: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamViewsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    views = module.get(UniversityExamViewsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-021 refuses a connected ceremony or unknown view as a cache key by validation', async () => {
    const dto = policyBody({ view_key: 'settlement' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('FR-021 records a view window as version 1 and refuses an exposure shorter than staleness', async () => {
    prisma.university_exam_view_cache_policies.findFirst.mockResolvedValue(
      null,
    );
    tx.university_exam_view_cache_policies.findFirst.mockResolvedValue(null);
    tx.university_exam_view_cache_policies.create.mockResolvedValue({
      policy_version: 1,
    });

    await views.recordPolicy(context, policyBody());
    expect(tx.university_exam_view_cache_policies.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        view_key: 'exam_timetable',
        policy_version: 1,
        cache_enabled: true,
        max_stale_seconds: 900,
        max_exposure_seconds: 3600,
        recorded_by: 'u1',
      }),
    });

    jest.clearAllMocks();
    prisma.university_exam_view_cache_policies.findFirst.mockResolvedValue(
      null,
    );
    await expect(
      views.recordPolicy(
        context,
        policyBody({
          intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          max_exposure_seconds: 600,
        }),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(
      tx.university_exam_view_cache_policies.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-021 refuses a stale expected_version for the view', async () => {
    prisma.university_exam_view_cache_policies.findFirst.mockResolvedValue(
      null,
    );
    tx.university_exam_view_cache_policies.findFirst.mockResolvedValue({
      policy_version: 3,
    });
    await expect(views.recordPolicy(context, policyBody())).rejects.toThrow(
      ConflictException,
    );
    expect(
      tx.university_exam_view_cache_policies.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-021 manifest without a policy is connected-only for every view and never cached by default', async () => {
    prisma.university_exam_view_cache_policies.findMany.mockResolvedValue([]);

    const manifest = await views.manifest(context, NOW);

    expect(manifest.principal_id).toBe('u1');
    expect(manifest.tenant_id).toBe('t1');
    expect(manifest.views).toEqual([
      expect.objectContaining({
        view_key: 'exam_periods',
        mode: 'connected_only',
        reason: 'NO_CACHE_POLICY',
        expires_at: null,
      }),
      expect.objectContaining({
        view_key: 'exam_timetable',
        mode: 'connected_only',
        reason: 'NO_CACHE_POLICY',
        expires_at: null,
      }),
    ]);
    expect(manifest.connected_only).toEqual(
      expect.arrayContaining([
        'registration_decisions',
        'publication',
        'authoritative_custody',
        'settlement',
      ]),
    );
  });

  it('FR-021 manifest caches an enabled view with its version and exposure expiry, bound to principal and tenant', async () => {
    prisma.university_exam_view_cache_policies.findMany.mockResolvedValue([
      {
        view_key: 'exam_timetable',
        policy_version: 2,
        cache_enabled: true,
        max_stale_seconds: 900,
        max_exposure_seconds: 3600,
      },
    ]);

    const manifest = await views.manifest(context, NOW);

    expect(
      prisma.university_exam_view_cache_policies.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          view_key: { in: ['exam_periods', 'exam_timetable'] },
        },
        distinct: ['view_key'],
      }),
    );
    expect(manifest.issued_at).toBe(NOW.toISOString());
    expect(manifest.views.find((v) => v.view_key === 'exam_timetable')).toEqual(
      {
        view_key: 'exam_timetable',
        mode: 'cached',
        reason: 'POLICY_ENABLED',
        policy_version: 2,
        max_stale_seconds: 900,
        expires_at: new Date(NOW.getTime() + 3600 * 1000).toISOString(),
      },
    );
    expect(
      manifest.views.find((v) => v.view_key === 'exam_periods'),
    ).toMatchObject({
      mode: 'connected_only',
      reason: 'NO_CACHE_POLICY',
    });
  });

  it('FR-021 manifest names the session events that purge cached views and the offline first-load path', async () => {
    prisma.university_exam_view_cache_policies.findMany.mockResolvedValue([
      {
        view_key: 'exam_timetable',
        policy_version: 1,
        cache_enabled: true,
        max_stale_seconds: 900,
        max_exposure_seconds: 3600,
      },
    ]);

    const manifest = await views.manifest(context, NOW);

    expect(manifest.purge_on).toEqual([
      'logout',
      'principal_switch',
      'revocation',
      'device_loss',
    ]);
    expect(manifest.uncached_first_load_offline).toBe('connected_path');
  });

  it('FR-021 a disabled view stays connected-only even with a window on record', async () => {
    prisma.university_exam_view_cache_policies.findMany.mockResolvedValue([
      {
        view_key: 'exam_periods',
        policy_version: 1,
        cache_enabled: false,
        max_stale_seconds: 900,
        max_exposure_seconds: 900,
      },
    ]);
    const manifest = await views.manifest(context, NOW);
    expect(
      manifest.views.find((v) => v.view_key === 'exam_periods'),
    ).toMatchObject({
      mode: 'connected_only',
      reason: 'CACHE_DISABLED',
      expires_at: null,
    });
  });

  it('FR-021 a school-scoped caller cannot obtain a tenant manifest', async () => {
    const schoolScoped = universityTestContext('t1', 'u1', 'dean', 'org-1');
    await expect(views.manifest(schoolScoped, NOW)).rejects.toThrow(
      ForbiddenException,
    );
    expect(
      prisma.university_exam_view_cache_policies.findMany,
    ).not.toHaveBeenCalled();
  });
});
