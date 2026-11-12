/**
 * Tests for Sheet (Drawer) UI component
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
  SheetBody,
  SheetWithContent,
} from '@/components/ui/sheet';

describe('Sheet components', () => {
  afterEach(() => {
    cleanup();
  });

  const renderWithTheme = (ui: React.ReactElement) => {
    return render(
      <MuiThemeProvider theme={lightTheme}>{ui}</MuiThemeProvider>,
    );
  };

  describe('Sheet (provider)', () => {
    it('renders children', () => {
      renderWithTheme(
        <Sheet><div data-testid="child">Hello</div></Sheet>,
      );
      expect(screen.getByTestId('child')).toBeTruthy();
    });

    it('starts with defaultOpen=false by default', () => {
      renderWithTheme(
        <Sheet><SheetContent><div data-testid="content">Content</div></SheetContent></Sheet>,
      );
      // Drawer should not be visible when closed
      expect(screen.queryByTestId('content')).toBeNull();
    });

    it('accepts controlled open prop', () => {
      renderWithTheme(
        <Sheet open><SheetContent><div data-testid="content">Content</div></SheetContent></Sheet>,
      );
      expect(screen.getByTestId('content')).toBeTruthy();
    });

    it('calls onOpenChange callback', () => {
      const onOpenChange = vi.fn();
      renderWithTheme(
        <Sheet onOpenChange={onOpenChange}><SheetTrigger><span>Open</span></SheetTrigger><SheetContent><div>Content</div></SheetContent></Sheet>,
      );
      fireEvent.click(screen.getByText('Open'));
      expect(onOpenChange).toHaveBeenCalledWith(true);
    });
  });

  describe('SheetTrigger', () => {
    it('opens sheet on click', () => {
      renderWithTheme(
        <Sheet><SheetTrigger><span>Open Sheet</span></SheetTrigger><SheetContent><div data-testid="content">Content</div></SheetContent></Sheet>,
      );
      fireEvent.click(screen.getByText('Open Sheet'));
      expect(screen.getByTestId('content')).toBeTruthy();
    });

    it('supports keyboard activation with Enter key', () => {
      renderWithTheme(
        <Sheet><SheetTrigger>Open Sheet</SheetTrigger><SheetContent><div data-testid="content">Content</div></SheetContent></Sheet>,
      );
      fireEvent.keyDown(screen.getByText('Open Sheet'), { key: 'Enter' });
      expect(screen.getByTestId('content')).toBeTruthy();
    });

    it('supports keyboard activation with Space key', () => {
      renderWithTheme(
        <Sheet><SheetTrigger>Open Sheet</SheetTrigger><SheetContent><div data-testid="content">Content</div></SheetContent></Sheet>,
      );
      fireEvent.keyDown(screen.getByText('Open Sheet'), { key: ' ' });
      expect(screen.getByTestId('content')).toBeTruthy();
    });

    it('supports asChild with cloneElement', () => {
      const childOnClick = vi.fn();
      renderWithTheme(
        <Sheet><SheetTrigger asChild><button onClick={childOnClick}>Custom Button</button></SheetTrigger><SheetContent><div data-testid="content">Content</div></SheetContent></Sheet>,
      );
      fireEvent.click(screen.getByText('Custom Button'));
      expect(childOnClick).toHaveBeenCalled();
      expect(screen.getByTestId('content')).toBeTruthy();
    });

    it('renders with className', () => {
      renderWithTheme(
        <Sheet><SheetTrigger className="custom-class">Trigger</SheetTrigger></Sheet>,
      );
      expect(screen.getByText('Trigger').className).toContain('custom-class');
    });

    it('has correct role and tabIndex for accessibility', () => {
      renderWithTheme(
        <Sheet><SheetTrigger>Trigger</SheetTrigger></Sheet>,
      );
      const trigger = screen.getByText('Trigger');
      expect(trigger.getAttribute('role')).toBe('button');
      expect(trigger.getAttribute('tabindex')).toBe('0');
    });
  });

  describe('SheetContent', () => {
    it('renders with right anchor by default', () => {
      renderWithTheme(
        <Sheet open><SheetContent><div data-testid="inner">Inner</div></SheetContent></Sheet>,
      );
      expect(screen.getByTestId('inner')).toBeTruthy();
    });

    it('renders close button', () => {
      renderWithTheme(
        <Sheet open><SheetContent><div>Content</div></SheetContent></Sheet>,
      );
      expect(screen.getByLabelText('close')).toBeTruthy();
    });

    it('closes on close button click', () => {
      const onOpenChange = vi.fn();
      renderWithTheme(
        <Sheet open onOpenChange={onOpenChange}><SheetContent><div>Content</div></SheetContent></Sheet>,
      );
      fireEvent.click(screen.getByLabelText('close'));
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('renders with custom side prop', () => {
      renderWithTheme(
        <Sheet open><SheetContent side="left"><div data-testid="left-content">Left</div></SheetContent></Sheet>,
      );
      expect(screen.getByTestId('left-content')).toBeTruthy();
    });

    it('applies className', () => {
      renderWithTheme(
        <Sheet open><SheetContent className="my-class"><div data-testid="classed">Classed</div></SheetContent></Sheet>,
      );
      expect(screen.getByTestId('classed').parentElement?.className).toContain('my-class');
    });
  });

  describe('SheetHeader', () => {
    it('renders children', () => {
      renderWithTheme(
        <SheetHeader><span>Header Content</span></SheetHeader>,
      );
      expect(screen.getByText('Header Content')).toBeTruthy();
    });

    it('applies className', () => {
      const { container } = renderWithTheme(
        <SheetHeader className="header-class"><span>H</span></SheetHeader>,
      );
      expect(container.querySelector('.header-class')).toBeTruthy();
    });
  });

  describe('SheetTitle', () => {
    it('renders as h6 typography', () => {
      renderWithTheme(
        <SheetTitle>My Title</SheetTitle>,
      );
      expect(screen.getByText('My Title')).toBeTruthy();
    });
  });

  describe('SheetDescription', () => {
    it('renders description text', () => {
      renderWithTheme(
        <SheetDescription>Some description</SheetDescription>,
      );
      expect(screen.getByText('Some description')).toBeTruthy();
    });
  });

  describe('SheetFooter', () => {
    it('renders footer children', () => {
      renderWithTheme(
        <SheetFooter><button>Save</button><button>Cancel</button></SheetFooter>,
      );
      expect(screen.getByText('Save')).toBeTruthy();
      expect(screen.getByText('Cancel')).toBeTruthy();
    });
  });

  describe('SheetClose', () => {
    it('calls setOpen(false) when clicked without custom onClick', () => {
      const onOpenChange = vi.fn();
      renderWithTheme(
        <Sheet open onOpenChange={onOpenChange}><SheetContent><SheetClose /></SheetContent></Sheet>,
      );
      // There are two close buttons (one from SheetContent, one from SheetClose)
      const closeButtons = screen.getAllByLabelText('close');
      expect(closeButtons.length).toBeGreaterThanOrEqual(2);
      fireEvent.click(closeButtons[1]);
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('calls custom onClick when provided', () => {
      const customClick = vi.fn();
      renderWithTheme(
        <Sheet open><SheetContent><SheetClose onClick={customClick} /></SheetContent></Sheet>,
      );
      const closeButtons = screen.getAllByLabelText('close');
      fireEvent.click(closeButtons[closeButtons.length - 1]);
      expect(customClick).toHaveBeenCalled();
    });
  });

  describe('SheetBody', () => {
    it('renders body content', () => {
      renderWithTheme(
        <SheetBody><p>Body text</p></SheetBody>,
      );
      expect(screen.getByText('Body text')).toBeTruthy();
    });

    it('applies className', () => {
      const { container } = renderWithTheme(
        <SheetBody className="body-cls"><p>Body</p></SheetBody>,
      );
      expect(container.querySelector('.body-cls')).toBeTruthy();
    });
  });

  describe('SheetWithContent (legacy)', () => {
    it('is the same as Sheet', () => {
      expect(SheetWithContent).toBe(Sheet);
    });
  });

  describe('uncontrolled mode', () => {
    it('opens and closes with internal state', () => {
      renderWithTheme(
        <Sheet><SheetTrigger>Open</SheetTrigger><SheetContent><div data-testid="uc-content">Uncontrolled</div></SheetContent></Sheet>,
      );
      expect(screen.queryByTestId('uc-content')).toBeNull();
      fireEvent.click(screen.getByText('Open'));
      expect(screen.getByTestId('uc-content')).toBeTruthy();
    });

    it('starts open with defaultOpen=true', () => {
      renderWithTheme(
        <Sheet defaultOpen><SheetContent><div data-testid="default-open">Default</div></SheetContent></Sheet>,
      );
      expect(screen.getByTestId('default-open')).toBeTruthy();
    });
  });
});
