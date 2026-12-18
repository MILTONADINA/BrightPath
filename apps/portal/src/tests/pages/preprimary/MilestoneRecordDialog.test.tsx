import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ ...props }: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, ...props }: any) => open ? <div data-testid="dialog" {...props}>{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

import { MilestoneRecordDialog } from '@/pages/preprimary/MilestoneRecordDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockMilestone = {
  id: 'm1',
  domain: 'physical',
  milestone_name: 'Walk unaided',
  description: 'Walks without support',
  age_range_months_min: 12,
  age_range_months_max: 18,
};

describe('MilestoneRecordDialog', () => {
  it('renders no dialog or title while closed (open=false)', () => {
    const { queryByTestId, queryByText } = wrap(
      <MilestoneRecordDialog
        open={false}
        onOpenChange={vi.fn()}
        selectedMilestone={null}
        recordForm={{ status: '', notes: '' }}
        onFormChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
    expect(queryByText('Record Milestone Progress')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    const { getByTestId } = wrap(
      <MilestoneRecordDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedMilestone={mockMilestone}
        recordForm={{ status: '', notes: '' }}
        onFormChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows Record Milestone Progress title', () => {
    const { getByText } = wrap(
      <MilestoneRecordDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedMilestone={mockMilestone}
        recordForm={{ status: '', notes: '' }}
        onFormChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Record Milestone Progress')).toBeTruthy();
  });

  it('shows the milestone name in description', () => {
    const { getByText } = wrap(
      <MilestoneRecordDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedMilestone={mockMilestone}
        recordForm={{ status: '', notes: '' }}
        onFormChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Walk unaided')).toBeTruthy();
  });

  it('shows Progress Status and Observation Notes labels', () => {
    const { getByText } = wrap(
      <MilestoneRecordDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedMilestone={mockMilestone}
        recordForm={{ status: '', notes: '' }}
        onFormChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Progress Status')).toBeTruthy();
    expect(getByText('Observation Notes')).toBeTruthy();
  });

  it('shows Cancel and Save Progress buttons', () => {
    const { getByText } = wrap(
      <MilestoneRecordDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedMilestone={mockMilestone}
        recordForm={{ status: 'achieved', notes: '' }}
        onFormChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Cancel')).toBeTruthy();
    expect(getByText('Save Progress')).toBeTruthy();
  });
});
