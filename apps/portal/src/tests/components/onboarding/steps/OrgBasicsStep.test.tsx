/**
 * Tests for OrgBasicsStep component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── Org-basics hook mock ──────────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/org-basics/useOrgBasicsForm', () => ({
  useOrgBasicsForm: () => ({
    register: (name: string) => ({ name, ref: vi.fn(), onChange: vi.fn(), onBlur: vi.fn() }),
    handleSubmit: (onSubmit: Function) => (e: React.FormEvent) => { e.preventDefault(); onSubmit({}); },
    setValue: vi.fn(),
    watch: vi.fn().mockReturnValue(undefined),
    errors: {},
    onInvalid: vi.fn(),
    onSubmit: vi.fn(),
    countryPresets: [],
    selectedCountry: null,
    isLoading: false,
    isSaving: false,
  }),
}));

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card' }, children),
  CardContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', {}, children),
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, type, disabled }: { children: React.ReactNode; type?: string; disabled?: boolean }) =>
    React.createElement('button', { type, disabled }, children),
}));

// ── Sub-section mocks ─────────────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/org-basics/OrgInfoForm', () => ({
  OrgInfoForm: () => React.createElement('div', { 'data-testid': 'org-info-form' }),
}));

vi.mock('@/components/onboarding/steps/org-basics/ContactSection', () => ({
  ContactSection: () => React.createElement('div', { 'data-testid': 'contact-section' }),
}));

vi.mock('@/components/onboarding/steps/org-basics/SchoolCharacteristicsSection', () => ({
  SchoolCharacteristicsSection: () => React.createElement('div', { 'data-testid': 'school-characteristics-section' }),
}));

vi.mock('@/components/onboarding/steps/org-basics/AdditionalInfoSection', () => ({
  AdditionalInfoSection: () => React.createElement('div', { 'data-testid': 'additional-info-section' }),
}));

import { OrgBasicsStep } from '@/components/onboarding/steps/OrgBasicsStep';

describe('OrgBasicsStep', () => {
  let queryClient: QueryClient;
  const mockOnNext = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderDefault = (props = {}) =>
    render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(OrgBasicsStep, {
              onNext: mockOnNext,
              correlationId: 'test-corr-id',
              stepNumber: 1,
              totalSteps: 1,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Organization Basics title', () => {
    renderDefault();
    expect(screen.getByText('Organization Basics')).toBeTruthy();
  });

  it('renders card component', () => {
    renderDefault();
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders OrgInfoForm sub-section', () => {
    renderDefault();
    expect(screen.getByTestId('org-info-form')).toBeTruthy();
  });

  it('renders ContactSection sub-section', () => {
    renderDefault();
    expect(screen.getByTestId('contact-section')).toBeTruthy();
  });

  it('renders SchoolCharacteristicsSection', () => {
    renderDefault();
    expect(screen.getByTestId('school-characteristics-section')).toBeTruthy();
  });

  it('renders AdditionalInfoSection', () => {
    renderDefault();
    expect(screen.getByTestId('additional-info-section')).toBeTruthy();
  });

  it('renders Continue button', () => {
    renderDefault();
    expect(screen.getByText('Continue')).toBeTruthy();
  });

  it('Continue button is not disabled when not saving', () => {
    renderDefault();
    const btn = screen.getByText('Continue');
    expect(btn.hasAttribute('disabled')).toBe(false);
  });

  it('renders description text', () => {
    renderDefault();
    expect(screen.getByText("Set up your organization's fundamental information")).toBeTruthy();
  });
});
