import { describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertTitle: ({ children }: any) => <div data-testid="alerttitle">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alertdescription">{children}</div>,
}));

vi.mock('date-fns', () => ({
  formatDistanceToNow: vi.fn(() => 'about 1 hour ago'),
}));

import { ECDRecentActivity } from '@/pages/preprimary/ECDRecentActivity';
import {
  buildActivityEntries,
  formatActivityTime,
} from '@/pages/preprimary/ecd-recent-activity-data';

const roster = [
  { id: 'child-alpha', first_name: 'Zuri', last_name: 'Mwangi' },
  { id: 'child-beta', first_name: 'Tendai', last_name: 'Moyo' },
];

const sentReport = {
  id: 'report-1',
  student_id: 'child-alpha',
  report_date: '2024-01-01',
  sent_to_parent: true,
  sent_at: '2024-01-01T08:00:00.000Z',
  created_at: '2024-01-01T07:30:00.000Z',
};

const draftReport = {
  id: 'report-2',
  student_id: 'child-beta',
  report_date: '2024-01-01',
  sent_to_parent: false,
  created_at: '2024-01-01T09:00:00.000Z',
};

describe('ECDRecentActivity', () => {
  it('renders one row per report, named from the roster', () => {
    const { getByTestId } = render(
      <ECDRecentActivity reports={[sentReport, draftReport] as never} roster={roster as never} />,
    );
    const feed = within(getByTestId('recent-activity-list'));
    expect(feed.getByText('Zuri Mwangi')).toBeTruthy();
    expect(feed.getByText('Tendai Moyo')).toBeTruthy();
    expect(feed.getByText('Daily report sent to parents')).toBeTruthy();
    expect(feed.getByText('Daily report recorded')).toBeTruthy();
  });

  /**
   * The card used to map a four-element literal — Amara K. / Kwame O. /
   * Fatima M. / Blessing A. — on every load, for every tenant, including one
   * with nobody enrolled. Nothing fed it. An empty read must now read as empty.
   */
  it('REGRESSION: an empty read says so and invents no children', () => {
    const { getByTestId, queryByTestId, container } = render(
      <ECDRecentActivity reports={[]} roster={roster as never} />,
    );
    expect(getByTestId('recent-activity-empty').textContent).toContain(
      'No daily reports recorded today yet',
    );
    expect(queryByTestId('recent-activity-list')).toBeNull();
    for (const invented of ['Amara K.', 'Kwame O.', 'Fatima M.', 'Blessing A.']) {
      expect(container.textContent).not.toContain(invented);
    }
  });

  it('a failed read is structurally distinct from an empty one', () => {
    const { getByTestId, queryByTestId } = render(
      <ECDRecentActivity error={new Error('boom')} roster={roster as never} />,
    );
    const alert = getByTestId('recent-activity-error');
    expect(alert).toBeTruthy();
    expect(alert.textContent).toContain('could not be loaded');
    expect(alert.textContent).toContain('unavailable, not empty');
    // The two states must never be confusable with each other.
    expect(queryByTestId('recent-activity-empty')).toBeNull();
    expect(queryByTestId('recent-activity-list')).toBeNull();
  });

  it('an in-flight read is neither empty nor an error', () => {
    const { getByTestId, queryByTestId } = render(
      <ECDRecentActivity isLoading roster={roster as never} />,
    );
    expect(getByTestId('recent-activity-loading')).toBeTruthy();
    expect(queryByTestId('recent-activity-empty')).toBeNull();
    expect(queryByTestId('recent-activity-error')).toBeNull();
  });

  it('names a report whose child is no longer on the roster instead of guessing', () => {
    const entries = buildActivityEntries(
      [{ ...draftReport, student_id: 'withdrawn-child' }] as never,
      roster as never,
    );
    expect(entries[0].childName).toBe('Child not on the current roster');
  });

  it('orders newest first and uses sent_at for a sent report', () => {
    const entries = buildActivityEntries(
      [sentReport, draftReport] as never,
      roster as never,
    );
    expect(entries.map((e) => e.id)).toEqual(['report-2-recorded', 'report-1-sent']);
    expect(entries[1].at).toBe('2024-01-01T08:00:00.000Z');
    expect(entries[0].at).toBe('2024-01-01T09:00:00.000Z');
  });

  it('never invents a timestamp for a row that carries none', () => {
    expect(formatActivityTime(null)).toBe('Time not recorded');
    expect(formatActivityTime('not-a-date')).toBe('Time not recorded');
    expect(formatActivityTime('2024-01-01T08:00:00.000Z')).toBe('about 1 hour ago');
  });

  it('caps the feed at the newest eight rows', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      ...draftReport,
      id: `report-${i}`,
      created_at: `2024-01-01T0${i % 10}:00:00.000Z`,
    }));
    expect(buildActivityEntries(many as never, roster as never)).toHaveLength(8);
  });
});
