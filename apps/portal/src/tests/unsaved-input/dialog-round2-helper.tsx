import { expect } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

export async function stayInDialog(closeName = 'Cancel') {
  const dialog = screen.getByRole('dialog');
  for (const attempt of ['close', 'escape', 'backdrop', 'route']) {
    if (attempt === 'close') fireEvent.click(screen.getByRole('button', { name: closeName }));
    if (attempt === 'escape') fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    if (attempt === 'backdrop') {
      const container = dialog.closest('.MuiDialog-container');
      expect(container).not.toBeNull();
      if (container) { fireEvent.mouseDown(container); fireEvent.click(container); }
    }
    if (attempt === 'route') fireEvent.click(screen.getByText('Leave editor'));
    fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
    expect(screen.queryByText('Destination')).not.toBeInTheDocument();
  }
}
