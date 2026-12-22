import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const st = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast: { success: st.success, error: st.error } }));

import { DunningScheduler } from '@/components/owner/billing/DunningScheduler';

const RULE_TITLES = ['Day 7 - friendly Reminder', 'Day 14 - urgent Reminder', 'Day 30 - final Reminder'];

beforeEach(() => {
  st.success.mockReset();
  st.error.mockReset();
});

describe('DunningScheduler', () => {
  it('shows the three reminder rules with their schedule, type and channels', () => {
    render(<DunningScheduler />);
    expect(screen.getByText('Dunning Scheduler')).toBeInTheDocument();
    for (const title of RULE_TITLES) expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText('Sent 7 days after invoice due date')).toBeInTheDocument();
    expect(screen.getByText('Sent 30 days after invoice due date')).toBeInTheDocument();
    expect(screen.getAllByText('email')).toHaveLength(3);
    expect(screen.getAllByText('sms')).toHaveLength(3);
    expect(screen.getAllByText('whatsapp')).toHaveLength(2);
  });

  it('turning off the global switch hides every rule and shows the disabled notice', () => {
    render(<DunningScheduler />);
    const globalSwitch = screen.getByRole('switch', { name: 'Enable Dunning' });
    expect(globalSwitch).toBeChecked();
    fireEvent.click(globalSwitch);
    expect(screen.getByText(/Automated reminders are currently disabled/)).toBeInTheDocument();
    for (const title of RULE_TITLES) expect(screen.queryByText(title)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save Schedule' })).toBeNull();
    fireEvent.click(globalSwitch);
    expect(screen.getByText(RULE_TITLES[0])).toBeInTheDocument();
  });

  it('toggling one rule flips only that rule and toasts the update', () => {
    render(<DunningScheduler />);
    // switches: [global, rule1, rule2, rule3, summary-to-admin]
    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(5);
    fireEvent.click(switches[2]);
    const after = screen.getAllByRole('switch');
    expect(after[1]).toBeChecked();
    expect(after[2]).not.toBeChecked();
    expect(after[3]).toBeChecked();
    expect(st.success).toHaveBeenCalledWith('Dunning rule updated');
  });

  it('Save Schedule reports success (local only: no persistence call exists)', () => {
    render(<DunningScheduler />);
    fireEvent.click(screen.getByRole('button', { name: 'Save Schedule' }));
    expect(st.success).toHaveBeenCalledTimes(1);
    expect(st.success).toHaveBeenCalledWith('Dunning schedule saved successfully');
  });

  it('shows hard-coded statistics and default settings', () => {
    render(<DunningScheduler />);
    expect(screen.getByText('Pending Reminders').previousElementSibling).toHaveTextContent('15');
    expect(screen.getByText('Sent This Week').previousElementSibling).toHaveTextContent('42');
    expect(screen.getByText('Response Rate').previousElementSibling).toHaveTextContent('85%');
    expect(screen.getByRole('spinbutton')).toHaveValue(3);
    expect(screen.getByRole('combobox')).toHaveTextContent('Never (keep trying)');
  });
});
