import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/onboarding/TourProvider', () => ({
  useTour: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isRunning: false, startTour: vi.fn(), steps: [], currentStep: 0, setCurrentStep: vi.fn(), isActive: false })
}));

const settings = vi.hoisted(() => ({ value: { isLoadingSchool: true, isSaving: false, isSavingProfile: false, academicYearName: '2026/2027' } }));
vi.mock('@/pages/admin/hooks/useSchoolSettings', () => ({
  useSchoolSettings: () => settings.value
}));

vi.mock('@/pages/admin/SchoolSettingsProfileTab', () => ({
  SchoolSettingsProfileTab: ({ isLoadingSchool }: { isLoadingSchool: boolean }) => <div data-testid="SchoolSettingsProfileTab" data-loading={String(isLoadingSchool)} />
}));

vi.mock('@/pages/admin/SchoolSettingsAcademicTab', () => ({
  SchoolSettingsAcademicTab: ({ academicYearName }: { academicYearName: string }) => <div data-testid="SchoolSettingsAcademicTab">{academicYearName}</div>
}));

vi.mock('@/pages/admin/SchoolSettingsChannelsTab', () => ({
  SchoolSettingsChannelsTab: (props: any) => <div data-testid="SchoolSettingsChannelsTab">{props.children || 'SchoolSettingsChannelsTab'}</div>
}));

vi.mock('@/pages/admin/SchoolSettingsPrivacyTab', () => ({
  SchoolSettingsPrivacyTab: (props: any) => <div data-testid="SchoolSettingsPrivacyTab">{props.children || 'SchoolSettingsPrivacyTab'}</div>
}));

vi.mock('@/pages/admin/SchoolSettingsLocalizationTab', () => ({
  SchoolSettingsLocalizationTab: (props: any) => <div data-testid="SchoolSettingsLocalizationTab">{props.children || 'SchoolSettingsLocalizationTab'}</div>
}));

import SchoolSettings from '@/pages/admin/SchoolSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SchoolSettings', () => {
  it('shows the School Settings header, all five tabs, and feeds the hook state into the profile and academic tabs', () => {
    wrap(<SchoolSettings />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'School Settings');
    expect(screen.getAllByTestId('tabstrigger').map((t) => t.textContent)).toEqual([
      'Profile', 'Academic Terms', 'Communication', 'Privacy & Consent', 'Localization',
    ]);
    expect(screen.getByTestId('SchoolSettingsProfileTab')).toHaveAttribute('data-loading', 'true');
    expect(screen.getByTestId('SchoolSettingsAcademicTab')).toHaveTextContent('2026/2027');
  });
});
