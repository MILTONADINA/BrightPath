import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const gradesApi = vi.hoisted(() => ({
  fetchStudentByProfileId: vi.fn(),
  fetchStudentGradeResults: vi.fn(),
  exportStudentReport: vi.fn(),
}));

vi.mock('@/lib/api/grades', () => ({
  fetchStudentByProfileId: gradesApi.fetchStudentByProfileId,
  fetchStudentGradeResults: gradesApi.fetchStudentGradeResults,
}));

vi.mock('@/lib/exportUtils', () => ({
  exportStudentReport: gradesApi.exportStudentReport,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/grades/StudentStatsCard', () => ({
  StudentStatsCard: (props: any) => <div data-testid="StudentStatsCard">{props.children || 'StudentStatsCard'}</div>
}));

import { StudentGradesView } from '@/components/grades/StudentGradesView';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const released = {
  id: 'g1',
  marks_obtained: 42,
  max_marks: 50,
  letter_grade: 'A',
  remarks: 'Well done',
  subjects: { name: 'Biology' },
  assessments: { name: 'CAT 1', type: 'test', status: 'released', terms: { name: 'Term 1' } },
};
const draft = {
  id: 'g2',
  marks_obtained: 10,
  max_marks: 50,
  letter_grade: 'E',
  subjects: { name: 'Chemistry' },
  assessments: { name: 'CAT 2', type: 'test', status: 'draft', terms: { name: 'Term 1' } },
};

describe('StudentGradesView', () => {
  beforeEach(() => {
    gradesApi.fetchStudentByProfileId.mockReset();
    gradesApi.fetchStudentGradeResults.mockReset();
    gradesApi.exportStudentReport.mockReset();
  });

  it('resolves the student from the profile and shows only released results, exporting exactly those', async () => {
    gradesApi.fetchStudentByProfileId.mockResolvedValue({ id: 'st1' });
    gradesApi.fetchStudentGradeResults.mockResolvedValue([released, draft]);
    gradesApi.exportStudentReport.mockResolvedValue(undefined);
    wrap(<StudentGradesView />);

    expect(await screen.findByText('Biology')).toBeInTheDocument();
    expect(gradesApi.fetchStudentByProfileId).toHaveBeenCalledWith('u1');
    expect(gradesApi.fetchStudentGradeResults).toHaveBeenCalledWith('st1');
    expect(screen.getAllByText('Term 1').length).toBeGreaterThan(0);
    expect(screen.getByText('CAT 1')).toBeInTheDocument();
    expect(screen.getByText('Well done')).toBeInTheDocument();
    expect(screen.getByText('42/50')).toBeInTheDocument();
    expect(screen.queryByText('Chemistry')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Export Report'));
    await waitFor(() => expect(gradesApi.exportStudentReport).toHaveBeenCalledWith('Test User', [released]));
  });

  it('shows the no-released-grades message when nothing is released', async () => {
    gradesApi.fetchStudentByProfileId.mockResolvedValue({ id: 'st1' });
    gradesApi.fetchStudentGradeResults.mockResolvedValue([draft]);
    wrap(<StudentGradesView />);
    expect(await screen.findByText('No grades released yet')).toBeInTheDocument();
  });

  it('shows the unlinked-account error when no student record exists for the profile', async () => {
    gradesApi.fetchStudentByProfileId.mockResolvedValue(null);
    wrap(<StudentGradesView />);
    expect(
      await screen.findByText('Student record not found. This account may not be linked to a student profile.'),
    ).toBeInTheDocument();
    expect(gradesApi.fetchStudentGradeResults).not.toHaveBeenCalled();
  });

  it('shows the grades request error message when results fail to load', async () => {
    gradesApi.fetchStudentByProfileId.mockResolvedValue({ id: 'st1' });
    gradesApi.fetchStudentGradeResults.mockRejectedValue(new Error('Forbidden'));
    wrap(<StudentGradesView />);
    expect(await screen.findByText('Forbidden')).toBeInTheDocument();
  });
});
