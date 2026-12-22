import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

import { CompletenessFilters } from '@/pages/exam/CompletenessFilters';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const terms = [{ id: 'term-2', name: 'Term 2' }];
const classes = [{ id: 'class-7', name: 'Grade 7A' }];
const subjects = [{ id: 'sub-3', name: 'Biology' }];

function renderFilters(overrides: Partial<React.ComponentProps<typeof CompletenessFilters>> = {}) {
  const props: React.ComponentProps<typeof CompletenessFilters> = {
    terms,
    classes,
    subjects,
    selectedTermId: 'term-2',
    selectedClassId: 'class-7',
    selectedSubjectId: 'all',
    onTermChange: vi.fn(),
    onClassChange: vi.fn(),
    onSubjectChange: vi.fn(),
    ...overrides,
  };
  wrap(<CompletenessFilters {...props} />);
  return props;
}

describe('CompletenessFilters', () => {
  it('shows the selected term, class and subject labels in the three filters', async () => {
    renderFilters();
    const [term, cls, subject] = screen.getAllByRole('combobox');
    await waitFor(() => expect(term).toHaveTextContent('Term 2'));
    expect(cls).toHaveTextContent('Grade 7A');
    expect(subject).toHaveTextContent('All Subjects');
  });

  it('choosing an option calls only that filter\'s change handler with the option id', async () => {
    const props = renderFilters();
    fireEvent.mouseDown(screen.getAllByRole('combobox')[2]);
    fireEvent.click(await screen.findByRole('option', { name: 'Biology' }));
    expect(props.onSubjectChange).toHaveBeenCalledWith('sub-3');
    expect(props.onTermChange).not.toHaveBeenCalled();
    expect(props.onClassChange).not.toHaveBeenCalled();
  });

  it('with undefined term, class and subject lists still offers the Current Term and All options', async () => {
    renderFilters({ terms: undefined, classes: undefined, subjects: undefined, selectedTermId: 'current', selectedClassId: 'all' });
    const [term, cls] = screen.getAllByRole('combobox');
    await waitFor(() => expect(term).toHaveTextContent('Current Term'));
    expect(cls).toHaveTextContent('All Classes');
  });
});
