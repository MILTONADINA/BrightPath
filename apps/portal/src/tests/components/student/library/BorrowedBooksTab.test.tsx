import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { BorrowedBook } from '@/components/student/library/types';

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: 'UTC' },
    formatCurrency: (v: string) => `KES ${v}`,
  }),
}));

import { BorrowedBooksTab } from '@/components/student/library/BorrowedBooksTab';

const book = (over: Partial<BorrowedBook>): BorrowedBook => ({
  id: 'tx-1',
  book_id: 'b-1',
  student_id: 's-1',
  issue_date: '2026-03-01',
  due_date: '2026-03-20',
  status: 'borrowed',
  book: { id: 'b-1', tenant_id: 't1', school_id: 'sc1', title: 'Things Fall Apart', author: 'Chinua Achebe' },
  ...over,
});

describe('BorrowedBooksTab', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-03-10T09:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the empty message and no stats when nothing is borrowed', () => {
    render(<BorrowedBooksTab borrowedBooks={[]} borrowedStats={{ total: 0, overdue: 0, totalFines: '0.00' }} />);
    expect(screen.getByText("You haven't borrowed any books")).toBeInTheDocument();
    expect(screen.queryByText('Currently Borrowed')).not.toBeInTheDocument();
  });

  it('renders stats, the book, an overdue badge, its fine and the return warning', () => {
    render(
      <BorrowedBooksTab
        borrowedBooks={[book({ due_date: '2026-03-07', fine_amount: '150.00' })]}
        borrowedStats={{ total: 1, overdue: 1, totalFines: '150.00' }}
      />,
    );
    expect(screen.getByText('Currently Borrowed')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Things Fall Apart' })).toBeInTheDocument();
    expect(screen.getByText('Chinua Achebe')).toBeInTheDocument();
    expect(screen.getByText('Overdue by 3 days')).toBeInTheDocument();
    expect(screen.getByText('Fine: KES 150.00')).toBeInTheDocument();
    expect(screen.getByText('KES 150.00')).toBeInTheDocument();
    expect(screen.getByText(/Please return this book to the library immediately/)).toBeInTheDocument();
  });

  it('labels a book due within three days as "Due in N days" without the overdue warning', () => {
    render(
      <BorrowedBooksTab
        borrowedBooks={[book({ due_date: '2026-03-12' })]}
        borrowedStats={{ total: 1, overdue: 0, totalFines: '0.00' }}
      />,
    );
    expect(screen.getByText('Due in 2 days')).toBeInTheDocument();
    expect(screen.queryByText(/Please return this book/)).not.toBeInTheDocument();
  });
});
