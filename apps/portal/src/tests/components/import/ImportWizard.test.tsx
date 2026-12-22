import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

type Slot = { children?: React.ReactNode };

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: Slot) => <div>{children}</div>,
  CardContent: ({ children }: Slot) => <div>{children}</div>,
  CardHeader: ({ children }: Slot) => <div>{children}</div>,
  CardTitle: ({ children }: Slot) => <h3>{children}</h3>,
}));
vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: { value: number }) => <div role="progressbar" aria-valuenow={value} />,
}));

const wiz = vi.hoisted(() => ({
  state: {
    step: 'upload' as string,
    file: null, rows: [] as unknown[], headers: [] as string[], mapping: {}, editedRows: [] as unknown[],
    validationErrors: [] as unknown[], importResult: null as { success: number; failed: number } | null,
    handleFileUpload: () => undefined, downloadTemplate: () => undefined, setMapping: () => undefined,
    handleMappingNext: () => undefined, setStep: () => undefined, updateRowValue: () => undefined,
    handleValidate: () => undefined, downloadErrors: () => undefined, handleImport: () => undefined, resetWizard: () => undefined,
  },
  hookArgs: vi.fn(),
}));
vi.mock('@/components/import/useImportWizard', () => ({
  useImportWizard: (args: unknown) => {
    wiz.hookArgs(args);
    return wiz.state;
  },
}));
vi.mock('@/components/import/UploadStep', () => ({ UploadStep: () => <div data-testid="UploadStep" /> }));
vi.mock('@/components/import/MappingStep', () => ({
  MappingStep: ({ requiredFields }: { requiredFields: string[] }) => <div data-testid="MappingStep">{requiredFields.join(',')}</div>,
}));
vi.mock('@/components/import/PreviewStep', () => ({ PreviewStep: () => <div data-testid="PreviewStep" /> }));
vi.mock('@/components/import/ValidationStep', () => ({
  ValidationStep: () => <div data-testid="ValidationStep" />,
  CompleteStep: ({ importResult }: { importResult: { success: number; failed: number } }) => <div data-testid="CompleteStep">{importResult.success}</div>,
}));

import { ImportWizard } from '@/components/import/ImportWizard';

const onImport = vi.fn().mockResolvedValue({ success: 0, failed: 0 });
const renderWizard = () => render(
  <ImportWizard title="Students Import" description="Bulk add students" requiredFields={['full_name']} onImport={onImport} />,
);

describe('ImportWizard', () => {
  beforeEach(() => {
    wiz.state.step = 'upload';
    wiz.state.importResult = null;
    wiz.hookArgs.mockClear();
  });

  it('starts on the upload step at 20% and passes the fields and defaults to the wizard hook', () => {
    renderWizard();
    expect(screen.getByRole('heading', { name: 'Students Import' })).toBeInTheDocument();
    expect(screen.getByText('Bulk add students')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '20');
    expect(screen.getByTestId('UploadStep')).toBeInTheDocument();
    expect(screen.queryByTestId('MappingStep')).toBeNull();
    expect(wiz.hookArgs).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Students Import', requiredFields: ['full_name'], optionalFields: [], fieldAliases: {}, templateData: [], dataCleaners: {}, onImport,
    }));
  });

  it('renders only the step the hook is on, with the matching progress', () => {
    wiz.state.step = 'map';
    const { unmount } = renderWizard();
    expect(screen.getByTestId('MappingStep')).toHaveTextContent('full_name');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
    expect(screen.queryByTestId('UploadStep')).toBeNull();
    unmount();

    wiz.state.step = 'validate';
    renderWizard();
    expect(screen.getByTestId('ValidationStep')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '80');
  });

  it('shows the completion step only once an import result exists', () => {
    wiz.state.step = 'complete';
    const { rerender } = renderWizard();
    expect(screen.queryByTestId('CompleteStep')).toBeNull();
    wiz.state.importResult = { success: 12, failed: 0 };
    rerender(<ImportWizard title="Students Import" description="Bulk add students" requiredFields={['full_name']} onImport={onImport} />);
    expect(screen.getByTestId('CompleteStep')).toHaveTextContent('12');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });
});
