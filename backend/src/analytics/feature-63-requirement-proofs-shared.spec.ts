import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate, ValidatorOptions } from 'class-validator';
import { NativeOfflineJourneysHelper } from '../sync/native-offline-journeys.helper';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  LMS_OFFLINE_OPERATIONS,
} from '../common/graph-lms-offline-experience-policy-helper';
import { ParticipationContestPrismaStore } from './participation-contest-prisma.store';
import { RecognitionDefinitionPrismaStore } from './recognition-definition-prisma.store';
import { RecognitionPrismaStore } from './recognition-prisma.store';
import { ParticipationIndicatorsQueryDto } from './dto/participation.dto';
import { PublishRecognitionAwardDto } from './dto/recognition.dto';
import { ReviewSupportCueDto } from './dto/support-cue.dto';
import { ParticipationIndicatorPrismaStore } from './participation-indicator-prisma.store';
import {
  PRODUCT_ANALYTICS_APPROVAL,
  PRODUCT_ANALYTICS_SINK,
  ProductAnalyticsGate,
} from './product-analytics-gate';
import { ProductAnalyticsGateModule } from './product-analytics-gate.module';
import { RecognitionAudienceController } from './recognition-audience.controller';
import { RecognitionAudiencePrismaStore } from './recognition-audience-prisma.store';
import { RecognitionAudienceService } from './recognition-audience.service';
import { SupportCuesPrismaStore } from './support-cues-prisma.store';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const LEARNER = '81000000-0000-4000-8000-000000000001';
const PEER = '81000000-0000-4000-8000-000000000002';
const UUID = '90000000-0000-4000-8000-000000000001';
// Same policy as the global ValidationPipe in backend/src/app-setup.ts.
const APP_PIPE: ValidatorOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
};

function rejected(errors: { property: string }[]): string[] {
  return errors.map((e) => e.property);
}

describe('feature 63 shared requirements', () => {
  it('BP-BLUEPRINT-0669-001 BP-BLUEPRINT-0670-001 BP-BLUEPRINT-0671-001 FR-011: every read and write predicates tenant, school leaf and resource; staff need an assignment, learners see only their own recognition, DTOs reject client authority and pages cap at 100, and the spec routes are in openapi.json', async () => {
    // --- participation indicators: staff assignment and tenant/leaf predicates.
    const indicatorPrisma = {
      class_sections: { findFirst: jest.fn().mockResolvedValue(null) },
      staff: { findFirst: jest.fn() },
      students: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const indicators = new ParticipationIndicatorPrismaStore(
      indicatorPrisma as never,
      {} as never,
    );
    const scope = { tenantId: TENANT, organizationId: SCHOOL };
    // A class section outside the school leaf means "not assigned", and no
    // staff-assignment lookup is even attempted.
    await expect(
      indicators.isStaffAssignedToClass(scope, 'teacher-1', UUID),
    ).resolves.toBe(false);
    expect(indicatorPrisma.class_sections.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: UUID,
          tenant_id: TENANT,
          classes: { is: { organization_id: SCHOOL } },
        }),
      }),
    );
    expect(indicatorPrisma.staff.findFirst).not.toHaveBeenCalled();
    await indicators.findClassLearnerIds(scope, UUID, null, 10);
    expect(
      indicatorPrisma.students.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL });
    expect(
      indicatorPrisma.students.findMany.mock.calls[0][0].where
        .student_enrollments.some,
    ).toMatchObject({ tenant_id: TENANT, class_section_id: UUID });

    // --- support cues: every read carries tenant_id and the school leaf.
    const cuePrisma = {
      support_cues: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const cues = new SupportCuesPrismaStore(cuePrisma as never);
    await cues.findCue(scope, UUID);
    await cues.findReviewQueue(scope, null, 10);
    await cues.countOpen(scope);
    const cueWheres = [
      cuePrisma.support_cues.findFirst.mock.calls[0][0].where,
      cuePrisma.support_cues.findMany.mock.calls[0][0].where,
      cuePrisma.support_cues.count.mock.calls[0][0].where,
    ];
    for (const where of cueWheres) {
      expect(where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }

    // --- recognition: a learner reads only their own; a peer is not found.
    const recognitionPrisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ organization_id: SCHOOL })
          .mockResolvedValueOnce(null),
      },
      recognition_awards: { findMany: jest.fn().mockResolvedValue([]) },
      recognition_definitions: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const audience = new RecognitionAudienceController(
      new RecognitionAudienceService(
        new RecognitionAudiencePrismaStore(recognitionPrisma as never),
      ),
      recognitionPrisma as never,
    );
    const req = {
      user: { sub: 'learner-1', tenant_id: TENANT },
      capabilityGrants: {
        'recognition.audience.read_own': {
          tenantWide: false,
          organizationIds: [SCHOOL],
        },
      },
    } as never;
    await audience.listStudentAwards(LEARNER, { limit: 25 } as never, req);
    expect(recognitionPrisma.recognition_awards.findMany).toHaveBeenCalledTimes(
      1,
    );
    expect(
      recognitionPrisma.recognition_awards.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: LEARNER,
    });
    await expect(
      audience.listStudentAwards(PEER, { limit: 25 } as never, req),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(recognitionPrisma.recognition_awards.findMany).toHaveBeenCalledTimes(
      1,
    );

    // --- DTOs: page <= 100, no client authority, closed review outcomes.
    const tooBig = plainToInstance(ParticipationIndicatorsQueryDto, {
      classId: UUID,
      definitionId: UUID,
      from: '2026-10-01T00:00:00Z',
      to: '2026-11-01T00:00:00Z',
      limit: '101',
    });
    expect(rejected(await validate(tooBig, APP_PIPE))).toContain('limit');
    const review = plainToInstance(ReviewSupportCueDto, {
      intent_id: UUID,
      outcome: 'MARK_AT_RISK',
      tenant_id: TENANT,
    });
    expect(rejected(await validate(review, APP_PIPE))).toEqual(
      expect.arrayContaining(['outcome', 'tenant_id']),
    );
    const award = plainToInstance(PublishRecognitionAwardDto, {
      intent_id: UUID,
      definitionId: UUID,
      studentRef: UUID,
      organizationId: UUID,
      audience: ['public'],
    });
    expect(rejected(await validate(award, APP_PIPE))).toEqual(
      expect.arrayContaining(['organizationId', 'audience']),
    );

    // --- backend/openapi.json carries every spec route.
    const spec = JSON.parse(
      readFileSync(join(__dirname, '..', '..', 'openapi.json'), 'utf8'),
    ) as { paths: Record<string, Record<string, unknown>> };
    const routes: [string, string][] = [
      ['get', '/api/v1/analytics/participation/indicators'],
      ['post', '/api/v1/analytics/participation/indicators/{valueId}/contests'],
      ['get', '/api/v1/analytics/support-cues'],
      ['post', '/api/v1/analytics/support-cues/{cueId}/review'],
      ['post', '/api/v1/recognition/definitions'],
      ['post', '/api/v1/recognition/awards'],
      ['post', '/api/v1/recognition/awards/{awardId}/corrections'],
      ['get', '/api/v1/recognition/students/{studentId}'],
    ];
    for (const [method, path] of routes) {
      expect(spec.paths[path]?.[method]).toBeDefined();
    }
  });

  it('BP-BLUEPRINT-0669-001 BP-BLUEPRINT-0670-001 BP-BLUEPRINT-0671-001 FR-011: every write path in the cue, indicator-value, contest and recognition stores carries tenant_id and the school leaf, and the staff assignment lookup is tenant-scoped', async () => {
    const scope = { tenantId: TENANT, organizationId: SCHOOL };
    const leaf = { tenant_id: TENANT, organization_id: SCHOOL };
    const audit = () => jest.fn().mockResolvedValue({});
    const runTx =
      (tx: unknown) =>
      (fn: (t: unknown) => unknown): unknown =>
        fn(tx);

    // --- positive staff assignment: staff and section lookups are tenant-scoped.
    const staffPrisma = staffedAt(
      {
        class_sections: {
          findFirst: jest.fn().mockResolvedValue({ id: UUID }),
        },
        staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
        timetable_entries: { findFirst: jest.fn().mockResolvedValue(null) },
        class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
      },
      SCHOOL,
    );
    const staffStore = new ParticipationIndicatorPrismaStore(
      staffPrisma as never,
      {} as never,
    );
    await expect(
      staffStore.isStaffAssignedToClass(scope, 'teacher-1', UUID),
    ).resolves.toBe(true);
    expect(staffPrisma.staff.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      deleted_at: null,
    });
    expect(staffPrisma.class_sections.findFirst).toHaveBeenCalledTimes(2);
    expect(
      staffPrisma.class_sections.findFirst.mock.calls[1][0].where,
    ).toMatchObject({ id: UUID, tenant_id: TENANT });
    expect(
      staffPrisma.timetable_entries.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, class_section_id: UUID });
    expect(
      staffPrisma.class_subjects.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, class_section_id: UUID });

    // --- indicator value write.
    const valuePrisma = {
      participation_indicator_values: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'v-1' }),
      },
    };
    await new ParticipationIndicatorPrismaStore(
      valuePrisma as never,
      {} as never,
    ).saveIndicatorValue(scope, {
      definitionId: UUID,
      studentId: LEARNER,
      windowStart: new Date('2026-10-01'),
      windowEnd: new Date('2026-11-01'),
      value: 1,
      completeness: {} as never,
    });
    expect(
      valuePrisma.participation_indicator_values.findFirst.mock.calls[0][0]
        .where,
    ).toMatchObject(leaf);
    expect(
      valuePrisma.participation_indicator_values.create.mock.calls[0][0].data,
    ).toMatchObject(leaf);

    // --- indicator source reads carry the tenant and the leaf.
    const srcPrisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: LEARNER }) },
      material_progress: { count: jest.fn().mockResolvedValue(2) },
    };
    await new ParticipationIndicatorPrismaStore(
      srcPrisma as never,
      {} as never,
    ).readSource(scope, LEARNER, 'materials_opened' as never, {
      start: new Date('2026-10-01'),
      end: new Date('2026-11-01'),
    });
    expect(srcPrisma.students.findFirst.mock.calls[0][0].where).toMatchObject(
      leaf,
    );
    expect(
      srcPrisma.material_progress.count.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, student_id: LEARNER });

    // --- support cue insert and compare-and-set transition.
    const cueTx = {
      support_cues: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      support_cue_reviews: { create: audit() },
      ...auditFactsFake(),
      audit_logs: { create: audit() },
    };
    const cuePrisma = {
      support_cues: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn(runTx(cueTx)),
    };
    const cueStore = new SupportCuesPrismaStore(cuePrisma as never);
    await cueStore.insertCue(scope, {
      id: UUID,
      studentId: LEARNER,
      reasonCodes: [],
      sources: [],
      missingSources: [],
      limits: 'l',
      state: 'SUGGESTED',
    } as never);
    expect(cuePrisma.support_cues.create.mock.calls[0][0].data).toMatchObject(
      leaf,
    );
    await cueStore.applyTransition(
      scope,
      UUID,
      'SUGGESTED',
      'UNDER_REVIEW',
      'reviewer-1',
      {
        intentId: UUID,
        outcome: 'REVIEWED',
        note: 'n',
        requestDigest: 'd',
        reviewedAt: new Date(),
      } as never,
    );
    expect(cueTx.support_cues.updateMany.mock.calls[0][0].where).toMatchObject({
      id: UUID,
      ...leaf,
    });
    expect(
      cueTx.support_cue_reviews.create.mock.calls[0][0].data,
    ).toMatchObject(leaf);
    expect(cueTx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
    });

    // --- contest insert and review.
    const contestTx = {
      participation_contests: {
        create: audit(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      ...auditFactsFake(),
      audit_logs: { create: audit() },
    };
    const contestStore = new ParticipationContestPrismaStore({
      $transaction: jest.fn(runTx(contestTx)),
    } as never);
    await contestStore.insertContest(scope, {
      id: UUID,
      valueId: UUID,
      raisedBy: 'u-1',
      reason: 'r',
      intentId: UUID,
    } as never);
    expect(
      contestTx.participation_contests.create.mock.calls[0][0].data,
    ).toMatchObject(leaf);
    await contestStore.applyReview(scope, UUID, 'u-2', {
      state: 'REVIEWED',
      outcome: 'UPHELD',
    } as never);
    expect(
      contestTx.participation_contests.updateMany.mock.calls[0][0].where,
    ).toMatchObject({ id: UUID, ...leaf });
    expect(contestTx.audit_logs.create.mock.calls[1][0].data).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
    });

    // --- recognition award and audience history inserts.
    const awardTx = {
      recognition_awards: { create: audit() },
      recognition_audience_history: { create: audit() },
      ...auditFactsFake(),
      audit_logs: { create: audit() },
    };
    await new RecognitionPrismaStore({
      $transaction: jest.fn(runTx(awardTx)),
    } as never).insertAwardVersion(
      scope,
      {
        id: UUID,
        ...{ tenantId: TENANT, organizationId: SCHOOL },
        definitionId: UUID,
        studentId: LEARNER,
        versionNo: 1,
        supersedesId: null,
        intentId: UUID,
        state: 'PUBLISHED',
        createdBy: 'u-1',
      },
      new Date(),
      'reason',
    );
    expect(
      awardTx.recognition_awards.create.mock.calls[0][0].data,
    ).toMatchObject(leaf);
    expect(
      awardTx.recognition_audience_history.create.mock.calls[0][0].data,
    ).toMatchObject(leaf);

    // --- recognition definition insert and approve.
    const defTx = {
      recognition_definitions: {
        create: audit(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      ...auditFactsFake(),
      audit_logs: { create: audit() },
    };
    const defStore = new RecognitionDefinitionPrismaStore({
      $transaction: jest.fn(runTx(defTx)),
    } as never);
    await defStore.insertDefinition(scope, UUID, {
      code: 'c',
      versionNo: 1,
      criteria: {},
      criteriaKind: 'k',
      audience: 'a',
      altText: 't',
      correctionRule: 'r',
      consentRef: 'c',
      createdBy: 'u-1',
      effectiveFrom: new Date(),
      effectiveTo: null,
    } as never);
    expect(
      defTx.recognition_definitions.create.mock.calls[0][0].data,
    ).toMatchObject(leaf);
    await defStore.approveDefinition(scope, UUID, 'u-2', new Date());
    expect(
      defTx.recognition_definitions.updateMany.mock.calls[0][0].where,
    ).toMatchObject({ id: UUID, ...leaf });
  });

  it('BP-BLUEPRINT-0669-001 BP-BLUEPRINT-0670-001 FR-012: indicators and cues are online-only (no offline operation admitted) and product analytics providers and session replay stay off', async () => {
    // No offline vocabulary id, profile operation or native offline intent
    // exists for indicators, cues or contests.
    expect(LMS_OFFLINE_OPERATIONS.join(' ')).not.toMatch(
      /analytics|cue|indicator|contest|participation|recognition/i,
    );
    expect(FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE.enabledOperations.size).toBe(0);
    expect(FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE.cacheableDataClasses).toEqual([]);

    const create = jest.fn();
    const nativeOffline = new NativeOfflineJourneysHelper({
      native_offline_intent_receipts: { create, findFirst: jest.fn() },
      user_roles: { findFirst: jest.fn() },
    } as never);
    for (const operation of [
      'analytics.participation.indicators.read',
      'analytics.support_cue.review',
      'analytics.participation.contest.raise',
    ]) {
      await expect(
        nativeOffline.registerIntent(
          { tenantId: TENANT, organizationId: SCHOOL, userId: 'u1' },
          {
            intent_id: UUID,
            catalogue_operation_id: operation,
            request_digest: 'd',
          } as never,
        ),
      ).rejects.toMatchObject({ message: 'This operation is not available' });
    }
    expect(create).not.toHaveBeenCalled();

    // The product analytics gate is bound with no approval: it emits nothing,
    // including for session-replay style events, and no provider receives one.
    const record = jest.fn().mockResolvedValue(undefined);
    const bound = (
      await Test.createTestingModule({
        imports: [ProductAnalyticsGateModule],
      }).compile()
    ).get(ProductAnalyticsGate);
    for (const event of [
      'analytics.participation.indicator_read',
      'analytics.support_cue.reviewed',
      'analytics.session_replay',
    ]) {
      await expect(bound.emit(event)).resolves.toBe(false);
    }
    // Even with a sink wired, no approval means no provider call.
    const withSink = (
      await Test.createTestingModule({
        providers: [
          ProductAnalyticsGate,
          {
            provide: PRODUCT_ANALYTICS_APPROVAL,
            useValue: { current: async () => null },
          },
          { provide: PRODUCT_ANALYTICS_SINK, useValue: { record } },
        ],
      }).compile()
    ).get(ProductAnalyticsGate);
    await expect(withSink.emit('analytics.session_replay')).resolves.toBe(
      false,
    );
    expect(record).not.toHaveBeenCalled();

    // The backend ships no product-analytics or session-replay provider.
    const manifest = readFileSync(
      join(__dirname, '..', '..', 'package.json'),
      'utf8',
    );
    expect(manifest).not.toMatch(
      /posthog|logrocket|hotjar|fullstory|rrweb|mixpanel|amplitude|clarity/i,
    );
  });
});
