import { Test } from '@nestjs/testing';
import { ReportCardsService } from '../../academic/report-cards/report-cards.service';
import { ReportProcessor } from './report.processor';
import * as policy from '../report-export-policy.helper';

const mockProviderClient = jest.fn();
jest.mock('@supabase/supabase-js', () => ({
  createClient: () => mockProviderClient(),
}));

describe('SEC-101 / INV-STORAGE-056 report export admission', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it.each(['test', 'development', 'production'])(
    'OWNER-EXPORT-001 refuses single and bulk jobs in %s before generation, storage or signing',
    async (runtime) => {
      process.env.NODE_ENV = runtime;
      delete process.env.VERCEL;
      delete process.env.VERCEL_ENV;
      process.env.SUPABASE_URL = 'https://storage.test';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
      const upload = jest.fn().mockResolvedValue({ error: null });
      const sign = jest.fn().mockResolvedValue({
        data: { signedUrl: 'https://storage.test/read' },
        error: null,
      });
      mockProviderClient.mockReturnValue({
        storage: { from: () => ({ upload, createSignedUrl: sign }) },
      });
      const generateReportCard = jest
        .fn()
        .mockResolvedValue(Buffer.from('pdf'));
      const generateBulkReportCards = jest
        .fn()
        .mockResolvedValue([
          { studentId: 'student-1', pdfBuffer: Buffer.from('pdf') },
        ]);
      const module = await Test.createTestingModule({
        providers: [
          ReportProcessor,
          {
            provide: ReportCardsService,
            useValue: { generateReportCard, generateBulkReportCards },
          },
        ],
      }).compile();
      try {
        for (const name of ['generate-report-card', 'generate-bulk-reports']) {
          await expect(
            module.get(ReportProcessor).process({
              id: 'job-1',
              name,
              data: {
                tenantId: 'foreign-tenant',
                organizationId: 'foreign-school',
                studentId: 'student-1',
                classId: 'class-1',
                termId: 'term-1',
              },
            }),
          ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
        }
        expect(generateReportCard).not.toHaveBeenCalled();
        expect(generateBulkReportCards).not.toHaveBeenCalled();
        expect(upload).not.toHaveBeenCalled();
        expect(sign).not.toHaveBeenCalled();
      } finally {
        await module.close();
      }
    },
  );

  it.each(['generate-report-card', 'generate-bulk-reports'])(
    'rechecks closed export authority immediately before %s signing even if entry admission is bypassed',
    async (name) => {
      process.env.NODE_ENV = 'test';
      delete process.env.VERCEL;
      delete process.env.VERCEL_ENV;
      process.env.SUPABASE_URL = 'https://storage.test';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
      const upload = jest.fn().mockResolvedValue({ error: null });
      const sign = jest.fn().mockResolvedValue({
        data: { signedUrl: 'https://storage.test/read' },
        error: null,
      });
      mockProviderClient.mockReturnValue({
        storage: { from: () => ({ upload, createSignedUrl: sign }) },
      });
      // Only entry is bypassed: the real deny-only policy remains at the mint.
      const admission = jest
        .spyOn(policy, 'assertReportExportAdmitted')
        .mockImplementationOnce(() => undefined);
      const module = await Test.createTestingModule({
        providers: [
          ReportProcessor,
          {
            provide: ReportCardsService,
            useValue: {
              generateReportCard: jest
                .fn()
                .mockResolvedValue(Buffer.from('pdf')),
              generateBulkReportCards: jest
                .fn()
                .mockResolvedValue([
                  { studentId: 'student-1', pdfBuffer: Buffer.from('pdf') },
                ]),
            },
          },
        ],
      }).compile();
      try {
        await expect(
          module.get(ReportProcessor).process({
            id: 'job-1',
            name,
            data: {
              tenantId: 'foreign-tenant',
              studentId: 'student-1',
              classId: 'class-1',
              termId: 'term-1',
            },
          }),
        ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
        expect(admission).toHaveBeenCalledTimes(2);
        expect(upload).toHaveBeenCalledTimes(1);
        expect(sign).not.toHaveBeenCalled();
      } finally {
        await module.close();
      }
    },
  );
});
