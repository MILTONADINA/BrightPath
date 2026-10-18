/**
 * Tests for Communication page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

let mockSearchParams = new URLSearchParams();
const mockSetSearchParams = vi.fn();
vi.mock('react-router-dom', () => ({
  useSearchParams: () => [mockSearchParams, mockSetSearchParams],
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-trigger-${value}`}>{children}</button>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

let mockCommunications: Array<{ _count?: { sent?: number; failed?: number; recipients?: number } }> | undefined = undefined;
let requestedCommunicationsLimit = 0;
let communicationsError: Error | null = null;
vi.mock('@/hooks/useCommunication', () => ({
  useCommunications: (limit: number) => {
    requestedCommunicationsLimit = limit;
    return { data: mockCommunications, error: communicationsError, refetch: vi.fn() };
  },
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

let mockCanPerformAction = vi.fn((_action: string) => true);
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({ canPerformAction: mockCanPerformAction }),
}));

let mockHasAnyRole = vi.fn((_roles: string[]) => true);
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ hasAnyRole: mockHasAnyRole }),
}));

vi.mock('@/components/communication/CommunicationsTab', () => ({
  CommunicationsTab: () => <div data-testid="communications-tab">CommunicationsTab</div>,
}));

vi.mock('@/components/communication/RecipientsTab', () => ({
  RecipientsTab: () => <div data-testid="recipients-tab">RecipientsTab</div>,
}));

vi.mock('@/components/communication/MessageTemplates', () => ({
  MessageTemplates: () => <div data-testid="message-templates">MessageTemplates</div>,
}));

vi.mock('@/components/communication/CommunicationSettingsDialog', () => ({
  CommunicationSettingsDialog: ({ open }: { open: boolean }) => (
    open ? <div data-testid="settings-dialog">SettingsDialog</div> : null
  ),
}));

vi.mock('@/components/communication/MessageApprovalCard', () => ({
  MessageApprovalCard: () => <div data-testid="message-approval">MessageApprovalCard</div>,
}));

vi.mock('@/components/communication/CommunicationDialog', () => ({
  CreateCommunicationDialog: ({ open }: { open: boolean }) => (
    open ? <div data-testid="compose-dialog">ComposeDialog</div> : null
  ),
}));

import Communication from '@/pages/Communication';

describe('Communication page', () => {
  it('INV-TRUTH-001: does not render zero communication KPIs on an outage', () => { communicationsError = new Error('offline'); render(<Communication />); expect(screen.getByTestId('read-error')).toBeTruthy(); expect(screen.queryByText(/Communications \(latest/)).toBeNull(); communicationsError = null; });
  beforeEach(() => {
    vi.clearAllMocks();
    mockCommunications = undefined;
    mockCanPerformAction = vi.fn((_action: string) => true);
    mockHasAnyRole = vi.fn((_roles: string[]) => true);
    mockSearchParams = new URLSearchParams();
    requestedCommunicationsLimit = 0;
  });

  it('renders the page heading', () => {
    render(<Communication />);
    expect(screen.getByText('Communication Center')).toBeInTheDocument();
  });

  it('renders the page description', () => {
    render(<Communication />);
    expect(screen.getByText(/Send bulk SMS, emails, and WhatsApp messages/i)).toBeInTheDocument();
  });

  it('shows zero stats when no data', () => {
    render(<Communication />);
    const zeros = screen.getAllByText('0');
    expect(zeros.length).toBeGreaterThanOrEqual(3);
  });

  it('shows computed stats from communications data', () => {
    mockCommunications = [
      { _count: { sent: 10, failed: 2, recipients: 50 } },
      { _count: { sent: 5, failed: 1, recipients: 30 } },
    ];
    render(<Communication />);
    expect(screen.getByText('15')).toBeInTheDocument(); // totalSent
    expect(screen.getByText('80')).toBeInTheDocument(); // totalRecipients
    expect(screen.getByText('3')).toBeInTheDocument(); // totalFailed
    expect(screen.getByText('2')).toBeInTheDocument(); // loaded communications count
  });

  it('renders stat labels', () => {
    render(<Communication />);
    expect(screen.getByText('Sent (10 most recent communications)')).toBeInTheDocument();
    expect(screen.getByText('Recipients (10 most recent communications)')).toBeInTheDocument();
    expect(screen.getByText('Failed (10 most recent communications)')).toBeInTheDocument();
    expect(screen.getByText('Communications loaded (10 maximum)')).toBeInTheDocument();
    expect(screen.queryByText('Total Sent')).not.toBeInTheDocument();
    expect(requestedCommunicationsLimit).toBe(10);
  });

  it('renders Settings button when user can manage settings', () => {
    render(<Communication />);
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('hides Settings button when user cannot manage settings', () => {
    mockCanPerformAction = vi.fn((_action: string) => false);
    render(<Communication />);
    expect(screen.queryByText('Settings')).not.toBeInTheDocument();
  });

  it('opens settings dialog on Settings click', () => {
    render(<Communication />);
    expect(screen.queryByTestId('settings-dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Settings'));
    expect(screen.getByTestId('settings-dialog')).toBeInTheDocument();
  });

  it('renders all tab triggers', () => {
    render(<Communication />);
    expect(screen.getByTestId('tab-trigger-communications')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-templates')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-recipients')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-approvals')).toBeInTheDocument();
  });

  it('hides approvals tab when no settings permission', () => {
    mockCanPerformAction = vi.fn((_action: string) => false);
    render(<Communication />);
    expect(screen.queryByTestId('tab-trigger-approvals')).not.toBeInTheDocument();
  });

  // The Templates panel is backed by the finance-role-gated
  // /finance/message-templates endpoint. It must be hidden from roles the
  // backend will 403 (e.g. deputy_principal, senior_master) rather than
  // showing a dead panel.
  it('shows the templates tab for finance-capable roles', () => {
    mockHasAnyRole = vi.fn((_roles: string[]) => true);
    render(<Communication />);
    expect(screen.getByTestId('tab-trigger-templates')).toBeInTheDocument();
    expect(screen.getByTestId('message-templates')).toBeInTheDocument();
    expect(mockHasAnyRole).toHaveBeenCalledWith(['admin', 'finance', 'bursar']);
  });

  it('hides the templates tab and panel for non-finance roles', () => {
    mockHasAnyRole = vi.fn((_roles: string[]) => false);
    render(<Communication />);
    expect(screen.queryByTestId('tab-trigger-templates')).not.toBeInTheDocument();
    expect(screen.queryByTestId('message-templates')).not.toBeInTheDocument();
    // Other tabs remain available to communication-capable roles.
    expect(screen.getByTestId('tab-trigger-communications')).toBeInTheDocument();
    expect(screen.getByTestId('tab-trigger-recipients')).toBeInTheDocument();
  });

  it('renders child tab components', () => {
    render(<Communication />);
    expect(screen.getByTestId('communications-tab')).toBeInTheDocument();
    expect(screen.getByTestId('message-templates')).toBeInTheDocument();
    expect(screen.getByTestId('recipients-tab')).toBeInTheDocument();
    expect(screen.getByTestId('message-approval')).toBeInTheDocument();
  });

  // R6-15: ?action=compose deep-link (Principal/Teacher quick actions) must open
  // the compose-message dialog on mount and strip the param.
  it('opens the compose dialog when ?action=compose is present', () => {
    mockSearchParams = new URLSearchParams('action=compose');
    render(<Communication />);
    expect(screen.getByTestId('compose-dialog')).toBeInTheDocument();
    expect(mockSetSearchParams).toHaveBeenCalled();
  });

  it('does NOT open the compose dialog without the deep-link param', () => {
    render(<Communication />);
    expect(screen.queryByTestId('compose-dialog')).not.toBeInTheDocument();
    expect(mockSetSearchParams).not.toHaveBeenCalled();
  });
});
