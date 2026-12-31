import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AnalyticsCollectionPolicyPrismaStore } from '../analytics/analytics-collection-policy-prisma.store';
import { AnalyticsCollectionPolicyService } from '../analytics/analytics-collection-policy.service';
import { AnalyticsCapabilityGrantSource } from '../analytics/analytics-capability.guard';
import { ParticipationIndicatorsQueryDto } from '../analytics/dto/participation.dto';
import { PublishRecognitionAwardDto } from '../analytics/dto/recognition.dto';
import { PARTICIPATION_COLLECTION } from '../analytics/lms-analytics-policy-guard.helper';
import { findForbiddenFields } from '../analytics/lms-analytics-recognition.helper';
import { ParticipationContestPrismaStore } from '../analytics/participation-contest-prisma.store';
import { ParticipationContestsService } from '../analytics/participation-contests.service';
import { ParticipationIndicatorPrismaStore } from '../analytics/participation-indicator-prisma.store';
import { ParticipationIndicatorsController } from '../analytics/participation-indicators.controller';
import { ParticipationIndicatorsService } from '../analytics/participation-indicators.service';
import { RecognitionAwardsService } from '../analytics/recognition-awards.service';
import { RecognitionPrismaStore } from '../analytics/recognition-prisma.store';
import { RecognitionController } from '../analytics/recognition.controller';
import { SupportCueGenerationService } from '../analytics/support-cue-generation.service';
import { SupportCuesPrismaStore } from '../analytics/support-cues-prisma.store';
import { SupportCuesService } from '../analytics/support-cues.service';
import type { ActorOrganizationScope } from './organization-scope.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * Feature 63 D5 acceptance (BPB-LMS-ANALYTICS-RECOGNITION). Each case follows
 * its Gherkin scenario end to end through the real controllers, services and
 * Prisma stores. Only Prisma is replaced: an in-memory table set that applies
 * the scalar where-predicates (tenant, school, ids, states) and records every
 * write, so a case can prove which tables were (and were not) written.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const CLASS = '71000000-0000-4000-8000-000000000001';
const DEFINITION = '72000000-0000-4000-8000-000000000001';
const TEACHER = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';
const LEARNER_A = 'a0000000-0000-4000-8000-000000000011';
const LEARNER_B = 'a0000000-0000-4000-8000-000000000012';
const STAFF = '50000000-0000-4000-8000-000000000001';

type Row = Record<string, unknown>;
type Args = {
  where?: Row;
  orderBy?: Record<string, 'asc' | 'desc'>;
  take?: number;
  data?: Row;
};

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    const actual = row[key];
    if (cond instanceof Date) {
      return actual instanceof Date && actual.getTime() === cond.getTime();
    }
    if (cond === null || typeof cond !== 'object') return actual === cond;
    const op = cond as Row;
    if ('in' in op) return (op.in as unknown[]).includes(actual);
    if ('gt' in op) return String(actual) > String(op.gt);
    // Relation filters (classes.is, student_enrollments.some, OR) are proved
    // by the per-query predicate assertions in each case, not emulated here.
    return true;
  });
}

class MemoryTable {
  rows: Row[] = [];
  constructor(
    private readonly name: string,
    private readonly writes: string[],
  ) {}
  private select(args: Args = {}): Row[] {
    const hits = this.rows.filter((row) => matches(row, args.where));
    const [order] = Object.entries(args.orderBy ?? {});
    if (order) {
      const [field, dir] = order;
      hits.sort((x, y) => {
        const a = x[field] as string | number;
        const b = y[field] as string | number;
        return (a < b ? -1 : a > b ? 1 : 0) * (dir === 'desc' ? -1 : 1);
      });
    }
    return args.take ? hits.slice(0, args.take) : hits;
  }
  findFirst = jest.fn(async (args: Args = {}) => this.select(args)[0] ?? null);
  findMany = jest.fn(async (args: Args = {}) => this.select(args));
  count = jest.fn(async (args: Args = {}) => this.select(args).length);
  create = jest.fn(async (args: Args) => {
    const row = { id: randomUUID(), ...args.data };
    this.rows.push(row);
    this.writes.push(`${this.name}.create`);
    return row;
  });
  updateMany = jest.fn(async (args: Args) => {
    const hits = this.rows.filter((row) => matches(row, args.where));
    hits.forEach((row) => Object.assign(row, args.data));
    this.writes.push(`${this.name}.updateMany`);
    return { count: hits.length };
  });
  update = jest.fn(async () => {
    this.writes.push(`${this.name}.update`);
    return null;
  });
}

import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const TABLES = [
  'class_sections',
  'staff',
  'timetable_entries',
  'class_subjects',
  'students',
  'student_enrollments',
  'student_achievements',
  'messages',
  'analytics_collection_policy_versions',
  'participation_indicator_definitions',
  'participation_indicator_values',
  'participation_contests',
  'support_cues',
  'risk_alerts',
  'notifications',
  'grades',
  'attendance_entries',
  'recognition_definitions',
  'recognition_awards',
  'recognition_audience_history',
  'audit_logs',
  'material_progress',
] as const;
type TableName = (typeof TABLES)[number];

function memoryPrisma() {
  const writes: string[] = [];
  const tables = Object.fromEntries(
    TABLES.map((name) => [name, new MemoryTable(name, writes)]),
  ) as Record<TableName, MemoryTable>;
  const client: Record<string, unknown> = {};
  const prisma = Object.assign(client, {
    // Audited writers append a chained audit fact in the same transaction (#894).
    ...auditFactsFake(),
    ...tables,
    // Raw on-time submission count; learner A has 5, learner B has 2.
    $queryRaw: jest.fn(async (sql: { values: unknown[] }) => [
      { n: sql.values.includes(LEARNER_A) ? 5 : 2 },
    ]),
    $transaction: jest.fn(
      async (work: (tx: unknown) => Promise<unknown>): Promise<unknown> =>
        work(client),
    ),
  });
  staffedAt(prisma, SCHOOL);
  return { prisma, tables, writes };
}

/** Grants the listed capabilities in SCHOOL only (OWNER-GRANT-001 stays undecided in production). */
class SchoolGrants extends AnalyticsCapabilityGrantSource {
  constructor(private readonly granted: readonly string[]) {
    super();
  }
  async grantedScope(
    tenantId: string,
    userId: string,
    capability: string,
  ): Promise<ActorOrganizationScope | null> {
    return tenantId === TENANT &&
      userId === TEACHER &&
      this.granted.includes(capability)
      ? { tenantWide: false, organizationIds: [SCHOOL] }
      : null;
  }
}

/** Seeds a class where learner A posted 120 forum messages and learner B posted 3. */
function seedParticipationClass(tables: Record<TableName, MemoryTable>) {
  tables.class_sections.rows.push({
    id: CLASS,
    tenant_id: TENANT,
    classes: { organization_id: SCHOOL },
    class_teacher_id: STAFF,
  });
  tables.staff.rows.push({
    id: STAFF,
    tenant_id: TENANT,
    deleted_at: null,
    user_id: TEACHER,
  });
  for (const id of [LEARNER_A, LEARNER_B]) {
    tables.students.rows.push({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
      profile_id: `${id}-profile`,
    });
    tables.student_enrollments.rows.push({
      tenant_id: TENANT,
      student_id: id,
      class_section_id: CLASS,
      status: ENROLLED_STATUSES[0],
      deleted_at: null,
    });
  }
  tables.messages.rows.push(
    ...Array.from({ length: 120 }, () => ({ sender_id: LEARNER_A })),
    ...Array.from({ length: 3 }, () => ({ sender_id: LEARNER_B })),
  );
  tables.analytics_collection_policy_versions.rows.push({
    id: randomUUID(),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    collection_code: PARTICIPATION_COLLECTION,
    version_no: 1,
    state: 'ACTIVE',
    policy_ref: 'school-policy-1',
    intent_id: randomUUID(),
  });
  tables.participation_indicator_definitions.rows.push({
    id: DEFINITION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    code: 'PARTICIPATION_COUNTS',
    version_no: 1,
    inputs: ['submissions_on_time', 'forum_posts'],
    window_days: 31,
    formula_ref: 'raw_count_sum',
    permitted_use: 'staff_review_only',
    approved_by: APPROVER,
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
  });
}

function participationStack() {
  const db = memoryPrisma();
  seedParticipationClass(db.tables);
  const policy = new AnalyticsCollectionPolicyService(
    new AnalyticsCollectionPolicyPrismaStore(db.prisma as never),
  );
  const indicators = new ParticipationIndicatorsService(
    new ParticipationIndicatorPrismaStore(db.prisma as never, policy),
  );
  const controller = new ParticipationIndicatorsController(
    indicators,
    db.prisma as never,
  );
  return { ...db, indicators, controller };
}

const indicatorReq = {
  user: { sub: TEACHER, tenant_id: TENANT },
  capabilityGrants: {
    'analytics.participation.indicators.read': {
      tenantWide: false,
      organizationIds: [SCHOOL],
    },
  },
} as never;

const indicatorQuery = {
  classId: CLASS,
  definitionId: DEFINITION,
  from: '2026-10-01T00:00:00.000Z',
  to: '2026-11-01T00:00:00.000Z',
  limit: 50,
};

const SCOPE = { tenantId: TENANT, organizationId: SCHOOL };

describe('graph lms-analytics-recognition acceptance', () => {
  it('BP-BLUEPRINT-0669-AC-001: Participation indicators never become a quality judgment', async () => {
    // Given a class where learner A posted 120 messages and learner B posted 3,
    // and no approved contestable quality model exists.
    const { controller, indicators, prisma, tables, writes } =
      participationStack();

    // When a teacher opens the participation view for the window
    const page = await controller.readIndicators(
      indicatorQuery as never,
      indicatorReq,
    );

    // Then each value shows its definition, window and source completeness
    expect(page.rows.map((row) => row.studentId)).toEqual([
      LEARNER_A,
      LEARNER_B,
    ]);
    for (const row of page.rows) {
      expect(row).toMatchObject({
        definitionId: DEFINITION,
        version: 1,
        windowStart: indicatorQuery.from,
        windowEnd: indicatorQuery.to,
        status: 'PARTIAL',
        completeness: {
          present: ['submissions_on_time'],
          missing: ['forum_posts'],
          stale: [],
        },
      });
    }
    // Raw on-time counts only: message quantity does not enter the value.
    expect(page.rows.map((row) => row.value)).toEqual([5, 2]);
    // And no quality score, rank or authoritative judgment is computed or published
    expect(findForbiddenFields(page)).toEqual([]);
    expect(tables.messages.findMany).not.toHaveBeenCalled();
    expect(tables.messages.count).not.toHaveBeenCalled();
    expect(tables.messages.findFirst).not.toHaveBeenCalled();
    // Every read carried tenant and school predicates.
    expect(
      tables.participation_indicator_definitions.findFirst.mock.calls[0][0]
        ?.where,
    ).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL });
    expect(tables.students.findMany.mock.calls[0][0]?.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });

    // When a feature flag or request parameter asks for an engagement quality score
    // Then the request is refused and counted as a denied field
    for (const fields of ['quality', 'value,quality_score', 'rank']) {
      await expect(
        controller.readIndicators(
          { ...indicatorQuery, fields } as never,
          indicatorReq,
        ),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    }
    expect(
      indicators.denials.countFor('participation.indicators.request'),
    ).toBe(3);
    // The DTO itself refuses an unknown quality parameter.
    await expect(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }).transform(
        { ...indicatorQuery, engagementQuality: 'true' },
        { type: 'query', metatype: ParticipationIndicatorsQueryDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    // And a contest can be recorded against any value and does not change marks or attendance
    const contests = new ParticipationContestsService(
      new ParticipationContestPrismaStore(
        prisma as never,
        new SchoolGrants(['analytics.participation.contest.review']),
      ),
    );
    const valueId = page.rows[0].valueId;
    const { contestId } = await contests.raiseContest(SCOPE, TEACHER, {
      valueId,
      reason: 'Forum posts were made offline and are missing',
      intentId: randomUUID(),
    });
    expect(tables.participation_contests.rows).toEqual([
      expect.objectContaining({
        id: contestId,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        value_id: valueId,
        state: 'OPEN',
      }),
    ]);
    await expect(
      contests.reviewContest(SCOPE, TEACHER, contestId, 'UPHELD'),
    ).resolves.toMatchObject({ state: 'REVIEWED' });
    expect(writes).not.toEqual(
      expect.arrayContaining([
        expect.stringMatching(
          /^(grades|attendance_entries|student_enrollments)\./,
        ),
      ]),
    );
    expect(tables.grades.update).not.toHaveBeenCalled();
    expect(tables.attendance_entries.update).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0670-AC-001: Incomplete activity yields a reviewable cue, never an automatic at-risk state', async () => {
    // Given a learner whose activity feed is missing the forum source
    const { controller, prisma, tables, writes } = participationStack();
    const page = await controller.readIndicators(
      indicatorQuery as never,
      indicatorReq,
    );
    const value = page.rows.find((row) => row.studentId === LEARNER_B)!;
    expect(value.completeness.missing).toEqual(['forum_posts']);
    const writesBeforeCue = writes.length;

    // And the school has an approved cue policy (generate and review granted in the school)
    const store = new SupportCuesPrismaStore(
      prisma as never,
      new SchoolGrants([
        'analytics.support_cue.generate',
        'analytics.support_cue.review',
      ]),
    );
    const generator = new SupportCueGenerationService(store);
    const cues = new SupportCuesService(store);

    // When the cue generator runs for the class window
    const intentId = randomUUID();
    const created = await generator.generateFromIndicatorValue(SCOPE, TEACHER, {
      valueId: value.valueId,
      intentId,
    });

    // Then a cue in state SUGGESTED is created with reason codes, the sources used and the missing source
    expect(created.state).toBe('SUGGESTED');
    expect(tables.support_cues.rows).toEqual([
      expect.objectContaining({
        id: created.cueId,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER_B,
        state: 'SUGGESTED',
        reason_codes: ['MISSING_FORUM_POSTS_SOURCE'],
        sources: ['submissions_on_time'],
        missing_sources: ['forum_posts'],
      }),
    ]);
    // A retry with the same intent returns the same cue and writes nothing.
    await expect(
      generator.generateFromIndicatorValue(SCOPE, TEACHER, {
        valueId: value.valueId,
        intentId,
      }),
    ).resolves.toEqual(created);
    expect(tables.support_cues.rows).toHaveLength(1);

    // And its limits are displayed and human review is required
    const queue = await cues.listReviewQueue(SCOPE, TEACHER, null, 25);
    expect(queue.totalOpen).toBe(1);
    expect(queue.rows).toEqual([
      {
        cueId: created.cueId,
        state: 'SUGGESTED',
        reasonCodes: ['MISSING_FORUM_POSTS_SOURCE'],
        sources: ['submissions_on_time'],
        missingSources: ['forum_posts'],
        limits: expect.stringMatching(/not a finding about the learner/),
      },
    ]);
    expect(findForbiddenFields(queue)).toEqual([]);

    // And no at-risk, suspension, grade, placement or notification state is created automatically
    expect(writes.slice(writesBeforeCue)).toEqual(['support_cues.create']);
    for (const table of [
      tables.risk_alerts,
      tables.notifications,
      tables.grades,
      tables.attendance_entries,
      tables.student_enrollments,
      tables.students,
    ]) {
      expect(table.create).not.toHaveBeenCalled();
      expect(table.update).not.toHaveBeenCalled();
      expect(table.updateMany).not.toHaveBeenCalled();
    }
    expect(tables.support_cues.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0671-AC-001: Recognition needs an approved accessible definition and is correctable', async () => {
    const { prisma, tables, writes } = memoryPrisma();
    tables.students.rows.push({
      id: LEARNER_A,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    });
    // Given a legacy mutable is_public = true flag and no approved recognition definition
    tables.student_achievements.rows.push({
      tenant_id: TENANT,
      student_id: LEARNER_A,
      is_public: true,
    });
    const legacyDefinition = randomUUID();
    tables.recognition_definitions.rows.push({
      id: legacyDefinition,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      created_by: TEACHER,
      approved_by: null,
      alt_text: 'Star badge',
      consent_ref: 'consent-term-1',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
      criteria_kind: 'milestone',
    });
    // And a second case with an approved accessible definition and a leaderboard rule
    const approvedDefinition = randomUUID();
    const leaderboardDefinition = randomUUID();
    for (const [id, kind] of [
      [approvedDefinition, 'milestone'],
      [leaderboardDefinition, 'leaderboard'],
    ] as const) {
      tables.recognition_definitions.rows.push({
        id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        created_by: TEACHER,
        approved_by: APPROVER,
        alt_text: 'Gold badge with an open book',
        consent_ref: 'consent-term-1',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_to: null,
        criteria_kind: kind,
      });
    }

    // The production store has no consent source yet, so it fails closed.
    let consentCurrent = false;
    class ConsentAwareStore extends RecognitionPrismaStore {
      async isConsentCurrent(): Promise<boolean> {
        return consentCurrent;
      }
    }
    const productionController = new RecognitionController(
      new RecognitionAwardsService(new RecognitionPrismaStore(prisma as never)),
      prisma as never,
    );
    const controller = new RecognitionController(
      new RecognitionAwardsService(new ConsentAwareStore(prisma as never)),
      prisma as never,
    );
    const publishReq = {
      user: { sub: TEACHER, tenant_id: TENANT },
      capabilityGrants: {
        'recognition.award.publish': {
          tenantWide: false,
          organizationIds: [SCHOOL],
        },
      },
    } as never;
    const correctReq = {
      user: { sub: TEACHER, tenant_id: TENANT },
      capabilityGrants: {
        'recognition.award.correct': {
          tenantWide: false,
          organizationIds: [SCHOOL],
        },
      },
    } as never;
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const award = (definitionId: string, extra: Row = {}) =>
      pipe.transform(
        {
          intent_id: randomUUID(),
          definitionId,
          studentRef: LEARNER_A,
          ...extra,
        },
        { type: 'body', metatype: PublishRecognitionAwardDto },
      ) as Promise<PublishRecognitionAwardDto>;

    // When a badge is awarded through the legacy flag
    // Then the flag-based award is denied
    await expect(
      award(legacyDefinition, { is_public: true }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      controller.publishAward(await award(legacyDefinition), publishReq),
    ).rejects.toMatchObject({ response: { code: 'DEFINITION_NOT_APPROVED' } });
    expect(tables.student_achievements.findFirst).not.toHaveBeenCalled();
    expect(tables.student_achievements.findMany).not.toHaveBeenCalled();

    // A stale-consent publication is denied (and the production store is stale by default)
    await expect(
      productionController.publishAward(
        await award(approvedDefinition),
        publishReq,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      controller.publishAward(await award(approvedDefinition), publishReq),
    ).rejects.toMatchObject({ response: { code: 'CONSENT_STALE' } });

    // With current audience consent a leaderboard is still denied
    consentCurrent = true;
    await expect(
      controller.publishAward(await award(leaderboardDefinition), publishReq),
    ).rejects.toMatchObject({ response: { code: 'RANKING_FORBIDDEN' } });
    expect(tables.recognition_awards.rows).toHaveLength(0);
    expect(writes).toEqual([]);

    // The approved award publishes its exact correctable outcome
    const intentBody = await award(approvedDefinition);
    const published = await controller.publishAward(intentBody, publishReq);
    expect(published.version).toBe(1);
    await expect(
      controller.publishAward(intentBody, publishReq),
    ).resolves.toEqual(published);
    expect(tables.recognition_awards.rows).toEqual([
      expect.objectContaining({
        id: published.awardId,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        definition_id: approvedDefinition,
        student_id: LEARNER_A,
        version_no: 1,
        state: 'PUBLISHED',
      }),
    ]);

    // And later corrected
    const corrected = await controller.correctAward(
      published.awardId,
      { intent_id: randomUUID(), reason: 'Wrong book count' },
      correctReq,
    );
    expect(corrected.version).toBe(2);

    // The correction retains the prior award and the permitted audience history
    const [prior, next] = tables.recognition_awards.rows;
    expect(prior).toMatchObject({ id: published.awardId, version_no: 1 });
    expect(next).toMatchObject({
      id: corrected.awardId,
      version_no: 2,
      supersedes_id: published.awardId,
      state: 'CORRECTED',
    });
    expect(
      tables.recognition_audience_history.rows.map((row) => row.award_id),
    ).toEqual([published.awardId, corrected.awardId]);
    expect(
      tables.audit_logs.rows.map((row) => (row.changes as Row).reason),
    ).toEqual(['award published', 'Wrong book count']);
    expect(writes).not.toContain('recognition_awards.update');
    expect(writes).not.toContain('recognition_awards.updateMany');
    expect(
      tables.recognition_definitions.findFirst.mock.calls[0][0]?.where,
    ).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL });
  });
});
