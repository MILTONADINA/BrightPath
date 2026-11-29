// Moved from backend/src/staff/us-17-1-payroll-separation.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/staff");
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';
const PAYROLL_SURFACE = /payroll|pay[-_ ]?slip/i;
const BACKEND_ROOT = resolve(__dirname, '../..');
const REPO_ROOT = resolve(BACKEND_ROOT, '..');
function files(dir, accept) {
    // INV-VERIFY-010: every assertion below reads a tree by absolute path. An
    // absent tree used to answer [] here, so each assertion over it passed
    // vacuously and this contract test certified a surface it never read.
    if (!existsSync(dir))
        throw new Error(`INV-VERIFY-010: required evidence tree is missing: ${dir}`);
    const out = [];
    const entries = readdirSync(dir);
    // INV-VERIFY-002: a present but empty tree answered [] and every payroll
    // absence assertion below passed over it. An empty scan is a failure.
    if (entries.length === 0) throw new Error(`scanned only 0 entries in ${dir}`);
    for (const name of entries) {
        if (name === 'node_modules' || name.startsWith('.'))
            continue;
        const full = join(dir, name);
        if (statSync(full).isDirectory())
            out.push(...files(full, accept));
        else if (accept(full))
            out.push(full);
    }
    return out;
}
it('a plan entitlement named payroll does not open the portal or native payroll surface', () => {
const gateFile = join(REPO_ROOT, 'apps/portal/src/pages/staff/payroll/payrollGate.ts');
const gateSource = readFileSync(gateFile, 'utf8');
expect(gateSource).not.toMatch(/subscription|hrStaff|entitlement/i);
expect(gateSource).toMatch(/export function isPayrollPortalEnabled[\s\S]*return flagOn\(PAYROLL_PORTAL_FLAG/);
expect(gateSource).toMatch(/return value === 'true' \|\| value === true/);
const flutter = files(join(REPO_ROOT, 'apps/flutter/lib'), (f) => f.endsWith('.dart') && !f.endsWith('.g.dart'));
expect(flutter.filter((f) => PAYROLL_SURFACE.test(readFileSync(f, 'utf8')))).toEqual([]);
});
it('GBFIX-F7-portal-scan: outside pages/staff/payroll/** the portal carries no payroll surface', () => {
    const PORTAL = join(REPO_ROOT, 'apps/portal/src');
    const PAYROLL_DIR = join(PORTAL, 'pages', 'staff', 'payroll') + '/';
    // GBFIX-F7: payroll surfaces live only under pages/staff/payroll/** (feature 29).
    // Outside it, the closed list below may name payroll only as feature-17 exit
    // vocabulary (payslip access / payroll recovery kept after exit), the
    // feature-43 leave-evidence notice, or the single route registration. Each
    // entry pins its exact mention count, and none may import a payroll module
    // or call a payroll API path, so any new portal payroll surface fails here.
    const NON_SURFACE_MENTIONS = {
        'pages/principal/accessCapabilities.ts': 1,
        'pages/principal/ExitChecklist.tsx': 5,
        // b212801f93 moved the PAYROLL_RECOVERY label (3 mentions) out of ExitChecklist.tsx.
        'pages/principal/exit-checklist-labels.ts': 3,
        'pages/employment/ExitChecklistPage.tsx': 2,
        // b212801f93 moved the payslip_access label (2 mentions) out of ExitItemRow.tsx.
        'pages/employment/components/exit/exit-item-labels.ts': 2,
        'pages/employment/employmentApi.ts': 1,
        'pages/employment/components/workspace/DecisionCommitPanel.tsx': 1,
        'pages/hr/work-leave/leave/LeaveRequestForm.tsx': 1,
    };
    const REGISTRATION = 'routes/shared.routes.tsx';
    const portal = files(PORTAL, (f) => /\.(ts|tsx)$/.test(f) &&
        !/\.(test|spec)\.(ts|tsx)$/.test(f) &&
        !f.includes(`${join('src', 'tests')}`) &&
        !f.endsWith(join('integrations', 'supabase', 'types.ts')) &&
        !f.endsWith(join('types', 'database.types.ts')));
    expect(portal.length).toBeGreaterThan(100);
    const PAYROLL_CODE = /pages\/staff\/payroll|['"`]\/(api\/)?(v\d+\/)?payroll/i;
    const leaks = [];
    for (const file of portal) {
        if (file.startsWith(PAYROLL_DIR))
            continue;
        const rel = file.slice(PORTAL.length + 1);
        const lines = readFileSync(file, 'utf8').split('\n');
        const hits = lines.filter((line) => PAYROLL_SURFACE.test(line));
        if (hits.length === 0)
            continue;
        if (rel === REGISTRATION) {
            expect(hits.map((l) => l.trim())).toEqual([
                'import { payrollRoutes } from "@/pages/staff/payroll/payroll.routes";',
                '...payrollRoutes, // feature 29: always registered, gated off inside each page',
            ]);
            continue;
        }
        const pinned = NON_SURFACE_MENTIONS[rel];
        const mentions = hits.reduce((n, line) => n + (line.match(new RegExp(PAYROLL_SURFACE.source, 'gi'))?.length ?? 0), 0);
        if (pinned === undefined || mentions !== pinned || hits.some((l) => PAYROLL_CODE.test(l))) {
            leaks.push(`${rel}: ${mentions}`);
        }
    }
    expect(leaks).toEqual([]);
});
it('GBFIX-F7-payroll-gate: every routed payroll page renders its content through PayrollGate', () => {
    const PORTAL = join(REPO_ROOT, 'apps/portal/src');
    const PAYROLL_DIR = join(PORTAL, 'pages', 'staff', 'payroll') + '/';
    // GBFIX-F7: every routed payroll page renders its content through <PayrollGate>,
    // and the exported page itself calls no payroll data hook (no API call while off).
    const routesSource = readFileSync(join(PAYROLL_DIR, 'payroll.routes.tsx'), 'utf8');
    const pages = [...routesSource.matchAll(/import\('\.\/(\w+Page)'\)/g)].map((m) => m[1]);
    expect(pages.sort()).toEqual(['MyPayslipsPage', 'PayrollRunWorkspacePage', 'PayrollRunsPage']);
    const dataHooks = ['payrollHooks.ts', 'payrollReconcileHooks.ts'].flatMap((f) => [...readFileSync(join(PAYROLL_DIR, f), 'utf8').matchAll(/^export function (use\w+)/gm)].map((m) => m[1]));
    expect(dataHooks).toEqual(expect.arrayContaining(['usePayrollRuns', 'usePayrollRun', 'useOwnPayslip']));
    for (const page of pages) {
        const source = readFileSync(join(PAYROLL_DIR, `${page}.tsx`), 'utf8');
        const start = source.indexOf(`export function ${page}(`);
        expect(start).toBeGreaterThan(-1);
        const body = source.slice(start, source.indexOf('\n}\n', start));
        expect(body).toMatch(/<PayrollGate>[\s\S]+<\/PayrollGate>/);
        expect(source).toMatch(/import \{ PayrollGate \} from '\.\/components\/PayrollGate';/);
        expect(dataHooks.filter((hook) => body.includes(`${hook}(`))).toEqual([]);
    }
});
