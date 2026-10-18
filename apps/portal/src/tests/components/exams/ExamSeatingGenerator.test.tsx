import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

const mockGenerateSeating = vi.fn();

vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  useGenerateExamSeating: () => ({
    mutateAsync: mockGenerateSeating,
    isPending: false
  }),
  useExamSeating: () => ({ data: null, isLoading: false })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, value, ...props }: any) => <button data-testid="tabstrigger" data-value={value} {...props}>{children}</button>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

// Mock the RoomConfigDialog re-export
vi.mock('@/components/exams/RoomConfigDialog', () => ({
  RoomConfigDialog: ({ open, rooms, setRooms }: any) => open ? (
    <div data-testid="roomconfigdialog">
      {rooms.map((room: { id: string; name: string }) => <span key={room.id}>{room.name}</span>)}
      <button onClick={() => setRooms([{
        id: 'operator-room',
        name: 'Operator Hall',
        capacity: 4,
        rows: 2,
        columns: 2,
      }])}>
        Use operator-authored room
      </button>
    </div>
  ) : null
}));

import { ExamSeatingGenerator } from '@/components/exams/ExamSeatingGenerator';
import { toast } from 'sonner';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ExamSeatingGenerator', () => {
  const defaultProps = {
    examTimetableEntryId: 'entry-1',
    studentIds: ['s1', 's2', 's3']
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateSeating.mockResolvedValue({});
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ExamSeatingGenerator {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders "Exam Seating Arrangement" title', () => {
    const { getByText } = wrap(<ExamSeatingGenerator {...defaultProps} />);
    expect(getByText('Exam Seating Arrangement')).toBeTruthy();
  });

  it('shows total candidates count', () => {
    const { getByText } = wrap(<ExamSeatingGenerator {...defaultProps} />);
    expect(getByText('3')).toBeTruthy();
    expect(getByText('Total Candidates')).toBeTruthy();
  });

  it('shows total capacity stat', () => {
    const { getByText } = wrap(<ExamSeatingGenerator {...defaultProps} />);
    expect(getByText('Total Capacity')).toBeTruthy();
  });

  it('shows remaining seats stat', () => {
    const { getByText } = wrap(<ExamSeatingGenerator {...defaultProps} />);
    expect(getByText('Remaining Seats')).toBeTruthy();
  });

  it('renders Configure Rooms button', () => {
    const { getByText } = wrap(<ExamSeatingGenerator {...defaultProps} />);
    expect(getByText('Configure Rooms')).toBeTruthy();
  });

  it('renders Generate Seating button', () => {
    const { getByText } = wrap(<ExamSeatingGenerator {...defaultProps} />);
    expect(getByText('Generate Seating')).toBeTruthy();
  });

  it('keeps an empty room store honest and cannot persist an invented hall', () => {
    const { getByText, queryByText } = wrap(<ExamSeatingGenerator {...defaultProps} />);
    const generateButton = getByText('Generate Seating').closest('button');

    expect(getByText('No examination rooms configured. Configure at least one room before generating seating.')).toBeTruthy();
    expect(generateButton).toBeDisabled();

    fireEvent.click(getByText('Configure Rooms'));
    expect(queryByText('Hall A')).toBeNull();
    fireEvent.click(generateButton!);
    expect(mockGenerateSeating).not.toHaveBeenCalled();
  });

  it('persists only the room explicitly configured by the operator', async () => {
    const { getByText } = wrap(<ExamSeatingGenerator {...defaultProps} />);

    fireEvent.click(getByText('Configure Rooms'));
    fireEvent.click(getByText('Use operator-authored room'));
    fireEvent.click(getByText('Generate Seating'));

    await waitFor(() => {
      expect(mockGenerateSeating).toHaveBeenCalledWith({
        exam_timetable_entry_id: 'entry-1',
        student_ids: ['s1', 's2', 's3'],
        rooms: [{
          id: 'operator-room',
          name: 'Operator Hall',
          capacity: 4,
          rows: 2,
          columns: 2,
        }],
      });
    });
    expect(JSON.stringify(mockGenerateSeating.mock.calls[0]?.[0])).not.toContain('Hall A');
  });

  it('shows no seating message when no seating data', () => {
    const { getByText } = wrap(<ExamSeatingGenerator {...defaultProps} />);
    expect(getByText('No seating arrangement generated yet')).toBeTruthy();
  });

  it('shows capacity warning when student count exceeds capacity', () => {
    const manyStudents = Array.from({ length: 150 }, (_, i) => `s${i}`);
    const { getByText } = wrap(<ExamSeatingGenerator examTimetableEntryId="entry-1" studentIds={manyStudents} />);

    fireEvent.click(getByText('Configure Rooms'));
    fireEvent.click(getByText('Use operator-authored room'));
    expect(getByText('⚠️ Insufficient capacity!')).toBeTruthy();
  });

  it('shows an error toast when seating generation is rejected', async () => {
    mockGenerateSeating.mockRejectedValueOnce(new Error('Generation failed'));
    const { getByText } = wrap(<ExamSeatingGenerator {...defaultProps} />);

    fireEvent.click(getByText('Configure Rooms'));
    fireEvent.click(getByText('Use operator-authored room'));
    fireEvent.click(getByText('Generate Seating'));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to generate seating arrangements');
    });
    expect(toast.success).not.toHaveBeenCalled();
  });
});
