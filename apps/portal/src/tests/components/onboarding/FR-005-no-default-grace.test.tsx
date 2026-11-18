import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';

const captured: { values?: Record<string, unknown> } = {};

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/api/grades', () => ({ setupGradingSystems: vi.fn() }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/components/onboarding/steps/PoliciesTabPanels', async () => {
  const actual = await vi.importActual<typeof import('@/components/onboarding/steps/PoliciesTabPanels')>(
    '@/components/onboarding/steps/PoliciesTabPanels',
  );
  return {
    ...actual,
    GradingTabPanel: ({ formValues }: { formValues: Record<string, unknown> }) => {
      captured.values = formValues;
      return null;
    },
  };
});

import { AttendanceTabPanel } from '@/components/onboarding/steps/PoliciesTabPanels';
import { PoliciesDefaultsStep } from '@/components/onboarding/steps/PoliciesDefaultsStep';

type PanelProps = React.ComponentProps<typeof AttendanceTabPanel>;

function AttendanceHarness() {
  const form = useForm({ defaultValues: { attendanceGracePeriod: undefined, lateArrivalThreshold: undefined } });
  const props = { form, formValues: form.watch() } as unknown as PanelProps;
  return <AttendanceTabPanel {...props} />;
}

describe('FR-005 US-86.4', () => {
  it('renders the grace and late inputs with no pre-filled value', () => {
    render(<AttendanceHarness />);
    const grace = screen.getByLabelText(/grace period/i) as HTMLInputElement;
    const late = screen.getByLabelText(/late arrival threshold/i) as HTMLInputElement;
    expect(grace.value).toBe('');
    expect(late.value).toBe('');
  });

  it('explains that an empty field applies no grace interval or late state', () => {
    render(<AttendanceHarness />);
    expect(screen.getAllByText(/no grace interval or late state is applied/i)).toHaveLength(2);
    expect(screen.getAllByText(/tertiary late policy is set per session policy/i)).toHaveLength(2);
  });

  it('no literal 10 or 15 minute default reaches the onboarding policies form', () => {
    render(<PoliciesDefaultsStep onNext={vi.fn()} onSkip={vi.fn()} correlationId="c-1" stepNumber={1} totalSteps={1} />);
    expect(captured.values).toBeDefined();
    expect(captured.values?.attendanceGracePeriod).toBeUndefined();
    expect(captured.values?.lateArrivalThreshold).toBeUndefined();
    expect(Object.values(captured.values ?? {})).not.toContain(10);
    expect(Object.values(captured.values ?? {})).not.toContain(15);
  });
});
