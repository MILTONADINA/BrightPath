/**
 * BP-INSTITUTION-MODEL-SEMANTICS-001: the owner onboarding "Organization
 * Basics" step requires an institution level and sends it to
 * POST /organization/initialize (InitializeOrgDto.institutionLevel) for a
 * standalone setup, whose RPC creates the school leaf. A group setup creates
 * no school, so no level is sent for it.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const { mockGetUser, mockInitialize, mockToast } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockInitialize: vi.fn(),
  mockToast: vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));
vi.mock('@/lib/auth/authService', () => ({ getUser: () => mockGetUser() }));
vi.mock('@/lib/api/org-basics', () => ({
  loadCountryPresets: vi.fn().mockResolvedValue([]),
  getCountryPresetDetails: vi.fn().mockResolvedValue(null),
  initializeOrganization: (...args: unknown[]) => mockInitialize(...args),
}));

import { useOrgBasicsForm } from '@/components/onboarding/steps/org-basics/useOrgBasicsForm';
import { SchoolCharacteristicsSection } from '@/components/onboarding/steps/org-basics/SchoolCharacteristicsSection';

function Harness() {
  const { register, handleSubmit, setValue, watch, errors, onSubmit, onInvalid } = useOrgBasicsForm(vi.fn());
  const prefill = () => {
    setValue('orgName', 'Lakeside School');
    setValue('slug', 'lakeside-school');
    setValue('countryPresetId', 'KE');
    setValue('currency', 'KES');
    setValue('timezone', 'Africa/Nairobi');
    setValue('locale', 'en-US');
  };
  return (
    <form onSubmit={(e) => { void handleSubmit(onSubmit, onInvalid)(e); }}>
      <button type="button" onClick={prefill}>prefill</button>
      <SchoolCharacteristicsSection register={register} setValue={setValue} watch={watch} errors={errors} />
      <button type="submit">Continue</button>
    </form>
  );
}

async function pickLevel(name: string) {
  fireEvent.mouseDown(screen.getByLabelText(/Institution level/));
  fireEvent.click(await screen.findByRole('option', { name }));
}

describe('OrgBasicsStep institution level', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInitialize.mockResolvedValue({ success: true, tenant_id: 't1' });
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 a standalone setup sends the selected level and none is created without one', async () => {
    mockGetUser.mockResolvedValue({ id: 'u1', user_metadata: { setup_type: 'standalone' } });
    render(<Harness />);
    fireEvent.click(screen.getByText('prefill'));

    // No level: the select's required input blocks the submission.
    fireEvent.click(screen.getByText('Continue'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockInitialize).not.toHaveBeenCalled();

    await pickLevel('Primary School');
    fireEvent.click(screen.getByText('Continue'));
    await waitFor(() => expect(mockInitialize).toHaveBeenCalledTimes(1));
    expect(mockInitialize.mock.calls[0][0]).toMatchObject({
      setupType: 'standalone',
      institutionLevel: 'primary',
    });
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 a group setup (no school leaf) sends no level', async () => {
    mockGetUser.mockResolvedValue({ id: 'u1', user_metadata: { setup_type: 'group' } });
    render(<Harness />);
    fireEvent.click(screen.getByText('prefill'));
    await pickLevel('University');
    fireEvent.click(screen.getByText('Continue'));
    await waitFor(() => expect(mockInitialize).toHaveBeenCalledTimes(1));
    expect(mockInitialize.mock.calls[0][0].setupType).toBe('group');
    expect(mockInitialize.mock.calls[0][0]).not.toHaveProperty('institutionLevel');
  });
});
