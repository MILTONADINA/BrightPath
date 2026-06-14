import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span>{children}</span>,
}));

import ApplicationDetailDialog from '@/components/secondary/ApplicationDetailDialog';

const app = {
  id: 'app1',
  tenant_id: 't1',
  student_id: 's1',
  university_name: 'University of Nairobi',
  country: 'Kenya',
  program_applied: 'BSc Computer Science',
  application_date: '2026-01-15',
  application_ref: 'APP-001',
  status: 'submitted' as const,
  created_at: '2026-01-15',
  updated_at: '2026-01-15',
};

describe('ApplicationDetailDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = render(
      <ApplicationDetailDialog open={false} onOpenChange={vi.fn()} application={app} studentName="Jane Doe" />,
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders the loaded application fields when open', () => {
    const { getByText } = render(
      <ApplicationDetailDialog open onOpenChange={vi.fn()} application={app} studentName="Jane Doe" />,
    );
    expect(getByText('Jane Doe')).toBeTruthy();
    expect(getByText('University of Nairobi')).toBeTruthy();
    expect(getByText('BSc Computer Science')).toBeTruthy();
    expect(getByText('APP-001')).toBeTruthy();
  });

  it('Close button calls onOpenChange(false)', () => {
    const onOpenChange = vi.fn();
    const { getByText } = render(
      <ApplicationDetailDialog open onOpenChange={onOpenChange} application={app} studentName="Jane Doe" />,
    );
    getByText('Close').click();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
