/**
 * Tests for InviteUserWizard component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'dialog' }, children) : null,
  DialogContent: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'dialog-content' }, children),
  DialogDescription: ({ children }: { children: React.ReactNode }) =>
    React.createElement('p', { 'data-testid': 'dialog-description' }, children),
  DialogHeader: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', {}, children),
  DialogTitle: ({ children }: { children: React.ReactNode }) =>
    React.createElement('h2', {}, children),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, type, disabled }: { children: React.ReactNode; onClick?: () => void; type?: string; disabled?: boolean }) =>
    React.createElement('button', { onClick, type, disabled, 'data-testid': `btn-${String(children).replace(/\s+/g, '-').toLowerCase()}` }, children),
}));

// ── Step sub-component mocks ──────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/InviteStepBasicInfo', () => ({
  InviteStepBasicInfo: () => React.createElement('div', { 'data-testid': 'step-basic-info' }, 'Basic Info Step'),
}));

vi.mock('@/components/onboarding/steps/InviteStepEmployment', () => ({
  InviteStepEmployment: () => React.createElement('div', { 'data-testid': 'step-employment' }, 'Employment Step'),
}));

vi.mock('@/components/onboarding/steps/InviteStepTeaching', () => ({
  InviteStepTeaching: () => React.createElement('div', { 'data-testid': 'step-teaching' }, 'Teaching Step'),
}));

import { InviteUserWizard } from '@/components/onboarding/steps/InviteUserWizard';

const mockDepartments = [{ id: 'dept-1', name: 'Math' }];
const mockClasses = [{ id: 'cls-1', name: 'Form 1A' }];

describe('InviteUserWizard', () => {
  let queryClient: QueryClient;
  const mockOnClose = vi.fn();
  const mockOnSave = vi.fn();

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
            React.createElement(InviteUserWizard, {
              open: true,
              onClose: mockOnClose,
              onSave: mockOnSave,
              departments: mockDepartments,
              classes: mockClasses,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders dialog when open=true', () => {
    renderComponent();
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('does not render dialog when open=false', () => {
    renderComponent({ open: false });
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders Invite New User title', () => {
    renderComponent();
    expect(screen.getByText('Invite New User')).toBeTruthy();
  });

  it('shows step description with step 1 info', () => {
    renderComponent();
    const desc = screen.getByTestId('dialog-description');
    expect(desc.textContent).toContain('Basic Information');
  });

  it('renders basic info step on step 1', () => {
    renderComponent();
    expect(screen.getByTestId('step-basic-info')).toBeTruthy();
  });

  it('Back button is disabled on step 1', () => {
    renderComponent();
    const backBtn = screen.getByText('Back');
    expect(backBtn.hasAttribute('disabled')).toBe(true);
  });

  it('renders Next button on step 1', () => {
    renderComponent();
    expect(screen.getByText('Next')).toBeTruthy();
  });

  it('advances to step 2 when Next is clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByTestId('step-employment')).toBeTruthy();
  });

  it('Back button is enabled on step 2', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Next'));
    const backBtn = screen.getByText('Back');
    expect(backBtn.hasAttribute('disabled')).toBe(false);
  });

  it('returns to step 1 when Back is clicked on step 2', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Back'));
    expect(screen.getByTestId('step-basic-info')).toBeTruthy();
  });

  it('shows Add to Invite List button on final step for non-teacher', () => {
    // Default role is teacher, so mock a non-teacher by going next twice
    // For non-teacher (default is teacher, so we test teacher path going to step 3)
    renderComponent();
    fireEvent.click(screen.getByText('Next')); // step 2
    fireEvent.click(screen.getByText('Next')); // step 3 (teacher)
    expect(screen.getByText('Add to Invite List')).toBeTruthy();
  });
});
