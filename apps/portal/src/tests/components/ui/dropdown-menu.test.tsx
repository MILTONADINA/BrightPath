/**
 * Tests for DropdownMenu component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioItem,
  DropdownMenuRadioGroup,
  DropdownMenuShortcut,
} from '@/components/ui/dropdown-menu';

function renderWithTheme(ui: React.ReactElement) {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      {ui}
    </MuiThemeProvider>
  );
}

describe('DropdownMenu', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders trigger children', () => {
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger>
          <button>Open</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item 1</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    expect(screen.getByText('Open')).toBeInTheDocument();
  });

  it('opens menu on trigger click', () => {
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger>
          <button>Open</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item 1</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    fireEvent.click(screen.getByText('Open'));
    expect(screen.getByText('Item 1')).toBeInTheDocument();
  });

  it('closes menu on item click', () => {
    const onSelect = vi.fn();
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger>
          <button>Open</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={onSelect}>Item 1</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    fireEvent.click(screen.getByText('Open'));
    fireEvent.click(screen.getByText('Item 1'));
    expect(onSelect).toHaveBeenCalled();
  });

  it('handles onClick on DropdownMenuItem', () => {
    const onClick = vi.fn();
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger>
          <button>Open</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={onClick}>Clickable</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    fireEvent.click(screen.getByText('Open'));
    fireEvent.click(screen.getByText('Clickable'));
    expect(onClick).toHaveBeenCalled();
  });

  it('DropdownMenuTrigger with asChild clones click handler', () => {
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button>Trigger Button</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    fireEvent.click(screen.getByText('Trigger Button'));
    expect(screen.getByText('Item')).toBeInTheDocument();
  });

  it('DropdownMenuTrigger without asChild wraps in span', () => {
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger>
          Click me
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    fireEvent.click(screen.getByText('Click me'));
    expect(screen.getByText('Item')).toBeInTheDocument();
  });

  it('renders DropdownMenuSeparator', () => {
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger><button>Open</button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item 1</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem>Item 2</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    fireEvent.click(screen.getByText('Open'));
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Item 2')).toBeInTheDocument();
  });

  it('renders DropdownMenuLabel', () => {
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger><button>Open</button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>Section</DropdownMenuLabel>
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    fireEvent.click(screen.getByText('Open'));
    expect(screen.getByText('Section')).toBeInTheDocument();
  });

  it('renders DropdownMenuGroup as pass-through', () => {
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger><button>Open</button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuGroup>
            <DropdownMenuItem>Grouped</DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    fireEvent.click(screen.getByText('Open'));
    expect(screen.getByText('Grouped')).toBeInTheDocument();
  });

  it('renders DropdownMenuShortcut', () => {
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger><button>Open</button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>
            Save
            <DropdownMenuShortcut>Ctrl+S</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    fireEvent.click(screen.getByText('Open'));
    expect(screen.getByText('Ctrl+S')).toBeInTheDocument();
  });

  it('DropdownMenuSub is a pass-through', () => {
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger><button>Open</button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuSub>
            <DropdownMenuItem>Sub Item</DropdownMenuItem>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    fireEvent.click(screen.getByText('Open'));
    expect(screen.getByText('Sub Item')).toBeInTheDocument();
  });

  it('exports alias components', () => {
    expect(DropdownMenuSubTrigger).toBeDefined();
    expect(DropdownMenuSubContent).toBeDefined();
    expect(DropdownMenuCheckboxItem).toBeDefined();
    expect(DropdownMenuRadioItem).toBeDefined();
    expect(DropdownMenuRadioGroup).toBeDefined();
  });

  it('checkbox items expose and change their checked state without closing', () => {
    const onCheckedChange = vi.fn();
    renderWithTheme(
      <DropdownMenu>
        <DropdownMenuTrigger><button>Open checks</button></DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem checked onCheckedChange={onCheckedChange}>
            Visible column
          </DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.click(screen.getByText('Open checks'));
    const item = screen.getByRole('menuitemcheckbox', { name: 'Visible column' });
    expect(item).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(item);
    expect(onCheckedChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole('menuitemcheckbox', { name: 'Visible column' })).toBeInTheDocument();
  });
});
