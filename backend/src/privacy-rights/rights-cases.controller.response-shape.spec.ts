import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import type { PrivacyActor } from './privacy-rights-scope.helper';
import { privacyMemoryPrisma } from './privacy-rights-shape.spec-helper';
import { RightsCaseDecisionService } from './rights-case-decision.service';
import { RightsCaseIntakeService } from './rights-case-intake.service';
import { RightsCasesController } from './rights-cases.controller';

/**
 * INV-CONTRACT-023: the case list and the verify, decide and appeal
 * transitions publish what RIGHTS_CASE_VIEW_SELECT returns from full
 * `rights_cases` rows (subject digest, dedupe key and intent id never leave).
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SUBJECT = '60000000-0000-4000-8000-000000000001';
const actor: PrivacyActor = {
  tenantId: TENANT,
  userId: '40000000-0000-4000-8000-000000000001',
  scope: { tenantWide: true, organizationIds: [] },
};

function caseRow(id: string, over: Record<string, unknown> = {}) {
  return {
    id,
    tenant_id: TENANT,
    organization_id: null,
    case_type: 'ACCESS',
    status: 'RECEIVED',
    intake_channel: 'SELF_SERVICE',
    requester_authority: 'UNVERIFIED',
    requester_ref: null,
    authority_evidence_ref: null,
    subject_digest: 'd'.repeat(64),
    subject_ref: null,
    intake_reason: null,
    dedupe_key: 'k'.repeat(64),
    jurisdiction_policy_version: null,
    intake_at: new Date('2026-11-01T08:00:00Z'),
    identity_verified_at: null,
    clock_origin_at: null,
    deadline_at: null,
    decision: null,
    decision_reason: null,
    appeal_reason: null,
    version: 1,
    intent_id: '80000000-0000-4000-8000-000000000001',
    recorded_by: actor.userId,
    created_at: new Date('2026-11-01T08:00:00Z'),
    updated_at: new Date('2026-11-01T08:00:00Z'),
    closed_at: null,
    ...over,
  };
}

describe('INV-CONTRACT-023 rights-case responses match their published DTOs', () => {
  it('list pages, verify (verified and denied), decide and appeal', async () => {
    const { prisma, tables } = privacyMemoryPrisma();
    const VERIFIED = 'c0000000-0000-4000-8000-000000000001';
    const DENIED = 'c0000000-0000-4000-8000-000000000002';
    tables.rights_cases.rows.push(
      caseRow(VERIFIED, { jurisdiction_policy_version: 'ke-dpa-2019' }),
      caseRow(DENIED, { intake_reason: 'Please send my records' }),
    );
    tables.students.rows.push({ id: SUBJECT, tenant_id: TENANT });
    const decisions = new RightsCaseDecisionService(prisma as never);
    const verified = await decisions.verifyIdentity(actor, VERIFIED, {
      expected_version: 1,
      requester_authority: 'SUBJECT',
      authority_evidence_ref: 'national-id-check',
      subject_ref: SUBJECT,
    } as never);
    const denied = await decisions.verifyIdentity(actor, DENIED, {
      expected_version: 1,
      requester_authority: 'UNRELATED',
      subject_ref: SUBJECT,
      authority_evidence_ref: 'ev-1',
    } as never);
    const decided = await decisions.decide(actor, VERIFIED, {
      expected_version: 2,
      decision: 'GRANTED',
      reason: 'Identity verified',
      stores: ['DATABASE'],
    } as never);
    const appealed = await decisions.appeal(actor, DENIED, {
      expected_version: 2,
      reason: 'I am the parent',
    } as never);
    expect([verified.status, denied.status, decided.status]).toEqual([
      'IDENTITY_VERIFIED',
      'DECIDED',
      'FULFILLING',
    ]);
    const intake = new RightsCaseIntakeService(prisma as never);
    const page = await intake.list(actor, { limit: 1 } as never);
    const last = await intake.list(actor, {
      limit: 1,
      cursor: page.meta.nextCursor ?? undefined,
    } as never);
    expect(page.meta.hasMore).toBe(true);
    expect(last.meta.nextCursor).toBeNull();
    const mismatches = [
      ...[page, last].flatMap((body) =>
        routeResponseMismatches(RightsCasesController, 'list', body),
      ),
      ...[verified, denied].flatMap((body) =>
        routeResponseMismatches(RightsCasesController, 'verify', body),
      ),
      ...routeResponseMismatches(RightsCasesController, 'decide', decided),
      ...routeResponseMismatches(RightsCasesController, 'appeal', appealed),
    ];
    expect(mismatches).toEqual([]);
  });
});
