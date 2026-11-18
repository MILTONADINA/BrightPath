import * as React from "react";
import OutlinedInput, { OutlinedInputProps } from "@mui/material/OutlinedInput";
import { useTheme } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";

// Expose the same API surface as the former shadcn Textarea:
// all native textarea attributes + optional className.
// We map them onto MUI OutlinedInput (multiline) so consumers need no changes.

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  className?: string;
  /** Merged onto the OutlinedInput root after the default sizing. */
  sx?: SxProps<Theme>;
};

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      className,
      sx,
      style,
      rows,
      disabled,
      placeholder,
      value,
      defaultValue,
      onChange,
      onBlur,
      onFocus,
      readOnly,
      required,
      name,
      id,
      autoFocus,
      autoComplete,
      maxLength,
      minLength,
      spellCheck,
      tabIndex,
      ...rest
    },
    ref,
  ) => {
    const theme = useTheme();

    // Build the native inputProps from remaining HTML textarea attrs
    const inputProps: React.TextareaHTMLAttributes<HTMLTextAreaElement> = {
      readOnly,
      required,
      maxLength,
      minLength,
      spellCheck,
      tabIndex,
      style: { resize: "vertical", touchAction: "manipulation", ...style },
      ...rest,
    };

    // MUI OutlinedInput passes inputRef to the underlying <textarea>
    const muiProps: Partial<OutlinedInputProps> = {
      multiline: true,
      fullWidth: true,
      rows: rows ?? 4,
      disabled,
      placeholder,
      value,
      defaultValue,
      onChange: onChange as OutlinedInputProps["onChange"],
      onBlur: onBlur as OutlinedInputProps["onBlur"],
      onFocus: onFocus as OutlinedInputProps["onFocus"],
      name,
      id,
      autoFocus,
      autoComplete,
      inputRef: ref,
      className,
      inputProps,
      sx: [
        {
        minHeight: { xs: 160, sm: 80 },
        fontSize: { xs: "1.25rem", sm: "0.875rem" },
        px: { xs: 3, sm: 1.5 },
        py: { xs: 2, sm: 1 },
        "& textarea": {
          resize: "vertical",
        },
        "&:hover .MuiOutlinedInput-notchedOutline": {
          borderColor: theme.palette.primary.main,
        },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ],
    };

    return <OutlinedInput {...muiProps} />;
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
