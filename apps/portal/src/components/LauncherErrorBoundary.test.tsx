import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LauncherErrorBoundary } from './LauncherErrorBoundary';

function Exploding(): never {
  throw new Error('launcher widget failed');
}

describe('LauncherErrorBoundary', () => {
  it('renders its children untouched when nothing throws', () => {
    render(
      <LauncherErrorBoundary>
        <p>Launcher ready</p>
      </LauncherErrorBoundary>,
    );
    expect(screen.getByText('Launcher ready')).toBeInTheDocument();
  });

  it('replaces a crashed subtree with a recoverable alert and a reload action', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <LauncherErrorBoundary>
          <Exploding />
        </LauncherErrorBoundary>,
      );
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('BrightPath could not load')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
      expect(screen.queryByText('launcher widget failed')).toBeNull();
    } finally {
      consoleError.mockRestore();
    }
  });
});
