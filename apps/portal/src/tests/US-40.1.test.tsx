/**
 * Feature 40 US-40.1: accessibility, responsiveness and performance aids are
 * release criteria on the mounted portal routes.
 * - The shell exposes a skip link to the one main landmark and one h1;
 *   injected landmark defects are caught.
 * - The attendance register and payment analytics journeys pass the shared
 *   web audit (no chart-only, hover-only or gesture-only finding); an
 *   injected critical defect blocks the journey; web and native are reported
 *   separately (native NOT_RUN here, never PASS).
 */
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { renderUx } from '@/components/ux/__tests__/ux-test-utils';
import { SkipToContent } from '@/components/accessibility/SkipToContent';
import { auditDom, journeyVerdict, surfaceSummaries } from '@/lib/ux/ux-a11y-audit';
import { auditShellLandmarks } from '@/layouts/portal-shell-landmarks';
import { AttendanceTable, type Enrollment } from '@/pages/MarkAttendanceTable';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => <div style={{ width: 400, height: 240 }}>{children}</div>,
  };
});
vi.mock('@/hooks/usePaymentAnalytics', () => ({
  usePaymentAnalytics: () => ({
    data: {
      currency: 'KES',
      total_collected: '100.00',
      total_pending: '0.00',
      total_overdue: '0.00',
      collection_rate: 100,
      payment_method_breakdown: [{ method: 'cash', amount: '100.00', count: 1 }],
    },
    isLoading: false,
    error: null,
  }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ formatCurrency: (v: unknown) => String(v) }) }));

import PaymentAnalytics from '@/pages/finance/PaymentAnalytics';

const enrollments: Enrollment[] = Array.from({ length: 5 }, (_, i) => ({
  student_id: `s${i}`,
  students: { admission_number: `A${i}`, profiles: { full_name: `Learner ${i}` } },
}));

function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <SkipToContent />
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
    </>
  );
}

describe('US-40.1 shell landmarks', () => {
  it('payment analytics in the shell has a skip link to the one main and one h1', () => {
    const { container } = renderUx(
      <Shell>
        <PaymentAnalytics />
      </Shell>,
    );
    expect(auditShellLandmarks(container)).toEqual([]);
  });

  it('catches missing skip link, duplicated main and duplicated h1', () => {
    const { container } = renderUx(
      <div>
        <main>
          <h1>One</h1>
          <h1>Two</h1>
        </main>
        <main />
      </div>,
    );
    expect(auditShellLandmarks(container)).toEqual(['MAIN_DUPLICATED', 'SKIP_LINK_MISSING', 'H1_DUPLICATED']);
  });

  it('catches a skip link whose target is not the main landmark', () => {
    const { container } = renderUx(
      <div>
        <a href="#nav">Skip to main content</a>
        <nav id="nav" />
        <main>
          <h1>Page</h1>
        </main>
      </div>,
    );
    expect(auditShellLandmarks(container)).toEqual(['SKIP_TARGET_NOT_MAIN']);
  });
});

describe('US-40.1 journeys pass the web audit; injected defects block', () => {
  it('attendance register and payment analytics journeys PASS on web; native is reported separately', () => {
    const register = renderUx(
      <AttendanceTable enrollments={enrollments} attendance={{}} onStatusChange={vi.fn()} onRemarksChange={vi.fn()} />,
    );
    const registerReport = auditDom(register.container, 'attendance-register');
    expect(journeyVerdict(registerReport).status).toBe('PASS');

    const analytics = renderUx(<PaymentAnalytics />);
    const analyticsReport = auditDom(analytics.container, 'payment-analytics');
    expect(journeyVerdict(analyticsReport).status).toBe('PASS');

    expect(surfaceSummaries([registerReport, analyticsReport])).toEqual({ web: 'PASS', native: 'NOT_RUN' });
  });

  it('an injected chart-only display blocks the journey', () => {
    const { container } = renderUx(
      <div>
        <AttendanceTable enrollments={enrollments} attendance={{}} onStatusChange={vi.fn()} onRemarksChange={vi.fn()} />
        <div data-ux-chart>
          <svg role="img" aria-label="Attendance trend" />
        </div>
      </div>,
    );
    const verdict = journeyVerdict(auditDom(container, 'attendance-register-with-defect'));
    expect(verdict.status).toBe('BLOCKED');
    expect(verdict.blocking.map((f) => f.defect)).toContain('CHART_ONLY');
  });
});
