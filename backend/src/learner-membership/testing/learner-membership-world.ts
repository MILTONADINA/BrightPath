import { randomUUID } from 'crypto';
import type { PrismaService } from '../../prisma/prisma.service';
import type { LearnerMembershipDecisionDto } from '../dto/learner-membership.dto';
import { LearnerMembershipScopeService } from '../learner-membership-scope.service';
import { ProgressionBatchService } from '../progression-batch.service';
import { ProgressionCorrectionService } from '../progression-correction.service';
import { ProgressionDecisionService } from '../progression-decision.service';
import { ProgressionReadService } from '../progression-read.service';
import { ProgressionReentryService } from '../progression-reentry.service';
import { TransferHandoverService } from '../transfer-handover.service';
import { TransferInService } from '../transfer-in.service';
import { TransferSagaService } from '../transfer-saga.service';
import {
  FakeLearnerMembershipGrants,
  FakeLearnerMembershipPrisma,
} from './learner-membership-fake-prisma';

/**
 * A feature-22 world: tenant T, leaf S1 and sibling leaf S2, a decider with the
 * progression capabilities at S1, an approved `school_level` policy, a current
 * cohort C1 (period P1) and a target cohort C2 (period P2) with capacity.
 */
export function buildLearnerMembershipWorld(
  options: { capacity?: number; approvedFields?: string[] } = {},
) {
  const prisma = new FakeLearnerMembershipPrisma();
  const tenant = randomUUID();
  // Grants are held inside this world's tenant only (FR-001).
  const grants = new FakeLearnerMembershipGrants(tenant);
  const ids = {
    tenant,
    school: randomUUID(),
    sibling: randomUUID(),
    decider: randomUUID(),
    reviewer: randomUUID(),
    periodNow: randomUUID(),
    periodNext: randomUUID(),
  };
  for (const capability of [
    'progression.promote',
    'progression.repeat',
    'progression.graduate',
    'progression.reenter',
    'progression.batch.apply',
    'progression.correct',
    'transfer.out.issue',
    'transfer.in.admit',
  ] as const) {
    grants.grant(ids.decider, capability, ids.school);
  }
  grants.grant(ids.reviewer, 'progression.appeal.review', ids.school);

  const scope = { tenant_id: ids.tenant, organization_id: ids.school };
  const currentCohort = prisma.seed('academic_cohort_versions', {
    ...scope,
    status: 'published',
    capacity: 100,
    calendar_version_id: ids.periodNow,
    level_code: 'L1',
  });
  const targetCohort = prisma.seed('academic_cohort_versions', {
    ...scope,
    status: 'published',
    capacity: options.capacity ?? 100,
    calendar_version_id: ids.periodNext,
    level_code: 'L2',
  });
  const policy = prisma.seed('progression_policy_versions', {
    ...scope,
    version: 1,
    programme_type: 'school_level',
    status: 'approved',
    effective_from: new Date('2026-01-01T00:00:00.000Z'),
    rule_ref: 'school-policy/progression/v1',
    required_evidence: ['final_results'],
  });

  /** A live learner at S1 with one active membership in C1. */
  const addLearner = (name = ['Ama', 'Mensah']) => {
    const learner = prisma.seed('students', {
      ...scope,
      first_name: name[0],
      middle_name: null,
      last_name: name[1],
      date_of_birth: new Date('2014-05-02T00:00:00.000Z'),
      deleted_at: null,
    });
    const membership = prisma.seed('learner_memberships', {
      ...scope,
      learner_id: learner.id,
      period_id: ids.periodNow,
      cohort_id: currentCohort.id,
      status: 'active',
      closed_reason: null,
      effective_from: new Date('2026-01-12T00:00:00.000Z'),
      effective_to: null,
      origin: 'legacy',
    });
    return {
      learnerId: learner.id as string,
      membershipId: membership.id as string,
    };
  };

  const decisionDto = (
    learnerId: string,
    overrides: Partial<LearnerMembershipDecisionDto> = {},
  ): LearnerMembershipDecisionDto => ({
    kind: 'promote',
    learner_id: learnerId,
    source_membership_id: prisma
      .rows('learner_memberships')
      .find((m) => m.learner_id === learnerId && m.status === 'active')
      ?.id as string,
    policy_version_id: policy.id as string,
    evidence: {
      snapshot_ref: 'evidence/snapshot/1',
      components: [
        { key: 'final_results', state: 'approved', version_ref: 'results/v3' },
      ],
    },
    reason: 'Met the published progression criteria after review',
    effective_from: '2027-01-11',
    target_cohort_id: targetCohort.id as string,
    notice_ref: 'notice/2027/1',
    appeal_ref: 'appeal/route/1',
    apply_mode: 'immediate',
    intent_id: randomUUID(),
    ...overrides,
  });

  const db = prisma as unknown as PrismaService;
  const scopes = new LearnerMembershipScopeService(grants);
  const sagas = new TransferSagaService(db, scopes);
  return {
    prisma,
    grants,
    ids,
    policy,
    currentCohort,
    targetCohort,
    addLearner,
    decisionDto,
    decisions: new ProgressionDecisionService(db, scopes),
    corrections: new ProgressionCorrectionService(db, scopes),
    reentries: new ProgressionReentryService(db, scopes),
    reads: new ProgressionReadService(db, scopes),
    batches: new ProgressionBatchService(db, scopes),
    sagas,
    transferIn: new TransferInService(db, sagas),
    handovers: new TransferHandoverService(
      db,
      sagas,
      new Set(options.approvedFields ?? []),
    ),
    activeMemberships: (learnerId: string) =>
      prisma
        .rows('learner_memberships')
        .filter((m) => m.learner_id === learnerId && m.status === 'active'),
    memberships: (learnerId: string) =>
      prisma
        .rows('learner_memberships')
        .filter((m) => m.learner_id === learnerId),
    audits: (action: string) =>
      prisma.rows('audit_logs').filter((a) => a.action === action),
  };
}

export type LearnerMembershipWorld = ReturnType<
  typeof buildLearnerMembershipWorld
>;
