/**
 * Auto-generates lightweight Vitest render tests for all untested portal pages.
 * Run: node generate-page-tests.js
 */
const fs = require('fs');
const path = require('path');

const PAGES_DIR = path.join(__dirname, 'src/components');
const TESTS_DIR = path.join(__dirname, 'src/tests/components');

// Existing test files (already tested)
const existingTests = new Set();
function scanExistingTests(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      scanExistingTests(path.join(dir, entry.name));
    } else if (entry.name.endsWith('.test.tsx')) {
      // Extract the page name from test file name
      const baseName = entry.name.replace('.test.tsx', '');
      const relDir = path.relative(TESTS_DIR, dir);
      const key = relDir ? `${relDir}/${baseName}` : baseName;
      existingTests.add(key);
    }
  }
}
scanExistingTests(TESTS_DIR);

// Common hooks and their mock returns
const HOOK_MOCKS = {
  'useAuth': `() => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' })`,
  'useAISettings': `() => ({ settings: { enabled: true }, isLoading: false })`,
  'useAIMessageDraft': `() => ({ draft: '', generateDraft: vi.fn(), isLoading: false })`,
  'useAIHomeworkCreator': `() => ({ homework: null, generate: vi.fn(), isLoading: false })`,
  'useAITranslation': `() => ({ translate: vi.fn(), translation: '', isLoading: false })`,
  'useAuditLogs': `() => ({ logs: [], isLoading: false, error: null, refetch: vi.fn() })`,
  'useInitiateMpesaPayment': `() => ({ mutate: vi.fn(), isPending: false })`,
  'usePaymentStatus': `() => ({ data: null, isLoading: false })`,
  'useTeacherTimetable': `() => ({ data: [], isLoading: false })`,
  'useAssessments': `() => ({ data: [], isLoading: false })`,
  'useTeacherAssessmentStats': `() => ({ data: null, isLoading: false })`,
  'useClassPerformanceOverview': `() => ({ data: [], isLoading: false })`,
  'useTeacherAttendanceStats': `() => ({ data: null, isLoading: false })`,
  'useRecentTeacherActivity': `() => ({ data: [], isLoading: false })`,
  'useTeacherClasses': `() => ({ data: [], isLoading: false })`,
};

// Module path -> mock map
const MODULE_MOCKS = {
  '@/contexts/AuthContext': `{ useAuth: ${HOOK_MOCKS.useAuth} }`,
  '@/lib/production-logger': `{ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }`,
  '@/hooks/useToast': `{ useToast: () => ({ toast: vi.fn() }) }`,
  '@/hooks/useCapabilities': `{ useCapabilities: () => ({ getHomeRoute: () => '/dashboard', hasCapability: () => true, can: () => true }) }`,
  '@/hooks/useEntitlements': `{ useEntitlements: () => ({ isLoading: false, hasEntitlement: () => true, entitlements: [] }) }`,
};

function getExportName(content) {
  // Check for default export
  const defaultMatch = content.match(/export\s+default\s+function\s+(\w+)/);
  if (defaultMatch) return { name: defaultMatch[1], isDefault: true };
  const defaultConst = content.match(/export\s+default\s+(\w+)/);
  if (defaultConst) return { name: defaultConst[1], isDefault: true };
  return null;
}

function getNamedExports(content) {
  const exports = [];
  // export function Foo
  const funcExports = content.matchAll(/export\s+function\s+(\w+)/g);
  for (const m of funcExports) exports.push(m[1]);
  // export const Foo
  const constExports = content.matchAll(/export\s+const\s+(\w+)/g);
  for (const m of constExports) exports.push(m[1]);
  // Filter out non-component exports (lowercase, types, interfaces)
  return exports.filter(n => /^[A-Z]/.test(n));
}

function getComponentProps(content, componentName) {
  // Check if component destructures props
  const funcMatch = content.match(new RegExp(`export\\s+(?:default\\s+)?function\\s+${componentName}\\s*\\(\\s*\\{([^}]*)\\}`));
  if (funcMatch) {
    const params = funcMatch[1].split(',').map(p => p.trim().split(/[=:]/)[0].trim()).filter(Boolean);
    return params;
  }
  return [];
}

function generateDummyProps(content, componentName) {
  const props = getComponentProps(content, componentName);
  if (props.length === 0) return '';

  const propMap = {};
  for (const p of props) {
    if (p === 'open') propMap[p] = 'false';
    else if (p === 'onClose' || p === 'onCancel' || p === 'onDismiss') propMap[p] = '{vi.fn()}';
    else if (p === 'onSave' || p === 'onSubmit' || p === 'onConfirm' || p === 'onCreate' || p === 'onDelete' || p === 'onUpdate') propMap[p] = '{vi.fn()}';
    else if (p === 'onSuccess' || p === 'onError' || p === 'onChange' || p === 'onSelect') propMap[p] = '{vi.fn()}';
    else if (p === 'children') {} // skip
    else if (p === 'title' || p === 'name' || p === 'label' || p === 'description' || p === 'message' || p === 'placeholder' || p === 'type' || p === 'status' || p === 'subject' || p === 'body' || p === 'content' || p === 'email' || p === 'phone' || p === 'role' || p === 'category' || p === 'severity' || p === 'priority') propMap[p] = '="test"';
    else if (p === 'id' || p === 'studentId' || p === 'student_id' || p === 'tenantId' || p === 'tenant_id' || p === 'userId' || p === 'user_id' || p === 'courseId' || p === 'course_id' || p === 'classId' || p === 'class_id' || p === 'departmentId' || p === 'assessmentId' || p === 'examId' || p === 'invoiceId' || p === 'paymentId' || p === 'templateId' || p === 'webhookId' || p === 'recordId' || p === 'eventId') propMap[p] = '="id1"';
    else if (p.endsWith('Id') || p.endsWith('_id')) propMap[p] = '="id1"';
    else if (p === 'data' || p === 'items' || p === 'records' || p === 'rows' || p === 'columns' || p === 'options' || p === 'activities' || p === 'students' || p === 'teachers' || p === 'classes' || p === 'subjects' || p === 'courses' || p === 'grades' || p === 'assessments' || p === 'invoices' || p === 'payments' || p === 'logs' || p === 'events' || p === 'sessions' || p === 'results' || p === 'entries' || p === 'slots' || p === 'departments' || p === 'announcements' || p === 'messages' || p === 'notifications' || p === 'tabs' || p === 'fields' || p === 'routes' || p === 'vehicles' || p === 'drivers' || p === 'stops' || p === 'books' || p === 'members' || p === 'clubs' || p === 'programs' || p === 'milestones' || p === 'attachments' || p === 'submissions' || p === 'materials' || p === 'plans' || p === 'features' || p === 'quotas' || p === 'experiments' || p === 'tickets' || p === 'templates' || p === 'webhooks' || p === 'keys' || p === 'rules' || p === 'combinations') propMap[p] = '{[]}';
    else if (p === 'settings' || p === 'config' || p === 'values' || p === 'formData' || p === 'initialValues' || p === 'defaultValues' || p === 'filters' || p === 'metadata' || p === 'stats' || p === 'summary' || p === 'metrics' || p === 'school' || p === 'institution' || p === 'profile' || p === 'student' || p === 'teacher' || p === 'parent' || p === 'child' || p === 'course' || p === 'assessment' || p === 'invoice' || p === 'payment' || p === 'template' || p === 'webhook' || p === 'record' || p === 'event' || p === 'session' || p === 'schedule' || p === 'timetable' || p === 'slot' || p === 'department' || p === 'subject' || p === 'grade' || p === 'report' || p === 'plan' || p === 'subscription' || p === 'tenant' || p === 'organization' || p === 'network') propMap[p] = '{{}}';
    else if (p === 'loading' || p === 'isLoading' || p === 'disabled' || p === 'isOpen' || p === 'visible' || p === 'editing' || p === 'isEditing' || p === 'isSubmitting' || p === 'isDeleting' || p === 'isPending' || p === 'showDialog' || p === 'show') propMap[p] = '{false}';
    else if (p === 'selected' || p === 'value' || p === 'selectedItem' || p === 'editingItem' || p === 'currentItem') propMap[p] = '{null}';
    else if (p === 'count' || p === 'total' || p === 'page' || p === 'limit' || p === 'offset' || p === 'step' || p === 'index' || p === 'tabIndex') propMap[p] = '{0}';
    else if (p.startsWith('on') || p.startsWith('handle') || p.startsWith('set')) propMap[p] = '{vi.fn()}';
    else if (p === 'className' || p === 'sx') propMap[p] = '=""';
    else propMap[p] = '={undefined as any}';
  }

  return ' ' + Object.entries(propMap).map(([k, v]) => `${k}${v}`).join(' ');
}

function extractImports(content) {
  const imports = [];
  const importRegex = /import\s+.*?\s+from\s+['"]([^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    imports.push(match[1]);
  }
  return imports;
}

function extractHookNames(content) {
  const hooks = new Set();
  const hookRegex = /\buse[A-Z]\w+/g;
  let match;
  while ((match = hookRegex.exec(content)) !== null) {
    hooks.add(match[0]);
  }
  return [...hooks];
}

function generateMocksForPage(content, relPath) {
  const imports = extractImports(content);
  const hooks = extractHookNames(content);
  const mocks = [];

  // Always mock AuthContext (even if not directly imported, child components may use it)
  mocks.push(`vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));`);

  // Always mock production logger
  mocks.push(`vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));`);

  // Always mock react-router-dom if used
  if (imports.some(i => i.includes('react-router-dom'))) {
    mocks.push(`vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});`);
  }

  // Always mock lucide-react (child components may use icons even if parent doesn't)
  mocks.push(`vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});`);

  // Mock date-fns if used
  if (imports.some(i => i === 'date-fns' || i.startsWith('date-fns/'))) {
    mocks.push(`vi.mock('date-fns', () => ({ format: () => '2024-01-01', formatDistanceToNow: () => '1 day ago', parseISO: (s: any) => new Date(s || '2024-01-01'), isValid: () => true, differenceInDays: () => 0, addDays: (d: any) => d, subDays: (d: any) => d, startOfMonth: (d: any) => d, endOfMonth: (d: any) => d, eachDayOfInterval: () => [], isWithinInterval: () => false, isSameDay: () => false, isBefore: () => false, isAfter: () => false, startOfWeek: (d: any) => d, endOfWeek: (d: any) => d, getDay: () => 0, getMonth: () => 0, getYear: () => 2024 }));`);
  }

  // Mock recharts if used
  if (imports.some(i => i === 'recharts')) {
    mocks.push(`vi.mock('recharts', () => ({ ResponsiveContainer: ({ children }: any) => <div>{children}</div>, BarChart: ({ children }: any) => <div>{children}</div>, Bar: () => null, XAxis: () => null, YAxis: () => null, CartesianGrid: () => null, Tooltip: () => null, Legend: () => null, LineChart: ({ children }: any) => <div>{children}</div>, Line: () => null, PieChart: ({ children }: any) => <div>{children}</div>, Pie: () => null, Cell: () => null, AreaChart: ({ children }: any) => <div>{children}</div>, Area: () => null, RadarChart: ({ children }: any) => <div>{children}</div>, Radar: () => null, PolarGrid: () => null, PolarAngleAxis: () => null, PolarRadiusAxis: () => null, ComposedChart: ({ children }: any) => <div>{children}</div>, Scatter: () => null }));`);
  }

  // Mock @/types/* if used (just empty objects)
  for (const imp of imports) {
    if (imp.startsWith('@/types/')) {
      mocks.push(`vi.mock('${imp}', () => ({}));`);
    }
  }

  // Mock known module paths
  for (const imp of imports) {
    if (MODULE_MOCKS[imp]) {
      mocks.push(`vi.mock('${imp}', () => (${MODULE_MOCKS[imp]}));`);
    }
  }

  // Mock hooks modules - use a handler that auto-mocks any hook
  const hookDefault = `() => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [], page: 1, pages: 1, hasNextPage: false })`;
  const mockedHookModules = new Set();
  for (const imp of imports) {
    if ((imp.startsWith('@/hooks/') || imp.startsWith('@/contexts/')) && !MODULE_MOCKS[imp] && !mockedHookModules.has(imp)) {
      mockedHookModules.add(imp);
      // Use a handler that returns hook mocks for any use* export
      mocks.push(`vi.mock('${imp}', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = ${hookDefault};
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});`);
    }
  }

  // Mock all @/lib/* imports
  for (const imp of imports) {
    if (imp.startsWith('@/lib/') && !MODULE_MOCKS[imp]) {
      const importLine = content.match(new RegExp(`import\\s+(?:\\{([^}]+)\\}|([\\w]+))\\s+from\\s+['"]${imp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`));
      if (importLine) {
        const namedImports = importLine[1];
        const defaultImport = importLine[2];
        if (namedImports) {
          const names = namedImports.split(',').map(n => n.trim()).filter(Boolean).filter(n => !n.startsWith('type '));
          const mockEntries = names.map(n => `  ${n}: vi.fn()`).join(',\n');
          mocks.push(`vi.mock('${imp}', () => ({\n${mockEntries}\n}));`);
        } else if (defaultImport) {
          mocks.push(`vi.mock('${imp}', () => ({ default: vi.fn() }));`);
        }
      }
    }
  }

  // Mock all @/utils/* imports
  for (const imp of imports) {
    if (imp.startsWith('@/utils/')) {
      const importLine = content.match(new RegExp(`import\\s+(?:\\{([^}]+)\\}|([\\w]+))\\s+from\\s+['"]${imp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`));
      if (importLine) {
        const namedImports = importLine[1];
        if (namedImports) {
          const names = namedImports.split(',').map(n => n.trim()).filter(Boolean).filter(n => !n.startsWith('type '));
          const mockEntries = names.map(n => {
            if (n.startsWith('format') || n.startsWith('get') || n.startsWith('parse') || n.startsWith('calculate')) return `  ${n}: vi.fn(() => '')`;
            if (n === 'cn') return `  ${n}: (...args: any[]) => args.filter(Boolean).join(' ')`;
            return `  ${n}: vi.fn()`;
          }).join(',\n');
          mocks.push(`vi.mock('${imp}', () => ({\n${mockEntries}\n}));`);
        }
      }
    }
  }

  // Mock ALL component imports to prevent deep dependency chains
  for (const imp of imports) {
    if (imp.startsWith('@/components/')) {
      const importLine = content.match(new RegExp(`import\\s+(?:\\{([^}]+)\\}|([\\w]+))\\s+from\\s+['"]${imp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`));
      if (importLine) {
        const namedImports = importLine[1];
        const defaultImport = importLine[2];
        if (namedImports) {
          const names = namedImports.split(',').map(n => n.trim()).filter(Boolean).filter(n => !n.startsWith('type '));
          const mockEntries = names.map(n => {
            if (n.startsWith('use')) {
              // Hooks from component modules
              return `  ${n}: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [], page: 1, pages: 1, hasNextPage: false, isRunning: false, startTour: vi.fn(), steps: [], currentStep: 0, setCurrentStep: vi.fn(), isActive: false })`;
            }
            return `  ${n}: ({ children, ...props }: any) => <div data-testid="${n.toLowerCase()}" {...props}>{children}</div>`;
          }).join(',\n');
          mocks.push(`vi.mock('${imp}', () => ({\n${mockEntries}\n}));`);
        } else if (defaultImport) {
          if (defaultImport.startsWith('use')) {
            mocks.push(`vi.mock('${imp}', () => ({ default: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true }) }));`);
          } else {
            mocks.push(`vi.mock('${imp}', () => ({ default: ({ children, ...props }: any) => <div data-testid="${defaultImport.toLowerCase()}" {...props}>{children}</div> }));`);
          }
        }
      }
    }
  }

  // Mock child page imports (relative imports of other page components)
  // Convert relative paths to @/components/... absolute paths since test files are in a different directory
  for (const imp of imports) {
    if (imp.startsWith('./') || imp.startsWith('../')) {
      if (!imp.includes('.css') && !imp.includes('.scss')) {
        const importLine = content.match(new RegExp(`import\\s+(?:\\{([^}]+)\\}|([\\w]+))\\s+from\\s+['"]${imp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`));
        if (importLine) {
          // Resolve relative path to absolute @/components/... path
          const pageDir = path.dirname(relPath);
          const resolved = path.posix.normalize(pageDir ? `${pageDir}/${imp}` : imp.replace('./', ''));
          const absImport = `@/components/${resolved}`;

          const namedImports = importLine[1];
          const defaultImport = importLine[2];
          const isHookImport = resolved.includes('/hooks/') || resolved.includes('hooks/');

          if (namedImports) {
            const names = namedImports.split(',').map(n => n.trim()).filter(Boolean).filter(n => !n.startsWith('type '));
            if (names.length === 0) continue;
            let mockEntries;
            if (isHookImport) {
              mockEntries = names.map(n => {
                if (n.startsWith('use')) return `  ${n}: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [], page: 1, pages: 1, hasNextPage: false })`;
                return `  ${n}: vi.fn()`;
              }).join(',\n');
            } else {
              mockEntries = names.map(n => `  ${n}: (props: any) => <div data-testid="${n}">{props.children || '${n}'}</div>`).join(',\n');
            }
            mocks.push(`vi.mock('${absImport}', () => ({\n${mockEntries}\n}));`);
          } else if (defaultImport) {
            if (isHookImport || defaultImport.startsWith('use')) {
              mocks.push(`vi.mock('${absImport}', () => ({ default: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true }) }));`);
            } else {
              mocks.push(`vi.mock('${absImport}', () => ({ default: (props: any) => <div data-testid="${defaultImport}">{props.children || '${defaultImport}'}</div> }));`);
            }
          }
        }
      }
    }
  }

  return mocks;
}

function generateTestFile(pagePath, relPath) {
  const content = fs.readFileSync(pagePath, 'utf8');
  const defaultExport = getExportName(content);
  const namedExports = getNamedExports(content);
  const importPath = '@/components/' + relPath.replace(/\.tsx$/, '');
  const mocks = generateMocksForPage(content, relPath);

  // Check if component uses useNavigate, useParams, etc
  const needsRouter = content.includes('useNavigate') || content.includes('useParams') ||
                       content.includes('useLocation') || content.includes('Link') ||
                       content.includes('useSearchParams') || content.includes('MemoryRouter');

  // Always add router mock
  if (!mocks.some(m => m.includes('react-router-dom'))) {
    mocks.unshift(`vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});`);
  }

  // Common imports and wrapper
  const header = `import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

${mocks.join('\n\n')}`;

  const wrapperFn = `
const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);`;

  if (defaultExport) {
    const name = defaultExport.name;
    const dummyProps = generateDummyProps(content, name);
    return `${header}

import ${name} from '${importPath}';
${wrapperFn}

describe('${name}', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<${name}${dummyProps} />);
    expect(container).toBeTruthy();
  });
});
`;
  } else if (namedExports.length > 0) {
    const firstExport = namedExports[0];
    const allExports = namedExports.join(', ');
    const tests = namedExports.map(n => {
      const dummyProps = generateDummyProps(content, n);
      return `  it('renders ${n} without crashing', () => {
    const { container } = wrap(<${n}${dummyProps} />);
    expect(container).toBeTruthy();
  });`;
    }).join('\n\n');

    return `${header}

import { ${allExports} } from '${importPath}';
${wrapperFn}

describe('${firstExport}', () => {
${tests}
});
`;
  } else {
    // No recognizable exports — skip
    return null;
  }
}

// Scan all pages
let created = 0;
let skipped = 0;

function scanPages(dir, relDir = '') {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      scanPages(path.join(dir, entry.name), relDir ? `${relDir}/${entry.name}` : entry.name);
    } else if (entry.name.endsWith('.tsx') && !entry.name.endsWith('.test.tsx')) {
      const baseName = entry.name.replace('.tsx', '');
      const testKey = relDir ? `${relDir}/${baseName}` : baseName;

      if (existingTests.has(testKey) || existingTests.has(baseName)) {
        skipped++;
        continue;
      }

      const testDir = relDir ? path.join(TESTS_DIR, relDir) : TESTS_DIR;
      if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir, { recursive: true });
      }

      const pagePath = path.join(dir, entry.name);
      const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
      const testContent = generateTestFile(pagePath, relPath);
      if (!testContent) {
        skipped++;
        continue;
      }
      const testPath = path.join(testDir, `${baseName}.test.tsx`);

      fs.writeFileSync(testPath, testContent);
      created++;
      console.log(`Created: ${testKey}.test.tsx`);
    }
  }
}

scanPages(PAGES_DIR);
console.log(`\nDone: ${created} test files created, ${skipped} skipped (already exist)`);
