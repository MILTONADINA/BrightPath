import { readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { ConfigModule } from '@nestjs/config';
import { PATH_METADATA } from '@nestjs/common/constants';
import { QUEUE_NAMES } from '../queues/queue.constants';
import {
  HR_FAMILY_STATUS,
  PAYROLL_FAMILY_STATUS,
  payrollFamilyEnabled,
} from '../common/graph-employment-relationships-policy-helper';

/**
 * FR-012 (BP-BLUEPRINT-0216-001 / BP-BLUEPRINT-0216-AC-001), Test Coverage Map
 * case (6), platform-wide: HR and payroll remain separate required shipping
 * families. Feature 29 may ship its own payroll routes and payroll_* models.
 * An HR staff record or a subscription must not enable that family
 * (payrollFamilyEnabled stays false). Payroll routes belong to Payroll*
 * controllers, plus the feature-43 time-input ingress. Staff and employment
 * models carry no payroll relation. No plan-feature gate keys a surface on
 * payroll. Both families stay UNAPPROVED in the reconciliation (PRODUCT_SPEC).
 */

// AppModule validates production configuration on import; this suite only
// reads decorator metadata, so stub ConfigModule.forRoot first (same pattern
// as app.module.spec.ts) instead of inventing credentials.
const configForRoot = jest
  .spyOn(ConfigModule, 'forRoot')
  .mockReturnValue(Promise.resolve({ module: ConfigModule }));
const { AppModule } = jest.requireActual<typeof import('../app.module')>('../app.module');
afterAll(() => configForRoot.mockRestore());

const PAYROLL = /payroll|payslip|pay[-_ ]?slip|payee/i;
/** Feature 43 FR-015: one ingress that admits an approved time input. It does not enable the payroll family. */
const TIME_INPUT_INGRESS = /^\/\/?payroll\/time-inputs$/;
const BACKEND_ROOT = resolve(__dirname, '../..');
const REPO_ROOT = resolve(BACKEND_ROOT, '..');

type Ctor = new (...args: never[]) => unknown;

/** Resolve a Nest import entry (class, dynamic module, forwardRef) to its parts. */
function moduleParts(entry: unknown): { module?: Ctor; imports: unknown[]; controllers: Ctor[] } {
  if (!entry || entry instanceof Promise) return { imports: [], controllers: [] };
  if (typeof entry === 'function') {
    const mod = entry as Ctor;
    return {
      module: mod,
      imports: (Reflect.getMetadata('imports', mod) as unknown[] | undefined) ?? [],
      controllers: (Reflect.getMetadata('controllers', mod) as Ctor[] | undefined) ?? [],
    };
  }
  const obj = entry as { forwardRef?: () => unknown; module?: Ctor; imports?: unknown[]; controllers?: Ctor[] };
  if (typeof obj.forwardRef === 'function') return moduleParts(obj.forwardRef());
  if (obj.module) {
    const base = moduleParts(obj.module);
    return {
      module: obj.module,
      imports: [...base.imports, ...(obj.imports ?? [])],
      controllers: [...base.controllers, ...(obj.controllers ?? [])],
    };
  }
  return { imports: [], controllers: [] };
}

function reachableControllers(root: Ctor): Set<Ctor> {
  const seen = new Set<unknown>();
  const controllers = new Set<Ctor>();
  const queue: unknown[] = [root];
  while (queue.length > 0) {
    const parts = moduleParts(queue.shift());
    const key = parts.module ?? null;
    if (key && seen.has(key)) {
      // A dynamic-module entry may add controllers to an already-seen class.
      parts.controllers.forEach((c) => controllers.add(c));
      continue;
    }
    if (key) seen.add(key);
    parts.controllers.forEach((c) => controllers.add(c));
    queue.push(...parts.imports);
  }
  return controllers;
}

function asPaths(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value.map(String) : [String(value)];
}

function routes(controller: Ctor): string[] {
  const bases = asPaths(Reflect.getMetadata(PATH_METADATA, controller));
  const out: string[] = [];
  let proto: object | null = controller.prototype as object;
  while (proto && proto !== Object.prototype) {
    for (const name of Object.getOwnPropertyNames(proto)) {
      if (name === 'constructor') continue;
      const descriptor = Object.getOwnPropertyDescriptor(proto, name);
      const handler = descriptor?.value as object | undefined;
      if (typeof handler !== 'function') continue;
      for (const path of asPaths(Reflect.getMetadata(PATH_METADATA, handler))) {
        for (const base of bases.length ? bases : ['']) out.push(`${base}/${path}`);
      }
    }
    proto = Object.getPrototypeOf(proto) as object | null;
  }
  return out;
}

function sourceFiles(dir: string, accept: (file: string) => boolean): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full, accept));
    else if (accept(full)) out.push(full);
  }
  return out;
}

const isBackendSource = (f: string) => f.endsWith('.ts') && !f.endsWith('.spec.ts') && !f.endsWith('.d.ts');

describe('FR-012 BP-BLUEPRINT-0216-001 HR and payroll remain separate families', () => {
  it('payroll routes are the payroll family, not an HR or subscription surface', () => {
    const controllers = reachableControllers(AppModule as Ctor);
    const staffControllers = [...controllers].filter((c) => c.name.startsWith('Staff') || c.name.startsWith('Employment'));
    expect(controllers.size).toBeGreaterThan(20);
    expect(staffControllers.length).toBeGreaterThan(0);
    const leaked: string[] = [];
    const payrollFamily: string[] = [];
    for (const controller of controllers) {
      for (const path of routes(controller)) {
        if (!PAYROLL.test(path) && !PAYROLL.test(controller.name)) continue;
        if (controller.name.startsWith('Payroll')) {
          payrollFamily.push(`${controller.name} ${path}`);
          continue;
        }
        if (controller.name === 'WorkLeaveTimesheetController' && TIME_INPUT_INGRESS.test(path)) {
          continue;
        }
        leaked.push(`${controller.name} ${path}`);
      }
    }
    expect(leaked).toEqual([]);
    expect(payrollFamily.length).toBeGreaterThan(0);
    expect(payrollFamilyEnabled({
      hrStaffRecordExists: true,
      subscriptionMentionsPayroll: true,
      payrollProfileRowApproved: true,
    })).toBe(false);
  });

  it('no payroll queue, processor, scheduled handler or cron exists', () => {
    for (const name of Object.values(QUEUE_NAMES)) expect(name).not.toMatch(PAYROLL);

    const processors = readdirSync(join(BACKEND_ROOT, 'src/queues/processors'));
    expect(processors.filter((f) => PAYROLL.test(f))).toEqual([]);

    const vercel = JSON.parse(readFileSync(join(BACKEND_ROOT, 'vercel.json'), 'utf8')) as {
      crons?: Array<{ path: string }>;
    };
    for (const cron of vercel.crons ?? []) expect(cron.path).not.toMatch(PAYROLL);

    const scheduled = sourceFiles(join(BACKEND_ROOT, 'src'), isBackendSource).filter((f) =>
      /@(Cron|Interval|Timeout|Processor)\(/.test(readFileSync(f, 'utf8')),
    );
    for (const file of scheduled) expect(readFileSync(file, 'utf8')).not.toMatch(PAYROLL);
  });

  it('payroll models are a separate family and are not relations of staff or employment', () => {
    const schema = readFileSync(join(BACKEND_ROOT, 'prisma/schema.prisma'), 'utf8');
    const names = [...schema.matchAll(/^(?:model|enum|view)\s+(\w+)/gm)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(50);
    const payrollNames = names.filter((n) => PAYROLL.test(n));
    expect(payrollNames.length).toBeGreaterThan(0);
    expect(payrollNames.filter((n) => !/^payroll_/i.test(n))).toEqual([]);
    for (const model of ['staff', 'hr_employments', 'hr_employment_versions']) {
      const start = schema.search(new RegExp(`^model\\s+${model}\\s*\\{`, 'm'));
      if (start < 0) continue;
      const end = schema.indexOf('\n}', start);
      expect(schema.slice(start, end)).not.toMatch(PAYROLL);
    }
  });

  it('no subscription, entitlement or feature-flag gate keys a surface on a payroll feature', () => {
    const gate = /(@RequireEntitlement|@FeatureFlag|\.isEnabled|hasFeature|requireFeature)\(\s*['"`][^'"`]*(payroll|payslip|payee)/i;
    const offending = sourceFiles(join(BACKEND_ROOT, 'src'), isBackendSource).filter((f) =>
      gate.test(readFileSync(f, 'utf8')),
    );
    expect(offending).toEqual([]);

    for (const input of [
      { hrStaffRecordExists: true, subscriptionMentionsPayroll: true, payrollProfileRowApproved: false },
      { hrStaffRecordExists: true, subscriptionMentionsPayroll: true, payrollProfileRowApproved: true },
      { hrStaffRecordExists: false, subscriptionMentionsPayroll: true, payrollProfileRowApproved: true },
    ]) {
      expect(payrollFamilyEnabled(input)).toBe(false);
    }
  });

  it('both families are UNAPPROVED and stay nonterminal candidates in the full-scope reconciliation', () => {
    expect(HR_FAMILY_STATUS).toBe('UNAPPROVED');
    expect(PAYROLL_FAMILY_STATUS).toBe('UNAPPROVED');
    const spec = readFileSync(join(REPO_ROOT, 'docs/product/PRODUCT_SPEC.md'), 'utf8');
    expect(spec).toMatch(/\|\s*`BP-HR-001`\s*\|/);
    expect(spec).toMatch(/\|\s*`BP-PAYROLL-001`\s*\|/);
  });
});
