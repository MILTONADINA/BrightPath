import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const imp = vi.hoisted(() => ({
  importStudents: vi.fn(),
  importGrades: vi.fn(),
  isImporting: false,
}));

vi.mock('@/hooks/useImport', () => ({
  useImport: () => ({ importStudents: imp.importStudents, importGrades: imp.importGrades, isImporting: imp.isImporting }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import ImportWizardPage from '@/pages/admin/ImportWizardPage';

const renderIt = () => render(<MemoryRouter><ImportWizardPage /></MemoryRouter>);
const csv = (name: string) => new File(['full_name\nAda'], name, { type: 'text/csv' });

beforeEach(() => {
  imp.importStudents.mockReset().mockResolvedValue(undefined);
  imp.importGrades.mockReset().mockResolvedValue(undefined);
  imp.isImporting = false;
});

describe('ImportWizardPage', () => {
  it('starts Ready with no files and both import buttons disabled', () => {
    renderIt();
    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Import Students/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Import Grades/ })).toBeDisabled();
  });

  it('imports exactly the selected student CSV and never calls the grade import', () => {
    const { container } = renderIt();
    const file = csv('students.csv');
    fireEvent.change(container.querySelector('#students') as HTMLInputElement, { target: { files: [file] } });
    expect(screen.getByText('Selected: students.csv')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Import Students/ }));
    expect(imp.importStudents).toHaveBeenCalledWith(file);
    expect(imp.importGrades).not.toHaveBeenCalled();
  });

  it('disables both imports and shows Importing... while an import runs', () => {
    imp.isImporting = true;
    renderIt();
    expect(screen.getByText('Importing...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Import Students/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Import Grades/ })).toBeDisabled();
  });
});
