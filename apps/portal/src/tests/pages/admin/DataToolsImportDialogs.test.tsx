import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import type { ImportWizardProps } from '@/components/import/ImportWizard.types';

type Slot = { children?: React.ReactNode };

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: Slot & { open: boolean }) => (open ? <div role="dialog">{children}</div> : null),
  DialogContent: ({ children }: Slot) => <div>{children}</div>,
  DialogDescription: ({ children }: Slot) => <p>{children}</p>,
  DialogHeader: ({ children }: Slot) => <div>{children}</div>,
  DialogTitle: ({ children }: Slot) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: Slot & { onClick?: () => void }) => <button type="button" onClick={onClick}>{children}</button>,
}));

const wizard = vi.hoisted(() => ({ props: vi.fn() }));
vi.mock('@/components/import/ImportWizard', () => ({
  ImportWizard: (props: ImportWizardProps) => {
    wizard.props(props);
    return <div data-testid="importwizard">{props.title}</div>;
  },
}));

import { StaffImportDialog, StudentsImportDialog, PlaceholderImportDialog } from '@/pages/admin/DataToolsImportDialogs';

const lastWizardProps = (): ImportWizardProps => {
  const calls = wizard.props.mock.calls;
  return calls[calls.length - 1][0] as ImportWizardProps;
};

describe('DataToolsImportDialogs', () => {
  const onImport: ImportWizardProps['onImport'] = vi.fn();
  const onComplete = vi.fn();

  beforeEach(() => {
    wizard.props.mockClear();
  });

  it('StaffImportDialog renders nothing while closed and, when open, wires the staff wizard with required fields and callbacks', () => {
    const { rerender } = render(<StaffImportDialog open={false} onOpenChange={vi.fn()} onImport={onImport} onComplete={onComplete} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(wizard.props).not.toHaveBeenCalled();

    rerender(<StaffImportDialog open onOpenChange={vi.fn()} onImport={onImport} onComplete={onComplete} />);
    expect(screen.getByRole('heading', { name: 'Import Staff Members' })).toBeInTheDocument();
    const props = lastWizardProps();
    expect(props.title).toBe('Staff Import');
    expect(props.requiredFields).toEqual(['full_name', 'role']);
    expect(props.onImport).toBe(onImport);
    expect(props.onComplete).toBe(onComplete);
    expect(props.dataCleaners?.email?.('  Mixed@School.COM ')).toBe('mixed@school.com');
  });

  it('StudentsImportDialog, when open, wires the students wizard requiring admission number and full name', () => {
    render(<StudentsImportDialog open onOpenChange={vi.fn()} onImport={onImport} onComplete={onComplete} />);
    expect(screen.getByRole('heading', { name: 'Import Students' })).toBeInTheDocument();
    const props = lastWizardProps();
    expect(props.title).toBe('Students Import');
    expect(props.requiredFields).toEqual(['admission_number', 'full_name']);
    expect(props.onImport).toBe(onImport);
    expect(props.dataCleaners?.gender?.(' Female ')).toBe('female');
  });

  it('PlaceholderImportDialog titles itself with the import type and closes via "Got it"', () => {
    const onOpenChange = vi.fn();
    render(<PlaceholderImportDialog open onOpenChange={onOpenChange} importType="Classes" />);
    expect(screen.getByRole('heading', { name: 'Import Classes' })).toBeInTheDocument();
    expect(screen.queryByTestId('importwizard')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
