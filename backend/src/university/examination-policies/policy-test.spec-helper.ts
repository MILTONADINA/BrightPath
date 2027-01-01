import { Test } from '@nestjs/testing';
import type { research_policy_events } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ExaminationPoliciesService } from './examination-policies.service';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import type { PolicyCommand } from './policy-command.helper';
import { policyValues, type PolicyFamily } from './policy-values.helper';
import { policyColumns } from './policy-columns.helper';

export const ids = {
  tenant: '10000000-0000-4000-8000-000000000001',
  school: '20000000-0000-4000-8000-000000000001',
  programme: '30000000-0000-4000-8000-000000000001',
  author: '40000000-0000-4000-8000-000000000001',
  approver: '40000000-0000-4000-8000-000000000002',
  draft: '50000000-0000-4000-8000-000000000001',
  published: '50000000-0000-4000-8000-000000000002',
  intent: '60000000-0000-4000-8000-000000000001',
};
export const context: UniversityAuthorizationContext = {
  tenantId: ids.tenant,
  userId: ids.approver,
  roleRows: [{ role: 'admin', organization_id: ids.school }],
  organizationScope: { tenantWide: false, organizationIds: [ids.school] },
};
export const values = {
  decision_vocabularies: { labels: ['institution-label'] },
  examiner_rules: { external_examiner_required: false, viva_required: true },
  supervision_rules: {
    qualifications: ['institution-qualification'],
    capacity: 2,
    co_supervisor_allowed: true,
    requires_proposal_review: true,
    composition: 'institution composition',
    conflict: 'independent clearance',
    continuity: 'institution continuity',
    appeal: 'institution appeal',
  },
  capstone_rules: {
    classification: 'capstone',
    duration_days: 30,
    examiner_requirement: 'external',
    required_authorities: ['ethics', 'privacy'],
    award_includes_assessment: true,
  },
};
/** Every value column empty, as a row of another family stores it. */
const noValues = {
  labels: [],
  external_examiner_required: null,
  viva_required: null,
  qualifications: [],
  capacity: null,
  co_supervisor_allowed: null,
  requires_proposal_review: null,
  composition: null,
  conflict_rule: null,
  continuity: null,
  appeal: null,
  classification: null,
  rationale: null,
  duration_days: null,
  examiner_requirement: null,
  required_authorities: [],
  award_includes_assessment: null,
};
export function command(
  family: PolicyFamily = 'decision_vocabularies',
): PolicyCommand {
  return {
    organizationId: ids.school,
    programmeId: ids.programme,
    family,
    intentId: ids.intent,
    transition: 'draft',
    expectedHeadId: null,
    draftId: null,
    values: values[family],
    reason: 'institution review',
    evidence: [{ reference: 'minutes-1', provenance: 'institution committee' }],
    validFrom: new Date('2030-01-02T00:00:00Z'),
    validTo: new Date('2031-01-01T00:00:00Z'),
  };
}
export function row(
  family: PolicyFamily = 'decision_vocabularies',
  changes: Partial<research_policy_events> = {},
): research_policy_events {
  return {
    id: ids.draft,
    tenant_id: ids.tenant,
    organization_id: ids.school,
    programme_id: ids.programme,
    family,
    revision: 1,
    transition: 'draft',
    previous_id: null,
    draft_id: null,
    actor_id: ids.author,
    reason: 'institution review',
    evidence_references: ['minutes-1'],
    evidence_provenances: ['institution committee'],
    ...noValues,
    ...policyColumns(policyValues(family, values[family])),
    request_digest: '0'.repeat(64),
    valid_from: command().validFrom,
    valid_to: command().validTo,
    intent_id: ids.intent,
    created_at: new Date('2030-01-01T00:00:00Z'),
    ...changes,
  };
}

export async function setup() {
  const events = { findFirst: jest.fn(), create: jest.fn() };
  const projection = () => ({
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ id: ids.published }),
  });
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: ids.programme }]),
    research_policy_events: events,
    decision_vocabularies: projection(),
    examiner_rules: projection(),
    supervision_rules: projection(),
    capstone_rules: projection(),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((work: (db: typeof tx) => Promise<unknown>) =>
      work(tx),
    ),
  };
  const module = await Test.createTestingModule({
    providers: [
      ExaminationPoliciesService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return {
    service: module.get(ExaminationPoliciesService),
    tx,
    events,
  };
}
