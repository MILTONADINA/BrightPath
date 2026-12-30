import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider, type Theme } from '@mui/material/styles';
import { lightTheme, darkTheme } from '@/theme/muiTheme';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const wire = vi.hoisted(() => ({
  records: [] as unknown[],
  isLoading: false,
  filters: undefined as unknown,
}));

/**
 * The REAL shape of useAttendance's single return: records live under
 * `attendanceRecords`; there is no `data` key. The old stub offered `data`,
 * which is exactly what made this component's `const { data: attendanceRecords }`
 * bug invisible here — twelve weeks of "no data" for a class marked daily.
 */
vi.mock('@/hooks/useAttendance', () => ({
  useAttendance: (filters?: unknown) => {
    wire.filters = filters;
    return {
    attendanceRecords: wire.records,
    pagination: { total: wire.records.length, page: 1, limit: 25, hasMore: false },
    isLoading: wire.isLoading,
    error: null,
    markAttendance: vi.fn(),
    createAttendanceSession: vi.fn(),
    updateAttendance: vi.fn(),
    deleteAttendance: vi.fn(),
    bulkUpsertAttendance: vi.fn(),
    isMarking: false,
    isUpdating: false,
    isDeleting: false,
    };
  },
}));

import { AttendanceHeatmap } from '@/components/attendance/AttendanceHeatmap';
import { localDateLabel } from '@/lib/db-calendar-date';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
// The app theme, not MUI's default, so token colours resolve as in production.
const wrap = (ui: React.ReactElement, theme: Theme = lightTheme) => render(
  <ThemeProvider theme={theme}>
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  </ThemeProvider>
);

// A weekday inside the rendered 12-week window (the grid skips weekends).
const recentWeekday = () => {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
  return d;
};

beforeEach(() => {
  wire.records = [];
  wire.isLoading = false;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AttendanceHeatmap', () => {
  it('requests exactly the class and the 12-week grid window at the backend page cap', () => {
    wrap(<AttendanceHeatmap studentId="id1" classId="class-9" />);
    expect(wire.filters).toEqual({
      classId: 'class-9',
      startDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      endDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      limit: 100,
    });
    const { startDate, endDate } = wire.filters as { startDate: string; endDate: string };
    const spanDays = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000;
    // Monday of the week 11 weeks back through today: 77..83 days.
    expect(spanDays).toBeGreaterThanOrEqual(77);
    expect(spanDays).toBeLessThanOrEqual(83);
  });

  it('REGRESSION: plots the records the hook actually returns', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z')); // Saturday
    const day = recentWeekday();
    const dayLabel = localDateLabel(day)!;
    wire.records = [
      {
        id: 'ar-1',
        class_id: 'id1',
        // Prisma @db.Date wire form, not a viewer-local midnight instant.
        date: `${dayLabel}T00:00:00.000Z`,
        created_at: day.toISOString(),
        updated_at: day.toISOString(),
        attendance_entries: [{ id: 'e1', student_id: 'id1', status: 'present' }],
      },
    ];
    const { container } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />);
    const titles = Array.from(container.querySelectorAll('[title]')).map((n) =>
      n.getAttribute('title'),
    );
    expect(titles.some((t) => t?.endsWith(': Present'))).toBe(true);
  });

  it('shows nothing marked when there really are no records', () => {
    const { container } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />);
    const titles = Array.from(container.querySelectorAll('[title]')).map((n) =>
      n.getAttribute('title'),
    );
    expect(titles.length).toBeGreaterThan(0);
    expect(titles.every((t) => t === 'No data')).toBe(true);
  });

  it('plots a half_day record as its own cell and lists Half day in the legend', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const day = recentWeekday();
    wire.records = [
      {
        id: 'ar-2',
        class_id: 'id1',
        date: `${localDateLabel(day)!}T00:00:00.000Z`,
        created_at: day.toISOString(),
        updated_at: day.toISOString(),
        attendance_entries: [{ id: 'e2', student_id: 'id1', status: 'half_day' }],
      },
    ];
    const { container, getByText } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />);
    const cells = Array.from(container.querySelectorAll('[title]')).filter((n) =>
      n.getAttribute('title')?.endsWith(': Half day'),
    );
    expect(cells).toHaveLength(1);
    const noData = Array.from(container.querySelectorAll('[title$=": No data"]'))[0];
    expect(getComputedStyle(cells[0]).backgroundColor).not.toBe('');
    expect(getComputedStyle(cells[0]).backgroundColor).not.toBe(getComputedStyle(noData).backgroundColor);
    expect(getByText('Half day')).toBeTruthy();
  });

  it('labels cells with the human status name in both title and aria-label, never raw half_day', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const day = recentWeekday();
    wire.records = [
      {
        id: 'ar-3',
        class_id: 'id1',
        date: `${localDateLabel(day)!}T00:00:00.000Z`,
        created_at: day.toISOString(),
        updated_at: day.toISOString(),
        attendance_entries: [{ id: 'e3', student_id: 'id1', status: 'half_day' }],
      },
    ];
    const { container } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />);
    const cell = container.querySelector('[title$=": Half day"]');
    expect(cell).not.toBeNull();
    expect(cell?.getAttribute('aria-label')).toBe(cell?.getAttribute('title'));
    expect(container.querySelector('[title$="half_day"]')).toBeNull();
    expect(container.querySelector('[aria-label$="half_day"]')).toBeNull();
  });

  it('paints half_day with its own case, not the unknown-status fallback or late', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const day = recentWeekday();
    const other = new Date(day);
    other.setDate(other.getDate() - 1);
    while (other.getDay() === 0 || other.getDay() === 6) other.setDate(other.getDate() - 1);
    const other2 = new Date(other);
    other2.setDate(other2.getDate() - 1);
    while (other2.getDay() === 0 || other2.getDay() === 6) other2.setDate(other2.getDate() - 1);
    const rec = (id: string, d: Date, status: string) => ({
      id,
      class_id: 'id1',
      date: `${localDateLabel(d)!}T00:00:00.000Z`,
      created_at: d.toISOString(),
      updated_at: d.toISOString(),
      attendance_entries: [{ id: `e-${id}`, student_id: 'id1', status }],
    });
    wire.records = [
      rec('h', day, 'half_day'),
      rec('l', other, 'late'),
      rec('u', other2, 'unknown_status'),
    ];
    const { container } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />);
    const colour = (suffix: string) => {
      const cell = container.querySelector(`[title$=": ${suffix}"]`);
      expect(cell).not.toBeNull();
      return getComputedStyle(cell as Element).backgroundColor;
    };
    const half = colour('Half day');
    expect(half).not.toBe('');
    expect(half).not.toBe(colour('unknown_status')); // default branch (grey.300)
    expect(half).not.toBe(colour('Late')); // warning.main
  });

  it('exposes each cell to assistive tech as a named image', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const day = recentWeekday();
    wire.records = [
      {
        id: 'ar-4',
        class_id: 'id1',
        date: `${localDateLabel(day)!}T00:00:00.000Z`,
        created_at: day.toISOString(),
        updated_at: day.toISOString(),
        attendance_entries: [{ id: 'e4', student_id: 'id1', status: 'half_day' }],
      },
    ];
    const { getAllByRole, queryAllByRole } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />);
    expect(getAllByRole('img', { name: /: Half day$/ })).toHaveLength(1);
    expect(getAllByRole('img', { name: /: No data$/ }).length).toBeGreaterThan(0);
    expect(queryAllByRole('img', { name: /: none$/ })).toHaveLength(0);
  });

  it('paints an excused cell with its own colour and lists Excused in the legend', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const day = recentWeekday();
    const other = new Date(day);
    other.setDate(other.getDate() - 1);
    while (other.getDay() === 0 || other.getDay() === 6) other.setDate(other.getDate() - 1);
    const rec = (id: string, d: Date, status: string) => ({
      id,
      class_id: 'id1',
      date: `${localDateLabel(d)!}T00:00:00.000Z`,
      created_at: d.toISOString(),
      updated_at: d.toISOString(),
      attendance_entries: [{ id: `e-${id}`, student_id: 'id1', status }],
    });
    wire.records = [rec('x', day, 'excused'), rec('u', other, 'unknown_status')];
    const { container, getByText } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />);
    const colour = (suffix: string) => {
      const cell = container.querySelector(`[title$=": ${suffix}"]`);
      expect(cell).not.toBeNull();
      return getComputedStyle(cell as Element).backgroundColor;
    };
    const excused = colour('Excused');
    expect(excused).not.toBe('');
    expect(excused).not.toBe(colour('unknown_status')); // default branch (grey.300)
    expect(excused).not.toBe(colour('No data'));
    expect(getByText('Excused')).toBeTruthy();
  });

  it('Late hover colour differs from the Half day resting colour', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const day = recentWeekday();
    const other = new Date(day);
    other.setDate(other.getDate() - 1);
    while (other.getDay() === 0 || other.getDay() === 6) other.setDate(other.getDate() - 1);
    const rec = (id: string, d: Date, status: string) => ({
      id,
      class_id: 'id1',
      date: `${localDateLabel(d)!}T00:00:00.000Z`,
      created_at: d.toISOString(),
      updated_at: d.toISOString(),
      attendance_entries: [{ id: `e-${id}`, student_id: 'id1', status }],
    });
    wire.records = [rec('h', day, 'half_day'), rec('l', other, 'late')];
    const { container } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />);
    const cls = (suffix: string) =>
      (container.querySelector(`[title$=": ${suffix}"]`) as Element).className.split(' ').pop() as string;
    const css = Array.from(document.styleSheets)
      .flatMap((s) => Array.from(s.cssRules))
      .map((r) => r.cssText);
    const rule = (selector: string) => css.find((t) => t.startsWith(selector + ' ')) ?? '';
    const lateHover = rule(`.${cls('Late')}:hover`);
    const halfRest = rule(`.${cls('Half day')}`);
    const colourOf = (t: string) => /background-color:\s*([^;]+)/.exec(t)?.[1] ?? '';
    expect(colourOf(halfRest)).not.toBe('');
    expect(colourOf(lateHover)).not.toBe('');
    expect(colourOf(lateHover)).not.toBe(colourOf(halfRest));
  });

  it('class-wide view paints a day by its attending statuses instead of absent', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const days: Date[] = [];
    const d = recentWeekday();
    for (let n = 0; n < 4; n++) {
      days.push(new Date(d));
      d.setDate(d.getDate() - 1);
      while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
    }
    const rec = (id: string, day: Date, statuses: string[]) => ({
      id,
      class_id: 'c1',
      date: `${localDateLabel(day)!}T00:00:00.000Z`,
      created_at: day.toISOString(),
      updated_at: day.toISOString(),
      attendance_entries: statuses.map((status, k) => ({ id: `${id}-${k}`, student_id: `s${k}`, status })),
    });
    wire.records = [
      rec('a', days[0], ['half_day', 'half_day']),
      rec('b', days[1], ['late', 'absent']),
      rec('c', days[2], ['absent', 'absent']),
      rec('d', days[3], ['present', 'absent']),
    ];
    const { container } = wrap(<AttendanceHeatmap classId="c1" />);
    const titleFor = (day: Date) =>
      Array.from(container.querySelectorAll('[title]'))
        .map((n) => n.getAttribute('title') ?? '')
        .find((t) => t.startsWith(day.toLocaleDateString() + ':'));
    expect(titleFor(days[0])).toMatch(/: Half day$/);
    expect(titleFor(days[1])).toMatch(/: Late$/);
    expect(titleFor(days[2])).toMatch(/: Absent$/);
    expect(titleFor(days[3])).toMatch(/: Present$/);
  });

  it('class-wide precedence is present > half_day > late > absent > excused', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const cases: Array<{ statuses: string[]; expected: string }> = [
      { statuses: ['half_day', 'late', 'present'], expected: 'Present' },
      { statuses: ['late', 'half_day', 'excused'], expected: 'Half day' },
      { statuses: ['excused', 'late', 'absent'], expected: 'Late' },
      // Excused is not attending: one excused student must not hide an absent class.
      { statuses: ['absent', 'excused', 'excused'], expected: 'Absent' },
      { statuses: ['excused', 'excused'], expected: 'Excused' },
      { statuses: ['absent', 'absent'], expected: 'Absent' },
    ];
    const days: Date[] = [];
    const d = recentWeekday();
    for (let n = 0; n < cases.length; n++) {
      days.push(new Date(d));
      d.setDate(d.getDate() - 1);
      while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
    }
    wire.records = cases.map((c, i) => ({
      id: `p${i}`,
      class_id: 'c1',
      date: `${localDateLabel(days[i])!}T00:00:00.000Z`,
      created_at: days[i].toISOString(),
      updated_at: days[i].toISOString(),
      attendance_entries: c.statuses.map((status, k) => ({ id: `p${i}-${k}`, student_id: `s${k}`, status })),
    }));
    const { container } = wrap(<AttendanceHeatmap classId="c1" />);
    const titles = Array.from(container.querySelectorAll('[title]')).map((n) => n.getAttribute('title') ?? '');
    expect(cases.length).toBeGreaterThan(0);
    cases.forEach((c, i) => {
      const t = titles.find((x) => x.startsWith(days[i].toLocaleDateString() + ':'));
      expect(t).toMatch(new RegExp(`: ${c.expected}$`));
    });
  });

  it.each([
    ['light', lightTheme],
    ['dark', darkTheme],
  ])('paints Excused with the %s theme info token in cell, hover and legend (no hard-coded hex)', (_mode, theme) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const day = recentWeekday();
    wire.records = [
      {
        id: 'ar-x',
        class_id: 'id1',
        date: `${localDateLabel(day)!}T00:00:00.000Z`,
        created_at: day.toISOString(),
        updated_at: day.toISOString(),
        attendance_entries: [{ id: 'ex', student_id: 'id1', status: 'excused' }],
      },
    ];
    const { container, getByText } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />, theme);
    // The app theme emits CSS variables, so the pinned contract is the token
    // reference; the palette assertion proves that token is not near-black.
    expect(theme.palette.info.main).not.toBe(theme.palette.primary.main);
    const cell = container.querySelector('[title$=": Excused"]') as Element;
    expect(getComputedStyle(cell).backgroundColor).toBe('var(--mui-palette-info-main)');
    const cls = cell.className.split(' ').pop() as string;
    const css = Array.from(document.styleSheets)
      .flatMap((s) => Array.from(s.cssRules))
      .map((r) => r.cssText);
    const hover = css.find((t) => t.startsWith(`.${cls}:hover `)) ?? '';
    expect(hover).toContain('var(--mui-palette-info-dark)');
    const swatch = getByText('Excused').previousElementSibling as Element;
    expect(getComputedStyle(swatch).backgroundColor).toBe('var(--mui-palette-info-main)');
  });

  it('gives Late and Half day a non-colour cue (outline vs stripes), in cells and legend', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const day = recentWeekday();
    const other = new Date(day);
    other.setDate(other.getDate() - 1);
    while (other.getDay() === 0 || other.getDay() === 6) other.setDate(other.getDate() - 1);
    const rec = (id: string, d: Date, status: string) => ({
      id,
      class_id: 'id1',
      date: `${localDateLabel(d)!}T00:00:00.000Z`,
      created_at: d.toISOString(),
      updated_at: d.toISOString(),
      attendance_entries: [{ id: `e-${id}`, student_id: 'id1', status }],
    });
    wire.records = [rec('h', day, 'half_day'), rec('l', other, 'late')];
    const { container, getByText } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />);
    const late = getComputedStyle(container.querySelector('[title$=": Late"]') as Element);
    const half = getComputedStyle(container.querySelector('[title$=": Half day"]') as Element);
    expect(late.boxShadow).toMatch(/inset/);
    expect(late.backgroundImage === '' || late.backgroundImage === 'none').toBe(true);
    expect(half.backgroundImage).toMatch(/repeating-linear-gradient/);
    const halfSwatch = getComputedStyle(getByText('Half day').previousElementSibling as Element);
    const lateSwatch = getComputedStyle(getByText('Late').previousElementSibling as Element);
    expect(halfSwatch.backgroundImage).toMatch(/repeating-linear-gradient/);
    expect(lateSwatch.boxShadow).toMatch(/inset/);
  });

  it('asks the backend for exactly the 12-week window at the 100-record page cap', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z')); // Saturday
    wrap(<AttendanceHeatmap classId="c1" />);
    const f = wire.filters as { classId?: string; startDate?: string; endDate?: string; limit?: number };
    expect(f.classId).toBe('c1');
    expect(f.limit).toBe(100);
    // Monday of the week 11 weeks before the week of Sat 22 Aug, through today.
    expect(f.startDate).toBe('2026-06-01');
    expect(f.endDate).toBe('2026-08-22');
  });

  it('defines distinct hover styles for Late, Half day and Excused', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-22T12:00:00.000Z'));
    const days: Date[] = [];
    const d = recentWeekday();
    for (let n = 0; n < 3; n++) {
      days.push(new Date(d));
      d.setDate(d.getDate() - 1);
      while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
    }
    const statuses = ['late', 'half_day', 'excused'];
    wire.records = statuses.map((status, i) => ({
      id: `hv${i}`,
      class_id: 'id1',
      date: `${localDateLabel(days[i])!}T00:00:00.000Z`,
      created_at: days[i].toISOString(),
      updated_at: days[i].toISOString(),
      attendance_entries: [{ id: `hve${i}`, student_id: 'id1', status }],
    }));
    const { container } = wrap(<AttendanceHeatmap studentId="id1" classId="id1" />);
    const css = Array.from(document.styleSheets)
      .flatMap((s) => Array.from(s.cssRules))
      .map((r) => r.cssText);
    const hoverRule = (suffix: string) => {
      const cell = container.querySelector(`[title$=": ${suffix}"]`) as Element;
      const cls = cell.className.split(' ').pop() as string;
      return css.find((t) => t.startsWith(`.${cls}:hover `)) ?? '';
    };
    const late = hoverRule('Late');
    const half = hoverRule('Half day');
    const excused = hoverRule('Excused');
    expect(late).toMatch(/opacity:\s*0\.8/);
    expect(half).toMatch(/opacity:\s*0\.8/);
    expect(excused).toContain('--mui-palette-info-dark');
    expect(late).not.toBe(half);
    expect(half).not.toBe(excused);
  });
});
