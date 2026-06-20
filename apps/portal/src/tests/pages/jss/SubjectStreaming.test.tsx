import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }), Link: ({ children, to, ...p }: any) => <a href={to} {...p}>{children}</a> };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/jss/useSubjectPathways', () => ({
  useSubjectPathways: () => ({ data: undefined, isLoading: false, error: null }),
}));

// Render the REAL page (previously stubbed to hide a `Map` undefined-icon crash)
import SubjectStreaming from '@/pages/jss/SubjectStreaming';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SubjectStreaming', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SubjectStreaming />);
    expect(container).toBeTruthy();
  });

  it('renders Subject Pathways heading', () => {
    wrap(<SubjectStreaming />);
    expect(screen.getByText('Subject Pathways')).toBeTruthy();
  });

  it('renders CBC Pathways Overview card', () => {
    wrap(<SubjectStreaming />);
    expect(screen.getByText('CBC Pathways Overview')).toBeTruthy();
  });

  it('renders all four pathway names', () => {
    wrap(<SubjectStreaming />);
    // 'STEM' and 'Social Sciences' also appear in the selections table → getAllByText
    expect(screen.getAllByText('STEM').length).toBeGreaterThan(0);
    expect(screen.getByText('Arts & Sports Science')).toBeTruthy();
    expect(screen.getAllByText('Social Sciences').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Applied Sciences').length).toBeGreaterThan(0);
  });

  it('renders stat labels', () => {
    wrap(<SubjectStreaming />);
    expect(screen.getByText('Available Pathways')).toBeTruthy();
    expect(screen.getByText('STEM Students')).toBeTruthy();
    expect(screen.getByText('Pending Selection')).toBeTruthy();
  });

  it('renders Pathway Selection Process section', () => {
    wrap(<SubjectStreaming />);
    expect(screen.getByText('Pathway Selection Process')).toBeTruthy();
  });

  it('renders Recent Pathway Selections section', () => {
    wrap(<SubjectStreaming />);
    expect(screen.getByText('Recent Pathway Selections')).toBeTruthy();
  });

  it('renders Career Exploration link button', () => {
    wrap(<SubjectStreaming />);
    // 'Career Exploration' is both the link button and a selection-process step title
    const link = screen
      .getAllByText('Career Exploration')
      .find((el) => el.closest('a')?.getAttribute('href') === '/jss/career-exploration');
    expect(link).toBeTruthy();
  });
});
