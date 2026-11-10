import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { Textarea } from '@/components/ui/textarea';

describe('Textarea sx forwarding', () => {
  it('forwards sx to the MUI input root without dropping the shim defaults', () => {
    const { container } = render(
      <Textarea aria-label="notes" sx={{ backgroundColor: 'rgb(0, 128, 0)' }} />
    );
    const root = container.querySelector('.MuiInputBase-root');
    expect(root).toHaveStyle({ backgroundColor: 'rgb(0, 128, 0)' });
    expect(screen.getByLabelText('notes')).toHaveStyle({ resize: 'vertical' });
  });

  it('does not leak sx onto the native textarea as an attribute', () => {
    render(<Textarea aria-label="notes" sx={{ color: 'rgb(255, 0, 0)' }} />);
    expect(screen.getByLabelText('notes')).not.toHaveAttribute('sx');
  });
});
