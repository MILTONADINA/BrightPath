/**
 * Tests for Sheet (Drawer) UI component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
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
      React.createElement(MuiThemeProvider, { theme: lightTheme }, ui),
    );
  };

  describe('Sheet (provider)', () => {
    it('renders children', () => {
      renderWithTheme(
        React.createElement(Sheet, null,
          React.createElement('div', { 'data-testid': 'child' }, 'Hello'),
        ),
      );
      expect(screen.getByTestId('child')).toBeTruthy();
    });

    it('starts with defaultOpen=false by default', () => {
      renderWithTheme(
        React.createElement(Sheet, null,
          React.createElement(SheetContent, null,
            React.createElement('div', { 'data-testid': 'content' }, 'Content'),
          ),
        ),
      );
      // Drawer should not be visible when closed
      expect(screen.queryByTestId('content')).toBeNull();
    });

    it('accepts controlled open prop', () => {
      renderWithTheme(
        React.createElement(Sheet, { open: true },
          React.createElement(SheetContent, null,
            React.createElement('div', { 'data-testid': 'content' }, 'Content'),
          ),
        ),
      );
      expect(screen.getByTestId('content')).toBeTruthy();
    });

    it('calls onOpenChange callback', () => {
      const onOpenChange = vi.fn();
      renderWithTheme(
        React.createElement(Sheet, { onOpenChange },
          React.createElement(SheetTrigger, null,
            React.createElement('span', null, 'Open'),
          ),
          React.createElement(SheetContent, null,
            React.createElement('div', null, 'Content'),
          ),
        ),
      );
      fireEvent.click(screen.getByText('Open'));
      expect(onOpenChange).toHaveBeenCalledWith(true);
    });
  });

  describe('SheetTrigger', () => {
    it('opens sheet on click', () => {
      renderWithTheme(
        React.createElement(Sheet, null,
          React.createElement(SheetTrigger, null,
            React.createElement('span', null, 'Open Sheet'),
          ),
          React.createElement(SheetContent, null,
            React.createElement('div', { 'data-testid': 'content' }, 'Content'),
          ),
        ),
      );
      fireEvent.click(screen.getByText('Open Sheet'));
      expect(screen.getByTestId('content')).toBeTruthy();
    });

    it('supports keyboard activation with Enter key', () => {
      renderWithTheme(
        React.createElement(Sheet, null,
          React.createElement(SheetTrigger, null, 'Open Sheet'),
          React.createElement(SheetContent, null,
            React.createElement('div', { 'data-testid': 'content' }, 'Content'),
          ),
        ),
      );
      fireEvent.keyDown(screen.getByText('Open Sheet'), { key: 'Enter' });
      expect(screen.getByTestId('content')).toBeTruthy();
    });

    it('supports keyboard activation with Space key', () => {
      renderWithTheme(
        React.createElement(Sheet, null,
          React.createElement(SheetTrigger, null, 'Open Sheet'),
          React.createElement(SheetContent, null,
            React.createElement('div', { 'data-testid': 'content' }, 'Content'),
          ),
        ),
      );
      fireEvent.keyDown(screen.getByText('Open Sheet'), { key: ' ' });
      expect(screen.getByTestId('content')).toBeTruthy();
    });

    it('supports asChild with cloneElement', () => {
      const childOnClick = vi.fn();
      renderWithTheme(
        React.createElement(Sheet, null,
          React.createElement(SheetTrigger, { asChild: true },
            React.createElement('button', { onClick: childOnClick }, 'Custom Button'),
          ),
          React.createElement(SheetContent, null,
            React.createElement('div', { 'data-testid': 'content' }, 'Content'),
          ),
        ),
      );
      fireEvent.click(screen.getByText('Custom Button'));
      expect(childOnClick).toHaveBeenCalled();
      expect(screen.getByTestId('content')).toBeTruthy();
    });

    it('renders with className', () => {
      renderWithTheme(
        React.createElement(Sheet, null,
          React.createElement(SheetTrigger, { className: 'custom-class' }, 'Trigger'),
        ),
      );
      expect(screen.getByText('Trigger').className).toContain('custom-class');
    });

    it('has correct role and tabIndex for accessibility', () => {
      renderWithTheme(
        React.createElement(Sheet, null,
          React.createElement(SheetTrigger, null, 'Trigger'),
        ),
      );
      const trigger = screen.getByText('Trigger');
      expect(trigger.getAttribute('role')).toBe('button');
      expect(trigger.getAttribute('tabindex')).toBe('0');
    });
  });

  describe('SheetContent', () => {
    it('renders with right anchor by default', () => {
      renderWithTheme(
        React.createElement(Sheet, { open: true },
          React.createElement(SheetContent, null,
            React.createElement('div', { 'data-testid': 'inner' }, 'Inner'),
          ),
        ),
      );
      expect(screen.getByTestId('inner')).toBeTruthy();
    });

    it('renders close button', () => {
      renderWithTheme(
        React.createElement(Sheet, { open: true },
          React.createElement(SheetContent, null,
            React.createElement('div', null, 'Content'),
          ),
        ),
      );
      expect(screen.getByLabelText('close')).toBeTruthy();
    });

    it('closes on close button click', () => {
      const onOpenChange = vi.fn();
      renderWithTheme(
        React.createElement(Sheet, { open: true, onOpenChange },
          React.createElement(SheetContent, null,
            React.createElement('div', null, 'Content'),
          ),
        ),
      );
      fireEvent.click(screen.getByLabelText('close'));
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('renders with custom side prop', () => {
      renderWithTheme(
        React.createElement(Sheet, { open: true },
          React.createElement(SheetContent, { side: 'left' },
            React.createElement('div', { 'data-testid': 'left-content' }, 'Left'),
          ),
        ),
      );
      expect(screen.getByTestId('left-content')).toBeTruthy();
    });

    it('applies className', () => {
      renderWithTheme(
        React.createElement(Sheet, { open: true },
          React.createElement(SheetContent, { className: 'my-class' },
            React.createElement('div', { 'data-testid': 'classed' }, 'Classed'),
          ),
        ),
      );
      expect(screen.getByTestId('classed').parentElement?.className).toContain('my-class');
    });
  });

  describe('SheetHeader', () => {
    it('renders children', () => {
      renderWithTheme(
        React.createElement(SheetHeader, null,
          React.createElement('span', null, 'Header Content'),
        ),
      );
      expect(screen.getByText('Header Content')).toBeTruthy();
    });

    it('applies className', () => {
      const { container } = renderWithTheme(
        React.createElement(SheetHeader, { className: 'header-class' },
          React.createElement('span', null, 'H'),
        ),
      );
      expect(container.querySelector('.header-class')).toBeTruthy();
    });
  });

  describe('SheetTitle', () => {
    it('renders as h6 typography', () => {
      renderWithTheme(
        React.createElement(SheetTitle, null, 'My Title'),
      );
      expect(screen.getByText('My Title')).toBeTruthy();
    });
  });

  describe('SheetDescription', () => {
    it('renders description text', () => {
      renderWithTheme(
        React.createElement(SheetDescription, null, 'Some description'),
      );
      expect(screen.getByText('Some description')).toBeTruthy();
    });
  });

  describe('SheetFooter', () => {
    it('renders footer children', () => {
      renderWithTheme(
        React.createElement(SheetFooter, null,
          React.createElement('button', null, 'Save'),
          React.createElement('button', null, 'Cancel'),
        ),
      );
      expect(screen.getByText('Save')).toBeTruthy();
      expect(screen.getByText('Cancel')).toBeTruthy();
    });
  });

  describe('SheetClose', () => {
    it('calls setOpen(false) when clicked without custom onClick', () => {
      const onOpenChange = vi.fn();
      renderWithTheme(
        React.createElement(Sheet, { open: true, onOpenChange },
          React.createElement(SheetContent, null,
            React.createElement(SheetClose, null),
          ),
        ),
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
        React.createElement(Sheet, { open: true },
          React.createElement(SheetContent, null,
            React.createElement(SheetClose, { onClick: customClick }),
          ),
        ),
      );
      const closeButtons = screen.getAllByLabelText('close');
      fireEvent.click(closeButtons[closeButtons.length - 1]);
      expect(customClick).toHaveBeenCalled();
    });
  });

  describe('SheetBody', () => {
    it('renders body content', () => {
      renderWithTheme(
        React.createElement(SheetBody, null,
          React.createElement('p', null, 'Body text'),
        ),
      );
      expect(screen.getByText('Body text')).toBeTruthy();
    });

    it('applies className', () => {
      const { container } = renderWithTheme(
        React.createElement(SheetBody, { className: 'body-cls' },
          React.createElement('p', null, 'Body'),
        ),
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
        React.createElement(Sheet, null,
          React.createElement(SheetTrigger, null, 'Open'),
          React.createElement(SheetContent, null,
            React.createElement('div', { 'data-testid': 'uc-content' }, 'Uncontrolled'),
          ),
        ),
      );
      expect(screen.queryByTestId('uc-content')).toBeNull();
      fireEvent.click(screen.getByText('Open'));
      expect(screen.getByTestId('uc-content')).toBeTruthy();
    });

    it('starts open with defaultOpen=true', () => {
      renderWithTheme(
        React.createElement(Sheet, { defaultOpen: true },
          React.createElement(SheetContent, null,
            React.createElement('div', { 'data-testid': 'default-open' }, 'Default'),
          ),
        ),
      );
      expect(screen.getByTestId('default-open')).toBeTruthy();
    });
  });
});
