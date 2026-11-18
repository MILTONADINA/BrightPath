import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { PATH_METADATA } from '@nestjs/common/constants';
import { StaffModule } from './staff.module';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import { planFeaturesToEntitlements } from '../entitlements/entitlements-failclosed.helper';
import {
  HR_FAMILY_STATUS,
  PAYROLL_FAMILY_STATUS,
  payrollFamilyEnabled,
} from '../common/graph-employment-relationships-policy-helper';

/**
 * US-17.1 (BP-BLUEPRINT-0216-AC-001), Test Coverage Map case (6), from the
 * staff/subscription journey: creating a staff employment under a subscription
 * whose plan mentions payroll does not enable the payroll family, touches no
 * payroll table and grants nothing. Payroll routes and portal files belong to
 * feature 29 and stay off unless that family's own gate is on. Both families
 * stay UNAPPROVED.
 *
 * Independent test (BP-BLUEPRINT-0216-AC-001): an HR staff record or
 * subscription cannot enable payroll.
 */

const PAYROLL = /payroll|payslip|pay[-_ ]?slip|payee/i;
/**
 * Client surfaces may name the `employment_payee` LINKAGE KIND (feature-17
 * vocabulary; the backend refuses it while payroll is absent), so the client
 * scan looks for payroll/payslip surfaces only.
 */
const PAYROLL_SURFACE = /payroll|pay[-_ ]?slip/i;
const BACKEND_ROOT = resolve(__dirname, '../..');
const REPO_ROOT = resolve(BACKEND_ROOT, '..');

type Ctor = new (...args: never[]) => unknown;

function moduleControllers(root: Ctor): Ctor[] {
  const seen = new Set<unknown>();
  const out: Ctor[] = [];
  const queue: unknown[] = [root];
  while (queue.length > 0) {
    let entry = queue.shift();
    if (entry && typeof entry === 'object' && 'forwardRef' in entry) {
      entry = (entry as { forwardRef: () => unknown }).forwardRef();
    }
    const mod = (typeof entry === 'function' ? entry : (entry as { module?: unknown } | null)?.module) as
      | Ctor
      | undefined;
    if (!mod || seen.has(mod)) continue;
    seen.add(mod);
    out.push(...((Reflect.getMetadata('controllers', mod) as Ctor[] | undefined) ?? []));
    if (entry && typeof entry === 'object') {
      out.push(...(((entry as { controllers?: Ctor[] }).controllers) ?? []));
      queue.push(...(((entry as { imports?: unknown[] }).imports) ?? []));
    }
    queue.push(...((Reflect.getMetadata('imports', mod) as unknown[] | undefined) ?? []));
  }
  return out;
}

function routes(controller: Ctor): string[] {
  const raw = Reflect.getMetadata(PATH_METADATA, controller) as string | string[] | undefined;
  const bases = raw === undefined ? [''] : Array.isArray(raw) ? raw : [raw];
  const proto = controller.prototype as Record<string, unknown>;
  const out: string[] = [];
  for (const name of Object.getOwnPropertyNames(proto)) {
    if (name === 'constructor' || typeof proto[name] !== 'function') continue;
    const p = Reflect.getMetadata(PATH_METADATA, proto[name] as object) as string | string[] | undefined;
    if (p === undefined) continue;
    for (const path of Array.isArray(p) ? p : [p]) for (const base of bases) out.push(`${base}/${path}`);
  }
  return out;
}

function files(dir: string, accept: (f: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...files(full, accept));
    else if (accept(full)) out.push(full);
  }
  return out;
}

function modelBlock(schema: string, model: string): string {
  const start = schema.search(new RegExp(`^model\\s+${model}\\s*\\{`, 'm'));
  expect(start).toBeGreaterThanOrEqual(0);
  const end = schema.indexOf('\n}', start);
  return schema.slice(start, end);
}

/** A transaction client that fails the test on ANY payroll-family table access. */
function payrollTrippingTx() {
  const tables: Record<string, unknown> = {
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1', organization_id: 'leaf-1' }) },
    hr_employments: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => Promise.resolve({ id: 'emp-1', ...data })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    hr_employment_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => Promise.resolve({ id: 'ver-1', ...data })),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const touched: string[] = [];
  const tx = new Proxy(tables, {
    get(target, prop) {
      if (typeof prop === 'string') touched.push(prop);
      if (typeof prop === 'string' && PAYROLL.test(prop)) {
        throw new Error(`payroll-family table reached through a staff record: ${prop}`);
      }
      return target[prop as string];
    },
  });
  return { tx, touched, tables };
}

describe('US-17.1 an HR staff record or subscription cannot enable payroll', () => {
  it('HR staff and employment controllers expose no payroll route', () => {
    const controllers = moduleControllers(StaffModule as Ctor);
    expect(controllers.map((c) => c.name)).toEqual(
      expect.arrayContaining(['StaffController', 'EmploymentRelationshipsController', 'EmploymentRelationshipsBoundaryController']),
    );
    const hr = controllers.filter((c) => c.name.startsWith('Staff') || c.name.startsWith('Employment'));
    const offending = hr.flatMap((c) => routes(c).filter((p) => PAYROLL.test(p)).map((p) => `${c.name} ${p}`));
    expect(offending).toEqual([]);
  });

  it('creating an employment for a staff record under a payroll-mentioning plan touches no payroll table and grants nothing', async () => {
    const { tx, touched, tables } = payrollTrippingTx();
    const prisma = { $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)) };
    const service = new EmploymentRelationshipsTermsService(prisma as never);
    const result = await service.create(
      'tenant-1',
      { tenantWide: false, organizationIds: ['leaf-1'] },
      {
        intent_id: '00000000-0000-4000-8000-000000000001',
        staff_id: 'staff-1',
        organization_id: 'leaf-1',
        effective_from: '2027-01-01',
        proof_class: 'paper_held_by_school',
        proof_issuer: 'School office',
        proof_date: '2026-12-01',
      },
      'actor-1',
    );
    expect(result).toMatchObject({ access_granted: false });
    expect(touched.filter((t) => PAYROLL.test(t))).toEqual([]);
    expect(Object.keys(tables).filter((t) => PAYROLL.test(t))).toEqual([]);
    expect(touched).not.toContain('user_roles');

    const entitlements = planFeaturesToEntitlements({ payroll: true, payslips: 50, payee_exports: 'yes' });
    const hrRecordAndPlan = {
      hrStaffRecordExists: true,
      subscriptionMentionsPayroll: entitlements.some((e) => PAYROLL.test(e.feature_key) && e.is_enabled),
      payrollProfileRowApproved: false,
    };
    expect(hrRecordAndPlan.subscriptionMentionsPayroll).toBe(true);
    expect(payrollFamilyEnabled(hrRecordAndPlan)).toBe(false);
    expect(payrollFamilyEnabled({ ...hrRecordAndPlan, payrollProfileRowApproved: true })).toBe(false);
  });

  it('a plan entitlement named payroll reaches no backend gate and does not open the portal or native payroll surface', () => {
    const gate = /(@RequireEntitlement|@FeatureFlag|\.isEnabled|hasFeature|requireFeature)\(\s*['"`][^'"`]*(payroll|payslip|payee)/i;
    const backend = files(join(BACKEND_ROOT, 'src'), (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'));
    expect(backend.filter((f) => gate.test(readFileSync(f, 'utf8')))).toEqual([]);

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
    const NON_SURFACE_MENTIONS: Record<string, number> = {
      'pages/principal/accessCapabilities.ts': 1,
      'pages/principal/ExitChecklist.tsx': 8,
      'pages/employment/ExitChecklistPage.tsx': 2,
      'pages/employment/components/exit/ExitItemRow.tsx': 2,
      'pages/employment/employmentApi.ts': 1,
      'pages/employment/components/workspace/DecisionCommitPanel.tsx': 1,
      'pages/hr/work-leave/leave/LeaveRequestForm.tsx': 1,
    };
    const REGISTRATION = 'routes/shared.routes.tsx';
    const portal = files(PORTAL, (f) =>
      /\.(ts|tsx)$/.test(f) &&
      !/\.(test|spec)\.(ts|tsx)$/.test(f) &&
      !f.includes(`${join('src', 'tests')}`) &&
      !f.endsWith(join('integrations', 'supabase', 'types.ts')) &&
      !f.endsWith(join('types', 'database.types.ts')),
    );
    expect(portal.length).toBeGreaterThan(100);
    const PAYROLL_CODE = /pages\/staff\/payroll|['"`]\/(api\/)?(v\d+\/)?payroll/i;
    const leaks: string[] = [];
    for (const file of portal) {
      if (file.startsWith(PAYROLL_DIR)) continue;
      const rel = file.slice(PORTAL.length + 1);
      const lines = readFileSync(file, 'utf8').split('\n');
      const hits = lines.filter((line) => PAYROLL_SURFACE.test(line));
      if (hits.length === 0) continue;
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
    const dataHooks = ['payrollHooks.ts', 'payrollReconcileHooks.ts'].flatMap((f) =>
      [...readFileSync(join(PAYROLL_DIR, f), 'utf8').matchAll(/^export function (use\w+)/gm)].map((m) => m[1]),
    );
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

  it('no payroll, payee or payslip table is reachable from the staff or employment models', () => {
    const schema = readFileSync(join(BACKEND_ROOT, 'prisma/schema.prisma'), 'utf8');
    const models = [...schema.matchAll(/^model\s+(\w+)/gm)].map((m) => m[1]);
    const payrollModels = models.filter((m) => PAYROLL.test(m));
    expect(payrollModels.length).toBeGreaterThan(0);
    expect(payrollModels.filter((m) => !/^payroll_/i.test(m))).toEqual([]);
    for (const model of ['staff', 'hr_employments', 'hr_employment_versions']) {
      if (!models.includes(model)) continue;
      expect(modelBlock(schema, model)).not.toMatch(PAYROLL);
    }
    expect(models).toContain('staff');
  });

  it('both families remain UNAPPROVED', () => {
    expect(HR_FAMILY_STATUS).toBe('UNAPPROVED');
    expect(PAYROLL_FAMILY_STATUS).toBe('UNAPPROVED');
  });
});
