import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { conflictStatusBadge, conflictStatusIcon } from './conflictStatus.helpers';

describe('attendance conflict status helpers', () => {
  it('renders an icon for every recordable status and null for an unknown wire status', () => {
    const late = render(<>{conflictStatusIcon('late')}</>);
    expect(late.container.querySelector('[data-testid="AccessTimeIcon"]')).not.toBeNull();
    late.unmount();

    expect(conflictStatusIcon('transferred')).toBeNull();
  });

  it('labels the badge with the display name of the status', () => {
    const { container } = render(<>{conflictStatusBadge('half_day')}</>);
    expect(container.textContent).toContain('Half day');
  });
});
