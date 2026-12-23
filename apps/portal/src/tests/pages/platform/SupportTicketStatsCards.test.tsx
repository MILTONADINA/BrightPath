import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { SupportTicketStatsCards } from '@/pages/platform/SupportTicketStatsCards';

const cardFor = (title: string) => {
  const card = screen.getByText(title).closest('.MuiPaper-root');
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return card;
};

describe('SupportTicketStatsCards', () => {
  it('shows each count under its own title', () => {
    render(<SupportTicketStatsCards totalCount={42} openCount={7} inProgressCount={5} resolvedCount={30} />);
    expect(within(cardFor('Total Tickets')).getByText('42')).toBeInTheDocument();
    expect(within(cardFor('Open')).getByText('7')).toBeInTheDocument();
    expect(within(cardFor('In Progress')).getByText('5')).toBeInTheDocument();
    expect(within(cardFor('Resolved')).getByText('30')).toBeInTheDocument();
  });

  it('renders zero counts as 0, not blank', () => {
    render(<SupportTicketStatsCards totalCount={0} openCount={0} inProgressCount={0} resolvedCount={0} />);
    for (const title of ['Total Tickets', 'Open', 'In Progress', 'Resolved']) {
      expect(within(cardFor(title)).getByText('0')).toBeInTheDocument();
    }
  });
});
