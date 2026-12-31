import { CommAudienceController } from '../../communication/audiences/comm-audience.controller';
import { CommAudienceDraftService } from '../../communication/audiences/comm-audience-draft.service';
import { CommAudiencePublishService } from '../../communication/audiences/comm-audience-publish.service';
import { CommAudienceReadService } from '../../communication/audiences/comm-audience-read.service';
import { CommQuietHoursDraftService } from '../../communication/quiet-hours-policy/comm-quiet-hours-draft.service';
import { CommQuietHoursPolicyController } from '../../communication/quiet-hours-policy/comm-quiet-hours-policy.controller';
import { CommQuietHoursReadService } from '../../communication/quiet-hours-policy/comm-quiet-hours-read.service';
import { CommQuietHoursSignService } from '../../communication/quiet-hours-policy/comm-quiet-hours-sign.service';
import { ConductSafetyAssignmentReadController } from '../../disciplinary/conduct/conduct-safety-assignment-read.controller';
import { ConductSafetyAssignmentReadService } from '../../disciplinary/conduct/conduct-safety-assignment-read.service';
import { DutyRulesService } from '../../auth/duty-conflicts/duty-rules.service';
import { SchoolDutyRulesController } from '../../auth/duty-conflicts/duty-rules-school.controller';
import {
  world,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  OTHER,
} from '../../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../../approver-grants/approver-families';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import {
  DUTY_RULE_AUTHORITY,
  DUTY_RULE_APPROVER_FAMILY,
} from '../../auth/duty-conflicts/duty-rule-authority.port';
import { NamedApproverDutyRuleAuthority } from '../../auth/duty-conflicts/duty-rule-named-approver.authority';
import { COMM_SCHOOL_APPROVERS } from '../../communication/audiences/comm-approver.port';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
} from '../../communication/outbox/comm-capability-grants';
import {
  admission,
  RESOURCE,
  scenarios,
  type Attempt,
} from './G3.3.admission-http.spec-helper';
import { requireHandler, type Prover } from './G3.3.row-kit.spec-helper';

function nominated(attempt: Attempt, family: string) {
  const w = world();
  w.db.user_roles.rows.length = 0;
  w.seed({ principal_id: PERSON, role: 'teacher', operations: [] });
  if (attempt !== 'noGrant') {
    const row = w.nominated({
      operations: [approverOperation(family)],
      organization_id: attempt === 'foreign' ? SIBLING : SCHOOL,
    });
    if (attempt === 'afterRevocation')
      w.db.access_grant_revocations.rows.push({ ...scope, grant_id: row.id });
  }
  return w.db;
}

const scope = { tenant_id: TENANT, organization_id: SCHOOL };
export const proveSafetyList: Prover = async (route) => {
  requireHandler(route, ConductSafetyAssignmentReadController, 'list');
  return scenarios(async (attempt) => {
    const db = nominated(attempt, 'conduct.safety_appointments');
    const reached = jest.fn(() => Promise.resolve([]));
    return admission(route, attempt, {
      controller: ConductSafetyAssignmentReadController,
      principal: PERSON,
      tenant: TENANT,
      school: SCHOOL,
      prisma: { ...db, conduct_safety_assignments: { findMany: reached } },
      reached,
      providers: [NamedApproverService, ConductSafetyAssignmentReadService],
    });
  });
};

/** A live school approver may read drafts even when no drafter is bound. */
export const proveSchoolDuty: Prover = async (route) => {
  requireHandler(route, SchoolDutyRulesController, 'list');
  return scenarios(async (attempt) => {
    const db = nominated(attempt, DUTY_RULE_APPROVER_FAMILY);
    const reached = jest.fn();
    const query = db.$queryRaw;
    Object.assign(db, {
      $queryRaw: (
        sql: TemplateStringsArray | { text: string; values: unknown[] },
        ...args: unknown[]
      ) => {
        if ('text' in sql) return query(sql);
        const text = sql.join('?');
        if (text.includes('FROM public.schools'))
          return Promise.resolve(
            args[0] === TENANT && args[1] === SCHOOL ? [{}] : [],
          );
        if (!text.includes('public.access_duty_school_rule_'))
          return Promise.resolve([]);
        if (!args.includes(TENANT) || !args.includes(SCHOOL))
          throw new Error('Missing school scope');
        if (text.includes('MAX(version_no)'))
          return Promise.resolve([{ version_no: 0 }]);
        if (text.includes('SELECT d.*') && text.includes('rule_drafts d')) {
          reached();
          return Promise.resolve([]);
        }
        return Promise.resolve([]);
      },
    });
    return admission(route, attempt, {
      controller: SchoolDutyRulesController,
      principal: PERSON,
      tenant: TENANT,
      school: SCHOOL,
      prisma: db,
      reached,
      providers: [
        NamedApproverService,
        DutyRulesService,
        {
          provide: DUTY_RULE_AUTHORITY,
          useClass: NamedApproverDutyRuleAuthority,
        },
      ],
    });
  });
};

/** The installed author port refuses. A live school nomination admits reads and decisions. */
export const proveCommDecision: Prover = async (route) => {
  const audience = route.controller === CommAudienceController;
  if (audience)
    requireHandler(
      route,
      CommAudienceController,
      'listDrafts',
      'listDraftMembers',
      'listPublished',
      'publish',
    );
  else
    requireHandler(
      route,
      CommQuietHoursPolicyController,
      'listDrafts',
      'listSigned',
      'sign',
    );
  const method = route.handler.name;
  return scenarios(async (attempt) => {
    const db = nominated(
      attempt,
      audience ? 'communication.audience' : 'communication.quiet_hours',
    );
    const prior = {
      ...scope,
      id: OTHER,
      draft_id: RESOURCE,
      version: 1,
      channel: 'sms',
      effective_from: new Date(0),
    };
    const drafts = table(
      method === 'listDraftMembers' ? [{ ...scope, id: RESOURCE }] : [],
      [],
    );
    const members = table([], []);
    const published = table(
      method === 'publish'
        ? [{ ...prior, published_by: PERSON, publish_intent_id: RESOURCE }]
        : [],
      [],
    );
    const signed = table(
      method === 'sign'
        ? [{ ...prior, signed_off_by: PERSON, sign_intent_id: RESOURCE }]
        : [],
      [],
    );
    Object.assign(db, {
      comm_audience_drafts: drafts,
      comm_audience_draft_members: members,
      comm_dispatch_audiences: published,
      comm_quiet_hours_policies: signed,
      comm_quiet_hours_policy_drafts: drafts,
    });
    const decision = jest.fn();
    const lookup = signed.findFirst;
    signed.findFirst = jest.fn(async (a: Parameters<typeof lookup>[0]) => {
      if (a.where?.sign_intent_id === RESOURCE) decision();
      return lookup(a);
    });
    const reached =
      method === 'publish'
        ? published.findFirst
        : method === 'sign'
          ? decision
          : method === 'listDraftMembers'
            ? members.count
            : method === 'listDrafts'
              ? drafts.count
              : audience
                ? published.count
                : signed.count;
    return admission(route, attempt, {
      controller: audience
        ? CommAudienceController
        : CommQuietHoursPolicyController,
      principal: PERSON,
      tenant: TENANT,
      school: SCHOOL,
      prisma: db,
      reached,
      providers: [
        NamedApproverService,
        { provide: COMM_SCHOOL_APPROVERS, useExisting: NamedApproverService },
        {
          provide: COMM_CAPABILITY_GRANTS,
          useClass: DenyAllCommCapabilityGrants,
        },
        CommAudienceDraftService,
        CommAudiencePublishService,
        CommAudienceReadService,
        CommQuietHoursDraftService,
        CommQuietHoursSignService,
        CommQuietHoursReadService,
      ],
    });
  });
};
