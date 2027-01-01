import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';
import {
  CAPSTONE_AUTHORITIES,
  CAPSTONE_STEPS,
  capstoneAwardContribution,
  capstoneProgression,
  evaluateCapstoneActivity,
  type CapstoneAuthority,
  type CapstoneRule,
  type CapstoneStep,
} from './research-capstone.helper';
import {
  inForceRowId,
  publicationInForce,
} from './examination-policies/published-policy.helper';

type CapstoneDb = Pick<
  PrismaService,
  | 'capstone_rules'
  | 'research_policy_events'
  | 'research_proposal_versions'
  | 'supervisor_assignments'
  | 'research_progress_records'
  | 'research_thesis_submissions'
  | 'research_defence_records'
  | 'research_ethics_approvals'
  | 'research_results'
>;

export interface LoadedCapstoneRule {
  readonly rule: CapstoneRule;
  /** Null: the programme has not decided (the award never consumes the assessment). */
  readonly awardIncludesAssessment: boolean | null;
}

/** Stable codes the gate returns; mapped to registered errors by capstoneDenial. */
export const CAPSTONE_CODES = {
  RULE_NOT_CONFIGURED: 'CAPSTONE_RULE_NOT_CONFIGURED',
  AUTHORITY_MISSING: 'CAPSTONE_AUTHORITY_MISSING',
  STEP_PENDING: 'CAPSTONE_STEP_PENDING',
} as const;

export type CapstoneGate =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: (typeof CAPSTONE_CODES)[keyof typeof CAPSTONE_CODES];
      readonly missing: readonly string[];
    };

const EXAMINER_REQUIREMENTS = ['external', 'internal', 'none'] as const;

function isAuthority(value: string): value is CapstoneAuthority {
  return (CAPSTONE_AUTHORITIES as readonly string[]).includes(value);
}

/** The capstone rule in force for the project's programme, or null when none is current. */
export async function loadCapstoneRule(
  db: Pick<PrismaService, 'capstone_rules' | 'research_policy_events'>,
  project: ResearchProjectInScope,
  now: Date,
): Promise<LoadedCapstoneRule | null> {
  const row = await db.capstone_rules.findFirst({
    where: {
      id: await inForceRowId(db, project, 'capstone_rules', now),
      tenant_id: project.tenantId,
      organization_id: project.organizationId,
      programme_id: project.programId,
      valid_from: { lte: now },
      OR: [{ valid_to: null }, { valid_to: { gt: now } }],
    },
    orderBy: { version: 'desc' },
  });
  if (!row) return null;
  const examiner = EXAMINER_REQUIREMENTS.find(
    (value) => value === row.examiner_requirement,
  );
  return {
    rule: {
      version: String(row.version),
      durationDays: row.duration_days,
      // An unknown stored value is not a decision: it stays null (fail closed).
      examinerRequirement: examiner ?? null,
      requiredAuthorities: row.required_authorities.filter(isAuthority),
    },
    awardIncludesAssessment: row.award_includes_assessment,
  };
}

/**
 * The steps already done, each read from the record that proves it. A step with no
 * record is not done; nothing is inferred from the level label.
 */
export async function loadCompletedCapstoneSteps(
  db: CapstoneDb,
  project: ResearchProjectInScope,
  now: Date,
): Promise<CapstoneStep[]> {
  const scope = {
    tenant_id: project.tenantId,
    organization_id: project.organizationId,
    project_id: project.id,
  };
  const [proposal, assignment, progress, report, presentation] =
    await Promise.all([
      db.research_proposal_versions.count({
        where: { ...scope, transition: 'approved' },
      }),
      db.supervisor_assignments.count({
        where: {
          ...scope,
          valid_from: { lte: now },
          OR: [{ valid_to: null }, { valid_to: { gt: now } }],
        },
      }),
      db.research_progress_records.count({ where: scope }),
      db.research_thesis_submissions.count({ where: scope }),
      db.research_defence_records.count({
        where: { ...scope, attendance: 'attended' },
      }),
    ]);
  const counts: Record<CapstoneStep, number> = {
    proposal,
    supervisor_assignment: assignment,
    research_or_development: progress,
    report_submission: report,
    presentation,
  };
  return CAPSTONE_STEPS.filter((step) => counts[step] > 0);
}

/**
 * The authorities held for the capstone activity. Only ethics has a source record
 * (an active, in-window ethics approval). safety, privacy, ip, accessibility and
 * integrity have no source table yet, so they are never held and block an activity
 * whose rule requires them.
 */
export async function loadHeldCapstoneAuthorities(
  db: Pick<PrismaService, 'research_ethics_approvals'>,
  project: ResearchProjectInScope,
  now: Date,
): Promise<CapstoneAuthority[]> {
  const ethics = await db.research_ethics_approvals.count({
    where: {
      tenant_id: project.tenantId,
      organization_id: project.organizationId,
      project_id: project.id,
      state: 'active',
      valid_from: { lte: now },
      OR: [{ valid_to: null }, { valid_to: { gt: now } }],
    },
  });
  return ethics > 0 ? ['ethics'] : [];
}

/**
 * No rule was loaded: is this programme free of a capstone gate? Yes when a
 * non_capstone publication is in force, or when no capstone publication has
 * taken effect and no capstone rule is stored. Anything else is a programme
 * whose rule is not in force now.
 */
async function capstoneUngated(
  db: Pick<PrismaService, 'capstone_rules' | 'research_policy_events'>,
  project: ResearchProjectInScope,
  now: Date,
): Promise<boolean> {
  const inForce = await publicationInForce(db, project, 'capstone_rules', now);
  if (inForce) return inForce.classification === 'non_capstone';
  const scope = {
    tenant_id: project.tenantId,
    organization_id: project.organizationId,
    programme_id: project.programId,
  };
  const published = await db.research_policy_events.count({
    where: {
      ...scope,
      family: 'capstone_rules',
      transition: 'publish',
      valid_from: { lte: now },
    },
  });
  if (published > 0) return false;
  return (await db.capstone_rules.count({ where: scope })) === 0;
}

/**
 * Gate for the presentation (the defence record write). A programme that is free of
 * a capstone gate (capstoneUngated) passes. A programme with a capstone rule but
 * none in force, or whose rule in force is undecided, refuses (never a default). A missing required authority or a pending predecessor refuses.
 */
export async function capstonePresentationGate(
  db: CapstoneDb,
  project: ResearchProjectInScope,
  now: Date,
): Promise<CapstoneGate> {
  const loaded = await loadCapstoneRule(db, project, now);
  if (!loaded) {
    return (await capstoneUngated(db, project, now))
      ? { ok: true }
      : {
          ok: false,
          code: CAPSTONE_CODES.RULE_NOT_CONFIGURED,
          missing: [],
        };
  }
  const held = await loadHeldCapstoneAuthorities(db, project, now);
  const activity = evaluateCapstoneActivity(loaded.rule, held);
  if (!activity.allowed) {
    return {
      ok: false,
      code:
        activity.code === 'RULE_NOT_CONFIGURED'
          ? CAPSTONE_CODES.RULE_NOT_CONFIGURED
          : CAPSTONE_CODES.AUTHORITY_MISSING,
      missing: activity.missing,
    };
  }
  const completed = await loadCompletedCapstoneSteps(db, project, now);
  const steps = capstoneProgression(completed);
  if (steps.presentation === 'pending') {
    const pending = CAPSTONE_STEPS.filter(
      (step) => step !== 'presentation' && steps[step] !== 'done',
    );
    return { ok: false, code: CAPSTONE_CODES.STEP_PENDING, missing: pending };
  }
  return { ok: true };
}

export function isCapstoneCode(code: string): boolean {
  return (Object.values(CAPSTONE_CODES) as string[]).includes(code);
}

/** Closed mapping from a gate code to the registered error code. */
export function capstoneDenial(
  code: string,
  missing: readonly string[] = [],
): DomainException {
  if (code === CAPSTONE_CODES.RULE_NOT_CONFIGURED) {
    return new DomainException(
      ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
      'The programme capstone rule is not configured; the activity is refused',
    );
  }
  if (code === CAPSTONE_CODES.AUTHORITY_MISSING) {
    return new DomainException(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
      'A required capstone authority is not held',
      { missingDecision: missing.join(',') },
    );
  }
  return new DomainException(
    ErrorCode.RESEARCH_CAPSTONE_STEP_PENDING,
    'A predecessor capstone step is not complete',
    { pendingSteps: missing.join(',') },
  );
}

/**
 * The award contribution under the exact published rule (FR-021 / US-77.12). The
 * issued board result is the authorised assessment result; it counts only once the
 * presentation step is done, and only when the rule says the award includes the
 * assessment. No rule, or an undecided rule, contributes nothing.
 */
export async function capstoneAwardFor(
  db: CapstoneDb,
  project: ResearchProjectInScope,
  now: Date,
  resultIssued: boolean,
): Promise<{ ruleVersion: string | null; contributes: boolean }> {
  const loaded = await loadCapstoneRule(db, project, now);
  if (!loaded) return { ruleVersion: null, contributes: false };
  const completed = await loadCompletedCapstoneSteps(db, project, now);
  const award = capstoneAwardContribution(
    {
      assessmentResultApproved:
        resultIssued && completed.includes('presentation'),
    },
    loaded.awardIncludesAssessment,
  );
  return { ruleVersion: loaded.rule.version, contributes: award.contributes };
}

/** The status read: progression, activity verdict and the award contribution. */
export async function capstoneStatusView(
  db: CapstoneDb,
  project: ResearchProjectInScope,
  now: Date,
) {
  const loaded = await loadCapstoneRule(db, project, now);
  const completed = await loadCompletedCapstoneSteps(db, project, now);
  const held = await loadHeldCapstoneAuthorities(db, project, now);
  const activity = evaluateCapstoneActivity(loaded ? loaded.rule : null, held);
  const issued = await db.research_results.count({
    where: {
      tenant_id: project.tenantId,
      organization_id: project.organizationId,
      project_id: project.id,
    },
  });
  const award = await capstoneAwardFor(db, project, now, issued > 0);
  return {
    project_id: project.id,
    rule_version: award.ruleVersion,
    steps: capstoneProgression(completed),
    activity: activity.allowed
      ? { allowed: true, code: null, missing: [] }
      : { allowed: false, code: activity.code, missing: [...activity.missing] },
    award_contributes: award.contributes,
  };
}
