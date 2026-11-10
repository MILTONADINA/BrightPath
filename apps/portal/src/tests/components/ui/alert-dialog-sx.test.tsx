import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { AlertDialogAction, AlertDialogTitle } from '@/components/ui/alert-dialog';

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

describe('AlertDialogTitle sx forwarding', () => {
  it('forwards sx to the MUI dialog title', () => {
    render(<AlertDialogTitle sx={{ color: 'rgb(255, 0, 0)' }}>Confirm</AlertDialogTitle>);
    expect(screen.getByText('Confirm')).toHaveStyle({ color: 'rgb(255, 0, 0)' });
  });
});
