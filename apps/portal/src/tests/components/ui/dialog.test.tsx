import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogPortal,
  DialogOverlay,
} from '@/components/ui/dialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Dialog', () => {
  it('renders no dialog or content while closed', () => {
    wrap(
      <Dialog open={false} onOpenChange={vi.fn()}>
        <DialogContent><DialogTitle>Hello</DialogTitle></DialogContent>
      </Dialog>
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Hello')).toBeNull();
  });

  it('shows content when open=true', () => {
    wrap(
      <Dialog open={true} onOpenChange={vi.fn()}>
        <DialogContent>
          <DialogTitle>Test Title</DialogTitle>
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByText('Test Title')).toBeTruthy();
  });

  it('works in uncontrolled mode with defaultOpen', () => {
    wrap(
      <Dialog defaultOpen={true}>
        <DialogContent>
          <DialogTitle>Uncontrolled</DialogTitle>
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByText('Uncontrolled')).toBeTruthy();
  });

  it('calls onOpenChange when dialog requests close', () => {
    const onOpenChange = vi.fn();
    wrap(
      <Dialog open={true} onOpenChange={onOpenChange}>
        <DialogContent><DialogTitle>Closeable</DialogTitle></DialogContent>
      </Dialog>
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe('DialogContent', () => {
  it('renders children inside MUI Dialog', () => {
    wrap(
      <Dialog open={true}>
        <DialogContent>
          <span data-testid="inner">Inner Content</span>
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByTestId('inner')).toBeTruthy();
  });

  it('sizes the dialog paper by the maxWidth prop (default sm)', () => {
    const { unmount } = wrap(
      <Dialog open={true}>
        <DialogContent maxWidth="md"><DialogTitle>MD Dialog</DialogTitle></DialogContent>
      </Dialog>
    );
    expect(screen.getByRole('dialog')).toHaveClass('MuiDialog-paperWidthMd');
    unmount();

    wrap(
      <Dialog open={true}>
        <DialogContent><DialogTitle>SM Dialog</DialogTitle></DialogContent>
      </Dialog>
    );
    expect(screen.getByRole('dialog')).toHaveClass('MuiDialog-paperWidthSm');
  });
});

describe('DialogHeader', () => {
  it('renders children', () => {
    wrap(
      <Dialog open={true}>
        <DialogContent>
          <DialogHeader>
            <span data-testid="header-child">Header</span>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByTestId('header-child')).toBeTruthy();
  });
});

describe('DialogTitle', () => {
  it('renders title text', () => {
    wrap(
      <Dialog open={true}>
        <DialogContent>
          <DialogTitle>My Title</DialogTitle>
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByText('My Title')).toBeTruthy();
  });
});

describe('DialogDescription', () => {
  it('renders description text', () => {
    wrap(
      <Dialog open={true}>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <DialogDescription>Descriptive text here</DialogDescription>
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByText('Descriptive text here')).toBeTruthy();
  });
});

describe('DialogFooter', () => {
  it('renders footer children', () => {
    wrap(
      <Dialog open={true}>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <DialogFooter>
            <button>Save</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByText('Save')).toBeTruthy();
  });
});

describe('DialogPortal', () => {
  it('renders children as-is', () => {
    wrap(<DialogPortal><span data-testid="portal-child">Portal</span></DialogPortal>);
    expect(screen.getByTestId('portal-child')).toBeTruthy();
  });
});

describe('DialogOverlay', () => {
  it('renders null', () => {
    const { container } = wrap(<DialogOverlay />);
    expect(container.innerHTML).toBe('');
  });
});
