/** The eleven research capability routes, one act each (feature 30 FR-098). */
import { randomUUID } from 'node:crypto';
import {
  APPOINTMENT,
  APPROVAL,
  DATA_GRANT,
  EXAMINER,
  INTERVAL,
  PROJECT,
  SUPERVISOR,
  approvalBody,
  type Campus,
} from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import {
  END,
  OTHER,
  SCHOOL,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';

export const BASE = `/university/research/${PROJECT}`;

export interface Act {
  act: string;
  /** FR-098: the catalogue operation that binds the route. */
  operation: string;
  family: string;
  path: string;
  /** Absent for a read. */
  body?: () => object;
  outcome: object;
  /** Rows the act would write or change, compared before and after. */
  state: keyof Campus['research'];
  arrange?: (at: Campus) => void;
}

export const ETHICS_FAMILY = 'university.research_ethics_approval';
const SUPERVISOR_FAMILY = 'university.research_supervisor_assignment';
const EXAMINER_FAMILY = 'university.research_examiner_appointment';
const RESULT_FAMILY = 'university.research_result_issue';
export const GRANT_FAMILY = 'university.research_data_grant_issue';

const intent = () => ({ intent_id: randomUUID() });

export const ACTS: Act[] = [
  {
    act: 'records an ethics approval',
    operation: 'university.research_ethics_approval.record',
    family: ETHICS_FAMILY,
    path: `${BASE}/ethics-approvals`,
    body: approvalBody,
    outcome: { project_id: PROJECT, state: 'active' },
    state: 'research_ethics_approvals',
  },
  {
    act: 'revokes an ethics approval',
    operation: 'university.research_ethics_approval.revoke',
    family: ETHICS_FAMILY,
    path: `${BASE}/ethics-approvals/${APPROVAL}/revoke`,
    body: intent,
    outcome: { id: APPROVAL, state: 'revoked' },
    state: 'research_ethics_approvals',
    arrange: (at) => at.open(),
  },
  {
    act: 'assigns a supervisor',
    operation: 'university.research_supervisor_assignment.record',
    family: SUPERVISOR_FAMILY,
    path: `${BASE}/supervisors`,
    body: () => ({
      ...intent(),
      supervisor_id: SUPERVISOR,
      role: 'supervisor',
      proposal_version: 1,
      reason: 'Appointed by the school',
    }),
    outcome: { supervisor_id: SUPERVISOR },
    state: 'supervisor_assignments',
  },
  {
    act: "reads a supervisor's capacity",
    operation: 'university.research_supervision_capacity.read',
    family: SUPERVISOR_FAMILY,
    path: `${BASE}/supervision-capacity?supervisor_id=${SUPERVISOR}`,
    outcome: { project_id: PROJECT, supervisor_id: SUPERVISOR },
    state: 'supervisor_assignments',
  },
  {
    act: 'issues a research result',
    operation: 'university.research_result.issue',
    family: RESULT_FAMILY,
    path: `${BASE}/results`,
    body: () => ({
      ...intent(),
      outcome_label: 'Pass',
      reasons: [{ text: 'Criteria met', source_ref: 'examination-1' }],
    }),
    outcome: { version: 1 },
    state: 'research_results',
  },
  {
    act: 'appoints an examiner',
    operation: 'university.research_examiner_appointment.record',
    family: EXAMINER_FAMILY,
    path: `${BASE}/examiners`,
    body: () => ({ ...intent(), examiner_id: EXAMINER, external: false }),
    outcome: { external: false },
    state: 'examiner_appointments',
  },
  {
    act: 'records a review receipt',
    operation: 'university.research_review_receipt.record',
    family: EXAMINER_FAMILY,
    path: `${BASE}/examiners/${APPOINTMENT}/receipts`,
    body: () => ({
      ...intent(),
      due_at: END.toISOString(),
      receipt_received: true,
      viva_recorded: false,
    }),
    outcome: { appointment_id: APPOINTMENT },
    state: 'research_review_receipts',
  },
  {
    act: 'reads a review state',
    operation: 'university.research_review_state.read',
    family: EXAMINER_FAMILY,
    path: `${BASE}/examiners/${APPOINTMENT}/review-state`,
    outcome: { appointment_id: APPOINTMENT },
    state: 'research_review_receipts',
  },
  {
    act: 'records a defence',
    operation: 'university.research_defence.record',
    family: EXAMINER_FAMILY,
    path: `${BASE}/defences`,
    body: () => ({
      ...intent(),
      defence_interval_id: INTERVAL,
      attendance: 'attended',
      accommodation: 'none',
      vocabulary_version: 'v1',
    }),
    outcome: { attendance: 'attended' },
    state: 'research_defence_records',
  },
  {
    act: 'issues a data grant',
    operation: 'university.research_data_grant.issue',
    family: GRANT_FAMILY,
    path: `${BASE}/grants`,
    body: () => ({
      ...intent(),
      holder_user_id: OTHER,
      purpose: 'participant_data',
      valid_to: END.toISOString(),
    }),
    outcome: { holder_user_id: OTHER, purpose: 'participant_data' },
    state: 'research_data_grants',
  },
  {
    act: 'revokes a data grant',
    operation: 'university.research_data_grant.revoke',
    family: GRANT_FAMILY,
    path: `${BASE}/grants/${DATA_GRANT}/revoke`,
    body: intent,
    outcome: { id: DATA_GRANT, active: false },
    state: 'research_data_grants',
    arrange: (at) => {
      at.research.research_data_grants.rows.push({
        id: DATA_GRANT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        project_id: PROJECT,
        holder_user_id: OTHER,
        purpose: 'participant_data',
        active: true,
        revoked_at: null,
        valid_to: END,
      });
    },
  },
];
