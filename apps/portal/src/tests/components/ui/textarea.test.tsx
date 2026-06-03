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

import { Textarea } from '@/components/ui/textarea';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Textarea', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Textarea />);
    expect(container).toBeTruthy();
  });

  it('renders a textarea element', () => {
    const { container } = wrap(<Textarea />);
    const textarea = container.querySelector('textarea');
    expect(textarea).toBeTruthy();
  });

  it('renders placeholder text', () => {
    wrap(<Textarea placeholder="Enter notes here" />);
    expect(screen.getByPlaceholderText('Enter notes here')).toBeTruthy();
  });

  it('renders with provided value', () => {
    wrap(<Textarea value="Hello world" onChange={vi.fn()} />);
    const textarea = screen.getByDisplayValue('Hello world');
    expect(textarea).toBeTruthy();
  });

  it('calls onChange handler when text changes', () => {
    const onChange = vi.fn();
    wrap(<Textarea onChange={onChange} />);
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: 'new text' } });
    expect(onChange).toHaveBeenCalled();
  });

  it('is disabled when disabled=true', () => {
    const { container } = wrap(<Textarea disabled={true} />);
    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea.disabled).toBe(true);
  });

  it('accepts rows prop', () => {
    const { container } = wrap(<Textarea rows={6} />);
    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea).toBeTruthy();
  });

  it('accepts name prop', () => {
    const { container } = wrap(<Textarea name="notes" />);
    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea.name).toBe('notes');
  });

  it('accepts id prop', () => {
    const { container } = wrap(<Textarea id="my-textarea" />);
    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea.id).toBe('my-textarea');
  });

  it('accepts defaultValue', () => {
    const { container } = wrap(<Textarea defaultValue="Initial text" />);
    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea.value).toBe('Initial text');
  });

  it('accepts maxLength prop', () => {
    const { container } = wrap(<Textarea maxLength={200} />);
    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea.maxLength).toBe(200);
  });

  it('accepts required prop', () => {
    const { container } = wrap(<Textarea required />);
    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea.required).toBe(true);
  });
});
