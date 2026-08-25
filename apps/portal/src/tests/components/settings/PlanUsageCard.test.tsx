import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PlanUsageCard } from '@/components/settings/PlanUsageCard';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h2>{children}</h2>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
  CardContent: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => (
    <div>
      <span>{title}</span>
      <button onClick={retry}>Retry usage</button>
    </div>
  ),
}));

describe('PlanUsageCard', () => {
  const parameters = { max_seats: 100 };

  it('distinguishes unavailable, not tracked, and measured zero', () => {
    const view = render(
      <PlanUsageCard
        usage={undefined}
        parameters={parameters}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );
    expect(screen.getByText('Unavailable')).toBeTruthy();

    view.rerender(
      <PlanUsageCard
        usage={{ seats_used: null } as never}
        parameters={parameters}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );
    expect(screen.getByText('Not tracked')).toBeTruthy();

    view.rerender(
      <PlanUsageCard
        usage={{ seats_used: 0 } as never}
        parameters={parameters}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );
    expect(screen.getByText('0 / 100')).toBeTruthy();
    expect(screen.getByTestId('progress')).toHaveAttribute('data-value', '0');
  });

  it('renders a retryable usage read error instead of zero metrics', () => {
    const retry = vi.fn();
    render(
      <PlanUsageCard
        usage={undefined}
        parameters={parameters}
        isLoading={false}
        error={new Error('offline')}
        onRetry={retry}
      />
    );
    expect(screen.getByText('Usage unavailable')).toBeTruthy();
    expect(screen.queryByText('0 / 100')).toBeNull();
    fireEvent.click(screen.getByText('Retry usage'));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
