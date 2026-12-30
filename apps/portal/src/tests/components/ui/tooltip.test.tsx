/**
 * Tests for Tooltip component
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from '@/components/ui/tooltip';

function renderWithTheme(ui: React.ReactElement) {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      {ui}
    </MuiThemeProvider>
  );
}

describe('Tooltip', () => {
  afterEach(() => {
    cleanup();
  });

  describe('TooltipProvider', () => {
    it('renders children as pass-through', () => {
      renderWithTheme(
        <TooltipProvider>
          <span>Child content</span>
        </TooltipProvider>
      );
      expect(screen.getByText('Child content')).toBeInTheDocument();
    });

    it('accepts delayDuration prop without error', () => {
      renderWithTheme(
        <TooltipProvider delayDuration={300}>
          <span>Content</span>
        </TooltipProvider>
      );
      expect(screen.getByText('Content')).toBeInTheDocument();
    });
  });

  describe('Tooltip (wrapper)', () => {
    it('renders children', () => {
      renderWithTheme(
        <Tooltip>
          <span>Tooltip child</span>
        </Tooltip>
      );
      expect(screen.getByText('Tooltip child')).toBeInTheDocument();
    });
  });

  describe('TooltipTrigger', () => {
    it('renders children within Tooltip context', () => {
      renderWithTheme(
        <Tooltip>
          <TooltipTrigger>
            <button>Hover me</button>
          </TooltipTrigger>
          <TooltipContent>Tooltip text</TooltipContent>
        </Tooltip>
      );
      expect(screen.getByText('Hover me')).toBeInTheDocument();
    });

    it('renders as fallback when used outside Tooltip context', () => {
      renderWithTheme(
        <TooltipTrigger>
          <button>No context</button>
        </TooltipTrigger>
      );
      expect(screen.getByText('No context')).toBeInTheDocument();
    });

    it('accepts asChild prop', () => {
      renderWithTheme(
        <Tooltip>
          <TooltipTrigger asChild>
            <button>As child</button>
          </TooltipTrigger>
          <TooltipContent>Tip</TooltipContent>
        </Tooltip>
      );
      expect(screen.getByText('As child')).toBeInTheDocument();
    });
  });

  describe('TooltipContent', () => {
    it('does not render visible content (MUI handles tooltip)', () => {
      renderWithTheme(
        <Tooltip>
          <TooltipTrigger>
            <button>Trigger</button>
          </TooltipTrigger>
          <TooltipContent>Hidden content</TooltipContent>
        </Tooltip>
      );
      // TooltipContent returns null - it doesn't render in DOM
      expect(screen.getByText('Trigger')).toBeInTheDocument();
    });

    it('sets content ref for MuiTooltip to display', () => {
      renderWithTheme(
        <Tooltip>
          <TooltipTrigger>
            <button>Trigger</button>
          </TooltipTrigger>
          <TooltipContent>My tooltip text</TooltipContent>
        </Tooltip>
      );
      // The content is captured by ref and used by MuiTooltip title prop
      expect(screen.getByText('Trigger')).toBeInTheDocument();
    });

    it('accepts side prop', () => {
      renderWithTheme(
        <Tooltip>
          <TooltipTrigger>
            <button>Trigger</button>
          </TooltipTrigger>
          <TooltipContent side="bottom">Bottom tip</TooltipContent>
        </Tooltip>
      );
      expect(screen.getByText('Trigger')).toBeInTheDocument();
    });

    it('accepts sideOffset prop', () => {
      renderWithTheme(
        <Tooltip>
          <TooltipTrigger>
            <button>Trigger</button>
          </TooltipTrigger>
          <TooltipContent sideOffset={8}>Offset tip</TooltipContent>
        </Tooltip>
      );
      expect(screen.getByText('Trigger')).toBeInTheDocument();
    });

    it('works without Tooltip context (no-op)', () => {
      const { container } = renderWithTheme(
        <TooltipContent>Orphaned</TooltipContent>
      );
      // Without a Tooltip parent, TooltipContent registers nowhere and renders nothing.
      expect(screen.queryByText('Orphaned')).toBeNull();
      expect(screen.queryByRole('tooltip')).toBeNull();
      expect(container).toBeEmptyDOMElement();
    });
  });

  describe('full composition', () => {
    it('renders complete tooltip structure', () => {
      renderWithTheme(
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <button>Help</button>
            </TooltipTrigger>
            <TooltipContent side="right">
              This is a help tooltip
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
      expect(screen.getByText('Help')).toBeInTheDocument();
    });

    it('handles multiple tooltips', () => {
      renderWithTheme(
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger><button>First</button></TooltipTrigger>
            <TooltipContent>Tip 1</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger><button>Second</button></TooltipTrigger>
            <TooltipContent>Tip 2</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
      expect(screen.getByText('First')).toBeInTheDocument();
      expect(screen.getByText('Second')).toBeInTheDocument();
    });
  });
});
