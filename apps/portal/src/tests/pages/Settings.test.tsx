/**
 * Tests for Settings page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange, ...props }: any) => (
    <div data-testid="tabs" data-value={value} {...props}>
      {typeof children === 'function' ? children : children}
      {/* Pass onValueChange through context would be ideal, but for tests we just render */}
      <input type="hidden" data-onvaluechange="true" onChange={() => onValueChange?.('school')} />
    </div>
  ),
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-trigger-${value}`}>{children}</button>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, onClick, ...props }: any) => <div data-testid="card" onClick={onClick} {...props}>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div>{children}</div>,
  ScrollBar: () => null,
}));

vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { tenant_id: 't1', full_name: 'Test User' },
  }),
}));

vi.mock('@/hooks/useResponsive', () => ({
  useResponsive: () => ({}),
}));

// Mock all settings sub-components
vi.mock('@/components/settings/SchoolSettings', () => ({
  SchoolSettings: () => <div data-testid="school-settings">SchoolSettings</div>,
}));
vi.mock('@/components/settings/UserSettings', () => ({
  UserSettings: () => <div data-testid="user-settings">UserSettings</div>,
}));
vi.mock('@/components/settings/NotificationSettings', () => ({
  NotificationSettings: () => <div data-testid="notification-settings">NotificationSettings</div>,
}));
vi.mock('@/components/settings/SecuritySettings', () => ({
  SecuritySettings: () => <div data-testid="security-settings">SecuritySettings</div>,
}));
vi.mock('@/components/settings/ValidationSettings', () => ({
  ValidationSettings: () => <div data-testid="validation-settings">ValidationSettings</div>,
}));
vi.mock('@/components/settings/SessionManagement', () => ({
  SessionManagement: () => <div data-testid="session-management">SessionManagement</div>,
}));
vi.mock('@/components/settings/PrincipalTransferSection', () => ({
  PrincipalTransferSection: () => <div data-testid="principal-transfer">PrincipalTransfer</div>,
}));
vi.mock('@/components/settings/GDPRTools', () => ({
  GDPRTools: () => <div data-testid="gdpr-tools">GDPRTools</div>,
}));
vi.mock('@/components/settings/BackupSettings', () => ({
  BackupSettings: () => <div data-testid="backup-settings">BackupSettings</div>,
}));
vi.mock('@/components/settings/AuditLog', () => ({
  AuditLog: () => <div data-testid="audit-log">AuditLog</div>,
}));
vi.mock('@/components/settings/NotificationChannels', () => ({
  NotificationChannels: () => <div data-testid="notification-channels">NotificationChannels</div>,
}));
vi.mock('@/components/settings/DataPrivacy', () => ({
  DataPrivacy: () => <div data-testid="data-privacy">DataPrivacy</div>,
}));
vi.mock('@/components/settings/CommunicationSandboxToggle', () => ({
  CommunicationSandboxToggle: () => <div data-testid="comm-sandbox">CommunicationSandboxToggle</div>,
}));
vi.mock('@/components/settings/MonitoringSettings', () => ({
  MonitoringSettings: () => <div data-testid="monitoring-settings">MonitoringSettings</div>,
}));
vi.mock('@/components/settings/IntegrationSettings', () => ({
  IntegrationSettings: () => <div data-testid="integration-settings">IntegrationSettings</div>,
}));
vi.mock('@/components/settings/PlanSettings', () => ({
  PlanSettings: () => <div data-testid="plan-settings">PlanSettings</div>,
}));
vi.mock('@/components/settings/CountrySettingsCard', () => ({
  CountrySettingsCard: ({ tenantId }: { tenantId: string }) => (
    <div data-testid="country-settings" data-tenant={tenantId}>CountrySettings</div>
  ),
}));
vi.mock('@/components/settings/UserGuideSection', () => ({
  UserGuideSection: () => <div data-testid="user-guide">UserGuideSection</div>,
}));
vi.mock('@/components/theme-toggle', () => ({
  ThemeToggle: () => <div data-testid="theme-toggle">ThemeToggle</div>,
}));

import SettingsPage from '@/pages/Settings';

describe('Settings page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the page heading', () => {
    render(<SettingsPage />);
    expect(screen.getByText('Settings & Configuration')).toBeInTheDocument();
  });

  it('renders the page description', () => {
    render(<SettingsPage />);
    expect(screen.getByText(/Manage your school settings/i)).toBeInTheDocument();
  });

  it('renders quick settings cards', () => {
    render(<SettingsPage />);
    // These labels appear in both quick-settings cards and tab triggers, so use getAllByText
    expect(screen.getAllByText(/School/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Profile/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Notifications/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Security/i).length).toBeGreaterThanOrEqual(2);
  });

  it('renders all tab triggers', () => {
    render(<SettingsPage />);
    expect(screen.getByTestId('tab-trigger-plan')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-school')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-user')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-notifications')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-security')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-integrations')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-monitoring')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-backup')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-audit')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-channels')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-privacy')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-ownership')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-validation')).toBeInTheDocument();
  });

  it('renders child settings components', () => {
    render(<SettingsPage />);
    expect(screen.getByTestId('plan-settings')).toBeInTheDocument();
    expect(screen.getByTestId('school-settings')).toBeInTheDocument();
    expect(screen.getByTestId('user-settings')).toBeInTheDocument();
    expect(screen.getByTestId('notification-settings')).toBeInTheDocument();
    expect(screen.getByTestId('security-settings')).toBeInTheDocument();
    expect(screen.getByTestId('session-management')).toBeInTheDocument();
    expect(screen.getByTestId('integration-settings')).toBeInTheDocument();
    expect(screen.getByTestId('monitoring-settings')).toBeInTheDocument();
    expect(screen.getByTestId('backup-settings')).toBeInTheDocument();
    expect(screen.getByTestId('audit-log')).toBeInTheDocument();
    expect(screen.getByTestId('notification-channels')).toBeInTheDocument();
    expect(screen.getByTestId('data-privacy')).toBeInTheDocument();
    expect(screen.getByTestId('gdpr-tools')).toBeInTheDocument();
    expect(screen.getByTestId('principal-transfer')).toBeInTheDocument();
    expect(screen.getByTestId('validation-settings')).toBeInTheDocument();
  });

  it('renders country settings with tenant id', () => {
    render(<SettingsPage />);
    const countrySettings = screen.getByTestId('country-settings');
    expect(countrySettings).toHaveAttribute('data-tenant', 't1');
  });

  it('renders theme toggle in user tab', () => {
    render(<SettingsPage />);
    expect(screen.getByTestId('theme-toggle')).toBeInTheDocument();
  });

  it('renders Appearance section', () => {
    render(<SettingsPage />);
    expect(screen.getByText('Appearance')).toBeInTheDocument();
    expect(screen.getByText('Theme')).toBeInTheDocument();
  });

  it('renders communication sandbox toggle', () => {
    render(<SettingsPage />);
    expect(screen.getByTestId('comm-sandbox')).toBeInTheDocument();
  });

  it('renders user guide section', () => {
    render(<SettingsPage />);
    expect(screen.getByTestId('user-guide')).toBeInTheDocument();
  });
});
