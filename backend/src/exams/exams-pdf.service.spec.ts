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
