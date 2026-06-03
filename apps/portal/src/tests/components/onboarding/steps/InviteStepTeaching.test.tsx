/**
 * Tests for InviteStepTeaching component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── UI mocks ─────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) =>
    React.createElement('input', { ...props }),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) =>
    React.createElement('label', { htmlFor }, children),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'select' }, children),
  SelectContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('option', { value }, children),
  SelectTrigger: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  SelectValue: ({ placeholder }: { placeholder?: string }) => React.createElement('span', {}, placeholder),
}));

import { InviteStepTeaching } from '@/components/onboarding/steps/InviteStepTeaching';

const createMockRegister = () => (name: string) => ({
  name,
  ref: vi.fn(),
  onChange: vi.fn(),
  onBlur: vi.fn(),
});

const mockDepartments = [
  { id: 'dept-1', name: 'Mathematics' },
  { id: 'dept-2', name: 'Science' },
];
const mockClasses = [
  { id: 'cls-1', name: 'Form 1A' },
  { id: 'cls-2', name: 'Form 2B' },
];

describe('InviteStepTeaching', () => {
  let queryClient: QueryClient;
  const mockWatch = vi.fn().mockReturnValue(undefined);
  const mockSetValue = vi.fn();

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
            React.createElement(InviteStepTeaching, {
              register: createMockRegister() as any,
              watch: mockWatch as any,
              setValue: mockSetValue as any,
              departments: mockDepartments,
              classes: mockClasses,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Specialization label', () => {
    renderComponent();
    expect(screen.getByText('Specialization')).toBeTruthy();
  });

  it('renders Qualification label', () => {
    renderComponent();
    expect(screen.getByText('Qualification')).toBeTruthy();
  });

  it('renders Subjects Taught label', () => {
    renderComponent();
    expect(screen.getByText('Subjects Taught')).toBeTruthy();
  });

  it('renders Class Teacher For label', () => {
    renderComponent();
    expect(screen.getByText('Class Teacher For')).toBeTruthy();
  });

  it('renders HOD For Department label', () => {
    renderComponent();
    expect(screen.getByText('HOD For Department')).toBeTruthy();
  });

  it('renders specialization input with placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('Mathematics Education')).toBeTruthy();
  });

  it('renders qualification input with placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('Bachelor of Education')).toBeTruthy();
  });

  it('renders subjects taught input with placeholder', () => {
    renderComponent();
    expect(screen.getByPlaceholderText('Mathematics, Physics (comma-separated)')).toBeTruthy();
  });

  it('renders class options', () => {
    renderComponent();
    expect(screen.getByText('Form 1A')).toBeTruthy();
    expect(screen.getByText('Form 2B')).toBeTruthy();
  });

  it('renders department options for HOD', () => {
    renderComponent();
    expect(screen.getByText('Mathematics')).toBeTruthy();
    expect(screen.getByText('Science')).toBeTruthy();
  });

  it('renders comma-separated hint text', () => {
    renderComponent();
    expect(screen.getByText('Enter subjects separated by commas')).toBeTruthy();
  });

  it('renders class select placeholder', () => {
    renderComponent();
    expect(screen.getByText('Select class (optional)')).toBeTruthy();
  });

  it('renders department select placeholder', () => {
    renderComponent();
    expect(screen.getByText('Select department (optional)')).toBeTruthy();
  });

  it('renders with empty classes and departments', () => {
    renderComponent({ departments: [], classes: [] });
    expect(screen.getByText('Specialization')).toBeTruthy();
  });
});
