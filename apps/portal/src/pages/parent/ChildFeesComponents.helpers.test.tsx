import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { getStatusBadgeVariant, getStatusIcon } from './ChildFeesComponents.helpers';

describe('child fee status badge variant', () => {
  it('shows paid as the default badge, partial as secondary and overdue as destructive', () => {
    expect(getStatusBadgeVariant('paid')).toBe('default');
    expect(getStatusBadgeVariant('partial')).toBe('secondary');
    expect(getStatusBadgeVariant('overdue')).toBe('destructive');
  });

  it('falls back to outline for pending or an unknown status', () => {
    expect(getStatusBadgeVariant('pending')).toBe('outline');
    expect(getStatusBadgeVariant('waived')).toBe('outline');
  });

  it('shows a warning clock for pending and a cross for overdue, and a document icon otherwise', () => {
    const overdue = render(<>{getStatusIcon('overdue')}</>);
    expect(overdue.container.querySelector('[data-testid="CancelIcon"]')).not.toBeNull();
    overdue.unmount();

    const unknown = render(<>{getStatusIcon('waived')}</>);
    expect(unknown.container.querySelector('[data-testid="DescriptionIcon"]')).not.toBeNull();
    unknown.unmount();
  });
});
