/**
 * Input Component
 * Pure MUI implementation — no Radix UI, no Tailwind, no cn()
 * Accepts all standard HTML input props plus className.
 * Uses MUI OutlinedInput so it integrates with MUI theming.
 */

import * as React from "react";
import OutlinedInput from "@mui/material/OutlinedInput";
import { SxProps, Theme } from "@mui/material/styles";

// Re-export the same prop shape consumers already depend on
export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  sx?: SxProps<Theme>;
};

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = "text",
      // Pull out HTML-only props so they can be forwarded correctly
      onChange,
      onBlur,
      onFocus,
      value,
      defaultValue,
      placeholder,
      disabled,
      readOnly,
      required,
      name,
      id,
      autoComplete,
      autoFocus,
      maxLength,
      minLength,
      min,
      max,
      step,
      pattern,
      multiple,
      accept,
      style,
      sx,
      ...rest
    },
    ref,
  ) => {
    return (
      <OutlinedInput
        inputRef={ref}
        type={type}
        className={className}
        // MUI OutlinedInput passes these down to the native <input>
        onChange={onChange as React.ChangeEventHandler<HTMLInputElement>}
        onBlur={onBlur as React.FocusEventHandler<HTMLInputElement>}
        onFocus={onFocus as React.FocusEventHandler<HTMLInputElement>}
        value={value}
        defaultValue={defaultValue}
        placeholder={placeholder}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        name={name}
        id={id}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        inputProps={{
          maxLength,
          minLength,
          min,
          max,
          step,
          pattern,
          multiple,
          accept,
          ...rest,
        }}
        style={style}
        sx={{
          width: "100%",
          height: 40,
          fontSize: "0.875rem",
          "& .MuiOutlinedInput-input": {
            padding: "8px 12px",
          },
          ...sx,
        }}
      />
    );
  },
);

Input.displayName = "Input";

export { Input };
