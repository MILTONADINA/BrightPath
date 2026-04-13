import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="guided-tour-dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span data-testid="badge">{children}</span>,
}));

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, val: string) => { store[key] = val; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();
Object.defineProperty(window, 'localStorage', { value: localStorageMock, writable: true });

const STEPS = [
  { id: 's1', title: 'Welcome', description: 'Welcome to BrightPath' },
  { id: 's2', title: 'Dashboard', description: 'This is your dashboard' },
  { id: 's3', title: 'Done', description: 'You are all set' },
];

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('GuidedTour', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not show tour if already completed in localStorage', async () => {
    localStorageMock.setItem('guided-tour-completed', 'true');
    const { GuidedTour } = await import('@/components/help/GuidedTour');
    render(
      <Wrapper>
        <GuidedTour steps={STEPS} />
      </Wrapper>
    );
    act(() => { vi.advanceTimersByTime(2000); });
    expect(screen.queryByTestId('guided-tour-dialog')).toBeNull();
  });

  it('shows tour after 1 second delay when not completed', async () => {
    const { GuidedTour } = await import('@/components/help/GuidedTour');
    render(
      <Wrapper>
        <GuidedTour steps={STEPS} />
      </Wrapper>
    );
    // Before timer fires
    expect(screen.queryByTestId('guided-tour-dialog')).toBeNull();
    act(() => { vi.advanceTimersByTime(1100); });
    expect(screen.getByTestId('guided-tour-dialog')).toBeDefined();
  });

  it('shows first step title and description', async () => {
    const { GuidedTour } = await import('@/components/help/GuidedTour');
    render(
      <Wrapper>
        <GuidedTour steps={STEPS} />
      </Wrapper>
    );
    act(() => { vi.advanceTimersByTime(1100); });
    // 'Welcome' appears in both DialogTitle (h2) and the step list span
    const welcomeElements = screen.getAllByText('Welcome');
    expect(welcomeElements.length).toBeGreaterThan(0);
    expect(screen.getByText('Welcome to BrightPath')).toBeDefined();
  });

  it('shows step badge with correct count', async () => {
    const { GuidedTour } = await import('@/components/help/GuidedTour');
    render(
      <Wrapper>
        <GuidedTour steps={STEPS} />
      </Wrapper>
    );
    act(() => { vi.advanceTimersByTime(1100); });
    expect(screen.getByText(/step 1 of 3/i)).toBeDefined();
  });

  it('navigates to next step when Next clicked', async () => {
    const { GuidedTour } = await import('@/components/help/GuidedTour');
    render(
      <Wrapper>
        <GuidedTour steps={STEPS} />
      </Wrapper>
    );
    act(() => { vi.advanceTimersByTime(1100); });
    // Click the Next button (text matches "Next" with the SVG icon inside)
    const nextBtns = screen.getAllByText(/^next$/i);
    fireEvent.click(nextBtns[0]);
    // After advancing to step 2, badge shows step 2 of 3
    expect(screen.getByText(/step 2 of 3/i)).toBeDefined();
    // 'Dashboard' appears in step list and DialogTitle
    const dashboardEls = screen.getAllByText('Dashboard');
    expect(dashboardEls.length).toBeGreaterThan(0);
  });

  it('calls onSkip and stores completion when Skip Tour clicked', async () => {
    const onSkip = vi.fn();
    const { GuidedTour } = await import('@/components/help/GuidedTour');
    render(
      <Wrapper>
        <GuidedTour steps={STEPS} onSkip={onSkip} />
      </Wrapper>
    );
    act(() => { vi.advanceTimersByTime(1100); });
    fireEvent.click(screen.getByText('Skip Tour'));
    expect(onSkip).toHaveBeenCalled();
    expect(localStorageMock.getItem('guided-tour-completed')).toBe('true');
  });

  it('calls onComplete when last step Next is clicked', async () => {
    const onComplete = vi.fn();
    const { GuidedTour } = await import('@/components/help/GuidedTour');
    render(
      <Wrapper>
        <GuidedTour steps={STEPS} onComplete={onComplete} />
      </Wrapper>
    );
    act(() => { vi.advanceTimersByTime(1100); });
    // Click through all steps
    fireEvent.click(screen.getByText(/next/i));
    fireEvent.click(screen.getByText(/next/i));
    fireEvent.click(screen.getByText('Complete'));
    expect(onComplete).toHaveBeenCalled();
  });

  it('renders progress bar', async () => {
    const { GuidedTour } = await import('@/components/help/GuidedTour');
    render(
      <Wrapper>
        <GuidedTour steps={STEPS} />
      </Wrapper>
    );
    act(() => { vi.advanceTimersByTime(1100); });
    const progress = screen.getByTestId('progress');
    expect(progress).toBeDefined();
  });
});
