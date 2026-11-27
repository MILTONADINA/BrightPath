import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import {
  conflictStatusBadge,
  conflictStatusIcon,
} from '@/components/attendance/conflictStatus.helpers';

const iconId = (status: string) => {
  const node = conflictStatusIcon(status);
  if (!node) return null;
  const { container } = render(<>{node}</>);
  return container.querySelector('svg')?.getAttribute('data-testid') ?? null;
};

describe('conflict dialog status display', () => {
  it.each([
    ['present', 'CheckCircleIcon'],
    ['absent', 'CancelIcon'],
    ['late', 'AccessTimeIcon'],
    ['half_day', 'TimelapseIcon'],
    ['excused', 'ErrorIcon'],
  ])('shows an icon for %s', (status, icon) => {
    expect(iconId(status)).toBe(icon);
  });

  it('shows no icon for an unknown wire status', () => {
    expect(conflictStatusIcon('weird_new')).toBeNull();
  });

  it.each([
    ['present', 'Present'],
    ['absent', 'Absent'],
    ['late', 'Late'],
    ['half_day', 'Half day'],
    ['excused', 'Excused'],
  ])('badge names %s as %s, never the raw wire value', (status, label) => {
    const { container } = render(<>{conflictStatusBadge(status)}</>);
    expect(container.textContent).toBe(label);
  });

  it('keeps an unknown status verbatim instead of hiding or upper-casing it', () => {
    const { container } = render(<>{conflictStatusBadge('weird_new')}</>);
    expect(container.textContent).toBe('weird_new');
  });
});
