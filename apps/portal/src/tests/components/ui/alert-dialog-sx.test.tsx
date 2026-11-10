import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { AlertDialogAction } from '@/components/ui/alert-dialog';

describe('AlertDialogAction sx forwarding', () => {
  it('forwards sx to the MUI button root', () => {
    render(
      <AlertDialogAction sx={{ backgroundColor: 'rgb(255, 0, 0)' }}>Delete</AlertDialogAction>
    );
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveStyle({
      backgroundColor: 'rgb(255, 0, 0)',
    });
  });
});
