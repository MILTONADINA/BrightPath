import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Stable hoisted refs so assertions can inspect the real calls.
const h = vi.hoisted(() => ({
  post: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

const subjectRead = vi.hoisted(() => ({
  current: {
    data: [
      { id: '11111111-1111-1111-1111-111111111111', name: 'Physics' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Chemistry' },
      { id: '33333333-3333-3333-3333-333333333333', name: 'Biology' },
    ],
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: h.post },
}));

vi.mock('sonner', () => ({
  toast: { success: h.toastSuccess, error: h.toastError },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, label }: any) => (
    <label>
      <input
        type="checkbox"
        aria-label={typeof label === 'string' ? label : undefined}
        checked={!!checked}
        onChange={() => onCheckedChange?.(!checked)}
      />
      {label}
    </label>
  ),
}));

// Real subject rows carry UUID ids — the multi-select must POST these ids.
vi.mock('@/hooks/useSubjectCatalog', () => ({
  useSubjects: () => subjectRead.current,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />,
}));

import { SubjectCombinationDialog } from '@/pages/secondary/SubjectCombinationDialog';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement, qc = makeQc()) => ({
  qc,
  ...render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>),
});

const streamTypes = [
  { value: 'all', label: 'All Streams' },
  { value: 'science', label: 'Sciences', color: 'bg-blue-600' },
  { value: 'arts', label: 'Arts', color: 'bg-purple-600' },
];

describe('SubjectCombinationDialog', () => {
  beforeEach(() => {
    h.post.mockReset();
    h.toastSuccess.mockReset();
    h.toastError.mockReset();
    h.post.mockResolvedValue({ data: { id: 'sc-1' } });
    subjectRead.current = {
      data: [
        { id: '11111111-1111-1111-1111-111111111111', name: 'Physics' },
        { id: '22222222-2222-2222-2222-222222222222', name: 'Chemistry' },
        { id: '33333333-3333-3333-3333-333333333333', name: 'Biology' },
      ],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };
  });

  it('offers every concrete stream (not the "All Streams" filter) and the catalog subjects', () => {
    const { getAllByTestId, getByText, getByLabelText, queryByText } = wrap(
      <SubjectCombinationDialog open onOpenChange={vi.fn()} streamTypes={streamTypes} />
    );
    expect(getByText('Create Subject Combination')).toBeInTheDocument();
    expect(getAllByTestId('selectitem').map((item) => item.textContent)).toEqual(['Sciences', 'Arts']);
    expect(queryByText('All Streams')).toBeNull();
    expect(getByLabelText('Physics')).not.toBeChecked();
    expect(getByLabelText('Chemistry')).toBeInTheDocument();
    expect(getByLabelText('Biology')).toBeInTheDocument();
  });

  it('offers no stream options when no stream types are configured', () => {
    const { queryAllByTestId, getByText } = wrap(
      <SubjectCombinationDialog open onOpenChange={vi.fn()} streamTypes={[]} />
    );
    expect(getByText('Stream Type')).toBeInTheDocument();
    expect(queryAllByTestId('selectitem')).toHaveLength(0);
  });

  it('tells the user to add subjects when the catalog is empty', () => {
    subjectRead.current = { data: [], isLoading: false, error: null, refetch: vi.fn() };
    const { getByText } = wrap(
      <SubjectCombinationDialog open onOpenChange={vi.fn()} streamTypes={streamTypes} />
    );
    expect(getByText('No subjects available — add subjects to the catalog first.')).toBeInTheDocument();
  });

  it('inputs are controlled — typing updates the field value', () => {
    const { getByPlaceholderText } = wrap(
      <SubjectCombinationDialog open onOpenChange={vi.fn()} streamTypes={streamTypes} />
    );
    const nameInput = getByPlaceholderText('e.g., Pure Sciences') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Pure Sciences' } });
    expect(nameInput.value).toBe('Pure Sciences');
  });

  it('blocks submit and warns when required fields are empty (no API call)', () => {
    const { getByText } = wrap(
      <SubjectCombinationDialog open onOpenChange={vi.fn()} streamTypes={streamTypes} />
    );
    fireEvent.click(getByText('Create Combination'));
    expect(h.post).not.toHaveBeenCalled();
    expect(h.toastError).toHaveBeenCalled();
  });

  it('blocks submit when no subjects are selected (no API call)', () => {
    const { getByText, getByPlaceholderText } = wrap(
      <SubjectCombinationDialog open onOpenChange={vi.fn()} streamTypes={streamTypes} />
    );
    fireEvent.change(getByPlaceholderText('e.g., Pure Sciences'), { target: { value: 'Pure Sciences' } });
    fireEvent.change(getByPlaceholderText('e.g., SCI-1'), { target: { value: 'SCI-1' } });
    fireEvent.click(getByText('Create Combination'));
    expect(h.post).not.toHaveBeenCalled();
    expect(h.toastError).toHaveBeenCalledWith('Select at least one subject');
  });

  it('POSTs selected subject UUIDs (not names), closes + invalidates on success', async () => {
    const onOpenChange = vi.fn();
    const qc = makeQc();
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
    const { getByText, getByPlaceholderText, getByLabelText } = wrap(
      <SubjectCombinationDialog open onOpenChange={onOpenChange} streamTypes={streamTypes} />,
      qc,
    );

    fireEvent.change(getByPlaceholderText('e.g., Pure Sciences'), { target: { value: 'Pure Sciences' } });
    fireEvent.change(getByPlaceholderText('e.g., SCI-1'), { target: { value: 'SCI-1' } });
    fireEvent.click(getByLabelText('Physics'));
    fireEvent.click(getByLabelText('Biology'));

    fireEvent.click(getByText('Create Combination'));

    await waitFor(() => expect(h.post).toHaveBeenCalledTimes(1));
    expect(h.post).toHaveBeenCalledWith(
      '/institution/secondary/subject-combinations',
      expect.objectContaining({
        combination_name: 'Pure Sciences',
        combination_code: 'SCI-1',
        subjects: [
          '11111111-1111-1111-1111-111111111111',
          '33333333-3333-3333-3333-333333333333',
        ],
      }),
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['subject-combinations'] });
    expect(h.toastSuccess).toHaveBeenCalled();
  });

  it('surfaces an error toast when the create fails', async () => {
    h.post.mockRejectedValueOnce(new Error('boom'));
    const { getByText, getByPlaceholderText, getByLabelText } = wrap(
      <SubjectCombinationDialog open onOpenChange={vi.fn()} streamTypes={streamTypes} />
    );
    fireEvent.change(getByPlaceholderText('e.g., Pure Sciences'), { target: { value: 'X' } });
    fireEvent.change(getByPlaceholderText('e.g., SCI-1'), { target: { value: 'X1' } });
    fireEvent.click(getByLabelText('Physics'));
    fireEvent.click(getByText('Create Combination'));
    await waitFor(() => expect(h.toastError).toHaveBeenCalled());
  });

  it('renders a retryable catalog error and disables creation instead of claiming the list is empty', () => {
    subjectRead.current = {
      data: [],
      isLoading: false,
      error: new Error('offline'),
      refetch: vi.fn(),
    };

    const { getByText, queryByText } = wrap(
      <SubjectCombinationDialog open onOpenChange={vi.fn()} streamTypes={streamTypes} />
    );

    expect(getByText('Subject catalog unavailable')).toBeInTheDocument();
    expect(queryByText(/No subjects available/)).toBeNull();
    expect(getByText('Create Combination').closest('button')).toBeDisabled();
  });
});
