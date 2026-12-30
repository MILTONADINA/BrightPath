import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/institution', () => ({}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, ...props }: any) => open ? <div data-testid="dialog" {...props}>{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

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

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ ...props }: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

import { RecordActivityDialog } from '@/pages/preprimary/RecordActivityDialog';
import type {
  ActivityAssessmentDraft,
  ActivityType,
} from '@/pages/preprimary/RecordActivityDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockChildren = [
  { id: 'c1', first_name: 'Amara', last_name: 'Kwesi' },
];

const mockActivityTypes: ActivityType[] = [
  { value: 'all', label: 'All' },
  { value: 'play', label: 'Play' },
  { value: 'art', label: 'Art' },
];

const mockAssessment: ActivityAssessmentDraft = {
  student_id: '',
  activity_type: '',
  activity_name: '',
  engagement_level: '',
  skill_demonstrated: '',
  observations: '',
};

describe('RecordActivityDialog', () => {
  it('renders no dialog or form controls while open=false', () => {
    const { queryByTestId } = wrap(
      <RecordActivityDialog
        open={false}
        onOpenChange={vi.fn()}
        children={mockChildren}
        activityTypes={mockActivityTypes}
        newAssessment={mockAssessment}
        setNewAssessment={vi.fn()}
        onSave={vi.fn()}
        isPending={false}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
    expect(queryByTestId('input')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    const { getByTestId } = wrap(
      <RecordActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        children={mockChildren}
        activityTypes={mockActivityTypes}
        newAssessment={mockAssessment}
        setNewAssessment={vi.fn()}
        onSave={vi.fn()}
        isPending={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders dialog title', () => {
    const { getByText } = wrap(
      <RecordActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        children={mockChildren}
        activityTypes={mockActivityTypes}
        newAssessment={mockAssessment}
        setNewAssessment={vi.fn()}
        onSave={vi.fn()}
        isPending={false}
      />
    );
    expect(getByText('Record Activity Assessment')).toBeTruthy();
  });

  it('renders form field labels', () => {
    const { getByText } = wrap(
      <RecordActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        children={mockChildren}
        activityTypes={mockActivityTypes}
        newAssessment={mockAssessment}
        setNewAssessment={vi.fn()}
        onSave={vi.fn()}
        isPending={false}
      />
    );
    expect(getByText('Child')).toBeTruthy();
    expect(getByText('Activity Type')).toBeTruthy();
    expect(getByText('Engagement Level')).toBeTruthy();
    expect(getByText('Activity Name')).toBeTruthy();
    expect(getByText('Observations')).toBeTruthy();
  });

  it('shows Save Assessment button', () => {
    const { getByText } = wrap(
      <RecordActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        children={mockChildren}
        activityTypes={mockActivityTypes}
        newAssessment={mockAssessment}
        setNewAssessment={vi.fn()}
        onSave={vi.fn()}
        isPending={false}
      />
    );
    expect(getByText('Save Assessment')).toBeTruthy();
  });

  it('shows Saving... when isPending=true', () => {
    const { getByText } = wrap(
      <RecordActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        children={mockChildren}
        activityTypes={mockActivityTypes}
        newAssessment={mockAssessment}
        setNewAssessment={vi.fn()}
        onSave={vi.fn()}
        isPending={true}
      />
    );
    expect(getByText('Saving...')).toBeTruthy();
  });
});
