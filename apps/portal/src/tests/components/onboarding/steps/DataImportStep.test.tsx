import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/utils/download', () => ({
  downloadBlob: vi.fn(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size }: { children: React.ReactNode; onClick?: () => void; variant?: string; size?: string }) => (
    <button data-testid="button" onClick={onClick} data-variant={variant} data-size={size}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: { children: React.ReactNode; variant?: string }) => (
    <span data-testid="badge" data-variant={variant}>{children}</span>
  ),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => <div data-testid="tabs">{children}</div>,
  TabsList: ({ children }: { children: React.ReactNode }) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: { children: React.ReactNode; value: string }) => (
    <button data-testid={`tab-trigger-${value}`}>{children}</button>
  ),
  TabsContent: ({ children, value }: { children: React.ReactNode; value: string }) => (
    <div data-testid={`tab-content-${value}`}>{children}</div>
  ),
}));

vi.mock('@/components/onboarding/steps/imports/StudentImport', () => ({
  StudentImport: ({ onComplete }: { onComplete: () => void }) => (
    <div data-testid="student-import">
      <button onClick={onComplete}>Complete Student Import</button>
    </div>
  ),
}));

vi.mock('@/components/onboarding/steps/imports/StaffImport', () => ({
  StaffImport: ({ onComplete }: { onComplete: () => void }) => (
    <div data-testid="staff-import">
      <button onClick={onComplete}>Complete Staff Import</button>
    </div>
  ),
}));

vi.mock('@/components/onboarding/steps/imports/CourseImport', () => ({
  CourseImport: ({ onComplete }: { onComplete: () => void }) => (
    <div data-testid="course-import">
      <button onClick={onComplete}>Complete Course Import</button>
    </div>
  ),
}));

vi.mock('@/components/onboarding/steps/imports/ClassesImport', () => ({
  ClassesImport: ({ onComplete }: { onComplete: () => void }) => (
    <div data-testid="classes-import">
      <button onClick={onComplete}>Complete Classes Import</button>
    </div>
  ),
}));

vi.mock('@/components/onboarding/steps/imports/CourseUnitsImport', () => ({
  CourseUnitsImport: ({ onComplete }: { onComplete: () => void }) => (
    <div data-testid="course-units-import">
      <button onClick={onComplete}>Complete Course Units Import</button>
    </div>
  ),
}));

import { DataImportStep } from '@/components/onboarding/steps/DataImportStep';
import { downloadBlob } from '@/lib/utils/download';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onNext: vi.fn(),
  onSkip: vi.fn(),
  correlationId: 'corr-789',
  stepNumber: 5,
  totalSteps: 10,
};

describe('DataImportStep', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('shows Bulk Data Import title', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByText('Bulk Data Import')).toBeTruthy();
  });

  it('shows description about importing data', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByText(/Import students, staff/)).toBeTruthy();
  });

  it('shows Download All Templates button', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByText(/Download All Templates/)).toBeTruthy();
  });

  it('renders tabs component', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByTestId('tabs')).toBeTruthy();
  });

  it('shows Students tab trigger', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByTestId('tab-trigger-students')).toBeTruthy();
  });

  it('shows Staff tab trigger', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByTestId('tab-trigger-staff')).toBeTruthy();
  });

  it('shows Courses tab trigger', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByTestId('tab-trigger-courses')).toBeTruthy();
  });

  it('shows Classes tab trigger', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByTestId('tab-trigger-classes')).toBeTruthy();
  });

  it('shows Course Units tab trigger', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByTestId('tab-trigger-course_units')).toBeTruthy();
  });

  it('renders StudentImport component', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByTestId('student-import')).toBeTruthy();
  });

  it('renders StaffImport component', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByTestId('staff-import')).toBeTruthy();
  });

  it('shows 5 import type badges', () => {
    wrap(<DataImportStep {...defaultProps} />);
    const badges = screen.getAllByTestId('badge');
    expect(badges.length).toBeGreaterThanOrEqual(5);
  });

  it('shows Skip for Now button when onSkip is provided', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByText('Skip for Now')).toBeTruthy();
  });

  it('calls onSkip when Skip for Now clicked', () => {
    const onSkip = vi.fn();
    wrap(<DataImportStep {...defaultProps} onSkip={onSkip} />);
    fireEvent.click(screen.getByText('Skip for Now'));
    expect(onSkip).toHaveBeenCalledWith('No bulk data to import');
  });

  it('shows Continue button', () => {
    wrap(<DataImportStep {...defaultProps} />);
    expect(screen.getByText('Continue')).toBeTruthy();
  });

  it('calls onNext when Continue button is clicked', () => {
    const onNext = vi.fn();
    wrap(<DataImportStep {...defaultProps} onNext={onNext} />);
    fireEvent.click(screen.getByText('Continue'));
    expect(onNext).toHaveBeenCalled();
  });

  it('downloads all five CSV templates by name when Download All Templates is clicked', () => {
    vi.mocked(downloadBlob).mockClear();
    wrap(<DataImportStep {...defaultProps} />);
    fireEvent.click(screen.getByText(/Download All Templates/));
    expect(vi.mocked(downloadBlob).mock.calls.map((c) => c[1])).toEqual([
      'students_template.csv',
      'staff_template.csv',
      'courses_template.csv',
      'classes_template.csv',
      'course_units_template.csv',
    ]);
    for (const [blob] of vi.mocked(downloadBlob).mock.calls) {
      expect(blob).toBeInstanceOf(Blob);
    }
  });
});
