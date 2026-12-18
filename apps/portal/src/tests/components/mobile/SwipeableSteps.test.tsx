import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { SwipeableSteps } from '@/components/mobile/SwipeableSteps';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const makeSteps = (count: number) =>
  Array.from({ length: count }, (_, i) => <div key={i} data-testid={`step-${i}`}>Step {i + 1} Content</div>);
const makeStepIds = (count: number) => Array.from({ length: count }, (_, i) => `step-id-${i}`);

describe('SwipeableSteps', () => {
  it('renders step content for current step', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={0} onStepChange={vi.fn()} />
    );
    expect(screen.getByText('Step 1 Content')).toBeTruthy();
  });

  it('renders all steps content in DOM', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={0} onStepChange={vi.fn()} />
    );
    expect(screen.getByText('Step 2 Content')).toBeTruthy();
    expect(screen.getByText('Step 3 Content')).toBeTruthy();
  });

  it('renders step indicator buttons', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={0} onStepChange={vi.fn()} />
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs.length).toBe(3);
  });

  it('current step indicator has aria-selected=true', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={1} onStepChange={vi.fn()} />
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
  });

  it('non-current step indicators have aria-selected=false', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={0} onStepChange={vi.fn()} />
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs[1].getAttribute('aria-selected')).toBe('false');
  });

  it('clicking an indicator calls onStepChange', () => {
    const onStepChange = vi.fn();
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={0} onStepChange={onStepChange} />
    );
    const tabs = screen.getAllByRole('tab');
    fireEvent.click(tabs[2]);
    expect(onStepChange).toHaveBeenCalledWith(2);
  });

  it('renders region with aria-label', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={0} onStepChange={vi.fn()} />
    );
    expect(screen.getByRole('region')).toBeTruthy();
  });

  it('renders tablist', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={0} onStepChange={vi.fn()} />
    );
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('renders tabpanel', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={0} onStepChange={vi.fn()} />
    );
    expect(screen.getByRole('tabpanel')).toBeTruthy();
  });

  it('renders step count in screen reader text', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={1} onStepChange={vi.fn()} />
    );
    expect(screen.getByText(/step 2 of 3/i)).toBeTruthy();
  });

  it('first tab indicator has tabIndex 0 when currentStep=0', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={0} onStepChange={vi.fn()} />
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0].getAttribute('tabindex')).toBe('0');
  });

  it('non-current tabs have tabIndex -1', () => {
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={0} onStepChange={vi.fn()} />
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs[1].getAttribute('tabindex')).toBe('-1');
  });

  it('with a single step shows one tab and arrow keys never change step', () => {
    const onStepChange = vi.fn();
    wrap(
      <SwipeableSteps steps={makeSteps(1)} stepIds={makeStepIds(1)} currentStep={0} onStepChange={onStepChange} />
    );
    expect(screen.getAllByRole('tab')).toHaveLength(1);
    expect(screen.getByRole('tab', { name: 'Go to step 1 of 1' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Step 1 Content')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(onStepChange).not.toHaveBeenCalled();
  });

  it('arrow keys move to the adjacent step from the middle', () => {
    const onStepChange = vi.fn();
    wrap(
      <SwipeableSteps steps={makeSteps(3)} stepIds={makeStepIds(3)} currentStep={1} onStepChange={onStepChange} />
    );
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(onStepChange).toHaveBeenLastCalledWith(2);
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(onStepChange).toHaveBeenLastCalledWith(0);
  });
});
