import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateErrorsCsv } from '@/lib/import/idempotency';
import { exportMovementReport } from '@/pages/support/stores/storesReports';
import { auditFactsToCsv } from '@/lib/tenant-isolation/audit-snapshot-export';
import { exportTimetableToCSV } from '@/lib/timetable-csv';
import { DAYS_OF_WEEK } from '@/types/timetable';
import {
  blobText,
  expectQuoted,
  parseCsv,
  probeHandler,
  probes,
  templateCells,
} from './csv-export-probe';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn() } }));
let downloaded: Blob[];
let textDownloads: string[];
vi.mock('@/lib/utils/download', () => ({
  downloadText: (text: string) => textDownloads.push(text),
  downloadDayLabel: () => '2026-12-07',
}));
beforeEach(() => {
  downloaded = [];
  textDownloads = [];
  URL.createObjectURL = vi.fn((blob: Blob) => {
    downloaded.push(blob);
    return 'blob:csv';
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const hooks = 'components/onboarding/steps/imports/hooks/';

describe('SEC-013 portal-wide CSV parser regressions', () => {
  it.each(probes)(
    'import errors: headers, values and reasons preserve %s',
    (_label, payload, safe) => {
      const csv = generateErrorsCsv(
        [payload],
        [{ [payload]: payload }],
        [{ row: 0, error: payload }]
      );
      expectQuoted(csv, safe);
      expect(parseCsv(csv, 2)).toEqual([
        [safe, 'Error Reason'],
        [safe, safe],
      ]);
    }
  );

  it.each(probes)('stores exported report bytes preserve %s', (_label, payload, safe) => {
    exportMovementReport([
      {
        id: 'transaction',
        tenant_id: 'tenant',
        item_id: 'item',
        type: 'stock_in',
        quantity: 2,
        created_at: '2026-12-01T12:00:00Z',
        reason: payload,
        reference: payload,
        store_item: { name: payload },
      },
    ]);
    expect(textDownloads).toHaveLength(1);
    expectQuoted(textDownloads[0], safe);
    const rows = parseCsv(textDownloads[0], 6);
    expect(rows[1].slice(1)).toEqual([safe, 'stock_in', '2', safe, safe]);
  });

  it.each(probes)('audit snapshot fields preserve %s', (_label, payload, safe) => {
    const csv = auditFactsToCsv(
      [
        {
          id: 'fact',
          tenant_id: 'tenant',
          school_id: null,
          user_id: null,
          action: payload,
          resource_type: payload,
          resource_id: payload,
          status: 'success',
          created_at: '2026-12-01T12:00:00Z',
        },
      ],
      {
        id: 'snapshot',
        scope_kind: 'SCHOOL',
        as_of: '2026-12-01',
        expires_at: '2026-12-02',
        cohort_count: 1,
      }
    );
    expect(
      csv.startsWith('# Snapshot snapshot as of 2026-12-01; 1 record(s); complete cohort\n')
    ).toBe(true);
    expectQuoted(csv, safe);
    const rows = parseCsv(csv.slice(csv.indexOf('\n') + 1), 9);
    expect(rows[1].slice(1, 4)).toEqual([safe, safe, safe]);
  });

  it.each(probes)(
    'timetable serializer boundary preserves malformed time %s',
    async (_label, payload, safe) => {
      // This probes serialization, not backend acceptance of malformed time input.
      exportTimetableToCSV([{ day_of_week: 1, start_time: payload, end_time: '09:00' }], 'Class');
      expect(downloaded).toHaveLength(1);
      const csv = await blobText(downloaded[0]);
      expectQuoted(csv, `${safe} - 09:00`);
      expect(parseCsv(csv, DAYS_OF_WEEK.length + 1)[1][0]).toBe(`${safe} - 09:00`);
    }
  );

  it.each(probes)(
    'student reference export preserves stored class and program %s',
    async (_label, payload, safe) => {
      const csv = await probeHandler(
        `${hooks}useStudentImportTemplates.ts`,
        'downloadReferenceData',
        {
          getStudentImportContext: async () => ({ profile: { tenant_id: 'tenant' } }),
          getClassesWithPrograms: async () => [{ name: payload, program: { name: payload } }],
        }
      );
      expectQuoted(csv, safe);
      expect(parseCsv(csv, 2)).toEqual([
        ['class_name', 'program'],
        [safe, safe],
      ]);
    }
  );

  it.each(probes)(
    'course reference export preserves stored program %s',
    async (_label, payload, safe) => {
      const csv = await probeHandler(`${hooks}useCourseTemplates.ts`, 'downloadPrograms', {
        getCourseImportContext: async () => ({ profile: { tenant_id: 'tenant' } }),
        getProgramsForImport: async () => [{ name: payload }],
      });
      expectQuoted(csv, safe);
      expect(parseCsv(csv, 1)).toEqual([['program_name'], [safe]]);
    }
  );

  it.each(probes)(
    'audit log handler preserves %s and JSON metadata',
    async (_label, payload, safe) => {
      const metadata = { note: payload, second: 'quoted "value"' };
      const csv = await probeHandler('components/settings/AuditLogViewer.tsx', 'exportLogs', {
        filteredLogs: [
          {
            created_at: '2026-12-01T12:00:00Z',
            user_id: payload,
            action: payload,
            entity_type: payload,
            entity_id: payload,
            metadata,
          },
        ],
      });
      expectQuoted(csv, safe);
      const rows = parseCsv(csv, 6);
      expect(rows[1].slice(1)).toEqual([safe, safe, safe, safe, JSON.stringify(metadata)]);
    }
  );

  describe.each([
    ['pages/platform/CustomReportBuilder.tsx', 'exportPreview', 'previewData'],
    ['pages/platform/DatabaseBrowser.tsx', 'handleExportCsv', 'tableData'],
  ])('%s handler', (file, handler, input) => {
    it('downloads typed negative numbers without treating them as numeric strings', async () => {
      const date = new Date('2026-12-01T12:00:00Z');
      const rows = [
        { amount: -3, entered: '-3', date, empty: '', absent: null, missing: undefined },
      ];
      const columns = Object.keys(rows[0]);
      const csv = await probeHandler(file, handler, {
        [input]: input === 'tableData' ? { rows } : rows,
        columns,
        selectedTable: 'tenants',
      });
      expect(csv).toBe(`amount,entered,date,empty,absent,missing\n-3,'-3,${String(date)},,,`);
      expect(parseCsv(csv, columns.length)).toEqual([
        columns,
        ['-3', "'-3", String(date), '', '', ''],
      ]);
    });
    it.each(probes)('encodes dynamic headers and values: %s', async (_label, payload, safe) => {
      const rows = [{ [payload]: payload, ordinary: 'unchanged' }];
      const csv = await probeHandler(file, handler, {
        [input]: input === 'tableData' ? { rows } : rows,
        columns: [payload, 'ordinary'],
        selectedTable: 'tenants',
      });
      expectQuoted(csv, safe);
      expect(parseCsv(csv, 2)).toEqual([
        [safe, 'ordinary'],
        [safe, 'unchanged'],
      ]);
    });
  });

  it.each(probes)(
    'shared import template encodes prop headers: %s',
    async (_label, payload, safe) => {
      const csv = await probeHandler('components/shared/ImportDialog.tsx', 'downloadTemplate', {
        templateFields: [payload, 'ordinary'],
      });
      expectQuoted(csv, safe);
      expect(parseCsv(csv, 2, 1)).toEqual([[safe, 'ordinary']]);
    }
  );

  it('course-unit template retains the comma-bearing fixed description as one of six fields', async () => {
    const csv = await probeHandler(
      'components/onboarding/steps/imports/CourseUnitsImport.tsx',
      'downloadTemplate'
    );
    expect(parseCsv(csv, 6, 5)[4][5]).toBe('Work, energy, and power concepts');
  });

  it.each([
    ['components/csv/CSVImportWizard.tsx', 'students', 12, 2],
    ['components/csv/CSVImportWizard.tsx', 'staff', 6, 3],
    ['components/csv/CSVImportWizard.tsx', 'courses', 6, -1],
    ['components/csv/CSVImportWizard.tsx', 'fees', 6, -1],
  ] as const)(
    '%s fixed %s template uses literal cells',
    async (file, entityType, columns, phone) => {
      const csv = await probeHandler(file, 'downloadTemplate', { entityType });
      const rows = parseCsv(
        csv,
        columns,
        entityType === 'courses' || entityType === 'fees' ? 3 : 2
      );
      if (phone >= 0) expect(rows[1][phone].startsWith("'+")).toBe(true);
    }
  );

  it.each(['students', 'staff'])(
    'bulk %s fixed template encodes phone cells',
    async (entityType) => {
      const csv = await probeHandler(
        'components/import/bulk-import/useImportWizard/helpers.ts',
        'downloadImportTemplate',
        {
          __args: [entityType, () => {}],
        }
      );
      const rows = parseCsv(csv, 8);
      expect(rows[1][entityType === 'students' ? 5 : 3].startsWith("'+")).toBe(true);
    }
  );

  it.each([
    ['generateStudentTemplate', 12, 3, 2],
    ['generateStaffTemplate', 10, 3, 2],
    ['generateCourseTemplate', 6, 4, -1],
    ['generateClassesTemplate', 4, 4, -1],
    ['generateCourseUnitsTemplate', 6, 5, -1],
  ] as const)(
    'onboarding %s fixed template preserves dimensions and literal cells',
    async (handler, columns, records, phone) => {
      const csv = await probeHandler('components/onboarding/steps/DataImportStep.tsx', handler);
      const rows = parseCsv(csv, columns, records);
      if (phone >= 0) expect(rows[1][phone].startsWith("'+")).toBe(true);
      if (handler === 'generateCourseUnitsTemplate')
        expect(rows[4][5]).toBe('Work, energy, and power concepts');
    }
  );

  it.each([
    ['useClassesImport.ts', 5, 4],
    ['useStudentImportTemplates.ts', 13, 3],
    ['useCourseTemplates.ts', 5, 4],
  ] as const)('%s fixed CSV template retains dimensions', async (file, columns, records) => {
    const csv = await probeHandler(`${hooks}${file}`, 'downloadTemplate');
    const rows = parseCsv(csv, columns, records);
    if (file === 'useStudentImportTemplates.ts') {
      const fixtures = templateCells(`${hooks}${file}`);
      expect(rows[1][2]).toBe(`'${fixtures[1][2]}`);
      expect(rows[1][9]).toBe(`'${fixtures[1][9]}`);
    }
  });
});
