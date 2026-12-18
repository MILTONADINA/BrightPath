import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ResponsiveTable } from '@/components/ui/responsive-table';

describe('ResponsiveTable', () => {
  it('renders the table inside a class-tagged wrapper with the horizontal-scroll hint', () => {
    const { container } = render(
      <ResponsiveTable className="grades-table">
        <table><tbody><tr><td>Amina</td></tr></tbody></table>
      </ResponsiveTable>,
    );
    expect(container.querySelector('.grades-table')).toContainElement(screen.getByText('Amina'));
    expect(screen.getByText('Scroll horizontally to see more')).toBeInTheDocument();
  });
});
