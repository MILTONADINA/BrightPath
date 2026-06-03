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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...p }: any) => <button onClick={onClick} disabled={disabled} {...p}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, ...p }: any) => <input onChange={onChange} value={value ?? ''} {...p} />,
}));

vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ onChange, value, ...p }: any) => <textarea onChange={onChange} value={value ?? ''} {...p} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => <div onClick={() => onValueChange?.('workshop')}>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/lib/api/institution', () => ({}));

import { CreateActivityDialog } from '@/pages/jss/CreateActivityDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultActivity = {
  activity_type: '' as const,
  title: '',
  description: '',
  career_cluster: '',
  date: '',
  facilitator: '',
  max_participants: 30,
};

const activityTypes = [{ value: 'workshop', label: 'Workshop' }, { value: 'visit', label: 'Visit' }];
const careerClusters = [{ id: 'c1', name: 'STEM' }, { id: 'c2', name: 'Arts' }];

describe('CreateActivityDialog (jss)', () => {
  it('renders dialog when open=true', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        newActivity={defaultActivity}
        setNewActivity={vi.fn()}
        activityTypes={activityTypes}
        careerClusters={careerClusters}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog')).toBeTruthy();
    expect(screen.getByText('Schedule Career Activity')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(
      <CreateActivityDialog
        open={false}
        onOpenChange={vi.fn()}
        newActivity={defaultActivity}
        setNewActivity={vi.fn()}
        activityTypes={activityTypes}
        careerClusters={careerClusters}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders form labels', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        newActivity={defaultActivity}
        setNewActivity={vi.fn()}
        activityTypes={activityTypes}
        careerClusters={careerClusters}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByText('Activity Type')).toBeTruthy();
    expect(screen.getByText('Activity Title')).toBeTruthy();
    expect(screen.getByText('Facilitator')).toBeTruthy();
    expect(screen.getByText('Description')).toBeTruthy();
  });

  it('submit button is disabled when activity_type and title are empty', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        newActivity={defaultActivity}
        setNewActivity={vi.fn()}
        activityTypes={activityTypes}
        careerClusters={careerClusters}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const btn = screen.getByText('Schedule Activity').closest('button');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('submit button is enabled when activity_type and title are set', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        newActivity={{ ...defaultActivity, activity_type: 'workshop' as any, title: 'Hospital Visit' }}
        setNewActivity={vi.fn()}
        activityTypes={activityTypes}
        careerClusters={careerClusters}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const btn = screen.getByText('Schedule Activity').closest('button');
    expect(btn).toHaveProperty('disabled', false);
  });

  it('shows Creating... when isPending=true', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        newActivity={{ ...defaultActivity, activity_type: 'workshop' as any, title: 'Hospital Visit' }}
        setNewActivity={vi.fn()}
        activityTypes={activityTypes}
        careerClusters={careerClusters}
        onSubmit={vi.fn()}
        isPending={true}
      />
    );
    expect(screen.getByText('Creating...')).toBeTruthy();
  });

  it('calls onSubmit when Schedule Activity is clicked', () => {
    const onSubmit = vi.fn();
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        newActivity={{ ...defaultActivity, activity_type: 'workshop' as any, title: 'Hospital Visit' }}
        setNewActivity={vi.fn()}
        activityTypes={activityTypes}
        careerClusters={careerClusters}
        onSubmit={onSubmit}
        isPending={false}
      />
    );
    fireEvent.click(screen.getByText('Schedule Activity'));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={onOpenChange}
        newActivity={defaultActivity}
        setNewActivity={vi.fn()}
        activityTypes={activityTypes}
        careerClusters={careerClusters}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
