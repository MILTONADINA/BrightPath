import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generatePrintableHTML, printTimetable } from '@/lib/timetable-export';

const sampleTimetable = [
  {
    day_of_week: 1,
    start_time: '08:00',
    end_time: '09:00',
    courses: { name: 'Mathematics', code: 'MATH' },
    staff: [{ profiles: { full_name: 'Mr. Kamau' } }],
    room: 'A1',
  },
  {
    day_of_week: 2,
    start_time: '08:00',
    end_time: '09:00',
    courses: { name: 'English', code: null },
    staff: [],
    room: null,
  },
  {
    day_of_week: 1,
    start_time: '10:00',
    end_time: '11:00',
    courses: null,
    staff: null,
    room: 'B2',
  },
];

describe('generatePrintableHTML', () => {
  it('returns a string containing DOCTYPE html', () => {
    const html = generatePrintableHTML(sampleTimetable, 'Form 4A');
    expect(html).toContain('<!DOCTYPE html>');
  });

  it('includes the class name in the output', () => {
    const html = generatePrintableHTML(sampleTimetable, 'Form 4A');
    expect(html).toContain('Form 4A');
  });

  it('includes school name when provided', () => {
    const html = generatePrintableHTML(sampleTimetable, 'Form 4A', 'Nairobi High School');
    expect(html).toContain('Nairobi High School');
  });

  it('omits school name heading when not provided', () => {
    const html = generatePrintableHTML(sampleTimetable, 'Form 4A');
    expect(html).not.toContain('<h1>');
  });

  it('includes all weekday columns', () => {
    const html = generatePrintableHTML(sampleTimetable, 'Form 4A');
    ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].forEach((day) => {
      expect(html).toContain(day);
    });
  });

  it('renders course names in the table', () => {
    const html = generatePrintableHTML(sampleTimetable, 'Form 4A');
    expect(html).toContain('Mathematics');
    expect(html).toContain('English');
  });

  it('renders teacher name when available', () => {
    const html = generatePrintableHTML(sampleTimetable, 'Form 4A');
    expect(html).toContain('Mr. Kamau');
  });

  it('shows "No teacher assigned" when no staff', () => {
    const html = generatePrintableHTML(sampleTimetable, 'Form 4A');
    expect(html).toContain('No teacher assigned');
  });

  it('renders room number when present', () => {
    const html = generatePrintableHTML(sampleTimetable, 'Form 4A');
    expect(html).toContain('Room A1');
  });

  it('does not contain script tags (XSS safety)', () => {
    const html = generatePrintableHTML(sampleTimetable, 'Form 4A');
    expect(html).not.toMatch(/<script/i);
  });

  it('HTML-escapes malicious tenant/user values (XSS prevention)', () => {
    const malicious = [
      {
        day_of_week: 1,
        start_time: '08:00',
        end_time: '09:00',
        courses: { name: '<img src=x onerror=alert(1)>', code: '"><b>X' },
        staff: [{ profiles: { full_name: '<script>alert(2)</script>' } }],
        room: "<svg onload=alert(3)>'",
      },
    ];
    const html = generatePrintableHTML(
      malicious,
      '<b>Class</b>',
      '<i>School & Co</i>',
    );
    // No raw injected markup survives.
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<script>alert(2)');
    expect(html).not.toContain('<svg onload');
    expect(html).not.toContain('<b>Class</b>');
    // Escaped entities are present instead.
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('&lt;script&gt;alert(2)&lt;/script&gt;');
    expect(html).toContain('&amp;');
  });

  it('handles empty timetable gracefully (no rows)', () => {
    const html = generatePrintableHTML([], 'Form 4A');
    expect(html).toContain('<tbody>');
  });
});

describe('printTimetable', () => {
  let mockWindow: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockWindow = vi.fn();
    vi.stubGlobal('window', {
      ...window,
      open: vi.fn(() => ({
        document: {
          write: vi.fn(),
          close: vi.fn(),
        },
        onload: null,
        focus: vi.fn(),
        print: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('throws when window.open returns null (popup blocked)', () => {
    vi.stubGlobal('window', { open: vi.fn(() => null) });
    expect(() => printTimetable(sampleTimetable, 'Form 4A')).toThrow('pop-ups');
  });

  it('calls window.open with "_blank"', () => {
    printTimetable(sampleTimetable, 'Form 4A');
    expect(window.open).toHaveBeenCalledWith('', '_blank');
  });

  it('writes HTML to the print window document', () => {
    const mockPrintWindow = {
      document: { write: vi.fn(), close: vi.fn() },
      onload: null as null | (() => void),
      focus: vi.fn(),
      print: vi.fn(),
    };
    vi.stubGlobal('window', { open: vi.fn(() => mockPrintWindow) });
    printTimetable(sampleTimetable, 'Form 4A');
    expect(mockPrintWindow.document.write).toHaveBeenCalled();
    expect(mockPrintWindow.document.close).toHaveBeenCalled();
  });
});
