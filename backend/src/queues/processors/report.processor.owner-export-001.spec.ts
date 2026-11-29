import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { DomainException } from '../../common/errors/domain.exception';
import { isProfileAdmitted } from '../job-gate.helper';
import { QUEUE_NAMES } from '../queue.constants';
import { ReportProcessor } from './report.processor';

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn().mockReturnValue(null),
}));

/**
 * OWNER-EXPORT-001 (FIRST_SCHOOL_PORTAL_V1: report-card issue and exports are
 * disabled): a queue job that mints a signed URL for a generated document is an
 * export path. The drain gate already blocks the report queue upstream; the
 * processor itself must refuse too, and every queue source that issues a
 * signed URL must be named here so a new one cannot ship unreviewed.
 */
describe('OWNER-EXPORT-001 report queue jobs in the restricted profile', () => {
  const original = process.env.NODE_ENV;
  const generateReportCard = jest.fn();
  const generateBulkReportCards = jest.fn();
  const processor = new ReportProcessor({
    generateReportCard,
    generateBulkReportCards,
  } as never);

  afterEach(() => {
    process.env.NODE_ENV = original;
    jest.clearAllMocks();
  });

  it.each(['generate-report-card', 'generate-bulk-reports'])(
    'refuses %s with RELEASE.OPERATION.DISABLED before any document is generated',
    async (name) => {
      process.env.NODE_ENV = 'production';
      const caught: unknown = await processor
        .process({
          id: 'job-1',
          name,
          data: { studentId: 's', classId: 'c', termId: 't', tenantId: 'x' },
        } as never)
        .catch((e: unknown) => e);
      expect(caught).toBeInstanceOf(DomainException);
      expect((caught as DomainException).code).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
      expect(generateReportCard).not.toHaveBeenCalled();
      expect(generateBulkReportCards).not.toHaveBeenCalled();
    },
  );

  it('the report queue is not profile-admitted in the restricted runtime', () => {
    expect(
      isProfileAdmitted(QUEUE_NAMES.REPORT, { NODE_ENV: 'production' }),
    ).toBe(false);
  });
});

const QUEUES_DIR = join(__dirname, '..');

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) sources(full, out);
    else if (name.endsWith('.ts') && !/\.(spec|test)\.ts$/.test(name))
      out.push(full);
  }
  return out;
}

/** Signed-URL issuers under src/queues and the processor that must refuse. */
const SIGNED_URL_ISSUERS: Readonly<Record<string, string>> = {
  'processors/report.processor.ts': 'isProfileAdmitted',
};

describe('OWNER-EXPORT-001 census of queue sources that issue a signed URL', () => {
  const files = sources(QUEUES_DIR);
  const issuers = files
    .filter((f) => /createSignedUrls?\s*\(/.test(readFileSync(f, 'utf8')))
    .map((f) => relative(QUEUES_DIR, f))
    .sort();

  it('walks a non-empty queue source tree (fails closed)', () => {
    expect(files.length).toBeGreaterThan(20);
    expect(issuers.length).toBeGreaterThan(0);
  });

  it('lists exactly the reviewed signed-URL issuers', () => {
    expect(issuers).toEqual(Object.keys(SIGNED_URL_ISSUERS).sort());
  });

  it.each(Object.entries(SIGNED_URL_ISSUERS))(
    '%s consults the profile admission %s before it acts',
    (file, marker) => {
      expect(readFileSync(join(QUEUES_DIR, file), 'utf8')).toContain(marker);
    },
  );
});
