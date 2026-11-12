import {
  ExecutionContext,
  INestApplication,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  evaluateSupportClaim,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { OfflinePreloadService } from './offline-preload.service';
import {
  OfflineRecoveryAdmissionGuard,
  offlineRecoveryUnavailable,
} from './offline-recovery.helper';
import {
  OFFLINE_RECOVERY_ISSUANCE,
  OfflineRecoveryIssuancePolicy,
} from './offline-recovery-issuance.helper';
import { OfflinePreloadController } from './offline-preload.controller';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';

describe('OfflinePreloadController', () => {
  let service: { preload: jest.Mock };
  let controller: OfflinePreloadController;
  const bundle = {
    students: [],
    classes: [],
    subjects: [],
    attendance: [],
    messages: [],
  };
  const req = (sub: string) => ({ user: { sub } }) as never;

  beforeEach(() => {
    service = { preload: jest.fn().mockResolvedValue(bundle) };
    controller = new OfflinePreloadController(service as never);
  });

  it('FR-010: preload is disabled before any read while no offline journey is admitted', () => {
    let caught: unknown;
    try {
      void controller.preload(req('user-1'));
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({
      status: 404,
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    });
    expect(service.preload).not.toHaveBeenCalled();
  });

  describe('RBAC posture (guard metadata)', () => {
    const reflector = new Reflector();

    it('never applies @SkipRoles at the class or handler level', () => {
      expect(
        reflector.get(SKIP_ROLES_KEY, OfflinePreloadController),
      ).toBeUndefined();
      expect(
        reflector.get(
          SKIP_ROLES_KEY,
          OfflinePreloadController.prototype.preload,
        ),
      ).toBeUndefined();
    });

    it('gates preload behind staff roles only', () => {
      const roles = reflector.getAllAndOverride<string[]>(ROLES_KEY, [
        OfflinePreloadController.prototype.preload,
        OfflinePreloadController,
      ]);
      expect(roles).toEqual([
        UserRole.ADMIN,
        UserRole.SCHOOL_ADMIN,
        UserRole.PRINCIPAL,
        UserRole.DEPUTY_PRINCIPAL,
        UserRole.DIRECTOR_OF_STUDIES,
        UserRole.REGISTRAR,
        UserRole.HOD,
        UserRole.CLASS_TEACHER,
        UserRole.TEACHER,
      ]);
      expect(roles).not.toContain(UserRole.PARENT);
      expect(roles).not.toContain(UserRole.STUDENT);
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 28 D4 journey (features/anchors/BPA-OFFLINE-RECOVERY.json).
// Synthetic Kenyan primary-day cohort fixture admitting only offline.preload
// and sync.replay; no real cohort exists until LB-04-FACTS.

const NOW = new Date('2026-11-10T08:00:00.000Z');
const PROFILE = 'FIXTURE_KE_PRIMARY_DAY_V1';
const COHORT: OfflineRecoveryEvidenceCohort = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic fixture school',
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic; not a production cohort',
};

function kenyaInput(): OfflineRecoveryPolicyInput {
  const verdict = evaluateSupportClaim(
    {
      profileId: PROFILE,
      countryCode: 'KE',
      institutionType: 'primary_day',
      operations: ['offline.preload', 'sync.replay'],
      evidenceCohortId: COHORT.cohortId,
    },
    [COHORT],
    new Date('2026-11-01T00:00:00.000Z'),
    3,
    NOW,
  );
  if (!verdict.accepted) throw new Error('fixture claim must be accepted');
  return {
    version: 1,
    profileId: PROFILE,
    activating: true,
    profileGeneration: 3,
    tuples: verdict.tuples,
    cohorts: [COHORT],
  };
}

@Injectable()
class KenyaOnlyAdmissionGuard extends OfflineRecoveryAdmissionGuard {
  protected policyInput(): OfflineRecoveryPolicyInput {
    return kenyaInput();
  }
}

/** Prisma double for one tenant: country + one leaf school of a type. */
function tenantPrisma(countryCode: string, institutionType: string) {
  return {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: countryCode }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'org-1' }]),
    },
    schools: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ organization_id: 'org-1', type: institutionType }]),
    },
    students: { findMany: jest.fn().mockResolvedValue([]) },
    classes: { findMany: jest.fn().mockResolvedValue([]) },
    subjects: { findMany: jest.fn().mockResolvedValue([]) },
    attendance_entries: { findMany: jest.fn().mockResolvedValue([]) },
    messages: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

async function preloadApp(
  prisma: ReturnType<typeof tenantPrisma>,
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [OfflinePreloadController],
    providers: [
      OfflinePreloadService,
      { provide: PrismaService, useValue: prisma },
      {
        provide: OFFLINE_RECOVERY_ISSUANCE,
        useValue: new OfflineRecoveryIssuancePolicy(
          prisma as never,
          kenyaInput(),
          () => NOW,
        ),
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest();
        req.user = { sub: 'user-1', tenant_id: 't1' };
        req.userRoles = ['teacher'];
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(OfflineRecoveryAdmissionGuard)
    .useClass(KenyaOnlyAdmissionGuard)
    .compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

describe('OfflinePreloadController feature 28 journey', () => {
  it("journey: BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation", async () => {
    // Unsupported country and unsupported variant: the preload deep link
    // answers the typed unavailable outcome, identical to an unknown
    // operation, with a Kenyan header/locale ignored and no domain read.
    for (const prisma of [
      tenantPrisma('UG', 'primary_day'),
      tenantPrisma('KE', 'university'),
    ]) {
      const app = await preloadApp(prisma);
      try {
        const response = await request(app.getHttpServer())
          .get('/api/v1/offline/preload')
          .set('X-Country', 'KE')
          .set('Accept-Language', 'sw-KE');
        expect(response.status).toBe(404);
        expect(response.body).toEqual(
          offlineRecoveryUnavailable().getResponse(),
        );
        const text = JSON.stringify(response.body);
        expect(text).not.toContain(PROFILE);
        expect(text).not.toContain('sync.replay');
        expect(prisma.students.findMany).not.toHaveBeenCalled();
        expect(prisma.classes.findMany).not.toHaveBeenCalled();
        expect(prisma.subjects.findMany).not.toHaveBeenCalled();
        expect(prisma.attendance_entries.findMany).not.toHaveBeenCalled();
        expect(prisma.messages.findMany).not.toHaveBeenCalled();
      } finally {
        await app.close();
      }
    }

    // The Kenyan school gets a stamped bundle whose operation list carries
    // only its admitted operations: nothing of another profile is named.
    const kenya = tenantPrisma('KE', 'primary_day');
    const app = await preloadApp(kenya);
    try {
      const response = await request(app.getHttpServer()).get(
        '/api/v1/offline/preload',
      );
      expect(response.status).toBe(200);
      expect(response.body.offline_profile).toEqual({
        profile_id: PROFILE,
        profile_generation: 3,
        operations: ['offline.preload', 'sync.replay'],
      });
      for (const read of [kenya.students, kenya.classes]) {
        expect(read.findMany.mock.calls[0][0].where).toMatchObject({
          tenant_id: 't1',
          organization_id: { in: ['org-1'] },
        });
      }
    } finally {
      await app.close();
    }
  });
});
