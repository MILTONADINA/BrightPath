import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ placeholder, value, onChange }: React.InputHTMLAttributes<HTMLInputElement>) => <input placeholder={placeholder} value={value} onChange={onChange} />
}));

const quiz = vi.hoisted(() => ({ list: { available: false } }));
vi.mock('@/components/assessments/lms-quiz/useLmsQuizList', () => ({ useLmsQuizList: () => quiz.list }));
vi.mock('@/components/assessments/lms-quiz/QuizAuthoringPanel', () => ({ default: () => <div data-testid="quizauthoring" /> }));
vi.mock('@/components/assessments/lms-quiz/LmsQuizSection', () => ({ default: () => <div data-testid="lmsquizsection" /> }));

vi.mock('@/components/assessments/AssessmentsTable', () => ({ AssessmentsTable: ({ searchQuery }: { searchQuery: string }) => <div data-testid="assessmentstable" data-query={searchQuery} /> }));

vi.mock('@/components/assessments/GradesTable', () => ({ default: ({ searchQuery }: { searchQuery: string }) => <div data-testid="gradestable" data-query={searchQuery} /> }));

vi.mock('@/components/assessments/CreateAssessmentDialog', () => ({ default: ({ children, ...props }: any) => <div data-testid="createassessmentdialog" {...props}>{children}</div> }));

vi.mock('@/components/assessments/AssessmentStats', () => ({ default: ({ children, ...props }: any) => <div data-testid="assessmentstats" {...props}>{children}</div> }));

import AssessmentsManagement from '@/pages/assessments/AssessmentsManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AssessmentsManagement', () => {
  beforeEach(() => {
    quiz.list.available = false;
  });

  it('shows the heading with Assessments and Grades tabs and no Quizzes tab when quizzes are unavailable', () => {
    wrap(<AssessmentsManagement />);
    expect(screen.getByRole('heading', { name: 'Assessments & Grading' })).toBeInTheDocument();
    expect(screen.getAllByTestId('tabstrigger').map((t) => t.textContent)).toEqual(['Assessments', 'Grades']);
  });

  it('adds the Quizzes tab when the quiz list is available', () => {
    quiz.list.available = true;
    wrap(<AssessmentsManagement />);
    expect(screen.getAllByTestId('tabstrigger').map((t) => t.textContent)).toEqual(['Assessments', 'Grades', 'Quizzes']);
  });

  it('passes the typed search query to both the assessments and grades tables', () => {
    wrap(<AssessmentsManagement />);
    fireEvent.change(screen.getByPlaceholderText('Search by name, class, or subject...'), { target: { value: 'Maths' } });
    expect(screen.getByTestId('assessmentstable')).toHaveAttribute('data-query', 'Maths');
    expect(screen.getByTestId('gradestable')).toHaveAttribute('data-query', 'Maths');
  });
});
