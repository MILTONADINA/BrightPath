/**
 * Feature 42 Screen Requirements (Accessibility): TOTP entry with paste
 * support and screen-reader hints. Digits only, six at most; left-to-right
 * inside RTL layouts; `one-time-code` autocomplete; no timing-only challenge.
 */
import type { ClipboardEvent } from "react";
import TextField from "@mui/material/TextField";
import { normalizeTotpInput } from "@/lib/web-session/bff-ceremonies-client";

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
  error?: boolean;
  autoFocus?: boolean;
}

export const TOTP_HINT =
  "Enter the 6-digit code shown in your authenticator app. You can paste it; spaces are ignored.";

export function TotpCodeField({ id, value, onChange, label = "Authenticator code", disabled, error, autoFocus }: Props) {
  const hintId = `${id}-hint`;
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    onChange(normalizeTotpInput(event.clipboardData.getData("text")));
  };
  return (
    <TextField
      id={id}
      label={label}
      value={value}
      onChange={(event) => onChange(normalizeTotpInput(event.target.value))}
      disabled={disabled}
      error={error}
      autoFocus={autoFocus}
      required
      fullWidth
      helperText={TOTP_HINT}
      sx={{ mb: 2 }}
      slotProps={{
        formHelperText: { id: hintId },
        htmlInput: {
          inputMode: "numeric",
          autoComplete: "one-time-code",
          pattern: "[0-9]{6}",
          maxLength: 6,
          dir: "ltr",
          "aria-describedby": hintId,
          onPaste,
          style: { letterSpacing: "0.3em", minHeight: 32 },
        },
      }}
    />
  );
}
