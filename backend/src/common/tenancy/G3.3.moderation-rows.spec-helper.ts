/**
 * INV-TENANCY-099, feature 09 FR-024.b and FR-024.d: the nine moderation rows.
 * The real controller, service and stored-grant reader over a double. The grant
 * is held at the school of the case; the author's appeal asks no grant.
 * merge-receipts/verifier-b0101-moderation.json; supervisor ruling 2026-12-23,
 * owner confirms before main.
 */
import { randomUUID } from 'node:crypto';
import {
  adoptCarriedSnapshot,
  carrySnapshot,
} from '../../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { CommModerationCaseListService } from '../../communication/moderation/comm-moderation-case-list.service';
import { CommModerationCasesController } from '../../communication/moderation/comm-moderation-cases.controller';
import { CommModerationController } from '../../communication/moderation/comm-moderation.controller';
import { CommModerationDecisionsController } from '../../communication/moderation/comm-moderation-decisions.controller';
import { CommModerationRemedyTargetsController } from '../../communication/moderation/comm-moderation-remedy-targets.controller';
import { CommModerationRemedyTargetsService } from '../../communication/moderation/comm-moderation-remedy-targets.service';
import { CommModerationService } from '../../communication/moderation/comm-moderation.service';
import {
  AUTHOR,
  caseWorld,
  MODERATOR,
  OTHER_PERSON,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
} from '../../communication/moderation/fr-024b-case-school.spec-helper';
import { StoredCommCapabilityGrants } from '../../communication/outbox/comm-stored-grants';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import { outcome, requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

type Act =
  | 'list'
  | 'read'
  | 'triage'
  | 'decision'
  | 'appeal'
  | 'appeal_outcome'
  | 'remedy_targets'
  | 'restrict'
  | 'restore';

interface Attempt {
  school?: string;
  tenant?: string;
  actor?: string;
  support?: boolean;
  revoked?: boolean;
  /** The caller recorded the decision of the case. */
  decider?: boolean;
}

const CAPABILITY: Record<Exclude<Act, 'appeal'>, string> = {
  list: 'communication.moderation.triage',
  read: 'communication.moderation.view',
  triage: 'communication.moderation.triage',
  decision: 'communication.moderation.decide',
  appeal_outcome: 'communication.moderation.appeal.resolve',
  remedy_targets: 'communication.moderation.restore',
  restrict: 'communication.moderation.restrict',
  restore: 'communication.moderation.restore',
};

const BEFORE: Record<Act, [string, string][]> = {
  list: [],
  read: [],
  triage: [],
  decision: [['TRIAGE', 'accept']],
  appeal: [['DECISION', 'violation']],
  appeal_outcome: [
    ['DECISION', 'violation'],
    ['APPEAL', 'filed'],
  ],
  restrict: [['DECISION', 'violation']],
  remedy_targets: [
    ['DECISION', 'violation'],
    ['APPEAL', 'filed'],
    ['OUTCOME', 'upheld'],
  ],
  restore: [
    ['DECISION', 'violation'],
    ['APPEAL', 'filed'],
    ['OUTCOME', 'upheld'],
  ],
};

async function attempt(act: Act, a: Attempt = {}): Promise<string> {
  const world = caseWorld();
  world.stepUp();
  const actor = a.actor ?? (act === 'appeal' ? AUTHOR : MODERATOR);
  if (act !== 'appeal') {
    const grant = world.named(CAPABILITY[act], {
      organization_id: a.school ?? SCHOOL,
    });
    if (a.revoked) world.revoke(grant);
  }
  const report = world.report({ conversationSchool: SCHOOL });
  let decision = '';
  BEFORE[act].forEach(([kind, result], index) => {
    const id = randomUUID();
    if (kind === 'DECISION') decision = id;
    world.rows('comm_moderation_steps').push({
      id,
      tenant_id: world.tenant,
      report_id: report,
      seq: index + 1,
      kind,
      outcome: result,
      actor_id: a.decider && kind === 'DECISION' ? actor : OTHER_PERSON,
      reasons: 'x',
      created_at: new Date(),
    });
  });
  const prisma = asPrisma(world.db);
  const grants = new StoredCommCapabilityGrants(prisma);
  const user = {
    sub: actor,
    tenant_id: a.tenant ?? world.tenant,
    ...(a.support ? { actorSub: OTHER_PERSON } : {}),
  };
  carrySnapshot(user, {
    kind: 'request',
    subjectId: actor,
    sessionId: 'session-1',
    mfa: { sessionProven: true },
  } as never);
  const req = { user } as never;
  adoptCarriedSnapshot(req);
  const service = new CommModerationService(prisma, grants);
  const steps = new CommModerationController(service);
  const decisions = new CommModerationDecisionsController(service);
  const said = { intent_id: randomUUID(), reasons: 'seen' };
  const version = BEFORE[act].length;
  const run: Record<Act, () => Promise<unknown>> = {
    list: () =>
      new CommModerationCasesController(
        new CommModerationCaseListService(prisma, grants),
      ).list({}, req),
    read: () => steps.view(report, req),
    triage: () => steps.triage(report, { ...said, outcome: 'accept' }, req),
    decision: () =>
      steps.decide(report, { ...said, outcome: 'violation' }, req),
    appeal: () => steps.appeal(report, said, req),
    appeal_outcome: () =>
      steps.resolveAppeal(
        report,
        { ...said, outcome: 'upheld', reviewed_version: version },
        req,
      ),
    remedy_targets: () =>
      new CommModerationRemedyTargetsController(
        new CommModerationRemedyTargetsService(prisma, grants),
      ).list(decision, req),
    restrict: () =>
      decisions.restrict(
        decision,
        {
          ...said,
          scope: 'conversation_send',
          duration_hours: 1,
          conditions: 'x',
          notice: 'x',
          reviewed_version: version,
        },
        req,
      ),
    restore: () =>
      decisions.restore(
        decision,
        {
          ...said,
          remedies: [{ kind: 'participant_access', target_ref: AUTHOR }],
        },
        req,
      ),
  };
  let listed = '';
  return outcome(
    async () => {
      const answer = (await run[act]()) as { data?: unknown[] };
      if (act === 'list') listed = ` ${answer.data?.length}`;
    },
    () => `ADMIT${listed}`,
  );
}

const CONTROLLER: Record<Act, unknown> = {
  list: CommModerationCasesController,
  read: CommModerationController,
  triage: CommModerationController,
  decision: CommModerationController,
  appeal: CommModerationController,
  appeal_outcome: CommModerationController,
  remedy_targets: CommModerationRemedyTargetsController,
  restrict: CommModerationDecisionsController,
  restore: CommModerationDecisionsController,
};

function prover(act: Exclude<Act, 'appeal'>): Prover {
  return async (route) => {
    requireGuard(route, SupabaseGuard);
    if (route.controller !== CONTROLLER[act])
      throw new Error(`${route.binding}: not the moderation ${act} route`);
    const list = act === 'list';
    const apart = act === 'appeal_outcome' || act === 'restrict';
    return {
      actual: {
        positive: await attempt(act),
        sibling: await attempt(act, { school: SIBLING }),
        foreignTenant: await attempt(act, { tenant: OTHER_TENANT }),
        impersonated: await attempt(act, { support: true }),
        revoked: await attempt(act, { revoked: true }),
        ...(apart
          ? { ownDecision: await attempt(act, { decider: true }) }
          : {}),
      },
      expected: {
        positive: list ? 'ADMIT 1' : 'ADMIT',
        sibling: list ? 'ADMIT 0' : '404',
        foreignTenant: '403',
        impersonated: '403',
        revoked: '403',
        ...(apart ? { ownDecision: '403' } : {}),
      },
    };
  };
}

const proveAppeal: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  if (route.controller !== CONTROLLER.appeal)
    throw new Error(`${route.binding}: not the moderation appeal route`);
  return {
    actual: {
      author: await attempt('appeal'),
      anotherPerson: await attempt('appeal', { actor: MODERATOR }),
      foreignTenant: await attempt('appeal', { tenant: OTHER_TENANT }),
      impersonated: await attempt('appeal', { support: true }),
    },
    expected: {
      author: 'ADMIT',
      anotherPerson: '403',
      foreignTenant: '404',
      impersonated: '403',
    },
  };
};

export const MODERATION_PROVERS = {
  MODERATION_LIST: prover('list'),
  MODERATION_READ: prover('read'),
  MODERATION_TRIAGE: prover('triage'),
  MODERATION_DECISION: prover('decision'),
  MODERATION_APPEAL: proveAppeal,
  MODERATION_APPEAL_OUTCOME: prover('appeal_outcome'),
  MODERATION_REMEDY_TARGETS: prover('remedy_targets'),
  MODERATION_RESTRICT: prover('restrict'),
  MODERATION_RESTORE: prover('restore'),
};
