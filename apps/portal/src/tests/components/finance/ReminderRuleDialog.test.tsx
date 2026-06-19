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

vi.mock('@/hooks/useFeeRemindersData', () => ({
  useFeeRemindersData: () => ({ rules: [], templates: [], isLoading: false }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogTrigger: ({ children, asChild }: any) => <div data-testid="dialog-trigger">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, id, type, disabled, ...props }: any) => (
    <input id={id} value={value} onChange={onChange} type={type} disabled={disabled} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select">
      <select value={value} onChange={e => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
}));

vi.mock('@mui/icons-material/Add', () => ({ default: () => <svg /> }));

import { ReminderRuleDialog } from '@/components/finance/ReminderRuleDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseRule = {
  name: 'Weekly Reminder',
  trigger_type: 'before_due' as 'before_due' | 'on_due' | 'after_due',
  days_offset: 7,
  channels: ['sms'] as string[],
  message_template_id: '',
  is_enabled: true,
};

describe('ReminderRuleDialog', () => {
  it('renders without crashing when closed', () => {
    const { container } = wrap(
      <ReminderRuleDialog
        open={false}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[]}
      />
    );
    expect(container).toBeTruthy();
  });

  it('does not render dialog content when closed', () => {
    wrap(
      <ReminderRuleDialog
        open={false}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[]}
      />
    );
    expect(screen.queryByTestId('dialog-content')).toBeNull();
  });

  it('renders dialog content when open', () => {
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[]}
      />
    );
    expect(screen.getByTestId('dialog-content')).toBeTruthy();
  });

  it('shows Create Reminder Rule title', () => {
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[]}
      />
    );
    expect(screen.getByText('Create Reminder Rule')).toBeTruthy();
  });

  it('shows rule name in input', () => {
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[]}
      />
    );
    const inputs = screen.getAllByRole('textbox');
    expect(inputs.some(i => (i as HTMLInputElement).value === 'Weekly Reminder')).toBeTruthy();
  });

  it('calls onSubmit when Create Rule button clicked', () => {
    const onSubmit = vi.fn();
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={vi.fn()}
        onSubmit={onSubmit}
        isPending={false}
        templates={[]}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create Rule' }));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={onOpenChange}
        newRule={baseRule}
        onRuleChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[]}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('disables Create Rule button when isPending', () => {
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
        templates={[]}
      />
    );
    expect((screen.getByRole('button', { name: 'Create Rule' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('renders template options', () => {
    const templates = [{ id: 't-1', name: 'SMS Template' }, { id: 't-2', name: 'Email Template' }];
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        templates={templates}
      />
    );
    expect(screen.getByText('SMS Template')).toBeTruthy();
    expect(screen.getByText('Email Template')).toBeTruthy();
  });

  it('disables days input when trigger_type is on_due', () => {
    const rule = { ...baseRule, trigger_type: 'on_due' as const };
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={rule}
        onRuleChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[]}
      />
    );
    const daysInputs = screen.getAllByRole('spinbutton');
    expect(daysInputs.some(i => (i as HTMLInputElement).disabled)).toBeTruthy();
  });

  it('offers the DTO trigger enum values (before_due/on_due/after_due)', () => {
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[]}
      />
    );
    const options = screen.getAllByRole('option').map(o => (o as HTMLOptionElement).value);
    expect(options).toContain('before_due');
    expect(options).toContain('on_due');
    expect(options).toContain('after_due');
    // Legacy enum values must be gone — they 400 against the backend DTO.
    expect(options).not.toContain('days_before_due');
    expect(options).not.toContain('on_due_date');
  });

  it('emits days_offset (not trigger_days) when the days input changes', () => {
    const onRuleChange = vi.fn();
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={onRuleChange}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[]}
      />
    );
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '5' } });
    const payload = onRuleChange.mock.calls[0][0];
    expect(payload).toHaveProperty('days_offset', 5);
    expect(payload).not.toHaveProperty('trigger_days');
    expect(payload).not.toHaveProperty('min_amount_due');
  });

  it('emits channels as a string[] (not a channel string)', () => {
    const onRuleChange = vi.fn();
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={onRuleChange}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[]}
      />
    );
    const selects = screen.getAllByRole('combobox');
    // Trigger select is first, channel select is second.
    fireEvent.change(selects[1], { target: { value: 'email' } });
    const payload = onRuleChange.mock.calls[0][0];
    expect(payload.channels).toEqual(['email']);
    expect(payload).not.toHaveProperty('channel');
  });

  it('emits message_template_id (not template_id) when a template is chosen', () => {
    const onRuleChange = vi.fn();
    wrap(
      <ReminderRuleDialog
        open={true}
        onOpenChange={vi.fn()}
        newRule={baseRule}
        onRuleChange={onRuleChange}
        onSubmit={vi.fn()}
        isPending={false}
        templates={[{ id: 't-1', name: 'SMS Template' }]}
      />
    );
    const selects = screen.getAllByRole('combobox');
    // Template select is the last one.
    fireEvent.change(selects[selects.length - 1], { target: { value: 't-1' } });
    const payload = onRuleChange.mock.calls[0][0];
    expect(payload).toHaveProperty('message_template_id', 't-1');
    expect(payload).not.toHaveProperty('template_id');
  });
});
