import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';

const mocks = vi.hoisted(() => ({
  auth: { user: { id: 'u1' } as { id: string } | null, isLoading: false },
  capabilities: {
    isCapabilityLoading: false,
    allowed: new Set<string>(),
    canAccessRoute: vi.fn((_path: string) => false),
  },
  navigate: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    canAccessRoute: mocks.capabilities.canAccessRoute,
    isCapabilityLoading: mocks.capabilities.isCapabilityLoading,
  }),
}));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mocks.navigate };
});
vi.mock('@/components/ui/command', () => ({
  CommandDialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => open ? <div role="dialog">{children}</div> : null,
  CommandEmpty: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CommandGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CommandInput: ({ onValueChange, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { onValueChange?: (value: string) => void }) => (
    <input {...props} onChange={(event) => onValueChange?.(event.target.value)} />
  ),
  CommandItem: ({ children, onSelect }: { children: React.ReactNode; onSelect: () => void }) => <button onClick={onSelect}>{children}</button>,
  CommandList: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { CommandMenu } from '@/components/navigation/CommandMenu';

const commands = new Map([
  ['Students', '/students'],
  ['Invoices', '/finance/invoices'],
  ['Classes', '/classes'],
  ['Calendar', '/calendar'],
  ['Reports', '/analytics'],
  ['Messages', '/messaging/inbox'],
  ['Grades', '/grades/manager'],
  ['Settings', '/settings'],
]);

function openMenu() {
  fireEvent.keyDown(document, { key: 'k', ctrlKey: true });
  return screen.getByRole('dialog');
}

describe('CommandMenu', () => {
  beforeEach(() => {
    mocks.auth.user = { id: 'u1' };
    mocks.auth.isLoading = false;
    mocks.capabilities.isCapabilityLoading = false;
    mocks.capabilities.allowed = new Set();
    mocks.capabilities.canAccessRoute.mockReset();
    mocks.capabilities.canAccessRoute.mockImplementation((path: string) => mocks.capabilities.allowed.has(path));
    mocks.navigate.mockReset();
  });

  it('does not mount protected commands for a public user', () => {
    mocks.auth.user = null;

    const { container } = render(<CommandMenu />);
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });

    expect(container).toBeEmptyDOMElement();
    expect(mocks.capabilities.canAccessRoute).not.toHaveBeenCalled();
  });

  it.each([
    ['finance', ['/finance/invoices', '/analytics']],
    ['teacher', ['/classes', '/calendar', '/messaging/inbox', '/grades/manager']],
    ['school admin', [...commands.values()]],
  ])('mounts exactly the %s destinations approved by the canonical route check', (_role, allowedPaths) => {
    mocks.capabilities.allowed = new Set(allowedPaths);

    render(<CommandMenu />);
    const dialog = openMenu();

    for (const [label, path] of commands) {
      const expected = allowedPaths.includes(path);
      expect(within(dialog).queryByRole('button', { name: label }) !== null).toBe(expected);
    }
    expect(new Set(mocks.capabilities.canAccessRoute.mock.calls.map(([path]) => path))).toEqual(new Set(commands.values()));
  });

  it('keeps all commands unmounted until auth and capability loading finish', () => {
    mocks.capabilities.isCapabilityLoading = true;

    const { container } = render(<CommandMenu />);
    fireEvent.keyDown(document, { key: 'k', metaKey: true });

    expect(container).toBeEmptyDOMElement();
  });

  it('navigates only to the approved command destination', () => {
    mocks.capabilities.allowed = new Set(['/students']);

    render(<CommandMenu />);
    fireEvent.click(within(openMenu()).getByRole('button', { name: 'Students' }));

    expect(mocks.navigate).toHaveBeenCalledWith('/students');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('filters by labels and keywords and only shows empty state for no matches', () => {
    mocks.capabilities.allowed = new Set(commands.values());
    render(<CommandMenu />);
    const dialog = openMenu();
    expect(within(dialog).queryByText('No results found.')).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByPlaceholderText('Search or jump to...'), {
      target: { value: 'billing' },
    });
    expect(within(dialog).getByRole('button', { name: 'Invoices' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Students' })).not.toBeInTheDocument();
    expect(within(dialog).queryByText('No results found.')).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByPlaceholderText('Search or jump to...'), {
      target: { value: 'does-not-exist' },
    });
    expect(within(dialog).getByText('No results found.')).toBeInTheDocument();
    expect(within(dialog).queryAllByRole('button')).toHaveLength(0);
  });
});
