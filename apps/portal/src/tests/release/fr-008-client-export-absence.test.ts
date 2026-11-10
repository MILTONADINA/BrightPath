import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * FR-008 / OWNER-EXPORT-001 Option A: FIRST_SCHOOL_PORTAL_V1 offers no
 * client-generated export (CSV, XLSX, JSON, PDF or print) of loaded rows. Every
 * such control must reference CLIENT_ROW_EXPORT_ADMITTED so it is absent while
 * the capability is false.
 *
 * The scan is a ratchet. KNOWN_UNGATED lists the export-control files not yet
 * gated; it may only shrink. A new ungated file fails the suite, and a file that
 * is gated must be removed from the list (stale entries also fail).
 */

// Portal tests run from apps/portal (pnpm --filter @brightpath/portal test).
const SRC_ROOT = join(process.cwd(), 'src');
const GATE = 'CLIENT_ROW_EXPORT_ADMITTED';
const SKIPPED_TOP_DIRS = new Set(['tests', 'lib', 'hooks', 'integrations', 'types']);

const EXPORT_CONTROL = new RegExp(
  [
    String.raw`\bdownloadBlob\(`,
    String.raw`\bdownloadText\(`,
    String.raw`\bcreateObjectURL\(`,
    String.raw`\bjsPDF\(`,
    String.raw`\bwriteBuffer\(`,
    String.raw`\bwindow\.print\(`,
    String.raw`\bexportTo(CSV|JSON|Excel)\(`,
    String.raw`\bhandleExport\w*`,
    String.raw`\bhandleDownload\w*Pdf\b`,
    String.raw`\bexport(Students|Staff|Grades|Payments|Invoices|FeeProfiles|Logs|MyData|TenantData|Preview|All|Funnel|Engagement|Payment)\w*\(`,
  ].join('|'),
);

/** Non-row downloads: blank templates, an upload's own error report, or readiness checks. No system rows leave the portal. */
const NON_ROW_TEMPLATE_FILES = new Set([
  // blank import template
  'components/shared/ImportDialog.tsx',
  // blank import template
  'components/csv/CSVImportWizard.tsx',
  // blank import template
  'components/import/bulk-import/useImportWizard/helpers.ts',
  // blank import templates
  'components/onboarding/steps/DataImportStep.tsx',
  // blank import template
  'components/onboarding/steps/imports/CourseUnitsImport.tsx',
  // blank import template
  'components/onboarding/steps/imports/hooks/useClassesImport.ts',
  // blank grade import template
  'components/grades/GradeImportDialog.tsx',
  // blank template and the caller's own import error report
  'components/import/useImportWizard.ts',
  // import error report of the caller's own upload
  'components/import/bulk-import/useImportWizard/useImportWizard.ts',
  // blank staff import template with sample rows
  'pages/staff/StaffManagement.tsx',
  // operator readiness report (check results only, no learner or finance rows)
  'components/admin/ProductionReadinessPanel.tsx',
  // operator readiness report (check results only, no learner or finance rows)
  'components/admin/DeploymentReadinessPanel.tsx',
]);

/** Export controls that the V1 gate does not yet cover. May only shrink. */
const KNOWN_UNGATED = new Set<string>([
  'components/admin/ImportDetailsDialog.tsx',
  'components/onboarding/steps/imports/hooks/useCourseTemplates.ts',
  'components/onboarding/steps/imports/hooks/useStudentImportTemplates.ts',
  'components/shared/ExportDataDialog.tsx',
  'pages/InvoiceDetail.tsx',
  'pages/analytics/ReportCardGenerator.tsx',
  'pages/owner/NetworkAnalytics.tsx',
  'pages/parent/useReportCardGenerator.ts',
  'pages/platform/BackupRestoreConsole.tsx',
  'pages/platform/CustomReportBuilder.tsx',
  'pages/platform/DatabaseBrowser.tsx',
  'pages/platform/PlatformAuditLogs.tsx',
  'pages/platform/SecurityAuditLog.tsx',
  'pages/support/bursar/Dashboard.tsx',
  'pages/support/stores/storesReports.ts',
]);

export interface SourceFile {
  path: string;
  source: string;
}

/** Returns the relative paths of export-control files that do not reference the gate. */
export function findUngatedExportControls(files: readonly SourceFile[]): string[] {
  return files
    .filter((f) => !f.source.includes(GATE))
    .filter((f) => EXPORT_CONTROL.test(f.source))
    .filter((f) => !NON_ROW_TEMPLATE_FILES.has(f.path))
    .map((f) => f.path)
    .sort();
}

function walk(dir: string, out: SourceFile[]): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
      continue;
    }
    if (!/\.(tsx?|jsx?)$/.test(entry.name)) continue;
    if (/\.(test|spec)\.(tsx?|jsx?)$/.test(entry.name)) continue;
    const rel = relative(SRC_ROOT, full).split(sep).join('/');
    if (SKIPPED_TOP_DIRS.has(rel.split('/')[0])) continue;
    out.push({ path: rel, source: readFileSync(full, 'utf8') });
  }
}

function portalSources(): SourceFile[] {
  const files: SourceFile[] = [];
  walk(SRC_ROOT, files);
  return files;
}

describe('FR-008 portal exports are absent in FIRST_SCHOOL_PORTAL_V1', () => {
  it('the release gate is closed for client-side row exports', async () => {
    const { CLIENT_ROW_EXPORT_ADMITTED } = await import(
      '@/lib/release/clientRowExport'
    );
    expect(CLIENT_ROW_EXPORT_ADMITTED).toBe(false);
  });

  it('no export control outside the ratchet is un-gated', () => {
    const ungated = findUngatedExportControls(portalSources());
    const unexpected = ungated.filter((p) => !KNOWN_UNGATED.has(p));
    expect(unexpected).toEqual([]);
  });

  it('the ratchet has no stale entries (gated files leave KNOWN_UNGATED)', () => {
    const ungated = new Set(findUngatedExportControls(portalSources()));
    const stale = [...KNOWN_UNGATED].filter((p) => !ungated.has(p));
    expect(stale).toEqual([]);
  });

  it('catches a planted un-gated export control', () => {
    const planted: SourceFile = {
      path: 'components/Planted.tsx',
      source:
        "<Button onClick={() => { void handleExport('csv'); }}>Export</Button>",
    };
    expect(findUngatedExportControls([planted])).toEqual([
      'components/Planted.tsx',
    ]);
  });

  it('accepts a planted export control that references the gate', () => {
    const planted: SourceFile = {
      path: 'components/Planted.tsx',
      source:
        "{CLIENT_ROW_EXPORT_ADMITTED && <Button onClick={() => { void handleExport('csv'); }}>Export</Button>}",
    };
    expect(findUngatedExportControls([planted])).toEqual([]);
  });
});
