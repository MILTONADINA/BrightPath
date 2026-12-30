import PDFDocument from 'pdfkit';
import { ExamsPdfService, ExamPdfData } from './exams-pdf.service';

// Capture every string handed to PDFDocument.text so we can assert on the
// rendered "Generated:" header without decompressing the PDF stream.
function captureText(fn: () => Promise<Buffer>): Promise<string[]> {
  const texts: string[] = [];
  const spy = jest
    .spyOn(
      PDFDocument.prototype as unknown as {
        text: (...a: unknown[]) => unknown;
      },
      'text',
    )
    .mockImplementation(function (this: unknown, ...args: unknown[]) {
      if (typeof args[0] === 'string') texts.push(args[0]);
      return this;
    });
  return fn().then(() => {
    spy.mockRestore();
    return texts;
  });
}

const baseData: ExamPdfData = {
  term: { id: 't1', name: 'Term 1' },
  filters: { classId: null, courseId: null },
  assessments: [],
  grades: [],
  stats: null,
};

describe('ExamsPdfService generated date', () => {
  let service: ExamsPdfService;

  beforeEach(() => {
    service = new ExamsPdfService();
    jest.useFakeTimers();
    // 22:30 UTC → still the 15th in UTC, already the 16th in EAT (UTC+3).
    jest.setSystemTime(new Date('2026-01-15T22:30:00.000Z'));
  });

  afterEach(() => jest.useRealTimers());

  it('renders a locale-neutral ISO (YYYY-MM-DD) date, not en-US month names', async () => {
    const texts = await captureText(() =>
      service.createExamPdf(baseData, 'UTC'),
    );
    const line = texts.find((t) => t.startsWith('Generated: '));
    expect(line).toBeDefined();
    expect(line).toMatch(/^Generated: \d{4}-\d{2}-\d{2}$/);
    expect(line).not.toMatch(/January|February|March/);
  });

  it('formats the date in the tenant timezone, not server UTC', async () => {
    const texts = await captureText(() =>
      service.createExamPdf(baseData, 'Africa/Nairobi'),
    );
    const line = texts.find((t) => t.startsWith('Generated: '));
    expect(line).toBe('Generated: 2026-01-16');
  });
});

describe('ExamsPdfService grade rows', () => {
  let service: ExamsPdfService;
  const grade = (
    over: Partial<ExamPdfData['grades'][number]>,
  ): ExamPdfData['grades'][number] => ({
    marks_obtained: 40,
    assessment_id: 'a1',
    students: {
      id: 's1',
      admission_number: 'ADM-1',
      profiles: { full_name: 'Ada' },
    },
    subjects: { id: 'sub1', name: 'Math' },
    assessments: { id: 'a1', name: 'Quiz', max_marks: 50 },
    ...over,
  });

  beforeEach(() => {
    service = new ExamsPdfService();
  });

  it('renders "Unknown" / "-" for a missing student, admission no. and subject, and 0.0% when max_marks is 0', async () => {
    const texts = await captureText(() =>
      service.createExamPdf({
        ...baseData,
        grades: [
          grade({
            marks_obtained: null,
            students: null,
            subjects: null,
            assessments: { id: 'a1', name: 'Quiz', max_marks: 0 },
          }),
        ],
      }),
    );
    const row = texts.slice(texts.indexOf('%') + 1);
    expect(row).toEqual(['Unknown', '-', '-', '0', '0.0%', expect.any(String)]);
  });

  it('defaults a null max_marks to 100 when computing the percentage', async () => {
    const texts = await captureText(() =>
      service.createExamPdf({
        ...baseData,
        grades: [
          grade({
            marks_obtained: 80,
            assessments: { id: 'a1', name: 'Quiz', max_marks: null },
          }),
        ],
      }),
    );
    expect(texts).toContain('80.0%');
    expect(texts).toContain('Ada');
    expect(texts).toContain('ADM-1');
  });

  it('rejects with an Error wrapping a non-Error thrown while rendering', async () => {
    const spy = jest
      .spyOn(PDFDocument.prototype, 'moveDown')
      .mockImplementation(() => {
        throw 'string error';
      });
    await expect(service.createExamPdf(baseData)).rejects.toEqual(
      new Error('string error'),
    );
    spy.mockRestore();
  });

  it('rejects with the same Error instance thrown while rendering', async () => {
    const boom = new Error('render failed');
    const spy = jest
      .spyOn(PDFDocument.prototype, 'moveDown')
      .mockImplementation(() => {
        throw boom;
      });
    await expect(service.createExamPdf(baseData)).rejects.toBe(boom);
    spy.mockRestore();
  });
});
