import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Slider } from '@/components/ui/slider';

describe('Slider', () => {
  it('renders a slider at min 0 / max 100 by default', () => {
    render(<Slider defaultValue={[30]} />);
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-valuemin', '0');
    expect(slider).toHaveAttribute('aria-valuemax', '100');
    expect(slider).toHaveAttribute('aria-valuenow', '30');
  });

  it('reports keyboard changes as a one-element array to both onChange and onValueChange, honouring step', () => {
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    render(<Slider value={[40]} min={0} max={50} step={5} onChange={onChange} onValueChange={onValueChange} />);
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('aria-valuemax', '50');
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith([45]);
    expect(onValueChange).toHaveBeenCalledWith([45]);
  });

  it('renders one thumb per value for a range', () => {
    render(<Slider value={[20, 80]} />);
    const thumbs = screen.getAllByRole('slider');
    expect(thumbs.map((t) => t.getAttribute('aria-valuenow'))).toEqual(['20', '80']);
  });

  it('is disabled when disabled is set', () => {
    render(<Slider defaultValue={[10]} disabled />);
    expect(screen.getByRole('slider')).toBeDisabled();
  });
});
