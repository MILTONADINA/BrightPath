import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AISettingsUsageSection } from '@/pages/settings/AISettingsUsageSection';

type UsageItem = { featureKey: string; current: number; limit: number | null; percentUsed: number };

const rowOf = (featureKey: string): HTMLElement => {
  const row = screen.getByText(featureKey).parentElement?.parentElement;
  if (!row) throw new Error(`no row for ${featureKey}`);
  return row;
};

describe('AISettingsUsageSection', () => {
  it('renders nothing when there is no usage to show', () => {
    const { container } = render(<AISettingsUsageSection usageSummary={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows each feature with "current / limit" and a progress bar at its percentage', () => {
    const usage: UsageItem[] = [
      { featureKey: 'ai_lesson_plans', current: 12, limit: 100, percentUsed: 12 },
      { featureKey: 'ai_report_comments', current: 45, limit: 90, percentUsed: 50 },
    ];
    render(<AISettingsUsageSection usageSummary={usage} />);
    expect(screen.getByText('Current Usage')).toBeInTheDocument();
    expect(screen.getByText('12 / 100')).toBeInTheDocument();
    expect(screen.getByText('45 / 90')).toBeInTheDocument();
    const bars = screen.getAllByRole('progressbar');
    expect(bars.map((b) => b.getAttribute('aria-valuenow'))).toEqual(['12', '50']);
    expect(screen.queryByText(/Approaching limit/)).toBeNull();
  });

  it('warns only on the feature at or above 80% of its limit, quoting the percentage', () => {
    const usage: UsageItem[] = [
      { featureKey: 'ai_quiz_generation', current: 80, limit: 100, percentUsed: 80 },
      { featureKey: 'ai_lesson_plans', current: 79, limit: 100, percentUsed: 79 },
    ];
    render(<AISettingsUsageSection usageSummary={usage} />);
    expect(rowOf('ai_quiz_generation')).toHaveTextContent('Approaching limit (80% used)');
    expect(rowOf('ai_lesson_plans')).not.toHaveTextContent('Approaching limit');
    expect(screen.getAllByText(/Approaching limit/)).toHaveLength(1);
  });

  it('shows an unlimited feature as "current / ∞" with no progress bar or warning', () => {
    render(<AISettingsUsageSection usageSummary={[{ featureKey: 'ai_tutor_chat', current: 5000, limit: null, percentUsed: 0 }]} />);
    expect(screen.getByText('5000 / \u221e')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/Approaching limit/)).toBeNull();
  });

  it('shows a zero limit as "current / 0", never as unlimited, and renders no stray 0', () => {
    const { container } = render(<AISettingsUsageSection usageSummary={[{ featureKey: 'ai_grading', current: 0, limit: 0, percentUsed: 0 }]} />);
    expect(screen.getByText('0 / 0')).toBeInTheDocument();
    expect(screen.queryByText(/\u221e/)).toBeNull();
    expect(rowOf('ai_grading')).toHaveTextContent(/^ai_grading0 \/ 0$/);
    expect(container.querySelectorAll('[role="progressbar"]')).toHaveLength(0);
  });
});
