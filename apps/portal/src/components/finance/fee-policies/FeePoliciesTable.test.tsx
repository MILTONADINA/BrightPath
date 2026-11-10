import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FeePoliciesTable } from './FeePoliciesTable';
import type { FeePolicyVersion } from '@/lib/api/financial/fee-policies';

const base: FeePolicyVersion = {
  id: 'policy-1',
  policy_id: 'policy-1',
  status: 'draft',
  revision: 2,
  version_no: null,
  organization_id: null,
  academic_year_id: 'year-1',
  name: 'Term 1 tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: ['fee-1'],
  lines: [],
  published_at: null,
  created_at: '2026-11-10T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  created_by: 'drafter-1',
  updated_by: 'drafter-1',
  published_by: null,
};

const published: FeePolicyVersion = {
  ...base,
  id: 'policy-2',
  status: 'published',
  version_no: 1,
  lines: [{ fee_structure_id: 'fee-1', name: 'Tuition', category: 'tuition', amount: '5000.00' }],
};

function renderTable(overrides: Partial<Parameters<typeof FeePoliciesTable>[0]> = {}) {
  const onEdit = vi.fn();
  const onPublish = vi.fn();
  render(
    <FeePoliciesTable
      policies={[base, published]}
      yearNames={{ 'year-1': '2026' }}
      gradeNames={{}}
      currentUserId="approver-9"
      canPublish
      onEdit={onEdit}
      onPublish={onPublish}
      {...overrides}
    />,
  );
  return { onEdit, onPublish };
}

describe('FeePoliciesTable publish gating (BP-FEE-POLICY-PUBLISH-AC-001)', () => {
  it('lets a different finance approver publish a draft, and only drafts show Publish', () => {
    const { onPublish } = renderTable();
    const buttons = screen.getAllByRole('button', { name: 'Publish' });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    expect(onPublish).toHaveBeenCalledWith(base);
  });

  it('disables Publish for the person who drafted it, even when they hold approver authority', () => {
    renderTable({ currentUserId: 'drafter-1' });
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  it('disables Publish for a caller without an approver role (draft-edit authority alone cannot publish)', () => {
    renderTable({ canPublish: false });
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  it('shows the frozen version lines and offers no edit or publish on a published version', () => {
    renderTable({ policies: [published] });
    expect(screen.getByText('Tuition 5000.00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
  });
});
