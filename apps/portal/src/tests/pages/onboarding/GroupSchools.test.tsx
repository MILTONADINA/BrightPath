import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const ORGANIZATION_ID = '11111111-1111-4111-8111-111111111111';
const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  fetchCountries: vi.fn(),
  provisionGroupSchool: vi.fn(),
  query: 'org_id=11111111-1111-4111-8111-111111111111',
}));

vi.mock('@/lib/api/settings', () => ({
  fetchCountries: () => mocks.fetchCountries(),
}));
vi.mock('@/lib/api/group-onboarding', async () => {
  const actual = await vi.importActual<
    typeof import('@/lib/api/group-onboarding')
  >('@/lib/api/group-onboarding');
  return {
    ...actual,
    provisionGroupSchool: (...args: unknown[]) =>
      mocks.provisionGroupSchool(...args),
  };
});
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
    useSearchParams: () => [new URLSearchParams(mocks.query), vi.fn()],
  };
});
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    sx: _sx,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement> & { sx?: unknown }) => (
    <button {...props}>{children}</button>
  ),
}));
vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input {...props} />
  ),
}));
vi.mock('@/components/ui/label', () => ({
  Label: (props: React.LabelHTMLAttributes<HTMLLabelElement>) => (
    <label {...props} />
  ),
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardDescription: ({ children }: React.PropsWithChildren) => (
    <div>{children}</div>
  ),
  CardHeader: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  CardTitle: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({
    children,
    value,
    onValueChange,
    disabled,
  }: React.PropsWithChildren<{
    value: string;
    onValueChange: (value: string) => void;
    disabled?: boolean;
  }>) => (
    <select
      value={value}
      disabled={disabled}
      onChange={(event) => onValueChange(event.target.value)}
    >
      {children}
    </select>
  ),
  SelectContent: ({ children }: React.PropsWithChildren) => <>{children}</>,
  SelectItem: ({
    children,
    value,
  }: React.PropsWithChildren<{ value: string }>) => (
    <option value={value}>{children}</option>
  ),
  SelectTrigger: ({ children }: React.PropsWithChildren) => <>{children}</>,
  SelectValue: () => null,
}));

import GroupSchools from '@/pages/onboarding/GroupSchools';

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <GroupSchools />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fillSchool() {
  await screen.findByRole('option', { name: 'Kenya' });
  fireEvent.change(screen.getByLabelText('School name *'), {
    target: { value: 'Nairobi Academy' },
  });
  fireEvent.change(screen.getByLabelText('Region/City *'), {
    target: { value: 'Nairobi' },
  });
  fireEvent.change(screen.getByLabelText('Principal name *'), {
    target: { value: 'Jane Principal' },
  });
  fireEvent.change(screen.getByLabelText('Principal email *'), {
    target: { value: 'jane@example.test' },
  });
  const selects = screen.getAllByRole('combobox');
  fireEvent.change(selects[0], { target: { value: 'KE' } });
  fireEvent.change(selects[1], { target: { value: 'secondary' } });
}

describe('GroupSchools', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query = `org_id=${ORGANIZATION_ID}`;
    mocks.fetchCountries.mockResolvedValue([
      { id: 'KE', name: 'Kenya', currency: 'KES', timezone: 'Africa/Nairobi' },
      { id: 'NG', name: 'Nigeria', currency: 'NGN', timezone: 'Africa/Lagos' },
    ]);
  });

  it('rejects a missing or malformed root organization identifier', () => {
    mocks.query = 'org_id=not-a-uuid';
    renderPage();
    expect(screen.getByText('Invalid Link')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Restart group setup/i }),
    ).toBeInTheDocument();
  });

  it('creates a canonical school and confirms its backend-issued invitation', async () => {
    mocks.provisionGroupSchool.mockResolvedValue({
      school_id: 'school-1',
      complete: true,
      invitation_pending: false,
      message: 'School created and principal invitation confirmed.',
    });
    renderPage();
    await fillSchool();
    fireEvent.click(screen.getByRole('button', { name: /Create Schools/i }));

    await waitFor(() =>
      expect(mocks.provisionGroupSchool).toHaveBeenCalledWith(
        ORGANIZATION_ID,
        expect.objectContaining({
          name: 'Nairobi Academy',
          country_code: 'KE',
          region: 'Nairobi',
          level: 'secondary',
          principal_name: 'Jane Principal',
          principal_email: 'jane@example.test',
        }),
      ),
    );
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Group Setup Complete',
      }),
    );
    expect(mocks.navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('retains a created school and reports pending invitation delivery truthfully', async () => {
    mocks.provisionGroupSchool
      .mockResolvedValueOnce({
        school_id: 'school-1',
        complete: false,
        invitation_pending: true,
        message:
          'The school was created, but invitation delivery is awaiting reconciliation.',
      })
      .mockResolvedValueOnce({
        school_id: 'school-1',
        complete: true,
        invitation_pending: false,
        message: 'School created and principal invitation confirmed.',
      });
    renderPage();
    await fillSchool();
    const submit = screen.getByRole('button', { name: /Create Schools/i });
    fireEvent.click(submit);

    expect(
      await screen.findByText(/awaiting reconciliation/i),
    ).toBeInTheDocument();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Group Setup Partially Complete',
      }),
    );
    expect(mocks.navigate).not.toHaveBeenCalled();

    fireEvent.click(submit);
    await waitFor(() =>
      expect(mocks.provisionGroupSchool).toHaveBeenCalledTimes(2),
    );
    expect(mocks.provisionGroupSchool.mock.calls[1][1]).toEqual(
      expect.objectContaining({ school_id: 'school-1' }),
    );
    expect(mocks.navigate).toHaveBeenCalledWith('/dashboard');
  });
});
