/**
 * Feature 22 FR-012 (PENDING REGISTRATION BP-PROGRESSION-POLICY-001, BM-111):
 * one disabled row per policy route, refused by the real admission guards of a
 * release-restricted runtime, an unknown environment marker included.
 */
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../../common/validation/brightpath-validation.pipe';
import { LEARNER_MEMBERSHIP_ENABLED_OPERATIONS } from '../../learner-membership/learner-membership-operations';
import { ProgressionPolicyModule } from '../../learner-membership/progression-policy.module';
import {
  buildProgressionPolicyWorld,
  sessionGuard,
  type PolicyPerson,
} from '../../learner-membership/testing/progression-policy-world';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue-admission.service';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { ReleaseCatalogueGateService } from '../release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue.tokens';
import { PROGRESSION_POLICY_CATALOGUE_ENTRIES as ROWS } from './progression-policy.entries';

jest.setTimeout(120_000);

const BASE = '/api/v1/progression/policy-versions';

describe('the progression policy catalogue rows (PENDING REGISTRATION)', () => {
  it('holds one valid row per route, equal to the shared file', () => {
    expect(ROWS.map((row) => row.binding)).toEqual([
      'POST /api/v1/progression/policy-versions',
      'POST /api/v1/progression/policy-versions/:id/approve',
      'GET /api/v1/progression/policy-versions',
      'GET /api/v1/progression/policy-versions/:id',
      'POST /api/v1/progression/policy-references',
      'GET /api/v1/progression/policy-references',
    ]);
    for (const row of ROWS) {
      expect(validateCatalogueEntry(row)).toEqual([]);
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (entry) =>
            entry.catalogue_operation_id === row.catalogue_operation_id,
        ),
      ).toEqual([row]);
      expect(
        decideCatalogueGate({
          binding: row.binding,
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    }
  });

  describe('through the real route and the admission guards', () => {
    let app: INestApplication;
    let policy: ReturnType<typeof buildProgressionPolicyWorld>;
    let environment: { restore: () => void } | undefined;

    beforeEach(async () => {
      // access_grants rows only: no role-label row for anyone.
      policy = buildProgressionPolicyWorld({ grantOnly: true });
      policy.world.prisma.tables.progression_policy_versions = [];
      const drafter = policy.person();
      policy.name(drafter);
      const people = new Map<string, PolicyPerson>([['drafter', drafter]]);
      const module = await Test.createTestingModule({
        imports: [PrismaModule, ProgressionPolicyModule],
        providers: [
          // AppModule order: ReleaseAdmissionGuard, then ReleaseOperationGuard.
          { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
          { provide: APP_GUARD, useClass: ReleaseOperationGuard },
          { provide: APP_FILTER, useClass: HttpExceptionFilter },
          ReleaseAuthorityGate,
          {
            provide: RELEASE_AUTHORITY_GATE,
            useExisting: ReleaseAuthorityGate,
          },
          {
            provide: RELEASE_AUTHORITY_BOOT,
            useValue: uninstalledBootSource({ NODE_ENV: 'production' }),
          },
          {
            provide: ReleaseAuthorityStore,
            useValue: {
              snapshot: jest.fn(),
              generation: jest.fn(),
              cohortAssignments: jest.fn(),
            },
          },
          {
            provide: ReleaseDisableStateService,
            useValue: {
              isDisabled: () => Promise.resolve(false),
              isDisabledFresh: () => Promise.resolve(false),
            },
          },
          {
            provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
            useValue: RELEASE_CATALOGUE_ENTRIES,
          },
          {
            provide: ReleaseCatalogueAdmissionService,
            useValue: {
              admittedOperationIds: () => Promise.resolve(new Set<string>()),
            },
          },
          ReleaseCatalogueGateService,
        ],
      })
        .overrideProvider(PrismaService)
        .useValue(policy.world.prisma)
        // The session only; no authorization guard is replaced.
        .overrideGuard(SupabaseGuard)
        .useValue(sessionGuard(people, Date.now() + 60_000))
        // The compiled enabled set is empty (FR-005), so the admitted direction
        // needs it filled; the release guards above are unchanged by this.
        .overrideProvider(LEARNER_MEMBERSHIP_ENABLED_OPERATIONS)
        .useValue(new Set(['PROGRESSION_POLICY_DRAFT']))
        .compile();
      app = module.createNestApplication();
      app.setGlobalPrefix('api/v1');
      app.useGlobalPipes(
        new ValidationPipe(BRIGHTPATH_VALIDATION_PIPE_OPTIONS),
      );
      await app.init();
    });
    afterEach(async () => {
      environment?.restore();
      environment = undefined;
      await app.close();
    });

    const draft = () =>
      request(app.getHttpServer())
        .post(BASE)
        .set('x-test-person', 'drafter')
        .set('Idempotency-Key', randomUUID())
        .send({
          intent_id: randomUUID(),
          effective_from: '2027-01-01',
          rule_ref: 'school/progression/rules-v2',
          required_evidence: ['final_results'],
          notice_ref: 'school/notice-v1',
          appeal_ref: 'school/appeal-v1',
          reason_ref: 'school/decision-reason-1',
          evidence_ref: 'school/recorded-evidence-1',
          provenance_ref: 'school/evidence-source-1',
        });
    const written = () =>
      policy.world.prisma.rows('progression_policy_versions');

    it('would admit the named person outside a restricted runtime once enabled', async () => {
      const response = await draft();
      expect([response.status, response.body.status]).toEqual([201, 'draft']);
      expect(written()).toHaveLength(1);
    });

    it.each([
      ['a production runtime', 'production'],
      ['an unknown environment marker', 'staging-unknown'],
      ['an absent environment marker', undefined],
    ])(
      'refuses the same request in %s and writes nothing',
      async (_, value) => {
        if (value === undefined) {
          // Assigning undefined would store the text "undefined"; remove it.
          const saved = process.env.NODE_ENV;
          delete process.env.NODE_ENV;
          environment = {
            restore: () => {
              process.env.NODE_ENV = saved;
            },
          };
          expect('NODE_ENV' in process.env).toBe(false);
        } else
          environment = jest.replaceProperty(process.env, 'NODE_ENV', value);
        const response = await draft();
        expect(response.status).toBeGreaterThanOrEqual(400);
        expect(
          (response.body as { error?: { code?: string } }).error?.code,
        ).toMatch(/^RELEASE/);
        expect(written()).toHaveLength(0);
      },
    );
  });
});
