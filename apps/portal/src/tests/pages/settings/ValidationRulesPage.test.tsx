import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ValidationRules } from '@/hooks/useValidation';

const st = vi.hoisted(() => ({
  data: undefined as ValidationRules | undefined,
  isLoading: false,
  error: null as Error | null,
}));

vi.mock('@/hooks/useValidation', () => ({
  useValidationRules: () => ({ data: st.data, isLoading: st.isLoading, error: st.error }),
}));

vi.mock('@/features/country-profiles/ProfileRulesCard', () => ({
  ProfileRulesCard: () => <section aria-label="Country profile rules" />,
}));

import ValidationRulesPage from '@/pages/settings/ValidationRulesPage';

const fullRules: ValidationRules = {
  student_id_format: { type: 'alphanumeric', length: 8, label: 'Student ID' },
  employee_number_format: { type: 'numeric', min_length: 4, max_length: 10, label: 'Employee Number' },
  admission_number_format: { type: 'alphanumeric', min_length: 3, max_length: 12, label: 'Admission Number' },
  password_rules: { min_length: 12, require_uppercase: true, require_number: false, require_symbol: true, label: 'Password Policy' },
  phone_format: { type: 'e164', format: '^\\+254', label: 'Phone' },
  email_domain_validation: { enabled: true, domains: ['school.ke', 'staff.school.ke'], label: 'Email Domains' },
};

function renderIt() {
  return render(
    <MemoryRouter>
      <ValidationRulesPage />
    </MemoryRouter>,
  );
}

function statValue(title: string): string {
  const card = screen.getByText(title).parentElement?.parentElement;
  if (!card) throw new Error(`stat ${title} not found`);
  return card.textContent ?? '';
}

beforeEach(() => {
  st.data = fullRules;
  st.isLoading = false;
  st.error = null;
});

describe('ValidationRulesPage', () => {
  it('shows only a progress indicator while rules load', () => {
    st.isLoading = true;
    renderIt();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Validation Rules' })).toBeNull();
  });

  it('shows the error state instead of default rules when the rules cannot be read', () => {
    st.error = new Error('403');
    renderIt();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No custom validation rules configured')).toBeNull();
    expect(screen.queryByText('Default')).toBeNull();
  });

  it('shows every configured rule, counting all but the legacy phone format', () => {
    renderIt();
    expect(screen.getByRole('heading', { level: 1, name: 'Validation Rules' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Country profile rules' })).toBeInTheDocument();
    expect(statValue('Rules')).toContain('5');
    expect(statValue('Password')).toContain('Configured');
    expect(statValue('ID Formats')).toContain('Custom');
    expect(screen.getByText('alphanumeric (8 chars)')).toBeInTheDocument();
    expect(screen.getByText('Employee Number').nextElementSibling).toHaveTextContent('4-10 chars');
    expect(screen.getByText('Admission Number').nextElementSibling).toHaveTextContent('3-12 chars');
    expect(screen.getByText('Min 12')).toBeInTheDocument();
    expect(screen.getByText('Uppercase')).toBeInTheDocument();
    expect(screen.getByText('Symbol')).toBeInTheDocument();
    expect(screen.queryByText('Number')).toBeNull();
    expect(screen.getByText('school.ke, staff.school.ke')).toBeInTheDocument();
    expect(screen.queryByText('Phone')).toBeNull();
    expect(screen.queryByText('No custom validation rules configured')).toBeNull();
  });

  it('with only a phone format (not tenant-editable) shows defaults and the empty state', () => {
    st.data = { phone_format: fullRules.phone_format };
    renderIt();
    expect(statValue('Rules')).toContain('0');
    expect(statValue('Password')).toContain('Default');
    expect(statValue('ID Formats')).toContain('Default');
    expect(screen.getByText('No custom validation rules configured')).toBeInTheDocument();
    expect(screen.queryByText('Phone')).toBeNull();
  });

  it('with no rules returned shows the empty state', () => {
    st.data = undefined;
    renderIt();
    expect(statValue('Rules')).toContain('0');
    expect(screen.getByText('No custom validation rules configured')).toBeInTheDocument();
  });

});
