import { HttpException } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { OfflineBoundariesController } from './offline-boundaries.controller';
import {
  OfflineBoundariesHelper,
  OFFLINE_BOUNDARY_MAX_JOURNEYS,
  admittedBoundaryKeys,
  assertPreloadAdmitted,
  assertPwaInstallAdmitted,
} from './offline-boundaries.helper';
import { OfflineBoundariesSurfaceParamDto } from './dto/offline-boundaries.dto';
import {
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  OfflineBoundaryProfile,
} from '../common/graph-offline-boundaries-policy.helper';
import { PrismaService } from '../prisma/prisma.service';

const NOW = new Date('2026-11-10T12:00:00.000Z');

const row = (journey_id: string, catalogue_operation_id: string) => ({
  journey_id,
  catalogue_operation_id,
  custody_class: 'attendance',
  retention_rule: 'max_age_72h',
  purge_rule: 'sign_out_revocation',
});

function helperWith(rows: ReturnType<typeof row>[]) {
  const findMany = jest.fn().mockResolvedValue(rows);
  const prisma = {
    surface_offline_boundary: { findMany },
  } as unknown as PrismaService;
  return { helper: new OfflineBoundariesHelper(prisma), findMany };
}

function codeOf(fn: () => void): string | undefined {
  try {
    fn();
  } catch (error) {
    const body = (error as HttpException).getResponse() as { code?: string };
    expect((error as HttpException).getStatus()).toBe(404);
    return body.code;
  }
  return undefined;
}

const nativeAttendance: OfflineBoundaryProfile = {
  ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  profileId: 'TEST_NATIVE_ATTENDANCE',
  nativeOperations: [
    {
      catalogueOperationId: 'attendance.capture.commit',
      offline: true,
      effectfulProvider: false,
    },
  ],
};

describe('OfflineBoundariesController (feature 27)', () => {
  it('FR-011: POST /lms/pwa/install answers RELEASE.OPERATION.DISABLED while PWA mode is off', () => {
    expect(codeOf(() => assertPwaInstallAdmitted())).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
  });

  it('FR-010: GET /offline/preload is disabled when no PWA or native journey is admitted', () => {
    expect(codeOf(() => assertPreloadAdmitted())).toBe(
      'RELEASE.OPERATION.DISABLED',
    );
    expect(() => assertPreloadAdmitted(nativeAttendance)).not.toThrow();
  });

  it('US-27.3: the V1 manifest retains nothing on every surface and reads no projection', async () => {
    const { helper, findMany } = helperWith([
      row('attendance', 'attendance.capture.commit'),
    ]);
    const controller = new OfflineBoundariesController(helper);
    for (const surface of ['marketing', 'portal', 'pwa', 'native'] as const) {
      await expect(controller.manifest({ surface })).resolves.toMatchObject({
        profile_id: 'FIRST_SCHOOL_PORTAL_V1',
        surface,
        pwa_mode: 'off',
        retains_nothing: true,
        journeys: [],
      });
    }
    expect(findMany).not.toHaveBeenCalled();
  });

  it('FR-003: a projection row outside the compiled profile never widens admission', async () => {
    const { helper, findMany } = helperWith([
      row('attendance', 'attendance.capture.commit'),
      row('payments', 'payment.settlement.initiate'),
    ]);
    const manifest = await helper.manifest('native', NOW, nativeAttendance);
    expect(manifest.journeys.map((j) => j.catalogue_operation_id)).toEqual([
      'attendance.capture.commit',
    ]);
    expect(manifest.retains_nothing).toBe(false);
    const where = findMany.mock.calls[0][0];
    expect(where.take).toBe(OFFLINE_BOUNDARY_MAX_JOURNEYS);
    expect(where.where).toMatchObject({
      profile_id: 'TEST_NATIVE_ATTENDANCE',
      surface: 'native',
    });
  });

  it('FR-009: a PWA journey row is admitted only while PWA mode is on', () => {
    const journey = {
      journeyId: 'timetable-read',
      stores: ['timetable-read:projection'],
      projectionTypes: ['TimetableWeekProjection'],
      intentTypes: [],
      cacheResources: [],
      retentionRule: 'max_age_7d',
      purgeRule: 'sign_out',
    };
    const off = {
      ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
      pwaJourneys: [journey],
    };
    expect(admittedBoundaryKeys('pwa', off).size).toBe(0);
    expect(admittedBoundaryKeys('pwa', { ...off, pwaMode: 'on' }).size).toBe(1);
  });

  it('rejects an unknown surface at the DTO boundary', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    await expect(
      pipe.transform(
        { surface: 'desktop' },
        { type: 'param', metatype: OfflineBoundariesSurfaceParamDto },
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });
});
