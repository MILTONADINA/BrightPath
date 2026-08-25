import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'Africa/Nairobi' },
    isLoading: false,
  }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: (props: any) => <div data-testid="calendar" />
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div>{children}</div>,
  PopoverContent: ({ children }: any) => <div data-testid="popover-content">{children}</div>,
  PopoverTrigger: ({ children }: any) => <div data-testid="popover-trigger">{children}</div>,
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div>{children}</div>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormDescription: ({ children }: any) => <div>{children}</div>,
  FormField: ({ render: renderFn, name }: any) => renderFn({ field: { value: '', onChange: vi.fn(), name } }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormMessage: () => null,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/pages/teacher/CreateAssignmentSubmissionSettings', () => ({
  CreateAssignmentSubmissionSettings: (props: any) => <div data-testid="CreateAssignmentSubmissionSettings" />
}));

vi.mock('date-fns', () => ({
  format: () => 'Jan 1, 2025',
}));

import { CreateAssignmentSidebar } from '@/pages/teacher/CreateAssignmentSidebar';

const makeForm = () => ({
  control: {},
  watch: vi.fn().mockReturnValue(false),
  register: vi.fn(),
  handleSubmit: vi.fn(),
  formState: { errors: {} },
  setValue: vi.fn(),
  getValues: vi.fn(),
  reset: vi.fn(),
} as any);

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CreateAssignmentSidebar', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <CreateAssignmentSidebar
        form={makeForm()}
        isEditMode={false}
        isSaving={false}
        onCancel={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows Create Assignment text when not in edit mode', () => {
    const { getByText } = wrap(
      <CreateAssignmentSidebar
        form={makeForm()}
        isEditMode={false}
        isSaving={false}
        onCancel={vi.fn()}
      />
    );
    expect(getByText('Create Assignment')).toBeTruthy();
  });

  it('shows Update Assignment text in edit mode', () => {
    const { getByText } = wrap(
      <CreateAssignmentSidebar
        form={makeForm()}
        isEditMode={true}
        isSaving={false}
        onCancel={vi.fn()}
      />
    );
    expect(getByText('Update Assignment')).toBeTruthy();
  });

  it('shows Saving text when isSaving is true', () => {
    const { getByText } = wrap(
      <CreateAssignmentSidebar
        form={makeForm()}
        isEditMode={false}
        isSaving={true}
        onCancel={vi.fn()}
      />
    );
    expect(getByText('Saving...')).toBeTruthy();
  });
});
