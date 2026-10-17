import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  useImportWizard,
  setStep,
  handleValidate,
  handleCommit,
  downloadErrorsCSV,
} = vi.hoisted(() => ({
  useImportWizard: vi.fn(),
  setStep: vi.fn(),
  handleValidate: vi.fn(),
  handleCommit: vi.fn(),
  downloadErrorsCSV: vi.fn(),
}));

vi.mock('@/components/import/bulk-import/useImportWizard', () => ({ useImportWizard }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <header>{children}</header>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}));
vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: { value: number }) => <div role="progressbar" aria-valuenow={value} />,
}));
vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/import/bulk-import/FileUploadStep', () => ({
  FileUploadStep: ({ entityType }: { entityType: string }) => <div>upload:{entityType}</div>,
}));
vi.mock('@/components/import/bulk-import/FieldMappingStep', () => ({
  FieldMappingStep: ({ onBack, onValidate }: { onBack: () => void; onValidate: () => void }) => (
    <div>
      mapping
      <button onClick={onBack}>mapping back</button>
      <button onClick={onValidate}>validate rows</button>
    </div>
  ),
}));
vi.mock('@/components/import/bulk-import/ImportValidationStep', () => ({
  ImportValidationStep: ({
    onBack,
    onCommit,
    onDownloadErrors,
  }: {
    onBack: () => void;
    onCommit: () => void;
    onDownloadErrors: () => void;
  }) => (
    <div>
      validation
      <button onClick={onBack}>validation back</button>
      <button onClick={onCommit}>commit rows</button>
      <button onClick={onDownloadErrors}>download errors</button>
    </div>
  ),
}));

import { BulkImportWizard } from '@/components/import/BulkImportWizard';

function state(overrides: Record<string, unknown> = {}) {
  return {
    step: 'upload',
    setStep,
    entityType: 'students',
    setEntityType: vi.fn(),
    file: null,
    headers: [],
    rows: [],
    mapping: {},
    setMapping: vi.fn(),
    validationResult: null,
    organizationId: 'org-a',
    setOrganizationId: vi.fn(),
    organizationOptions: [],
    organizationOptionsError: null,
    isProcessing: false,
    downloadTemplate: vi.fn(),
    handleFileUpload: vi.fn(),
    handleValidate,
    handleCommit,
    downloadErrorsCSV,
    ...overrides,
  };
}

describe('BulkImportWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useImportWizard.mockReturnValue(state());
  });

  it('loads the real wizard and renders its upload step', () => {
    render(<BulkImportWizard />);
    expect(screen.getByRole('heading', { name: 'Bulk Import' })).toBeInTheDocument();
    expect(screen.getByText('upload:students')).toBeInTheDocument();
  });

  it('reports upload progress as twenty-five percent', () => {
    render(<BulkImportWizard />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
  });

  it('adds the processing increment to progress', () => {
    useImportWizard.mockReturnValue(state({ isProcessing: true }));
    render(<BulkImportWizard />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
  });

  it('moves from mapping back to upload through the product callback', () => {
    useImportWizard.mockReturnValue(state({ step: 'map-preview' }));
    render(<BulkImportWizard />);
    fireEvent.click(screen.getByRole('button', { name: 'mapping back' }));
    expect(setStep).toHaveBeenCalledWith('upload');
  });

  it('forwards the mapping validation action', () => {
    useImportWizard.mockReturnValue(state({ step: 'map-preview' }));
    render(<BulkImportWizard />);
    fireEvent.click(screen.getByRole('button', { name: 'validate rows' }));
    expect(handleValidate).toHaveBeenCalledOnce();
  });

  it('forwards validation commit and error-download actions', () => {
    useImportWizard.mockReturnValue(state({ step: 'validate', validationResult: { valid: [], invalid: [] } }));
    render(<BulkImportWizard />);
    fireEvent.click(screen.getByRole('button', { name: 'commit rows' }));
    fireEvent.click(screen.getByRole('button', { name: 'download errors' }));
    expect(handleCommit).toHaveBeenCalledOnce();
    expect(downloadErrorsCSV).toHaveBeenCalledOnce();
  });

  it('passes onComplete into the real wizard hook', () => {
    const onComplete = vi.fn();
    render(<BulkImportWizard onComplete={onComplete} />);
    expect(useImportWizard).toHaveBeenCalledWith(onComplete);
  });
});
