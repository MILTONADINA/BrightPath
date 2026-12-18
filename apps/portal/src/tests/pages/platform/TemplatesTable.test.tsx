import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { TemplatesTable, TemplatesStatsCards } from '@/pages/platform/TemplatesTable';
import type { EmailTemplate } from '@/pages/platform/TemplatesTable';

const welcome: EmailTemplate = {
  id: 't-1',
  name: 'Welcome Email',
  subject: 'Welcome',
  body: 'Hello {{user_name}}',
  type: 'email',
  category: 'system',
  variables: ['user_name', 'school', 'login_url', 'support_email', 'year'],
  is_active: true,
};
const reminder: EmailTemplate = {
  id: 't-2',
  name: 'Fee Reminder',
  subject: '',
  body: 'Pay your fees {{amount}}',
  type: 'sms',
  category: 'billing',
  variables: ['amount'],
  is_active: false,
};
const push: EmailTemplate = { ...reminder, id: 't-3', name: 'Exam Alert', type: 'push', category: 'notification', variables: [], is_active: true };

const handlers = {
  onFilterTypeChange: vi.fn<(type: string) => void>(),
  onPreview: vi.fn<(t: EmailTemplate) => void>(),
  onEdit: vi.fn<(t: EmailTemplate) => void>(),
  onDelete: vi.fn<(id: string) => void>(),
};

const renderTable = (filtered: EmailTemplate[] | undefined, filterType = 'all') =>
  render(<TemplatesTable templates={filtered} filteredTemplates={filtered} filterType={filterType} {...handlers} />);

const statCard = (title: string) => {
  const card = screen.getByText(title).closest('.MuiPaper-root');
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return card;
};
const rowOf = (name: string) => {
  const row = screen.getByText(name).closest('tr');
  if (!row) throw new Error(`no row for ${name}`);
  return row;
};

beforeEach(() => {
  for (const fn of Object.values(handlers)) fn.mockReset();
});

describe('TemplatesStatsCards', () => {
  it('counts total, email, sms and active templates', () => {
    render(<TemplatesStatsCards templates={[welcome, reminder, push]} />);
    expect(within(statCard('Total Templates')).getByText('3')).toBeInTheDocument();
    expect(within(statCard('Email')).getByText('1')).toBeInTheDocument();
    expect(within(statCard('SMS')).getByText('1')).toBeInTheDocument();
    expect(within(statCard('Active')).getByText('2')).toBeInTheDocument();
  });

  it('shows zero for every count when templates are not loaded', () => {
    render(<TemplatesStatsCards templates={undefined} />);
    for (const title of ['Total Templates', 'Email', 'SMS', 'Active']) {
      expect(within(statCard(title)).getByText('0')).toBeInTheDocument();
    }
  });
});

describe('TemplatesTable', () => {
  it('lists each template with type, category, status and at most three variables plus an overflow count', () => {
    renderTable([welcome, reminder]);
    const w = rowOf('Welcome Email');
    expect(within(w).getByText('email')).toBeInTheDocument();
    expect(within(w).getByText('system')).toBeInTheDocument();
    expect(within(w).getByText('Active')).toBeInTheDocument();
    expect(within(w).getByText('user_name')).toBeInTheDocument();
    expect(within(w).getByText('login_url')).toBeInTheDocument();
    expect(within(w).queryByText('support_email')).toBeNull();
    expect(within(w).getByText('+2')).toBeInTheDocument();
    const r = rowOf('Fee Reminder');
    expect(within(r).getByText('sms')).toBeInTheDocument();
    expect(within(r).getByText('billing')).toBeInTheDocument();
    expect(within(r).getByText('Inactive')).toBeInTheDocument();
    expect(within(r).queryByText(/^\+/)).toBeNull();
  });

  it('reports the chosen filter type for each filter button', () => {
    renderTable([welcome], 'email');
    fireEvent.click(screen.getByRole('button', { name: 'SMS' }));
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    fireEvent.click(screen.getByRole('button', { name: 'Email' }));
    expect(handlers.onFilterTypeChange.mock.calls).toEqual([['sms'], ['all'], ['email']]);
  });

  it('previews and edits exactly the template whose button is pressed', () => {
    renderTable([welcome, reminder]);
    fireEvent.click(screen.getByRole('button', { name: 'Preview Fee Reminder' }));
    expect(handlers.onPreview).toHaveBeenCalledWith(reminder);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Welcome Email' }));
    expect(handlers.onEdit).toHaveBeenCalledWith(welcome);
    expect(handlers.onDelete).not.toHaveBeenCalled();
  });

  it('deletes exactly the template id whose delete button is pressed', () => {
    renderTable([welcome, reminder]);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Fee Reminder' }));
    expect(handlers.onDelete).toHaveBeenCalledTimes(1);
    expect(handlers.onDelete).toHaveBeenCalledWith('t-2');
  });
});
