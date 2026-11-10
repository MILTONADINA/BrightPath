import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { DialogDescription } from '@/components/ui/dialog';

describe('DialogDescription sx forwarding', () => {
  it('forwards sx to the MUI typography root and keeps the shim default', () => {
    render(<DialogDescription sx={{ fontSize: '2rem' }}>Muted text</DialogDescription>);
    const el = screen.getByText('Muted text');
    expect(el).toHaveStyle({ fontSize: '2rem' });
    expect(el).toHaveStyle({ marginTop: '4px' });
  });
});
