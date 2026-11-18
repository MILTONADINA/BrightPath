/**
 * Tests for StudentDetails page.
 *
 * The page is now fully wired: it reads the active tab from useSearchParams and
 * fetches the student profile, grades, invoices and documents from the real
 * @/lib/api/students module via react-query. There are no fabricated
 * placeholders any more — populated tabs render real fields and empty results
 * render honest empty states. These tests mock the API module and assert the
 * page consumes both real data and the empty case.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();
let mockSearch = new URLSearchParams();
const mockSetSearchParams = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ id: 'stu-abc123' }),
  useSearchParams: () => [mockSearch, mockSetSearchParams],
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

// Feature 63 US-63.3 recognition section has its own test (us-63-3-recognition-tile).
vi.mock('@/components/recognition/StudentRecognitionSection', () => ({
  StudentRecognitionSection: () => <div data-testid="student-recognition-section" />,
}));

// Mock the real students API module the page now depends on.
const mockFetchStudentById = vi.fn();
const mockFetchGrades = vi.fn();
const mockFetchInvoices = vi.fn();
const mockFetchCertificates = vi.fn();
vi.mock('@/lib/api/students', () => ({
  fetchStudentById: (...a: unknown[]) => mockFetchStudentById(...a),
  fetchStudentGradesWithDetails: (...a: unknown[]) => mockFetchGrades(...a),
  fetchStudentInvoices: (...a: unknown[]) => mockFetchInvoices(...a),
  fetchStudentCertificates: (...a: unknown[]) => mockFetchCertificates(...a),
}));

import StudentDetails from '@/pages/StudentDetails';

const sampleStudent = {
  id: 'stu-abc123',
  first_name: 'Amara',
  middle_name: '',
  last_name: 'Okafor',
  admission_number: 'ADM-2024-007',
  current_status: 'active',
  gender: 'female',
  date_of_birth: '2010-04-01',
  nationality: 'Nigerian',
  national_id: null,
  enrollment_date: '2024-01-10',
  special_needs: null,
};

const makeQc = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={makeQc()}>{ui}</QueryClientProvider>);

describe('StudentDetails page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearch = new URLSearchParams();
    mockFetchStudentById.mockResolvedValue(sampleStudent);
    mockFetchGrades.mockResolvedValue([]);
    mockFetchInvoices.mockResolvedValue([]);
    mockFetchCertificates.mockResolvedValue({ data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } });
  });

  it('renders without crash and fetches the student by id from params', async () => {
    wrap(<StudentDetails />);
    // Name appears in both the page heading and the "Full Name" field once the
    // real fetch resolves.
    const names = await screen.findAllByText('Amara Okafor');
    expect(names.length).toBeGreaterThanOrEqual(1);
    expect(mockFetchStudentById).toHaveBeenCalledWith('stu-abc123');
  });

  it('shows the admission number from the fetched student', async () => {
    wrap(<StudentDetails />);
    expect(await screen.findByText('Admission #ADM-2024-007')).toBeInTheDocument();
  });

  it('shows tabs for overview, academics, finance, documents', async () => {
    wrap(<StudentDetails />);
    expect(await screen.findByText('Overview')).toBeInTheDocument();
    expect(screen.getByText('Academics')).toBeInTheDocument();
    expect(screen.getByText('Finance')).toBeInTheDocument();
    expect(screen.getByText('Documents')).toBeInTheDocument();
  });

  it('shows Personal Information card with real bio-data in overview tab', async () => {
    wrap(<StudentDetails />);
    expect(await screen.findByText('Personal Information')).toBeInTheDocument();
    expect(screen.getByText('Student bio-data and enrollment details')).toBeInTheDocument();
    // Real fetched fields, not a fabricated placeholder. Wait for the student
    // query to resolve and populate the bio-data <dd> cells.
    expect(await screen.findByText('Nigerian')).toBeInTheDocument();
    // The admission number renders both in the header ("Admission #...") and as
    // its own field cell; assert the standalone field value is present.
    const admCells = screen.getAllByText('ADM-2024-007');
    expect(admCells.length).toBeGreaterThanOrEqual(1);
  });

  it('renders the letter_grade badge on the academics tab', async () => {
    // GET /grades/student/:id returns raw `grades` rows, whose letter column is
    // letter_grade (there is no `grade` column). The page guarded the badge on
    // g.grade, so the A/B/C badge never appeared on Academic Records.
    mockSearch = new URLSearchParams('tab=academics');
    mockFetchGrades.mockResolvedValue([
      {
        id: 'gr-1',
        marks_obtained: '85.50',
        letter_grade: 'B+',
        remarks: null,
        created_at: '2026-05-01T00:00:00.000Z',
        assessments: {
          id: 'a1',
          name: 'Mid-Term',
          type: 'exam',
          max_marks: 100,
          due_date: null,
          is_published: true,
          terms: { id: 'tm1', name: 'Term 2' },
        },
        subjects: { id: 'sub1', name: 'Mathematics', code: 'MATH' },
      },
    ]);
    wrap(<StudentDetails />);
    // getByText/findByText throw when absent, so these are real assertions;
    // toBeTruthy avoids the jest-dom matcher types this project has not wired up.
    expect(await screen.findByText('Mathematics')).toBeTruthy();
    expect(await screen.findByText('B+')).toBeTruthy();
    expect(screen.getByText('85.50/100')).toBeTruthy();
  });

  it('renders an honest empty state when the profile is not found', async () => {
    mockFetchStudentById.mockResolvedValueOnce(null);
    wrap(<StudentDetails />);
    expect(await screen.findByText('No profile found.')).toBeInTheDocument();
    // Falls back to ID header when there is no admission number.
    expect(screen.getByText('ID: stu-abc123')).toBeInTheDocument();
  });
});
