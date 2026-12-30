import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'student' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/exams', () => ({
  fetchPracticeTests: vi.fn().mockResolvedValue([
    {
      id: 'pt1',
      topic: 'Algebra Basics',
      subject: 'mathematics',
      difficulty_level: 'Easy',
      practice_questions: [
        { id: 'q1', question: 'What is 2+2?', options: ['3', '4', '5'], correct_answer: 1 }
      ]
    },
    {
      id: 'pt2',
      topic: 'Fractions',
      subject: 'mathematics',
      difficulty_level: 'Medium',
      practice_questions: [
        { id: 'q2', question: 'What is 1/2 + 1/2?', options: ['0', '1', '2'], correct_answer: 1 }
      ]
    }
  ]),
  submitPracticeTestResult: vi.fn().mockResolvedValue({})
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button data-testid="button" onClick={onClick} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/exams/PracticeTestResultsView', () => ({
  PracticeTestResultsView: ({ topic, onExit }: any) => (
    <div data-testid="practice-test-results-view">
      <div>{topic}</div>
      <button onClick={onExit}>Exit Results</button>
    </div>
  )
}));

vi.mock('@/components/exams/ActiveTestView', () => ({
  ActiveTestView: ({ topic, onExit }: any) => (
    <div data-testid="active-test-view">
      <div>{topic}</div>
      <button onClick={onExit}>Exit Test</button>
    </div>
  )
}));

import { PracticeTestList } from '@/components/exams/PracticeTestList';
import { fetchPracticeTests } from '@/lib/api/exams';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement, qc?: QueryClient) => render(
  <QueryClientProvider client={qc ?? makeQc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PracticeTestList', () => {
  it('fetches KCPE practice tests with no subject filter and lists each test topic', async () => {
    vi.mocked(fetchPracticeTests).mockClear();
    const { findByText, getByLabelText } = wrap(<PracticeTestList examType="KCPE" />);
    expect(await findByText('Algebra Basics')).toBeTruthy();
    expect(getByLabelText('Start Fractions practice test')).toBeTruthy();
    expect(fetchPracticeTests).toHaveBeenCalledWith('KCPE', undefined);
  });

  it('renders loading state initially', () => {
    const { getByText } = wrap(<PracticeTestList examType="KCPE" />);
    // Initially loading since profile is needed
    expect(getByText('Loading practice tests...')).toBeTruthy();
  });

  it('passes the subject prop through to fetchPracticeTests', async () => {
    vi.mocked(fetchPracticeTests).mockClear();
    const { findByText } = wrap(<PracticeTestList examType="BECE" subject="mathematics" />);
    expect(await findByText('Fractions')).toBeTruthy();
    expect(fetchPracticeTests).toHaveBeenCalledWith('BECE', 'mathematics');
  });

  it('opens the active test view for the chosen test and returns to the list on exit', async () => {
    const { findByLabelText, getByTestId, getByText, queryByTestId, findByText } = wrap(<PracticeTestList examType="KCPE" studentId="s1" />);
    fireEvent.click(await findByLabelText('Start Fractions practice test'));
    expect(getByTestId('active-test-view').textContent).toContain('Fractions');
    fireEvent.click(getByText('Exit Test'));
    expect(queryByTestId('active-test-view')).toBeNull();
    expect(await findByText('Algebra Basics')).toBeTruthy();
  });

  it('renders card when loading', () => {
    const { getAllByTestId } = wrap(<PracticeTestList examType="KCPE" />);
    expect(getAllByTestId('card').length).toBeGreaterThan(0);
  });
});
