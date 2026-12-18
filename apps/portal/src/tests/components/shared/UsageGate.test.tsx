import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  plan: {
    isLoading: false,
    canPerformAction: vi.fn(),
    getParameter: vi.fn(),
  },
}));

vi.mock('@/hooks/usePlanFeatures', () => ({ usePlanFeatures: () => mocks.plan }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});

import { UsageGate } from '@/components/shared/UsageGate';

const gate = (usage: number) => (
  <UsageGate parameterKey="max_students" currentUsage={usage}><span>Add student form</span></UsageGate>
);

describe('UsageGate', () => {
  beforeEach(() => {
    mocks.navigate.mockReset();
    mocks.plan.isLoading = false;
    mocks.plan.canPerformAction.mockReset().mockReturnValue({ allowed: true });
    mocks.plan.getParameter.mockReset().mockReturnValue(100);
  });

  it('withholds the children while plan features load', () => {
    mocks.plan.isLoading = true;
    render(gate(10));
    expect(screen.queryByText('Add student form')).toBeNull();
    expect(mocks.plan.canPerformAction).not.toHaveBeenCalled();
  });

  it('renders the children unchanged well under the limit, checking the given key and usage', () => {
    render(gate(10));
    expect(screen.getByText('Add student form')).toBeInTheDocument();
    expect(screen.queryByText('Approaching Limit')).toBeNull();
    expect(mocks.plan.canPerformAction).toHaveBeenCalledWith('max_students', 10);
    expect(mocks.plan.getParameter).toHaveBeenCalledWith('max_students');
  });

  it('warns at 80% of the limit and still renders the children', () => {
    render(gate(80));
    expect(screen.getByText('Approaching Limit')).toBeInTheDocument();
    expect(screen.getByText(/You're using 80 of 100 max students\./)).toBeInTheDocument();
    expect(screen.getByText('Add student form')).toBeInTheDocument();
  });

  it('blocks the children over the limit, shows the reason and usage, and offers an upgrade', () => {
    mocks.plan.canPerformAction.mockReturnValue({ allowed: false, reason: 'Student limit reached for your plan' });
    render(gate(100));
    expect(screen.queryByText('Add student form')).toBeNull();
    expect(screen.getByText('Usage Limit Reached')).toBeInTheDocument();
    expect(screen.getByText('Student limit reached for your plan')).toBeInTheDocument();
    expect(screen.getByText('Current usage: 100 / 100')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Upgrade Plan/ }));
    expect(mocks.navigate).toHaveBeenCalledWith('/settings');
  });
});
