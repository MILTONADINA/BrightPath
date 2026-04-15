/**
 * Tests for SmsTemplateCard and EmailTemplateCard components
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size }: {
    children: React.ReactNode; onClick?: () => void; disabled?: boolean; variant?: string; size?: string;
  }) =>
    React.createElement('button', { onClick, disabled, 'data-variant': variant, 'data-size': size }, children),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) =>
    React.createElement('textarea', { ...props, 'data-testid': `textarea-${props.rows}` }),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: { children: React.ReactNode }) => React.createElement('label', {}, children),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card' }, children),
  CardContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', {}, children),
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

import { SmsTemplateCard, EmailTemplateCard } from '@/components/onboarding/steps/TemplateTabContent';

describe('SmsTemplateCard', () => {
  let queryClient: QueryClient;
  const mockOnChange = vi.fn();
  const mockOnTest = vi.fn();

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
            React.createElement(SmsTemplateCard, {
              value: 'Hello {{student_name}}',
              onChange: mockOnChange,
              onTest: mockOnTest,
              isTesting: false,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders SMS Template title', () => {
    renderComponent();
    expect(screen.getByText('SMS Template')).toBeTruthy();
  });

  it('renders max characters description', () => {
    renderComponent();
    expect(screen.getByText('Max 160 characters')).toBeTruthy();
  });

  it('renders textarea with current value', () => {
    renderComponent();
    const textarea = screen.getByTestId('textarea-3') as HTMLTextAreaElement;
    expect(textarea.value).toBe('Hello {{student_name}}');
  });

  it('shows character count', () => {
    renderComponent();
    expect(screen.getByText('22/160 characters')).toBeTruthy();
  });

  it('renders Test SMS button', () => {
    renderComponent();
    expect(screen.getByText('Test SMS')).toBeTruthy();
  });

  it('calls onChange when textarea value changes', () => {
    renderComponent();
    const textarea = screen.getByTestId('textarea-3');
    fireEvent.change(textarea, { target: { value: 'New value' } });
    expect(mockOnChange).toHaveBeenCalledWith('New value');
  });

  it('calls onTest when Test SMS clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Test SMS'));
    expect(mockOnTest).toHaveBeenCalledWith('Hello {{student_name}}');
  });

  it('disables Test SMS when isTesting=true', () => {
    renderComponent({ isTesting: true });
    const btn = screen.getByText('Test SMS').closest('button');
    expect(btn?.hasAttribute('disabled')).toBe(true);
  });

  it('uses custom maxLength when provided', () => {
    renderComponent({ maxLength: 100 });
    expect(screen.getByText('Max 100 characters')).toBeTruthy();
  });

  it('renders with empty value', () => {
    renderComponent({ value: '' });
    expect(screen.getByText('0/160 characters')).toBeTruthy();
  });
});

describe('EmailTemplateCard', () => {
  let queryClient: QueryClient;
  const mockOnSubjectChange = vi.fn();
  const mockOnBodyChange = vi.fn();
  const mockOnTest = vi.fn();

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
            React.createElement(EmailTemplateCard, {
              subject: 'Fee Reminder',
              body: 'Dear {{guardian_name}}, your fee is due.',
              onSubjectChange: mockOnSubjectChange,
              onBodyChange: mockOnBodyChange,
              onTest: mockOnTest,
              isTesting: false,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Email Template title', () => {
    renderComponent();
    expect(screen.getByText('Email Template')).toBeTruthy();
  });

  it('renders Subject label', () => {
    renderComponent();
    expect(screen.getByText('Subject')).toBeTruthy();
  });

  it('renders Body label', () => {
    renderComponent();
    expect(screen.getByText('Body')).toBeTruthy();
  });

  it('renders subject textarea with value', () => {
    renderComponent();
    const subjectTextarea = screen.getByTestId('textarea-1') as HTMLTextAreaElement;
    expect(subjectTextarea.value).toBe('Fee Reminder');
  });

  it('renders body textarea with value', () => {
    renderComponent();
    const bodyTextarea = screen.getByTestId('textarea-8') as HTMLTextAreaElement;
    expect(bodyTextarea.value).toBe('Dear {{guardian_name}}, your fee is due.');
  });

  it('calls onSubjectChange on subject textarea change', () => {
    renderComponent();
    const subjectTextarea = screen.getByTestId('textarea-1');
    fireEvent.change(subjectTextarea, { target: { value: 'New Subject' } });
    expect(mockOnSubjectChange).toHaveBeenCalledWith('New Subject');
  });

  it('calls onBodyChange on body textarea change', () => {
    renderComponent();
    const bodyTextarea = screen.getByTestId('textarea-8');
    fireEvent.change(bodyTextarea, { target: { value: 'New body' } });
    expect(mockOnBodyChange).toHaveBeenCalledWith('New body');
  });

  it('renders Test Email button', () => {
    renderComponent();
    expect(screen.getByText('Test Email')).toBeTruthy();
  });

  it('calls onTest with subject and body when Test Email clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Test Email'));
    expect(mockOnTest).toHaveBeenCalledWith({
      subject: 'Fee Reminder',
      body: 'Dear {{guardian_name}}, your fee is due.',
    });
  });

  it('disables Test Email when isTesting=true', () => {
    renderComponent({ isTesting: true });
    const btn = screen.getByText('Test Email').closest('button');
    expect(btn?.hasAttribute('disabled')).toBe(true);
  });
});
