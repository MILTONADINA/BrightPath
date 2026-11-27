import { ExecutionContext, INestApplication, Injectable } from '@nestjs/common';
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
import * as boundaries from './offline-boundaries.helper';
import { OfflineEnvelopeAdmissionHelper } from './offline-envelope-admission.helper';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { OfflinePreloadDatasetController } from './offline-preload-dataset.controller';

// Feature 57 FR-029: the service refuses the legacy bundle while the release
// profile does not list it (proven in offline-fr029-unlisted-preload-refusal
// .spec.ts). This file covers the feature 27/28/39 layers, so the listing gate
// is opened here only.
jest.mock('./offline-preload-profile-gate.helper', () => ({
  ...jest.requireActual('./offline-preload-profile-gate.helper'),
  assertOfflinePreloadBundleListed: jest.fn(),
}));

describe('OfflinePreloadController', () => {
  let service: { preload: jest.Mock };
  const datasets = { describe: jest.fn() };
  let controller: OfflinePreloadController;
  const bundle = {
    students: [],
    classes: [],
    subjects: [],
    attendance: [],
    messages: [],
  };
  const req = (sub: string) =>
    ({ user: { sub, tenant_id: 'tenant-1' } }) as never;
  const envelope = { journey_id: 'offline.preload' };
  let envelopes: { requireAdmitted: jest.Mock };

  beforeEach(() => {
    service = { preload: jest.fn().mockResolvedValue(bundle) };
    // Feature 39 FR-001: an admitted envelope stub; denial is covered by
    // offline-envelope-admission.fr-001.spec.ts.
    envelopes = { requireAdmitted: jest.fn().mockReturnValue(envelope) };
    controller = new OfflinePreloadController(
      service as never,
      envelopes as never,
    );
  });

  it('FR-010: preload is disabled before any read while no offline journey is admitted', async () => {
    await expect(controller.preload(req('user-1'))).rejects.toMatchObject({
      status: 404,
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    });
    expect(service.preload).not.toHaveBeenCalled();
    expect(envelopes.requireAdmitted).not.toHaveBeenCalled();
  });

  it('feature 39 FR-001: delegates preload using the JWT subject once journey and envelope are admitted', async () => {
    const admitted = jest
      .spyOn(boundaries, 'assertPreloadAdmitted')
      .mockImplementation(() => undefined);
    try {
      const out = await controller.preload(req('user-1'));
      expect(service.preload).toHaveBeenCalledWith('user-1');
      expect(envelopes.requireAdmitted).toHaveBeenCalledWith(
        'offline.preload',
        'user-1',
        'tenant-1',
      );
      expect(out).toEqual({ ...bundle, envelope });
    } finally {
      admitted.mockRestore();
    }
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

    it('FR-001: the dataset policy route is staff-only and never skips roles', () => {
      // Feature 57 FR-001: the policy route lives on its own controller since
      // the legacy bundle handler is no longer registered (offline.module.ts).
      const handler = OfflinePreloadDatasetController.prototype.describeDataset;
      expect(
        reflector.get(SKIP_ROLES_KEY, OfflinePreloadDatasetController),
      ).toBeUndefined();
      expect(reflector.get(SKIP_ROLES_KEY, handler)).toBeUndefined();
      const roles = reflector.get<string[]>(ROLES_KEY, handler);
      expect(roles).toContain(UserRole.TEACHER);
      expect(roles).not.toContain(UserRole.PARENT);
      expect(roles).not.toContain(UserRole.STUDENT);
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
        .mockResolvedValue([
          { organization_id: 'org-1', type: institutionType },
        ]),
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
  envelopes: object = new OfflineEnvelopeAdmissionHelper(),
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [OfflinePreloadController],
    providers: [
      OfflinePreloadService,
      { provide: OfflineEnvelopeAdmissionHelper, useValue: envelopes },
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
    // Feature 27 FR-010 and feature 39 FR-001 gates are admitted for this
    // fixture profile (their refusals are proven in their own specs).
    const kenya = tenantPrisma('KE', 'primary_day');
    const journeyAdmitted = jest
      .spyOn(boundaries, 'assertPreloadAdmitted')
      .mockImplementation(() => undefined);
    const app = await preloadApp(kenya, {
      requireAdmitted: jest
        .fn()
        .mockReturnValue({ journey_id: 'offline.preload' }),
    });
    try {
      const response = await request(app.getHttpServer()).get(
        '/api/v1/offline/preload',
      );
      expect(response.status).toBe(200);
      // Feature 28 stamp beside the feature 57 dataset descriptor (no
      // offline_profile object on the wire).
      expect(response.body).toMatchObject({
        profile_id: PROFILE,
        profile_generation: 3,
      });
      expect(response.body).not.toHaveProperty('offline_profile');
      expect(response.body).toHaveProperty('dataset');
      for (const read of [kenya.students, kenya.classes]) {
        expect(read.findMany.mock.calls[0][0].where).toMatchObject({
          tenant_id: 't1',
          organization_id: { in: ['org-1'] },
        });
      }
    } finally {
      journeyAdmitted.mockRestore();
      await app.close();
    }
  });
});
