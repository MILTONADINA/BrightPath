import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get } }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));
vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: () => ({
    data: [{ id: 'stu-1', admission_number: 'A1', profiles: { id: 'p1', full_name: 'Kid One' }, enrollments: [] }],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

import StudentAttendance from '@/pages/student/StudentAttendance';
import ChildAttendance from '@/pages/parent/ChildAttendance';

const monthDay = (d: number) => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

const envelope = (rows: unknown[], page: number, hasMore: boolean, total: number) => ({
  data: { data: rows, meta: { total, page, limit: 100, hasMore } },
});

function mockBackend(attendance: (url: string, config: { params: Record<string, unknown> }) => unknown) {
  get.mockImplementation((url: string, config: { params: Record<string, unknown> }) => {
    if (url.includes('/with-enrollments')) return Promise.resolve({ data: { id: 'stu-1' } });
    if (url.includes('/attendance/student/')) return Promise.resolve(attendance(url, config));
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderPage(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}><MemoryRouter>{ui}</MemoryRouter></ThemeProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  get.mockReset();
});

/**
 * Excused must read as a status colour (theme info token), not the near-black
 * primary and not the undefined `blue.*` key, and an unknown wire status must not
 * distort the page counts.
 */
const INFO = 'var(--mui-palette-info-main)';
const PRIMARY = 'var(--mui-palette-primary-main)';

const rows = [
  { status: 'present', date: monthDay(1) },
  { status: 'excused', date: monthDay(2) },
];

const dotColour = (container: HTMLElement, label: string) => {
  const dot = Array.from(container.querySelectorAll('span'))
    .find((n) => n.textContent === label && n.previousElementSibling)?.previousElementSibling;
  expect(dot).toBeTruthy();
  return getComputedStyle(dot as Element).backgroundColor;
};

// The stat card value sits next to its title; find the number under "Excused".
const excusedStatColour = (container: HTMLElement) => {
  const title = Array.from(container.querySelectorAll('*')).find(
    (n) => n.children.length === 0 && n.textContent === 'Excused' && n.parentElement?.parentElement?.textContent === 'Excused1',
  );
  expect(title).toBeTruthy();
  const value = Array.from(title!.parentElement!.parentElement!.querySelectorAll('*')).find(
    (n) => n.children.length === 0 && n.textContent === '1',
  );
  expect(value).toBeTruthy();
  return getComputedStyle(value as Element).color;
};

describe('Excused colour', () => {
  it.each([
    ['student', StudentAttendance],
    ['parent', ChildAttendance],
  ])('%s page: legend dot and stat number use the info token, not primary', async (_who, Page) => {
    mockBackend(() => envelope(rows, 1, false, 2));
    const { container } = renderPage(<Page />);
    await waitFor(() => expect(container.textContent).toContain('Excused'));
    await waitFor(() => expect(excusedStatColour(container)).toBe(INFO));
    expect(dotColour(container, 'Excused')).toBe(INFO);
    expect(dotColour(container, 'Excused')).not.toBe(PRIMARY);
  });
});

describe('unknown wire status', () => {
  // present + one row the portal does not know: only the known row is counted,
  // so the rate is 1/1 rather than 1/2, and the page still renders.
  const withUnknown = [
    { status: 'present', date: monthDay(1) },
    { status: 'archived', date: monthDay(2) },
  ];

  it.each([
    ['student', StudentAttendance],
    ['parent', ChildAttendance],
  ])('%s page does not count it toward the rate denominator', async (_who, Page) => {
    mockBackend(() => envelope(withUnknown, 1, false, 2));
    const { container } = renderPage(<Page />);
    await waitFor(() => expect(container.textContent).toContain('Attendance Rate'));
    await waitFor(() => expect(container.textContent).toContain('100%'));
    expect(container.textContent).not.toContain('50%');
  });
});
