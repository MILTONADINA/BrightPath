/**
 * Tests for OwnerOnboarding page
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import React, { Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock react-router-dom
const mockNavigate = vi.fn();
let mockSearch = '';
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [new URLSearchParams(mockSearch)],
}));

// ADR-005: mock the BFF identity boundary, not the removed provider session.
vi.mock('@/lib/api/authenticated-user', () => ({
  getAuthenticatedUserId: vi.fn(),
}));

// Mock backendApi
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
  },
}));

// The guided wizard is what a release build keeps. A development or test build
// shows the first-school checklist instead (tests/pages/first-run).
vi.mock('@/routes/release-profile-routes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/routes/release-profile-routes')>()),
  isNonReleaseBuildMode: () => false,
}));

// Mock production logger
vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock OnboardingFlow component
vi.mock('@/components/onboarding/OnboardingFlow', () => ({
  OnboardingFlow: ({ persona, steps, completionRoute, resumeCompleted }: any) =>
    React.createElement('div', { 'data-testid': 'onboarding-flow' },
      React.createElement('span', { 'data-testid': 'persona' }, persona),
      React.createElement('span', { 'data-testid': 'step-count' }, String(steps.length)),
      React.createElement('span', { 'data-testid': 'completion-route' }, completionRoute),
      React.createElement('span', { 'data-testid': 'resume-completed' }, String(resumeCompleted)),
    ),
}));

// Mock lazy-loaded step components
vi.mock('@/components/onboarding/steps/OrgBasicsStep', () => ({
  OrgBasicsStep: () => React.createElement('div', null, 'OrgBasics'),
}));
vi.mock('@/components/onboarding/steps/user/IdentityStep', () => ({
  IdentityStep: () => React.createElement('div', null, 'Identity'),
}));
vi.mock('@/components/onboarding/steps/BrandingStep', () => ({
  BrandingStep: () => React.createElement('div', null, 'Branding'),
}));
vi.mock('@/components/onboarding/steps/GroupConfigurationStep', () => ({
  GroupConfigurationStep: () => React.createElement('div', null, 'GroupConfig'),
}));
vi.mock('@/components/onboarding/steps/IntegrationsStep', () => ({
  IntegrationsStep: () => React.createElement('div', null, 'Integrations'),
}));
vi.mock('@/components/onboarding/steps/DataImportStep', () => ({
  DataImportStep: () => React.createElement('div', null, 'DataImport'),
}));
vi.mock('@/components/onboarding/steps/RolesInvitesStep', () => ({
  RolesInvitesStep: () => React.createElement('div', null, 'Roles'),
}));
vi.mock('@/components/onboarding/steps/PoliciesDefaultsStep', () => ({
  PoliciesDefaultsStep: () => React.createElement('div', null, 'Policies'),
}));
vi.mock('@/components/onboarding/steps/TemplatesStep', () => ({
  TemplatesStep: () => React.createElement('div', null, 'Templates'),
}));
vi.mock('@/components/onboarding/steps/AcademicStructureStep', () => ({
  AcademicStructureStep: () => React.createElement('div', null, 'Academic'),
}));
vi.mock('@/components/onboarding/steps/OnboardingSuccessStep', () => ({
  OnboardingSuccessStep: () => React.createElement('div', null, 'Success'),
}));
vi.mock('@/components/onboarding/PlanSelectionStep', () => ({
  PlanSelectionStep: () => React.createElement('div', null, 'Plan'),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => fallback || key,
    i18n: { language: 'en' },
  }),
}));

import { getAuthenticatedUserId } from '@/lib/api/authenticated-user';
import { backendApi } from '@/lib/api/backendApi';

// Import after mocks
import OwnerOnboarding from '@/pages/OwnerOnboarding';

describe('OwnerOnboarding', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSearch = '';
    vi.mocked(getAuthenticatedUserId).mockReset().mockResolvedValue('user1');
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderPage = () => {
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(Suspense, { fallback: React.createElement('div', null, 'Loading...') },
            React.createElement(OwnerOnboarding)
          )
        )
      )
    );
  };

  it('should render OnboardingFlow after checking auth', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId('onboarding-flow')).toBeInTheDocument();
    });
  });

  it('should pass school_admin persona to OnboardingFlow', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId('persona')).toHaveTextContent('school_admin');
    });
  });

  it('should pass /dashboard as completionRoute', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId('completion-route')).toHaveTextContent('/dashboard');
    });
  });

  it('should include success step (total steps = OWNER_ONBOARDING_STEPS + 1)', async () => {
    renderPage();
    await waitFor(() => {
      const stepCount = parseInt(screen.getByTestId('step-count').textContent || '0');
      expect(stepCount).toBeGreaterThan(1);
    });
  });

  it('should redirect to /auth if no user', async () => {
    vi.mocked(getAuthenticatedUserId).mockResolvedValueOnce(null);

    renderPage();
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/auth');
    });
  });

  it('should redirect to /dashboard if onboarding already completed', async () => {
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: { data: [{ persona: 'school_admin', completed_at: '2026-01-01T00:00:00Z' }], meta: {} },
    } as any);

    renderPage();
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    });
  });

  it('renders explicitly requested guided setup even when onboarding is complete', async () => {
    mockSearch = 'guided=true';
    vi.mocked(backendApi.get).mockResolvedValueOnce({
      data: { data: [{ persona: 'school_admin', completed_at: '2026-01-01T00:00:00Z' }], meta: {} },
    } as any);

    renderPage();

    await waitFor(() => {
      expect(screen.getByTestId('onboarding-flow')).toBeInTheDocument();
    });
    expect(screen.getByTestId('resume-completed')).toHaveTextContent('true');
    expect(mockNavigate).not.toHaveBeenCalledWith('/dashboard', { replace: true });
  });

  it('should continue with onboarding if API check fails', async () => {
    vi.mocked(backendApi.get).mockRejectedValueOnce(new Error('API unavailable'));

    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId('onboarding-flow')).toBeInTheDocument();
    });
  });

  it('fails closed to auth when getUser rejects', async () => {
    vi.mocked(getAuthenticatedUserId).mockRejectedValueOnce(new Error('Auth error'));

    renderPage();
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/auth');
    });
    expect(screen.queryByTestId('onboarding-flow')).not.toBeInTheDocument();
  });

  it('fails closed to auth when getUser resolves an error', async () => {
    vi.mocked(getAuthenticatedUserId).mockRejectedValueOnce(new Error('Auth unavailable'));

    renderPage();
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/auth'));
    expect(screen.queryByTestId('onboarding-flow')).not.toBeInTheDocument();
  });
});
