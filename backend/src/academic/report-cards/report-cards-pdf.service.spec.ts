import PDFDocument from 'pdfkit';
import {
  ReportCardsPdfService,
  ReportCardData,
} from './report-cards-pdf.service';

// Capture every string handed to PDFDocument.text so we can assert on the
// rendered "Generated on" footer without decompressing the PDF stream.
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

const baseData: ReportCardData = {
  student: { name: 'Ada', admission_number: 'A1', class: 'P1' },
  term: 'Term 1',
  academic_year: '2026',
  grades: [],
  attendance: { present: 0, absent: 0, total: 0 },
};

describe('ReportCardsPdfService generated-on date', () => {
  let service: ReportCardsPdfService;

  beforeEach(() => {
    service = new ReportCardsPdfService();
    jest.useFakeTimers();
    // 22:30 UTC → still the 15th in UTC, already the 16th in EAT (UTC+3).
    jest.setSystemTime(new Date('2026-01-15T22:30:00.000Z'));
  });

  afterEach(() => jest.useRealTimers());

  it('renders a locale-neutral ISO (YYYY-MM-DD) date, not en-US month names', async () => {
    const texts = await captureText(() => service.createPdf(baseData, 'UTC'));
    const line = texts.find((t) => t.startsWith('Generated on '));
    expect(line).toBeDefined();
    expect(line).toMatch(/^Generated on \d{4}-\d{2}-\d{2}$/);
    // Locks out the old hardcoded en-US "long" month formatting.
    expect(line).not.toMatch(/January|February|March/);
  });

  it('formats the date in the tenant timezone, not server UTC', async () => {
    const texts = await captureText(() =>
      service.createPdf(baseData, 'Africa/Nairobi'),
    );
    const line = texts.find((t) => t.startsWith('Generated on '));
    expect(line).toBe('Generated on 2026-01-16');
  });

  it('renders the tenant-configured overall grade supplied by the builder', async () => {
    const texts = await captureText(() =>
      service.createPdf({
        ...baseData,
        grades: [{ subject: 'Math', score: 85, grade: 'A' }],
        // The fallback ladder calls 85 a B; tenant A>=80 must remain A.
        overallGrade: 'A',
      }),
    );

    expect(texts).toContain('Overall Grade: A');
    expect(texts).not.toContain('Overall Grade: B');
  });
});
