/**
 * Shared fixtures for the feature 91 portal behaviour tests (fr-006, fr-007,
 * fr-012, fr-013, us-91.7). Not a test file itself. Vocabulary values are
 * deliberately NOT the illustrative Competent/Not Yet Competent pair, so a
 * test fails if a screen hard-codes the example vocabulary.
 */
import type { ReactElement } from 'react';
import { render, screen, within, type RenderResult } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type {
  CompetencyAccommodation,
  CompetencyAttempt,
  CompetencyRuleVersionView,
  CompetencyUnitVersionView,
} from './competency-contract';

export const ORG = '70000000-0000-4000-8000-000000000001';
export const STUDENT = '71000000-0000-4000-8000-000000000001';
export const PROGRAM = '72000000-0000-4000-8000-000000000001';
export const RULE_ID = '73000000-0000-4000-8000-000000000001';
export const UNIT_VERSION_ID = '74000000-0000-4000-8000-000000000001';
export const ATTEMPT_ID = '75000000-0000-4000-8000-000000000001';
export const ACCOMMODATION_ID = '76000000-0000-4000-8000-000000000001';
export const EVIDENCE_ID = '77000000-0000-4000-8000-000000000001';

/** A practical-only rule with a graded vocabulary and one oral alternative. */
export const PRACTICAL_ONLY_RULE: CompetencyRuleVersionView = {
  id: RULE_ID,
  version: 3,
  vocabulary: { competent: ['Proficient', 'Distinction'], notYetCompetent: ['Developing'] },
  components: [{ key: 'practical', evidenceForms: ['observation'] }],
  composition: { kind: 'all', components: ['practical'] },
  accommodations: [{ key: 'oral-alt', componentKey: 'practical', evidenceForm: 'oral' }],
  assessorAuthority: { requireQualification: true, requireIndependence: true, requireSecondAssessor: false },
  attemptPolicy: {
    maxAttempts: 2,
    windowDays: 30,
    costRequired: false,
    safetyPreconditions: ['ppe-briefing'],
    appealRoute: 'Registrar appeal panel',
    remedialSupport: 'Workshop coaching session',
  },
  awardRule: null,
};

export const UNIT_VERSION: CompetencyUnitVersionView = {
  id: UNIT_VERSION_ID,
  organization_id: ORG,
  unit_key: 'WELD-01',
  version_no: 1,
  state: 'published',
  components: ['practical'],
  required_evidence: [{ componentKey: 'practical', evidenceForms: ['observation'] }],
  rule_version_id: RULE_ID,
  created_at: '2026-11-01T00:00:00.000Z',
};

export const ATTEMPT: CompetencyAttempt = {
  id: ATTEMPT_ID,
  student_id: STUDENT,
  unit_version_id: UNIT_VERSION_ID,
  rule_version_id: RULE_ID,
  attempt_no: 1,
  policy_snapshot: {
    maxAttempts: 2,
    windowDays: 30,
    costRequired: false,
    safetyPreconditions: ['ppe-briefing'],
    appealRoute: 'Registrar appeal panel',
    remedialSupport: 'Workshop coaching session',
    costSettlementRef: null,
    safetyConfirmed: ['ppe-briefing'],
  },
  support_offered: null,
  appeal_state: 'none',
  opened_by: 'staff-user',
  opened_at: '2026-11-02T08:00:00.000Z',
  outcomes: [],
};

export const APPROVED_ACCOMMODATION: CompetencyAccommodation = {
  id: ACCOMMODATION_ID,
  student_id: STUDENT,
  unit_version_id: UNIT_VERSION_ID,
  rule_version_id: RULE_ID,
  accommodation_key: 'oral-alt',
  approved_by: 'approver-user',
  approval_reference: 'ACC-2026-014',
  withdrawn: false,
  supersedes: null,
  created_at: '2026-11-01T09:00:00.000Z',
};

/** Axios-shaped refusal in the canonical { error: { code, details } } envelope. */
export function refusal(status: number, code: string, details: Record<string, unknown> | null = null) {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, data: null, error: { code, message: code, details } } },
  });
}

/** A lost response: no HTTP status at all. */
export function networkLoss() {
  return Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
}

export function renderWithClient(ui: ReactElement): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

/** Opens an MUI select by its label and returns the visible option names. */
export async function openSelect(user: ReturnType<typeof userEvent.setup>, label: string): Promise<string[]> {
  // MUI names a select by its label plus the displayed value, so match the label as a prefix.
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await user.click(screen.getByRole('combobox', { name: new RegExp(`^${escaped}`) }));
  const list = await screen.findByRole('listbox');
  return within(list)
    .getAllByRole('option')
    .map((o) => o.textContent ?? '');
}

export async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await openSelect(user, label);
  await user.click(screen.getByRole('option', { name: option }));
}
