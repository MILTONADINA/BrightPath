// Spec: features/feature-62-institution-model.md US-62.8 scenario "Registration
// preparation never claims submission, eligibility or a licence"
// (BP-PROFESSIONAL-REGISTRATION-PREPARE-AC-001), advisor/registrar view.
// Written, not run (owner order 2026-11-10).
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ReadinessChecklist } from './ReadinessChecklist';
import { itemStateText, type Readiness } from './professionalRegistrationApi';

const base: Readiness = {
  label: 'Preparation only - this is not a registration or a licence',
  case_id: 'c1',
  case_version_no: 2,
  regulator_ref: 'REG-X',
  jurisdiction_code: 'NG',
  route_ref: 'ROUTE-1',
  checklist_version_ref: 'checklist-v4',
  current_checklist_version_ref: 'checklist-v5',
  stale: true,
  stale_reason: 'checklist_changed',
  preparation_ready: false,
  submitted_to_regulator: false,
  items: [
    {
      checklist_item_id: 'i1',
      item_key: 'certificate',
      label: 'Qualification',
      state: 'unverified',
      requires_verified: true,
      satisfied: false,
      binding_id: 'b1',
    },
  ],
};

describe('US-62.8 registration preparation is not registration', () => {
  it('an uploaded certificate stays unverified and does not satisfy a verified item', () => {
    render(<ReadinessChecklist readiness={base} />);
    expect(screen.getByRole('cell', { name: 'Unverified' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'No' })).toBeInTheDocument();
    expect(screen.getByText(/Not submitted to any regulator/)).toBeInTheDocument();
  });

  it('a changed checklist marks readiness stale and names the source versions', () => {
    render(<ReadinessChecklist readiness={base} />);
    expect(screen.getByText(/Readiness is stale: the regulator checklist has a newer effective version/)).toBeInTheDocument();
    expect(screen.getByText(/current checklist version is checklist-v5/)).toBeInTheDocument();
    expect(screen.getByText(/Checklist version checklist-v4; case version 2/)).toBeInTheDocument();
    expect(screen.getByText('Preparation readiness: not current (stale)')).toBeInTheDocument();
  });

  it('never claims eligibility, registration or a licence even when complete', () => {
    render(<ReadinessChecklist readiness={{ ...base, stale: false, stale_reason: null, preparation_ready: true }} />);
    expect(screen.getByText(/all required items are satisfied for preparation/)).toBeInTheDocument();
    expect(screen.queryByText(/eligible|is registered|licensed/i)).not.toBeInTheDocument();
  });

  it('every state is text, unknown states read as Missing', () => {
    expect(['verified', 'pending', 'expired', 'disputed', 'missing'].map(itemStateText)).toEqual([
      'Verified',
      'Pending',
      'Expired',
      'Disputed',
      'Missing',
    ]);
    expect(itemStateText('something-else')).toBe('Missing');
  });
});
