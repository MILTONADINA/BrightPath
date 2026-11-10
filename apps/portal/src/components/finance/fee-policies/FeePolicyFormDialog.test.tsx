import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FeePolicyFormDialog } from './FeePolicyFormDialog';
import type { AcademicYear } from '@/hooks/useAcademicData/types';
import { createFeePolicyDraft, fetchFeePolicySchools, type FeePolicyVersion } from '@/lib/api/financial/fee-policies';

// The first MUI render of a dialog can exceed waitFor's 1s default on a loaded host.
configure({ asyncUtilTimeout: 4000 });

vi.mock('@/lib/api/financial/fee-policies', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/financial/fee-policies')>();
  return {
    ...actual,
    createFeePolicyDraft: vi.fn(),
    updateFeePolicyDraft: vi.fn(),
    fetchFeePolicySchools: vi.fn(),
  };
});
vi.mock('@/lib/api/financial/invoices', () => ({
  fetchFeeStructures: vi.fn().mockResolvedValue([]),
}));

const YEAR: AcademicYear = {
  id: 'year-1',
  tenant_id: 'tenant-1',
  school_id: 'school-alpha',
  name: '2026',
  start_date: '2026-01-01',
  end_date: '2026-12-31',
  is_current: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};
const ALPHA = { organization_id: 'school-alpha', name: 'Alpha School' };
const BETA = { organization_id: 'school-beta', name: 'Beta School' };
const SAVED: FeePolicyVersion = {
  id: 'policy-1',
  policy_id: 'policy-1',
  status: 'draft',
  revision: 1,
  version_no: null,
  organization_id: 'school-alpha',
  academic_year_id: 'year-1',
  name: 'Term 1 tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: null,
  due_rule: null,
  due_offset: null,
  discount_precedence: [],
  fee_structure_ids: [],
  lines: [],
  created_by: 'user-1',
  updated_by: 'user-1',
  published_by: null,
  published_at: null,
  created_at: '2026-11-10T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
};

function renderCreate(userSchoolId: string | null) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onSaved = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <FeePolicyFormDialog
        policy={null}
        academicYears={[YEAR]}
        gradeLevels={[]}
        userSchoolId={userSchoolId}
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    </QueryClientProvider>,
  );
  return { onSaved };
}

/** Fills the mandatory draft fields (name and academic year); school handling is left to each test. */
function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText(/Policy name/), { target: { value: 'Term 1 tuition' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Academic year/ }));
  fireEvent.click(screen.getByRole('option', { name: '2026' }));
}

const saveButton = () => screen.getByRole('button', { name: 'Save draft' });

describe('FeePolicyFormDialog school scope (ADR-006 one school per draft)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createFeePolicyDraft).mockResolvedValue(SAVED);
  });

  it('single-school user: pre-selects their only school and sends its organization_id without a picker step', async () => {
    vi.mocked(fetchFeePolicySchools).mockResolvedValue([ALPHA]);
    renderCreate(null);

    await waitFor(() => expect(screen.getByRole('combobox', { name: /School/ })).toHaveTextContent('Alpha School'));
    fillRequiredFields();
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());

    await waitFor(() => expect(createFeePolicyDraft).toHaveBeenCalledTimes(1));
    expect(vi.mocked(createFeePolicyDraft).mock.calls[0][0]).toMatchObject({
      academic_year_id: 'year-1',
      organization_id: 'school-alpha',
    });
  });

  it('multi-school admin with no own school in scope: the school picker is required and blocks Save until a school is chosen', async () => {
    vi.mocked(fetchFeePolicySchools).mockResolvedValue([ALPHA, BETA]);
    renderCreate(null);

    await waitFor(() => expect(fetchFeePolicySchools).toHaveBeenCalled());
    fillRequiredFields();
    expect(saveButton()).toBeDisabled();
    expect(createFeePolicyDraft).not.toHaveBeenCalled();

    fireEvent.mouseDown(screen.getByRole('combobox', { name: /School/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Beta School' }));
    await waitFor(() => expect(saveButton()).toBeEnabled());
    fireEvent.click(saveButton());

    await waitFor(() => expect(createFeePolicyDraft).toHaveBeenCalledTimes(1));
    expect(vi.mocked(createFeePolicyDraft).mock.calls[0][0]).toMatchObject({
      organization_id: 'school-beta',
    });
  });

  it('multi-school admin whose own school is in scope: that school is pre-selected', async () => {
    vi.mocked(fetchFeePolicySchools).mockResolvedValue([ALPHA, BETA]);
    renderCreate('school-beta');

    await waitFor(() => expect(screen.getByRole('combobox', { name: /School/ })).toHaveTextContent('Beta School'));
    fillRequiredFields();
    await waitFor(() => expect(saveButton()).toBeEnabled());
  });

  it('does not offer Save when the school list fails to load, so the server never receives a draft the UI could have scoped', async () => {
    vi.mocked(fetchFeePolicySchools).mockRejectedValue(new Error('network'));
    renderCreate('school-alpha');

    await waitFor(() => expect(screen.getByText(/could not be loaded/)).toBeInTheDocument());
    fillRequiredFields();
    expect(saveButton()).toBeDisabled();
  });
});
