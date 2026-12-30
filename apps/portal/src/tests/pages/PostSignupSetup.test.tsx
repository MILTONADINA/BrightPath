import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  initializeTenant: vi.fn(),
  refreshUserData: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'head@hillside.ac.ke', user_metadata: { full_name: 'Grace Head' } },
    refreshUserData: mocks.refreshUserData,
  }),
}));
vi.mock('@/hooks/useSetup', () => ({ useInitializeTenant: () => ({ mutateAsync: mocks.initializeTenant }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import PostSignupSetup from '@/pages/PostSignupSetup';

const comboboxLabelled = (label: string) => {
  const labelEl = screen.getByText(label);
  const item = labelEl.closest('.MuiFormControl-root') ?? labelEl.parentElement;
  if (!(item instanceof HTMLElement)) throw new Error(`no field for ${label}`);
  return within(item).getByRole('combobox');
};

describe('PostSignupSetup', () => {
  beforeEach(() => {
    mocks.initializeTenant.mockReset();
    mocks.refreshUserData.mockReset();
  });

  it('greets the signed-in account and defaults to Kenya / KES', () => {
    render(<PostSignupSetup />);
    expect(screen.getByText('Complete Your School Setup')).toBeInTheDocument();
    expect(screen.getByText(/You have successfully signed in with head@hillside\.ac\.ke\./)).toBeInTheDocument();
    expect(comboboxLabelled('Country')).toHaveTextContent('Kenya');
    expect(comboboxLabelled('Currency')).toHaveTextContent('Kenyan Shilling (KES)');
  });

  it('does not initialize a tenant or refresh the profile when the school name and level are missing', async () => {
    render(<PostSignupSetup />);
    fireEvent.click(screen.getByRole('button', { name: 'Complete Setup' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Complete Setup' })).toBeEnabled());
    expect(mocks.initializeTenant).not.toHaveBeenCalled();
    expect(mocks.refreshUserData).not.toHaveBeenCalled();
  });
});
