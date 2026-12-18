import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

// Each panel is a separately tested component; here they are identifiable stubs
// so the test proves which panel the dashboard shows for each tab.
vi.mock('@/components/mfa/MFASetup', () => ({ MFASetup: () => <p>panel: MFA setup</p> }));
vi.mock('@/components/security/ActiveSessionsList', () => ({ ActiveSessionsList: () => <p>panel: active sessions</p> }));
vi.mock('@/components/security/SecurityEventsList', () => ({ SecurityEventsList: () => <p>panel: security events</p> }));
vi.mock('@/components/security/AuditLogViewer', () => ({ AuditLogViewer: () => <p>panel: audit log</p> }));

import SecurityDashboard from '@/pages/SecurityDashboard';

const PANELS = ['panel: MFA setup', 'panel: active sessions', 'panel: security events', 'panel: audit log'];

function expectOnlyPanel(visible: string) {
  for (const p of PANELS) {
    if (p === visible) expect(screen.getByText(p)).toBeInTheDocument();
    else expect(screen.queryByText(p)).toBeNull();
  }
}

describe('SecurityDashboard page', () => {
  it('shows the "Security Dashboard" heading and four named tabs with MFA selected by default', () => {
    render(<SecurityDashboard />);
    expect(screen.getByRole('heading', { level: 1, name: 'Security Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Manage authentication, monitor activity, and review security events')).toBeInTheDocument();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['MFA', 'Sessions', 'Events', 'Audit']);
    expect(screen.getByRole('tab', { name: 'MFA' })).toHaveAttribute('aria-selected', 'true');
    expectOnlyPanel('panel: MFA setup');
  });

  it.each([
    ['Sessions', 'panel: active sessions'],
    ['Events', 'panel: security events'],
    ['Audit', 'panel: audit log'],
    ['MFA', 'panel: MFA setup'],
  ])('selecting the %s tab shows only its panel', (tab, panel) => {
    render(<SecurityDashboard />);
    if (tab === 'MFA') fireEvent.click(screen.getByRole('tab', { name: 'Audit' }));
    fireEvent.click(screen.getByRole('tab', { name: tab }));
    expect(screen.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
    expectOnlyPanel(panel);
  });
});
