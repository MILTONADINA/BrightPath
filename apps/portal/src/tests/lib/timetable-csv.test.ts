import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock @/types/timetable
vi.mock('@/types/timetable', () => ({
  DAYS_OF_WEEK: [
    { value: '1', label: 'Monday' },
    { value: '2', label: 'Tuesday' },
    { value: '3', label: 'Wednesday' },
    { value: '4', label: 'Thursday' },
    { value: '5', label: 'Friday' },
  ],
}));

import { exportTimetableToCSV } from '@/lib/timetable-csv';

// DOM mocks
const mockClick = vi.fn();
const mockAppendChild = vi.fn();
const mockRemoveChild = vi.fn();
const mockCreateObjectURL = vi.fn(() => 'blob:mock-url');
const mockRevokeObjectURL = vi.fn();

const mockLink = {
  setAttribute: vi.fn(),
  click: mockClick,
  style: { visibility: '' },
};

beforeEach(() => {
  vi.stubGlobal('URL', {
    createObjectURL: mockCreateObjectURL,
    revokeObjectURL: mockRevokeObjectURL,
  });
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag === 'a') return mockLink as unknown as HTMLAnchorElement;
    return document.createElement(tag);
  });
  vi.spyOn(document.body, 'appendChild').mockImplementation(mockAppendChild);
  vi.spyOn(document.body, 'removeChild').mockImplementation(mockRemoveChild);
  vi.clearAllMocks();
  mockCreateObjectURL.mockReturnValue('blob:mock-url');
});

afterEach(() => {
  vi.restoreAllMocks();
});

const sampleTimetable = [
  {
    day_of_week: 1,
    start_time: '08:00',
    end_time: '09:00',
    courses: { name: 'Mathematics', code: 'MATH' },
    profiles: { full_name: 'Mr. Otieno' },
    room: 'A1',
  },
  {
    day_of_week: 2,
    start_time: '08:00',
    end_time: '09:00',
    courses: { name: 'English', code: 'ENG' },
    profiles: null,
    room: null,
  },
  {
    day_of_week: 1,
    start_time: '09:00',
    end_time: '10:00',
    courses: null,
    profiles: null,
    room: 'B2',
  },
];

describe('exportTimetableToCSV', () => {
  it('throws when timetable is empty', () => {
    expect(() => exportTimetableToCSV([], 'Form 4A')).toThrow('No timetable data to export');
  });

  it('throws when timetable is null/undefined', () => {
    expect(() => exportTimetableToCSV(null as unknown as unknown[], 'Form 4A')).toThrow();
  });

  it('creates an anchor element and triggers download', () => {
    exportTimetableToCSV(sampleTimetable, 'Form 4A');
    expect(document.createElement).toHaveBeenCalledWith('a');
    expect(mockClick).toHaveBeenCalled();
  });

  it('creates a Blob and object URL', () => {
    exportTimetableToCSV(sampleTimetable, 'Form 4A');
    expect(mockCreateObjectURL).toHaveBeenCalled();
  });

  it('revokes the object URL after download', () => {
    exportTimetableToCSV(sampleTimetable, 'Form 4A');
    expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });

  it('sets href and download attributes on the link', () => {
    exportTimetableToCSV(sampleTimetable, 'Form 4A');
    expect(mockLink.setAttribute).toHaveBeenCalledWith('href', 'blob:mock-url');
    const downloadCall = (mockLink.setAttribute as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: string[]) => c[0] === 'download'
    );
    expect(downloadCall).toBeDefined();
    expect(downloadCall![1]).toMatch(/Form_4A_Timetable_\d{4}-\d{2}-\d{2}\.csv/);
  });

  it('sanitizes class name for filename (replaces non-alphanumeric with _)', () => {
    exportTimetableToCSV(sampleTimetable, 'Form 4A & B');
    const downloadCall = (mockLink.setAttribute as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: string[]) => c[0] === 'download'
    );
    expect(downloadCall![1]).not.toMatch(/[&\s]/);
  });

  it('hides the link element', () => {
    exportTimetableToCSV(sampleTimetable, 'Form 4A');
    expect(mockLink.style.visibility).toBe('hidden');
  });

  it('appends and removes the link from document body', () => {
    exportTimetableToCSV(sampleTimetable, 'Form 4A');
    expect(mockAppendChild).toHaveBeenCalledWith(mockLink);
    expect(mockRemoveChild).toHaveBeenCalledWith(mockLink);
  });
});
