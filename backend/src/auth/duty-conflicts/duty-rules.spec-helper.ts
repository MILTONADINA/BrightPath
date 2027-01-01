import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DUTY_RULE_AUTHORITY,
  type DutyRuleAuthority,
} from './duty-rule-authority.port';
import { DutyRulesService } from './duty-rules.service';
import { built } from './injected-double.spec-helper';
import {
  type ApprovalRecord,
  type DraftRecord,
  type DutyRuleActor,
  type DutyRuleRepository,
  type DutyRuleScope,
  type PublicationRecord,
} from './duty-rules.types';

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const SCHOOL = '20000000-0000-4000-8000-00000000000a';
export const DRAFTER = '30000000-0000-4000-8000-000000000001';
export const APPROVER = '30000000-0000-4000-8000-000000000002';
export const PUBLISHER = '30000000-0000-4000-8000-000000000003';
export const STRANGER = '30000000-0000-4000-8000-000000000009';

export const PLATFORM_SCOPE: DutyRuleScope = { kind: 'PLATFORM' };
export const SCHOOL_SCOPE: DutyRuleScope = {
  kind: 'SCHOOL',
  tenantId: TENANT,
  organizationId: SCHOOL,
};

export function dutySnapshot(
  subjectId: string,
  sessionId: string,
  tenantId = TENANT,
  leafSchoolId = SCHOOL,
  sessionProven = true,
  verifiedAtMs = Date.now(),
) {
  return {
    kind: 'request',
    subjectId,
    sessionId,
    tenantId,
    leafSchoolId,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: sessionProven ? ('aal2' as const) : ('aal1' as const),
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: new Date().toISOString(),
    mfa: {
      sessionProven,
      factor: sessionProven ? { id: 'factor', version: 1, verifiedAtMs } : null,
    },
  };
}

export function ruleActor(
  principalId: string,
  overrides: Partial<DutyRuleActor> = {},
): DutyRuleActor {
  return {
    principalId,
    sessionId: `session-${principalId}`,
    impersonated: false,
    ...overrides,
  };
}

/** Test authority: names are explicit sets; nobody is implied. */
export class FakeAuthority implements DutyRuleAuthority {
  operators = new Set([DRAFTER, APPROVER, PUBLISHER]);
  drafters = new Set([DRAFTER]);
  approvers = new Set([DRAFTER, APPROVER, PUBLISHER]);
  /** The session each person has stepped up; a session is never shared. */
  steppedUp = new Set(
    [DRAFTER, APPROVER, PUBLISHER].map((id) => `${id}/session-${id}`),
  );
  isPlatformOperator = jest.fn((person: string) =>
    Promise.resolve(this.operators.has(person)),
  );
  hasFreshStepUp = jest.fn((a: DutyRuleActor) =>
    Promise.resolve(this.steppedUp.has(`${a.principalId}/${a.sessionId}`)),
  );
  mayDraftSchoolRules = jest.fn((_school: string, person: string) =>
    Promise.resolve(this.drafters.has(person)),
  );
  isNamedApprover = jest.fn(
    (_school: string, _family: string, person: string) =>
      Promise.resolve(this.approvers.has(person)),
  );
}

/** Append-only in-memory repository with the database's unique keys. */
export class MemoryDutyRuleRepository implements DutyRuleRepository {
  drafts: DraftRecord[] = [];
  approvals: ApprovalRecord[] = [];
  publications: PublicationRecord[] = [];
  schoolKnown = true;

  scopeExists() {
    return Promise.resolve(this.schoolKnown);
  }
  findDraft(id: string) {
    return Promise.resolve(this.drafts.find((d) => d.id === id) ?? null);
  }
  findDraftByIntent(
    intentId: string,
    equivalent?: { author: string; digest: string },
  ) {
    return Promise.resolve(
      this.drafts.find((d) => d.intent_id === intentId) ??
        this.drafts.find(
          (d) =>
            d.drafted_by === equivalent?.author &&
            d.request_digest === equivalent.digest,
        ) ??
        null,
    );
  }
  findApproval(draftId: string) {
    return Promise.resolve(
      this.approvals.find((a) => a.draft_id === draftId) ?? null,
    );
  }
  findApprovalByIntent(intentId: string) {
    return Promise.resolve(
      this.approvals.find((a) => a.intent_id === intentId) ?? null,
    );
  }
  findPublication(draftId: string) {
    return Promise.resolve(
      this.publications.find((p) => p.draft_id === draftId) ?? null,
    );
  }
  findPublicationByIntent(intentId: string) {
    return Promise.resolve(
      this.publications.find((p) => p.intent_id === intentId) ?? null,
    );
  }
  latestVersionNo() {
    return Promise.resolve(
      Math.max(0, ...this.publications.map((p) => p.version_no)),
    );
  }
  async insertDraft(input: Omit<DraftRecord, 'id' | 'drafted_at'>) {
    if (await this.findDraftByIntent(input.intent_id)) return null;
    const row = { ...input, id: randomUUID(), drafted_at: new Date() };
    this.drafts.push(row);
    return row;
  }
  async insertApproval(
    input: Omit<ApprovalRecord, 'approved_at'> & { drafted_by: string },
  ) {
    if (
      (await this.findApproval(input.draft_id)) ||
      (await this.findApprovalByIntent(input.intent_id))
    ) {
      return null;
    }
    const row = { ...input, approved_at: new Date() };
    this.approvals.push(row);
    return row;
  }
  async insertPublication(
    input: Omit<PublicationRecord, 'published_at' | 'effective_from'> & {
      drafted_by: string;
      effective_from: Date | null;
    },
  ) {
    if (
      (await this.findPublication(input.draft_id)) ||
      (await this.findPublicationByIntent(input.intent_id)) ||
      this.publications.some((p) => p.version_no === input.version_no)
    ) {
      return null;
    }
    const now = new Date();
    const row = {
      ...input,
      published_at: now,
      effective_from: input.effective_from ?? now,
    };
    this.publications.push(row);
    return row;
  }
  listDrafts({ take, cursor }: { take: number; cursor?: string }) {
    return Promise.resolve(
      this.drafts
        .slice(
          0,
          cursor ? this.drafts.findIndex((d) => d.id === cursor) : undefined,
        )
        .reverse()
        .slice(0, take),
    );
  }
}

/** The service as Nest builds it over a client double and an authority. */
export function dutyRulesServiceOver(
  client: object,
  authority: DutyRuleAuthority,
): Promise<DutyRulesService> {
  return built(
    DutyRulesService,
    [PrismaService, client],
    [DUTY_RULE_AUTHORITY, authority],
  );
}

export async function serviceHarness() {
  const authority = new FakeAuthority();
  const repo = new MemoryDutyRuleRepository();
  // What the decisions run in; the repository above answers inside it.
  const tx = {};
  const service = await dutyRulesServiceOver(
    { $transaction: (run: (client: object) => Promise<unknown>) => run(tx) },
    authority,
  );
  jest.spyOn(service, 'repository').mockReturnValue(repo);
  const draft = (
    scope: DutyRuleScope = SCHOOL_SCOPE,
    who = DRAFTER,
    overrides: Record<string, unknown> = {},
  ) =>
    service.draft(ruleActor(who), scope, {
      intent_id: randomUUID(),
      base_version: 0,
      reason: 'Preparer and approver must differ',
      pairs: [
        { operation_a: 'finance.approve', operation_b: 'finance.prepare' },
      ],
      ...overrides,
    });
  return { authority, repo, service, draft, tx };
}
