import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: (props: any) => <input type="checkbox" data-testid="switch" checked={props.checked} onChange={() => props.onCheckedChange?.(!props.checked)} />
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div>{children}</div>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormDescription: ({ children }: any) => <div>{children}</div>,
  FormField: ({ render: renderFn, name }: any) => renderFn({ field: { value: false, onChange: vi.fn(), name } }),
  FormItem: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormMessage: () => null,
}));

import { CreateAssignmentSubmissionSettings } from '@/pages/teacher/CreateAssignmentSubmissionSettings';

const makeForm = (watchValue = false) => ({
  control: {},
  watch: vi.fn().mockReturnValue(watchValue),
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

describe('CreateAssignmentSubmissionSettings', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CreateAssignmentSubmissionSettings form={makeForm()} />);
    expect(container).toBeTruthy();
  });

  it('renders Submission Settings heading', () => {
    const { getByText } = wrap(<CreateAssignmentSubmissionSettings form={makeForm()} />);
    expect(getByText('Submission Settings')).toBeTruthy();
  });

  it('renders allow late submissions label', () => {
    const { getByText } = wrap(<CreateAssignmentSubmissionSettings form={makeForm()} />);
    expect(getByText('Allow late submissions')).toBeTruthy();
  });

  it('shows late penalty field when allow_late_submission is true', () => {
    const { getByText } = wrap(<CreateAssignmentSubmissionSettings form={makeForm(true)} />);
    expect(getByText('Late penalty %')).toBeTruthy();
  });

  it('does not show late penalty field when allow_late_submission is false', () => {
    const { queryByText } = wrap(<CreateAssignmentSubmissionSettings form={makeForm(false)} />);
    expect(queryByText('Late penalty %')).toBeNull();
  });

  it('does not render controls with no backend persistence (inert settings removed)', () => {
    const { queryByText } = wrap(<CreateAssignmentSubmissionSettings form={makeForm(true)} />);
    // These had no backing columns/enforcement and silently discarded values.
    expect(queryByText('Require text entry')).toBeNull();
    expect(queryByText('Require file upload')).toBeNull();
    expect(queryByText('Max late days')).toBeNull();
    expect(queryByText('Allow resubmission')).toBeNull();
  });
});
