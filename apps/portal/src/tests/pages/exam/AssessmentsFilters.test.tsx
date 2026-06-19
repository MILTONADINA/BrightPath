import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => false }),
}));

vi.mock('@/lib/production-logger', () => ({ default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/exam/AssessmentFormDialog', () => ({
  ASSESSMENT_TYPES: [
    { value: 'quiz', label: 'Quiz' },
    { value: 'exam', label: 'Exam' },
    { value: 'assignment', label: 'Assignment' },
  ],
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="search-input" {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => (
    <div data-testid="select" onClick={() => onValueChange?.('test')}>{children}</div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ children, placeholder }: any) => <div>{children || placeholder}</div>,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Search', () => ({ default: () => <span /> }));

import { AssessmentsFilters } from '@/pages/exam/AssessmentsFilters';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const baseProps = {
  searchTerm: '',
  onSearchTermChange: vi.fn(),
  filterTermId: 'all',
  onFilterTermIdChange: vi.fn(),
  filterType: 'all',
  onFilterTypeChange: vi.fn(),
  terms: [{ id: 't1', name: 'Term 1', is_current: true }],
  selectedCount: 0,
  onPublishSelected: vi.fn(),
  isPublishing: false,
};

describe('AssessmentsFilters', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders without crashing', () => {
    render(<AssessmentsFilters {...baseProps} />, { wrapper: Wrapper });
    expect(screen.getByTestId('search-input')).toBeTruthy();
  });

  it('renders search input with placeholder', () => {
    render(<AssessmentsFilters {...baseProps} />, { wrapper: Wrapper });
    expect(screen.getByPlaceholderText('Search assessments...')).toBeTruthy();
  });

  it('does not show publish bar when selectedCount is 0', () => {
    render(<AssessmentsFilters {...baseProps} />, { wrapper: Wrapper });
    expect(screen.queryByText('Publish Selected')).toBeNull();
  });

  it('shows publish bar when selectedCount > 0', () => {
    render(<AssessmentsFilters {...baseProps} selectedCount={3} />, { wrapper: Wrapper });
    expect(screen.getByText('3 assessment(s) selected')).toBeTruthy();
    expect(screen.getByText('Publish Selected')).toBeTruthy();
  });

  it('calls onPublishSelected when button clicked', () => {
    const onPublishSelected = vi.fn();
    render(
      <AssessmentsFilters {...baseProps} selectedCount={2} onPublishSelected={onPublishSelected} />,
      { wrapper: Wrapper }
    );
    screen.getByText('Publish Selected').click();
    expect(onPublishSelected).toHaveBeenCalledOnce();
  });

  it('publish button is disabled when isPublishing is true', () => {
    render(
      <AssessmentsFilters {...baseProps} selectedCount={1} isPublishing={true} />,
      { wrapper: Wrapper }
    );
    const btn = screen.getByText('Publish Selected').closest('button');
    expect(btn?.disabled).toBe(true);
  });

  it('calls onSearchTermChange when input changes', () => {
    const onSearchTermChange = vi.fn();
    render(
      <AssessmentsFilters {...baseProps} onSearchTermChange={onSearchTermChange} />,
      { wrapper: Wrapper }
    );
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'quiz' } });
    expect(onSearchTermChange).toHaveBeenCalledWith('quiz');
  });

  it('renders term options', () => {
    render(<AssessmentsFilters {...baseProps} />, { wrapper: Wrapper });
    expect(screen.getByText(/Term 1/)).toBeTruthy();
  });

  it('renders assessment type options', () => {
    render(<AssessmentsFilters {...baseProps} />, { wrapper: Wrapper });
    expect(screen.getByText('Quiz')).toBeTruthy();
    expect(screen.getByText('Exam')).toBeTruthy();
  });
});
