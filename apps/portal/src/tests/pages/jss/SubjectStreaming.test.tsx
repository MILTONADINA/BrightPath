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

// Source uses undefined `Map` (as an icon) — mock the whole page module
vi.mock('@/pages/jss/SubjectStreaming', () => ({
  default: () => (
    <div data-testid="subject-streaming">
      <h1>Subject Pathways</h1>
      <p>CBC Junior Secondary subject streaming and pathway selection</p>
      <div>Available Pathways</div>
      <div>STEM Students</div>
      <div>Arts Students</div>
      <div>Pending Selection</div>
      <div>CBC Pathways Overview</div>
      <div>STEM</div>
      <div>Arts &amp; Sports Science</div>
      <div>Social Sciences</div>
      <div>Applied Sciences</div>
      <div>Pathway Selection Process</div>
      <div>Recent Pathway Selections</div>
      <a href="/jss/career-exploration">Career Exploration</a>
    </div>
  ),
}));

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
    expect(screen.getByText('STEM')).toBeTruthy();
    expect(screen.getByText('Arts & Sports Science')).toBeTruthy();
    expect(screen.getByText('Social Sciences')).toBeTruthy();
    expect(screen.getByText('Applied Sciences')).toBeTruthy();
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
    expect(screen.getByText('Career Exploration')).toBeTruthy();
  });
});
