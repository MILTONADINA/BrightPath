// Feature 28 US-28.2 (BP-COUNTRY-PROFILE-EVIDENCE-AC-002): an operation the
// school's profile does not admit is absent from offline pack manifests,
// preload payloads, deep links and the generated route projection, and is
// refused exactly as an unknown operation is (no profile hint). The register
// side (requirement stays open) is proven in
// common/graph-offline-recovery-acceptance.spec.ts.
// Synthetic Kenyan cohort fixture; no real cohort exists until LB-04-FACTS.
import { ExecutionContext } from '@nestjs/common';
import { ModuleRef, Reflector } from '@nestjs/core';
import {
  evaluateSupportClaim,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import { OfflinePacksService } from './offline-packs.service';
import { OfflinePreloadService } from './offline-preload.service';
import { OfflineRecoveryAdmissionGuard } from './offline-recovery.helper';
import { OfflineRecoveryIssuancePolicy } from './offline-recovery-issuance.helper';
import { admittedOfflineRecoveryRoutes } from './offline-recovery-routes.helper';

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
      operations: [
        'offline.pack.list',
        'offline.pack.download',
        'offline.preload',
      ],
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

/** A Ugandan tenant with one primary-day school: OP-X is Kenya-only. */
function ugandaPrisma() {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-ug' }),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'UG' }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'org-ug' }]),
    },
    schools: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { organization_id: 'org-ug', type: 'primary_day' },
        ]),
    },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    students: { findMany: jest.fn() },
    classes: { findMany: jest.fn() },
    subjects: { findMany: jest.fn() },
    attendance_entries: { findMany: jest.fn() },
    messages: { findMany: jest.fn() },
  };
}

async function responseOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => 'resolved',
    (e: { getStatus?: () => number; getResponse?: () => unknown }) => ({
      status: e.getStatus?.(),
      body: e.getResponse?.(),
    }),
  );
}

/** The outcome the real guard gives a handler naming an unknown operation. */
async function unknownOperationOutcome(): Promise<unknown> {
  const reflector = {
    get: () => 'offline.not_a_real_operation',
  } as unknown as Reflector;
  const guard = new OfflineRecoveryAdmissionGuard(reflector, {} as ModuleRef);
  const context = {
    getHandler: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ user: { sub: 'u', tenant_id: 't' } }),
    }),
  } as unknown as ExecutionContext;
  return responseOf(guard.canActivate(context));
}

describe('US-28.2 unsupported-profile operations are undiscoverable', () => {
  it('answers manifest, deep link and preload exactly as an unknown operation, with no domain read', async () => {
    const db = ugandaPrisma();
    const issuance = new OfflineRecoveryIssuancePolicy(
      db as never,
      kenyaInput(),
      () => NOW,
    );
    const packs = new OfflinePacksService(db as never, issuance);
    const preload = new OfflinePreloadService(db as never, issuance);
    const unknown = await unknownOperationOutcome();
    expect(unknown).toEqual({
      status: 404,
      body: {
        code: 'RELEASE.OPERATION.DISABLED',
        message: 'This operation is not available.',
        details: null,
      },
    });

    for (const attempt of [
      packs.list('t-ug', 'org-ug', {}, 'u-ug'),
      packs.assertDownloadAdmitted(
        't-ug',
        'u-ug',
        '33333333-3333-4333-8333-333333333333',
      ),
      preload.preload('u-ug'),
    ]) {
      await expect(responseOf(attempt)).resolves.toEqual(unknown);
    }
    expect(db.$queryRaw).not.toHaveBeenCalled();
    expect(db.$executeRaw).not.toHaveBeenCalled();
    expect(db.students.findMany).not.toHaveBeenCalled();
    expect(db.messages.findMany).not.toHaveBeenCalled();
  });

  it('omits the Kenya-only operations from the Ugandan generated route projection', () => {
    expect(
      admittedOfflineRecoveryRoutes(
        [
          {
            countryCode: 'UG',
            institutionType: 'primary_day',
            profileId: PROFILE,
          },
        ],
        NOW,
        kenyaInput(),
      ),
    ).toEqual([]);
  });
});
