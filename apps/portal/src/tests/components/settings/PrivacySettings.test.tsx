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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: (props: any) => <hr data-testid="separator" {...props} />,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, id, ...props }: any) => (
    <input
      type="checkbox"
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select
        id="profileVisibility-select"
        value={value}
        onChange={(e) => onValueChange?.(e.target.value)}
        data-testid="select-native"
      >
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: () => null,
}));

// PrivacySettings from the settings directory (not PrivacyAndAlertSettings)
import { PrivacySettings } from '@/components/settings/PrivacySettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  profileVisibility: 'public',
  dataSharing: true,
  analyticsTracking: false,
  onChange: vi.fn(),
};

describe('PrivacySettings (settings/PrivacySettings)', () => {
  it('renders the card', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Privacy Settings title', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    expect(screen.getByText('Privacy Settings')).toBeTruthy();
  });

  it('shows Profile Visibility label', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    expect(screen.getByText('Profile Visibility')).toBeTruthy();
  });

  it('shows description for profile visibility', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    expect(screen.getByText(/Control who can see your profile/)).toBeTruthy();
  });

  it('renders profile visibility select with current value', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    const select = screen.getByTestId('select');
    expect(select.getAttribute('data-value')).toBe('public');
  });

  it('shows Public, School Only, Private options', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    expect(screen.getByText('Public')).toBeTruthy();
    expect(screen.getByText('School Only')).toBeTruthy();
    expect(screen.getByText('Private')).toBeTruthy();
  });

  it('calls onChange when visibility changes', () => {
    const onChange = vi.fn();
    wrap(<PrivacySettings {...defaultProps} onChange={onChange} />);
    const select = screen.getByTestId('select-native');
    fireEvent.change(select, { target: { value: 'private' } });
    expect(onChange).toHaveBeenCalledWith('profileVisibility', 'private');
  });

  it('shows Data Sharing label', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    expect(screen.getByText('Data Sharing')).toBeTruthy();
  });

  it('shows data sharing description', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    expect(screen.getByText(/Allow data sharing for research purposes/)).toBeTruthy();
  });

  it('dataSharing switch reflects prop', () => {
    wrap(<PrivacySettings {...defaultProps} dataSharing={true} />);
    const switches = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(switches[0].checked).toBe(true);
  });

  it('calls onChange when data sharing toggled', () => {
    const onChange = vi.fn();
    wrap(<PrivacySettings {...defaultProps} onChange={onChange} />);
    const switches = screen.getAllByRole('checkbox');
    fireEvent.click(switches[0]);
    expect(onChange).toHaveBeenCalledWith('dataSharing', false);
  });

  it('shows Analytics Tracking label', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    expect(screen.getByText('Analytics Tracking')).toBeTruthy();
  });

  it('analyticsTracking switch reflects prop', () => {
    wrap(<PrivacySettings {...defaultProps} analyticsTracking={false} />);
    const switches = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(switches[1].checked).toBe(false);
  });

  it('calls onChange when analytics tracking toggled', () => {
    const onChange = vi.fn();
    wrap(<PrivacySettings {...defaultProps} onChange={onChange} />);
    const switches = screen.getAllByRole('checkbox');
    fireEvent.click(switches[1]);
    expect(onChange).toHaveBeenCalledWith('analyticsTracking', true);
  });

  it('renders two switches total', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    expect(screen.getAllByRole('checkbox').length).toBe(2);
  });

  it('renders separators between sections', () => {
    wrap(<PrivacySettings {...defaultProps} />);
    expect(screen.getAllByTestId('separator').length).toBeGreaterThan(0);
  });
});
