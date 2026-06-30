import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, onClick, disabled, ...p }: any) => <button onClick={onClick} disabled={disabled} {...p}>{children}</button> }));
vi.mock('@/components/ui/input', () => ({ Input: ({ onChange, value, ...p }: any) => <input onChange={onChange} value={value} {...p} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));
vi.mock('@/components/ui/textarea', () => ({ Textarea: ({ onChange, value, ...p }: any) => <textarea onChange={onChange} value={value} {...p} /> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));

import { CreateEventDialog } from '@/pages/admin/CreateEventDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultEvent = {
  title: '',
  description: '',
  event_type: 'school',
  start_date: '2024-02-01',
  end_date: '2024-02-01',
  location: '',
  is_all_day: false,
};

describe('CreateEventDialog', () => {
  it('renders dialog when open=true', () => {
    wrap(
      <CreateEventDialog
        open={true}
        onOpenChange={vi.fn()}
        newEvent={defaultEvent}
        setNewEvent={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog')).toBeTruthy();
    expect(screen.getByText('Create New Event')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(
      <CreateEventDialog
        open={false}
        onOpenChange={vi.fn()}
        newEvent={defaultEvent}
        setNewEvent={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders all form fields', () => {
    wrap(
      <CreateEventDialog
        open={true}
        onOpenChange={vi.fn()}
        newEvent={defaultEvent}
        setNewEvent={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByText('Event Title')).toBeTruthy();
    expect(screen.getByText('Description')).toBeTruthy();
    expect(screen.getByText('Start Date')).toBeTruthy();
    expect(screen.getByText('End Date')).toBeTruthy();
    expect(screen.getByText('Location')).toBeTruthy();
  });

  it('Create Event button is disabled when title is empty', () => {
    wrap(
      <CreateEventDialog
        open={true}
        onOpenChange={vi.fn()}
        newEvent={{ ...defaultEvent, title: '' }}
        setNewEvent={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const btn = screen.getByText('Create Event').closest('button');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('Create Event button is disabled when start_date is empty', () => {
    wrap(
      <CreateEventDialog
        open={true}
        onOpenChange={vi.fn()}
        newEvent={{ ...defaultEvent, title: 'Annual Sports Day', start_date: '' }}
        setNewEvent={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const btn = screen.getByText('Create Event').closest('button');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('Create Event button is disabled when end_date is empty', () => {
    wrap(
      <CreateEventDialog
        open={true}
        onOpenChange={vi.fn()}
        newEvent={{ ...defaultEvent, title: 'Annual Sports Day', end_date: '' }}
        setNewEvent={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const btn = screen.getByText('Create Event').closest('button');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('Create Event button is enabled when title is set', () => {
    wrap(
      <CreateEventDialog
        open={true}
        onOpenChange={vi.fn()}
        newEvent={{ ...defaultEvent, title: 'Annual Sports Day' }}
        setNewEvent={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const btn = screen.getByText('Create Event').closest('button');
    expect(btn).toHaveProperty('disabled', false);
  });

  it('shows Creating... when isPending=true', () => {
    wrap(
      <CreateEventDialog
        open={true}
        onOpenChange={vi.fn()}
        newEvent={{ ...defaultEvent, title: 'Annual Sports Day' }}
        setNewEvent={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
      />
    );
    expect(screen.getByText('Creating...')).toBeTruthy();
  });

  it('calls onSubmit when Create Event is clicked', () => {
    const onSubmit = vi.fn();
    wrap(
      <CreateEventDialog
        open={true}
        onOpenChange={vi.fn()}
        newEvent={{ ...defaultEvent, title: 'Annual Sports Day' }}
        setNewEvent={vi.fn()}
        onSubmit={onSubmit}
        isPending={false}
      />
    );
    fireEvent.click(screen.getByText('Create Event'));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <CreateEventDialog
        open={true}
        onOpenChange={onOpenChange}
        newEvent={defaultEvent}
        setNewEvent={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
