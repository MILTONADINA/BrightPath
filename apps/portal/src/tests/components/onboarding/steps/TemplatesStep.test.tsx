/**
 * Tests for TemplatesStep component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── API mocks ─────────────────────────────────────────────────────────────────
vi.mock('@/lib/api/communication', () => ({
  setupDefaultTemplates: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/lib/api/onboarding', () => ({
  updateMyOnboardingState: vi.fn().mockResolvedValue({}),
}));

// ── Hook mocks ────────────────────────────────────────────────────────────────
const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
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
  Button: ({ children, onClick, disabled, variant }: {
    children: React.ReactNode; onClick?: () => void; disabled?: boolean; variant?: string;
  }) =>
    React.createElement('button', { onClick, disabled, 'data-variant': variant }, children),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'tabs' }, children),
  TabsList: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'tabs-list' }, children),
  TabsTrigger: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('button', { 'data-testid': `tab-trigger-${value}` }, children),
  TabsContent: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('div', { 'data-testid': `tab-content-${value}` }, children),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: { children: React.ReactNode; variant?: string }) =>
    React.createElement('span', { 'data-testid': 'badge', 'data-variant': variant }, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => React.createElement('div', { role: 'note' }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open?: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'preview-dialog' }, children) : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  DialogHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  DialogTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h2', {}, children),
  DialogDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', {}, children),
}));

// ── TemplateTabContent mocks ──────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/TemplateTabContent', () => ({
  SmsTemplateCard: ({ value, onChange, onPreview }: {
    value: string; onChange: (v: string) => void; onPreview: (v: string) => void;
  }) =>
    React.createElement('div', { 'data-testid': 'sms-template-card' },
      React.createElement('textarea', { value, onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value), 'data-testid': 'sms-textarea' }),
      React.createElement('button', { onClick: () => onPreview(value), 'data-testid': 'preview-sms-btn' }, 'Preview SMS'),
    ),
  EmailTemplateCard: ({ subject, body, onPreview }: {
    subject: string; body: string; onSubjectChange: (v: string) => void; onBodyChange: (v: string) => void; onPreview: (v: { subject: string; body: string }) => void;
  }) =>
    React.createElement('div', { 'data-testid': 'email-template-card' },
      React.createElement('button', { onClick: () => onPreview({ subject, body }), 'data-testid': 'preview-email-btn' }, 'Preview Email'),
    ),
}));

import { TemplatesStep } from '@/components/onboarding/steps/TemplatesStep';

describe('TemplatesStep', () => {
  let queryClient: QueryClient;
  const mockOnNext = vi.fn();
  const mockOnSkip = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (props = {}) =>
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
            React.createElement(TemplatesStep, {
              onNext: mockOnNext,
              onSkip: mockOnSkip,
              correlationId: 'test-corr-id',
              stepNumber: 1,
              totalSteps: 1,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Communication Templates title', () => {
    renderComponent();
    expect(screen.getByText('Communication Templates')).toBeTruthy();
  });

  it('renders template description', () => {
    renderComponent();
    expect(screen.getByText('Customize SMS, WhatsApp, and Email templates for automated communications')).toBeTruthy();
  });

  it('renders Fee Reminders tab trigger', () => {
    renderComponent();
    expect(screen.getByTestId('tab-trigger-feeReminder')).toBeTruthy();
  });

  it('renders Grade Updates tab trigger', () => {
    renderComponent();
    expect(screen.getByTestId('tab-trigger-gradePublished')).toBeTruthy();
  });

  it('renders Absence Alerts tab trigger', () => {
    renderComponent();
    expect(screen.getByTestId('tab-trigger-absenceAlert')).toBeTruthy();
  });

  it('renders SmsTemplateCard for each template key', () => {
    renderComponent();
    const smsCards = screen.getAllByTestId('sms-template-card');
    expect(smsCards.length).toBe(3);
  });

  it('renders EmailTemplateCard for each template key', () => {
    renderComponent();
    const emailCards = screen.getAllByTestId('email-template-card');
    expect(emailCards.length).toBe(3);
  });

  it('renders Save & Continue button', () => {
    renderComponent();
    expect(screen.getByText('Save & Continue')).toBeTruthy();
  });

  it('renders Skip for Now button when onSkip provided', () => {
    renderComponent();
    expect(screen.getByText('Skip for Now')).toBeTruthy();
  });

  it('calls onSkip when Skip for Now clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Skip for Now'));
    expect(mockOnSkip).toHaveBeenCalledWith('Will customize later');
  });

  it('does not render Skip button when onSkip not provided', () => {
    renderComponent({ onSkip: undefined });
    expect(screen.queryByText('Skip for Now')).toBeNull();
  });

  it('Save button is not disabled initially', () => {
    renderComponent();
    const btn = screen.getByText('Save & Continue');
    expect(btn.hasAttribute('disabled')).toBe(false);
  });

  it('renders the variables info note', () => {
    renderComponent();
    // Note rendered via the alert mock
    expect(screen.getByRole('note')).toBeTruthy();
  });

  it('does not show a preview dialog until Preview is clicked', () => {
    renderComponent();
    expect(screen.queryByTestId('preview-dialog')).toBeNull();
  });

  it('opens an SMS preview dialog (no fake-sent toast) when Preview SMS clicked', () => {
    renderComponent();
    fireEvent.click(screen.getAllByTestId('preview-sms-btn')[0]);
    expect(screen.getByTestId('preview-dialog')).toBeTruthy();
    expect(screen.getByText('SMS Preview')).toBeTruthy();
    // Must NOT fake a delivery
    expect(mockToast).not.toHaveBeenCalled();
  });

  it('opens an Email preview dialog with rendered sample values', () => {
    renderComponent();
    fireEvent.click(screen.getAllByTestId('preview-email-btn')[0]);
    expect(screen.getByTestId('preview-dialog')).toBeTruthy();
    expect(screen.getByText('Email Preview')).toBeTruthy();
    expect(mockToast).not.toHaveBeenCalled();
  });
});
