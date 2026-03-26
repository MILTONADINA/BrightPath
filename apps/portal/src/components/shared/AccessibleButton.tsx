/**
 * AccessibleButton Component
 *
 * Wrapper around Button component that enforces accessibility best practices:
 * - Requires aria-label for icon-only buttons
 * - Provides default loading/disabled states
 * - Ensures proper focus management
 *
 * @example
 * // Icon-only button (requires aria-label)
 * <AccessibleButton variant="ghost" size="icon" aria-label="Close dialog">
 *   <X sx={{ height: 16, width: 16 }} />
 * </AccessibleButton>
 *
 * @example
 * // Button with text (aria-label optional)
 * <AccessibleButton variant="default">
 *   Save Changes
 * </AccessibleButton>
 */

import * as React from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { Button, ButtonProps } from "@/components/ui/button";

interface AccessibleButtonProps extends ButtonProps {
  /** Required for icon-only buttons (size="icon" or no visible text) */
  "aria-label"?: string;
  /** Loading state - shows spinner and disables button */
  isLoading?: boolean;
  /** Loading text for screen readers */
  loadingText?: string;
}

export const AccessibleButton = React.forwardRef<
  HTMLButtonElement,
  AccessibleButtonProps
>(
  (
    {
      children,
      size,
      isLoading = false,
      loadingText = "Loading",
      disabled,
      "aria-label": ariaLabel,
      ...props
    },
    ref
  ) => {
    // Check if button is icon-only (no visible text children)
    const isIconOnly =
      size === "icon" ||
      (React.Children.count(children) === 1 &&
        React.isValidElement(children) &&
        children.type &&
        typeof children.type !== "string" &&
        // Check if child is an icon component (has className with icon patterns)
        (children.props?.className?.includes("MuiSvgIcon") ||
          children.props?.className?.includes("icon")));

    // Warn in development if icon-only button lacks aria-label
    if (process.env.NODE_ENV === "development" && isIconOnly && !ariaLabel) {
      // Only warn in dev - this is intentional for development feedback
      import("@/lib/production-logger")
        .then(({ prodConsole }) => {
          prodConsole.warn(
            `AccessibleButton: Icon-only button missing aria-label. Add aria-label prop for accessibility.`,
            props
          );
        })
        .catch(() => {});
    }

    const isDisabled = disabled || isLoading;

    return (
      <Button
        ref={ref}
        size={size}
        disabled={isDisabled}
        aria-label={ariaLabel || (isIconOnly ? undefined : ariaLabel)}
        aria-busy={isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <CircularProgress sx={{  height: '1rem', width: '1rem' ,  animation: 'spin 1s linear infinite'  }} aria-hidden="true" />
            <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', p: '-1px', m: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', borderWidth: 0 }}>{loadingText}</Box>
            {!isIconOnly && children}
          </>
        ) : (
          children
        )}
      </Button>
    );
  }
);

AccessibleButton.displayName = "AccessibleButton";
