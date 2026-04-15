import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({
      data: [
        { id: 'gl-1', name: 'Grade 1' },
        { id: 'gl-2', name: 'Grade 2' },
      ],
    }),
  },
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange, disabled }: any) => (
    <div data-testid="select" data-value={value} data-disabled={disabled}>
      <select
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onValueChange?.(e.target.value)}
        data-testid="select-native"
      >
        {children}
      </select>
    </div>
  ),
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span data-testid="select-value">{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

import { GradeLevelSelector } from '@/components/shared/GradeLevelSelector';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('GradeLevelSelector', () => {
  it('renders select trigger', () => {
    wrap(<GradeLevelSelector onValueChange={vi.fn()} />);
    expect(screen.getByTestId('select-trigger')).toBeTruthy();
  });

  it('shows default placeholder', () => {
    wrap(<GradeLevelSelector onValueChange={vi.fn()} />);
    // During load or after — placeholder is shown in SelectValue
    expect(screen.getByTestId('select-value')).toBeTruthy();
  });

  it('accepts custom placeholder', () => {
    wrap(<GradeLevelSelector onValueChange={vi.fn()} placeholder="Choose level" />);
    // component passes placeholder to SelectValue
    expect(screen.getByTestId('select-value')).toBeTruthy();
  });

  it('passes value to Select', () => {
    wrap(<GradeLevelSelector onValueChange={vi.fn()} value="gl-1" />);
    expect(screen.getByTestId('select').getAttribute('data-value')).toBe('gl-1');
  });

  it('renders select component', () => {
    wrap(<GradeLevelSelector onValueChange={vi.fn()} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('disables select when disabled prop is true', () => {
    wrap(<GradeLevelSelector onValueChange={vi.fn()} disabled />);
    const selectEl = screen.getByTestId('select-native') as HTMLSelectElement;
    expect(selectEl.disabled).toBe(true);
  });

  it('renders select content area', () => {
    wrap(<GradeLevelSelector onValueChange={vi.fn()} />);
    expect(screen.getByTestId('select-content')).toBeTruthy();
  });

  it('accepts educationType prop without crashing', () => {
    wrap(<GradeLevelSelector onValueChange={vi.fn()} educationType="k12" />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('accepts tertiary educationType', () => {
    wrap(<GradeLevelSelector onValueChange={vi.fn()} educationType="tertiary" />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('accepts tvet educationType', () => {
    wrap(<GradeLevelSelector onValueChange={vi.fn()} educationType="tvet" />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });
});
