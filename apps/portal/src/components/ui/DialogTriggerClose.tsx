/**
 * DialogTrigger and DialogClose components — extracted from dialog.tsx
 */

import * as React from "react";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import { DialogContext } from "./dialog-context";

// ---------------------------------------------------------------------------
// DialogTrigger — renders its child (or a wrapper div) and opens the dialog
// ---------------------------------------------------------------------------

export interface DialogTriggerProps {
  children: React.ReactNode;
  /** When true, merges props into the single child element instead of wrapping */
  asChild?: boolean;
  className?: string;
  onClick?: React.MouseEventHandler;
}

export const DialogTrigger = ({
  children,
  asChild,
  className,
  onClick,
  ...rest
}: DialogTriggerProps) => {
  const { setOpen } = React.useContext(DialogContext);

  const handleClick: React.MouseEventHandler = (e) => {
    onClick?.(e);
    setOpen(true);
  };

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<
      React.HTMLAttributes<HTMLElement>
    >;
    return React.cloneElement(child, {
      ...rest,
      className: [child.props.className, className].filter(Boolean).join(" ") || undefined,
      onClick: (e: React.MouseEvent<HTMLElement>) => {
        (child.props.onClick as React.MouseEventHandler<HTMLElement> | undefined)?.(e);
        handleClick(e);
      },
    });
  }

  const handleKeyDown: React.KeyboardEventHandler = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClick(e as unknown as React.MouseEvent);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      className={className}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      {children}
    </div>
  );
};

// ---------------------------------------------------------------------------
// DialogClose — icon button (or custom child) that closes the dialog
// ---------------------------------------------------------------------------

export interface DialogCloseProps {
  children?: React.ReactNode;
  /** When true, merges close behaviour into the single child element */
  asChild?: boolean;
  className?: string;
  onClick?: React.MouseEventHandler;
}

export const DialogClose = ({
  children,
  asChild,
  className,
  onClick,
  ...rest
}: DialogCloseProps) => {
  const { setOpen } = React.useContext(DialogContext);

  const handleClick: React.MouseEventHandler = (e) => {
    onClick?.(e);
    setOpen(false);
  };

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<
      React.HTMLAttributes<HTMLElement>
    >;
    return React.cloneElement(child, {
      ...rest,
      className: [child.props.className, className].filter(Boolean).join(" ") || undefined,
      onClick: (e: React.MouseEvent<HTMLElement>) => {
        (child.props.onClick as React.MouseEventHandler<HTMLElement> | undefined)?.(e);
        handleClick(e);
      },
    });
  }

  // Default: render a close icon button (matches the original DialogClose design)
  return (
    <IconButton
      aria-label="close"
      className={className}
      onClick={handleClick}
      sx={{
        position: "absolute",
        right: 8,
        top: 8,
        color: "text.secondary",
      }}
      {...rest}
    >
      {children ?? <CloseIcon />}
    </IconButton>
  );
};
