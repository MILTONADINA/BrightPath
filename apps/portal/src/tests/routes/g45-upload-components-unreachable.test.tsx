/**
 * PREFLIGHT G4.5 (FIRST_SCHOOL_PORTAL_V1, checklist line 111): OWNER-FILE-001
 * decides no portal uploads in release 1, so no V1 route may render an upload
 * component.
 *
 * 1. Route-graph census: walking every static and lazy import from
 *    `src/main.tsx` (which mounts the route table), `StudentPhotoUpload` and
 *    `DurableFileUpload` are in no module of the bundle, and the only modules
 *    that mount an `UploadMaterialDialog` are the three known hosts.
 * 2. Each host, rendered as a release build (`MODE=production`), shows no
 *    upload control and mounts no upload dialog; the same host in a test build
 *    still does, which proves the assertion can see the dialog.
 */
// INV-VERIFY-024-CLASS: Enumerates the transitive static and lazy production import corpus to exclude hidden upload modules and discover every dialog host; each discovered host is exercised below.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const SRC = resolve(__dirname, '../..');
const ENTRY = join(SRC, 'main.tsx');
const EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];

const UPLOAD_DIALOGS = [
  'components/courses/UploadMaterialDialog.tsx',
  'components/library/UploadMaterialDialog.tsx',
  'pages/teacher/UploadMaterialDialog.tsx',
];
const NEVER_IN_BUNDLE = [
  'components/students/StudentPhotoUpload.tsx',
  'components/files/durable-upload/DurableFileUpload.tsx',
];
const GATED_HOSTS = [
  'components/library/CourseMaterialsTab.tsx',
  'pages/courses/CoursesManagement.tsx',
  'pages/teacher/CourseMaterials.tsx',
];

/** Value (not type-only) module specifiers of one source file. */
function specifiers(source: string): string[] {
  const out: string[] = [];
  const statement = /(?:^|\n)\s*(import|export)\s+(type\s+)?[^"';]*?from\s*["']([^"']+)["']/g;
  for (const m of source.matchAll(statement)) if (!m[2]) out.push(m[3]);
  for (const m of source.matchAll(/(?:^|\n)\s*import\s*["']([^"']+)["']/g)) out.push(m[1]);
  for (const m of source.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)) out.push(m[1]);
  return out;
}

function resolveSpecifier(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  for (const ext of EXTENSIONS) {
    const candidate = base + ext;
    if (existsSync(candidate) && /\.(ts|tsx)$/.test(candidate)) return candidate;
  }
  return null;
}

/** Every bundle module reachable from the entry, with its value imports. */
function walk(entry: string): Map<string, string[]> {
  const graph = new Map<string, string[]>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop() as string;
    if (graph.has(file)) continue;
    const deps = specifiers(readFileSync(file, 'utf8'))
      .map((spec) => resolveSpecifier(file, spec))
      .filter((dep): dep is string => dep !== null);
    graph.set(file, deps);
    queue.push(...deps);
  }
  return graph;
}

const rel = (file: string) => relative(SRC, file).split('\\').join('/');

describe('G4.5 the V1 route graph renders no upload component', () => {
  const graph = walk(ENTRY);
  const reachable = new Set([...graph.keys()].map(rel));

  it('reaches the route table and its lazy pages', () => {
    expect(reachable).toContain('routes/index.tsx');
    expect(reachable).toContain('pages/teacher/CourseMaterials.tsx');
    expect(reachable.size).toBeGreaterThan(500);
  });

  it.each(NEVER_IN_BUNDLE)('%s is in no module of the portal bundle', (file) => {
    expect(existsSync(join(SRC, file))).toBe(true);
    expect(reachable).not.toContain(file);
  });

  it('mounts an UploadMaterialDialog only from the three release-gated hosts', async () => {
    const hosts = [...graph.entries()]
      .filter(([, deps]) => deps.some((dep) => UPLOAD_DIALOGS.includes(rel(dep))))
      .map(([file]) => rel(file))
      .sort();
    expect(hosts).toEqual(GATED_HOSTS);
    vi.stubEnv('MODE', 'production');
    try {
      for (const host of hosts) {
        const subject = HOST_SUBJECTS[host];
        expect(subject).toBeDefined();
        const view = renderHost(subject());
        expect((await screen.findAllByText(/materials/i)).length).toBeGreaterThan(0);
        expect(screen.queryByText(/upload (material|your first material)/i)).toBeNull();
        expect(screen.queryByTestId('upload-dialog-mounted')).toBeNull();
        view.unmount();
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

// ── Release-build rendering of each host ───────────────────────────────────

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    hasRole: () => true,
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1' },
  }),
}));
vi.mock('@/hooks/useCourseMaterials', () => {
  const mutation = () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false });
  return {
    useCourseMaterials: () => ({ data: [], isLoading: false, error: null, isError: false }),
    useUploadCourseMaterial: mutation,
    usePublishCourseMaterial: mutation,
    useDeleteCourseMaterial: mutation,
    useDownloadCourseMaterial: mutation,
  };
});
vi.mock('@/hooks/useLmsCapabilities', () => ({
  useLmsCapabilities: () => ({
    data: ['materials'],
    isSuccess: true,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useLmsCapability: () => ({
    isCapabilityEnabled: true,
    isSuccess: true,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/ui/tabs', () => {
  const Pass = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return { Tabs: Pass, TabsList: Pass, TabsTrigger: Pass, TabsContent: Pass };
});
vi.mock('@/components/courses/CoursesTable', () => ({ CoursesTable: () => null }));
vi.mock('@/components/courses/CourseMaterialsTable', () => ({ CourseMaterialsTable: () => null }));
vi.mock('@/components/courses/CreateCourseDialog', () => ({ CreateCourseDialog: () => null }));
vi.mock('@/components/courses/UploadMaterialDialog', () => ({
  UploadMaterialDialog: () => <div data-testid="upload-dialog-mounted" />,
}));
vi.mock('@/components/library/UploadMaterialDialog', () => ({
  UploadMaterialDialog: () => <div data-testid="upload-dialog-mounted" />,
}));
vi.mock('@/pages/teacher/UploadMaterialDialog', () => ({
  UploadMaterialDialog: () => <div data-testid="upload-dialog-mounted" />,
}));

import CoursesManagement from '@/pages/courses/CoursesManagement';
import CourseMaterials from '@/pages/teacher/CourseMaterials';
import { CourseMaterialsTab } from '@/components/library/CourseMaterialsTab';

const HOSTS: [string, () => ReactElement][] = [
  ['/admin/courses (CoursesManagement)', () => <CoursesManagement />],
  ['/teacher/course-materials (CourseMaterials)', () => <CourseMaterials />],
  ['/library (CourseMaterialsTab)', () => <CourseMaterialsTab />],
];

const HOST_SUBJECTS: Record<string, () => ReactElement> = {
  'components/library/CourseMaterialsTab.tsx': () => <CourseMaterialsTab />,
  'pages/courses/CoursesManagement.tsx': () => <CoursesManagement />,
  'pages/teacher/CourseMaterials.tsx': () => <CourseMaterials />,
};

function renderHost(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('G4.5 upload hosts in a release build', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(HOSTS)('%s shows no upload control and mounts no upload dialog', async (_name, host) => {
    vi.stubEnv('MODE', 'production');
    renderHost(host());
    expect((await screen.findAllByText(/materials/i)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/upload (material|your first material)/i)).toBeNull();
    expect(screen.queryByTestId('upload-dialog-mounted')).toBeNull();
  });

  it.each(HOSTS)(
    '%s in a test build still mounts its dialog (the assertion can see it)',
    async (_name, host) => {
      vi.stubEnv('MODE', 'test');
      renderHost(host());
      const control = await screen.findAllByText(/^upload material$/i);
      fireEvent.click(control[0]);
      expect(screen.getAllByTestId('upload-dialog-mounted').length).toBeGreaterThan(0);
    }
  );
});
