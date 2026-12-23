import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Progress } from '@/components/ui/progress';

const bar = () => screen.getByRole('progressbar');

describe('Progress', () => {
  it('defaults to 0% with the accessible name "Progress"', () => {
    render(<Progress />);
    expect(screen.getByRole('progressbar', { name: 'Progress' })).toHaveAttribute('aria-valuenow', '0');
  });

  it.each([
    [50, undefined, '50'],
    [0, undefined, '0'],
    [100, undefined, '100'],
    [5, 10, '50'],
    [3, 4, '75'],
  ])('reports value=%s max=%s as %s%%', (value, max, expected) => {
    render(<Progress value={value} max={max} />);
    expect(bar()).toHaveAttribute('aria-valuenow', expected);
  });

  it('clamps a value above max to 100', () => {
    render(<Progress value={150} max={100} />);
    expect(bar()).toHaveAttribute('aria-valuenow', '100');
  });

  it('clamps a negative value to 0', () => {
    render(<Progress value={-10} />);
    expect(bar()).toHaveAttribute('aria-valuenow', '0');
  });

  it('reports 0 when max is 0 instead of dividing by zero', () => {
    render(<Progress value={50} max={0} />);
    expect(bar()).toHaveAttribute('aria-valuenow', '0');
  });

  it('forwards className to the progressbar element', () => {
    render(<Progress className="my-progress" value={10} />);
    expect(bar()).toHaveClass('my-progress');
  });

  it('keeps a caller-supplied accessible name instead of the default', () => {
    render(<Progress value={60} aria-label="Upload progress" />);
    expect(screen.getByRole('progressbar', { name: 'Upload progress' })).toHaveAttribute('aria-valuenow', '60');
    expect(screen.queryByRole('progressbar', { name: 'Progress' })).toBeNull();
  });

  it('does not add a default name when labelled by another element', () => {
    render(
      <>
        <span id="lbl">Term completion</span>
        <Progress value={75} aria-labelledby="lbl" />
      </>,
    );
    expect(screen.getByRole('progressbar', { name: 'Term completion' })).not.toHaveAttribute('aria-label');
  });
});
