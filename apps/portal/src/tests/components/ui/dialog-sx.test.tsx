import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { DialogDescription, DialogTitle } from '@/components/ui/dialog';

describe('DialogDescription sx forwarding', () => {
  it('forwards sx to the MUI typography root and keeps the shim default', () => {
    render(<DialogDescription sx={{ fontSize: '2rem' }}>Muted text</DialogDescription>);
    const el = screen.getByText('Muted text');
    expect(el).toHaveStyle({ fontSize: '2rem' });
    expect(el).toHaveStyle({ marginTop: '4px' });
  });
});

describe('DialogTitle sx forwarding', () => {
  it('forwards sx to the MUI dialog title and keeps the shim default', () => {
    render(
      <DialogTitle id="t1" sx={{ color: 'rgb(255, 0, 0)' }}>
        Heading
      </DialogTitle>
    );
    const el = screen.getByText('Heading');
    expect(el).toHaveAttribute('id', 't1');
    expect(el).toHaveStyle({ color: 'rgb(255, 0, 0)' });
    expect(el).toHaveStyle({ fontWeight: '600' });
  });
});
