/**
 * Tests for DialogTrigger and DialogClose components
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';
import { DialogContext } from '@/components/ui/dialog';
import { DialogTrigger, DialogClose } from '@/components/ui/DialogTriggerClose';

function renderWithTheme(ui: React.ReactElement) {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      {ui}
    </MuiThemeProvider>
  );
}

describe('DialogTrigger', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders children inside a button-role wrapper', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: false, setOpen }}>
        <DialogTrigger>Open Dialog</DialogTrigger>
      </DialogContext.Provider>
    );
    expect(screen.getByText('Open Dialog')).toBeInTheDocument();
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('calls setOpen(true) on click', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: false, setOpen }}>
        <DialogTrigger>Open</DialogTrigger>
      </DialogContext.Provider>
    );
    fireEvent.click(screen.getByText('Open'));
    expect(setOpen).toHaveBeenCalledWith(true);
  });

  it('calls custom onClick handler', () => {
    const setOpen = vi.fn();
    const onClick = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: false, setOpen }}>
        <DialogTrigger onClick={onClick}>Open</DialogTrigger>
      </DialogContext.Provider>
    );
    fireEvent.click(screen.getByText('Open'));
    expect(onClick).toHaveBeenCalled();
    expect(setOpen).toHaveBeenCalledWith(true);
  });

  it('supports asChild by cloning click handler into child element', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: false, setOpen }}>
        <DialogTrigger asChild>
          <button>Trigger Button</button>
        </DialogTrigger>
      </DialogContext.Provider>
    );
    fireEvent.click(screen.getByText('Trigger Button'));
    expect(setOpen).toHaveBeenCalledWith(true);
  });

  it('asChild merges classNames', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: false, setOpen }}>
        <DialogTrigger asChild className="trigger-class">
          <button className="child-class">Trigger</button>
        </DialogTrigger>
      </DialogContext.Provider>
    );
    const btn = screen.getByText('Trigger');
    expect(btn.className).toContain('child-class');
    expect(btn.className).toContain('trigger-class');
  });

  it('asChild calls existing child onClick', () => {
    const setOpen = vi.fn();
    const childOnClick = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: false, setOpen }}>
        <DialogTrigger asChild>
          <button onClick={childOnClick}>Click</button>
        </DialogTrigger>
      </DialogContext.Provider>
    );
    fireEvent.click(screen.getByText('Click'));
    expect(childOnClick).toHaveBeenCalled();
    expect(setOpen).toHaveBeenCalledWith(true);
  });

  it('supports keyboard activation with Enter', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: false, setOpen }}>
        <DialogTrigger>Keyboard</DialogTrigger>
      </DialogContext.Provider>
    );
    fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' });
    expect(setOpen).toHaveBeenCalledWith(true);
  });

  it('supports keyboard activation with Space', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: false, setOpen }}>
        <DialogTrigger>Keyboard</DialogTrigger>
      </DialogContext.Provider>
    );
    fireEvent.keyDown(screen.getByRole('button'), { key: ' ' });
    expect(setOpen).toHaveBeenCalledWith(true);
  });

  it('does not activate on other keys', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: false, setOpen }}>
        <DialogTrigger>Keyboard</DialogTrigger>
      </DialogContext.Provider>
    );
    fireEvent.keyDown(screen.getByRole('button'), { key: 'Tab' });
    expect(setOpen).not.toHaveBeenCalled();
  });
});

describe('DialogClose', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders default close button with close icon', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: true, setOpen }}>
        <DialogClose />
      </DialogContext.Provider>
    );
    const closeBtn = screen.getByLabelText('close');
    expect(closeBtn).toBeInTheDocument();
  });

  it('calls setOpen(false) on click', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: true, setOpen }}>
        <DialogClose />
      </DialogContext.Provider>
    );
    fireEvent.click(screen.getByLabelText('close'));
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it('calls custom onClick handler', () => {
    const setOpen = vi.fn();
    const onClick = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: true, setOpen }}>
        <DialogClose onClick={onClick} />
      </DialogContext.Provider>
    );
    fireEvent.click(screen.getByLabelText('close'));
    expect(onClick).toHaveBeenCalled();
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it('renders custom children', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: true, setOpen }}>
        <DialogClose>Close me</DialogClose>
      </DialogContext.Provider>
    );
    expect(screen.getByText('Close me')).toBeInTheDocument();
  });

  it('supports asChild by cloning close handler into child element', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: true, setOpen }}>
        <DialogClose asChild>
          <button>Cancel</button>
        </DialogClose>
      </DialogContext.Provider>
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(setOpen).toHaveBeenCalledWith(false);
  });

  it('asChild merges classNames', () => {
    const setOpen = vi.fn();
    renderWithTheme(
      <DialogContext.Provider value={{ open: true, setOpen }}>
        <DialogClose asChild className="close-class">
          <button className="btn-class">Cancel</button>
        </DialogClose>
      </DialogContext.Provider>
    );
    const btn = screen.getByText('Cancel');
    expect(btn.className).toContain('btn-class');
    expect(btn.className).toContain('close-class');
  });
});
