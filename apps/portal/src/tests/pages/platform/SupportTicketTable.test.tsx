import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { SupportTicket } from '@/lib/api/platform';
import { SupportTicketTable } from '@/pages/platform/SupportTicketTable';

const onStatusUpdate = vi.fn<(ticketId: string, status: SupportTicket['status']) => void>();

const urgent: SupportTicket = {
  id: 'tk-1',
  subject: 'Fees page down',
  description: 'Parents cannot pay',
  status: 'open',
  priority: 'urgent',
  created_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  tenant_name: 'Nairobi Academy',
};
const bare: SupportTicket = {
  id: 'tk-2',
  subject: 'Question about reports',
  status: 'in_progress',
  priority: null,
  created_at: null,
  tenants: { name: 'Lagos College' },
};
const orphan: SupportTicket = { id: 'tk-3', subject: 'Orphan ticket', status: 'resolved' };

const rowOf = (subject: string) => {
  const row = screen.getByText(subject).closest('tr');
  if (!row) throw new Error(`no row for ${subject}`);
  return row;
};

beforeEach(() => onStatusUpdate.mockReset());

describe('SupportTicketTable', () => {
  it('shows the empty message and no table when tickets are undefined', () => {
    render(<SupportTicketTable tickets={undefined} onStatusUpdate={onStatusUpdate} />);
    expect(screen.getByText('No tickets in this category')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows the empty message when the category has no tickets', () => {
    render(<SupportTicketTable tickets={[]} onStatusUpdate={onStatusUpdate} />);
    expect(screen.getByText('No tickets in this category')).toBeInTheDocument();
  });

  it('lists each ticket with subject, description, tenant, priority, status and age', () => {
    render(<SupportTicketTable tickets={[urgent, bare, orphan]} onStatusUpdate={onStatusUpdate} />);
    expect(screen.getAllByRole('row')).toHaveLength(4);
    const first = rowOf('Fees page down');
    expect(within(first).getByText('Parents cannot pay')).toBeInTheDocument();
    expect(within(first).getByText('Nairobi Academy')).toBeInTheDocument();
    expect(within(first).getByText('urgent')).toBeInTheDocument();
    expect(within(first).getByText('open')).toBeInTheDocument();
    expect(within(first).getByText('about 3 hours ago')).toBeInTheDocument();
  });

  it('falls back to the joined tenant name, medium priority, a dash date and "No description"', () => {
    render(<SupportTicketTable tickets={[bare, orphan]} onStatusUpdate={onStatusUpdate} />);
    const second = rowOf('Question about reports');
    expect(within(second).getByText('No description')).toBeInTheDocument();
    expect(within(second).getByText('Lagos College')).toBeInTheDocument();
    expect(within(second).getByText('medium')).toBeInTheDocument();
    expect(within(second).getByText('in progress')).toBeInTheDocument();
    expect(within(second).getByText('-')).toBeInTheDocument();
    expect(within(rowOf('Orphan ticket')).getAllByText('-')).toHaveLength(2);
  });

  it('preselects each ticket status in its status picker', () => {
    render(<SupportTicketTable tickets={[urgent, bare]} onStatusUpdate={onStatusUpdate} />);
    expect(within(rowOf('Fees page down')).getByRole('combobox')).toHaveTextContent('Open');
    expect(within(rowOf('Question about reports')).getByRole('combobox')).toHaveTextContent('In Progress');
  });

  it('updates exactly the chosen ticket to the chosen status', () => {
    render(<SupportTicketTable tickets={[urgent, bare]} onStatusUpdate={onStatusUpdate} />);
    expect(onStatusUpdate).not.toHaveBeenCalled();
    fireEvent.mouseDown(within(rowOf('Question about reports')).getByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: 'Resolved' }));
    expect(onStatusUpdate).toHaveBeenCalledTimes(1);
    expect(onStatusUpdate).toHaveBeenCalledWith('tk-2', 'resolved');
  });
});
