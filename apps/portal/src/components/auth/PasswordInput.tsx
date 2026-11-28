import { useState, useRef, useEffect } from "react";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Typography from "@mui/material/Typography";

/**
 * What a password manager should do with the field: fill the saved password
 * (sign-in, re-authentication) or offer to create one (set, reset, change).
 */
export type PasswordAutocompleteMode = "new-password" | "current-password";

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  showStrength?: boolean;
  matchValue?: string;
  showMatchIndicator?: boolean;
  onClear?: () => void;
  error?: boolean;
  helperText?: string;
  /**
   * Defaults to "new-password". Sign-in and step-up re-authentication pass
   * "current-password": they re-enter the existing password.
   */
  autoCompleteMode?: PasswordAutocompleteMode;
}

export function PasswordInput({
  id,
  value,
  onChange,
  label = "Password",
  placeholder = "",
  required = false,
  showStrength = true,
  matchValue,
  showMatchIndicator = false,
  onClear,
  error = false,
  helperText,
  autoCompleteMode = "new-password",
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // SECURITY: Explicit memory clearing on unmount (defense in depth)
  const valueRef = useRef(value);
  const onClearRef = useRef(onClear);

  useEffect(() => {
    valueRef.current = value;
    onClearRef.current = onClear;
  }, [value, onClear]);

  useEffect(() => {
    const currentInput = inputRef.current;
    return () => {
      if (valueRef.current && onClearRef.current) {
        onClearRef.current();
      }
      if (currentInput) {
        currentInput.value = "";
        currentInput.type = "text";
        currentInput.type = "password";
      }
    };
  }, []);

  // Password requirements
  const hasMinLength = value.length >= 12;
  const hasUpperCase = /[A-Z]/.test(value);
  const hasLowerCase = /[a-z]/.test(value);
  const hasNumber = /[0-9]/.test(value);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(value);

  // Check if passwords match
  const passwordsMatch = matchValue ? value === matchValue && value.length > 0 : null;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      <TextField
        inputRef={inputRef}
        id={id}
        label={label}
        type={showPassword ? "text" : "password"}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        required={required}
        fullWidth
        size="small"
        autoComplete={autoCompleteMode}
        error={error}
        helperText={helperText}
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(!showPassword)}
                  edge="end"
                  size="small"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <VisibilityOffIcon sx={{ fontSize: 18 }} />
                  ) : (
                    <VisibilityIcon sx={{ fontSize: 18 }} />
                  )}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />

      {/* Password match indicator */}
      {showMatchIndicator && value.length > 0 && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, ml: 1.5 }}>
          {passwordsMatch ? (
            <>
              <CheckIcon sx={{ fontSize: 14, color: "success.main" }} />
              <Typography variant="caption" sx={{ color: "success.main", fontWeight: 500 }}>
                Passwords match
              </Typography>
            </>
          ) : (
            <>
              <CloseIcon sx={{ fontSize: 14, color: "error.main" }} />
              <Typography variant="caption" sx={{ color: "error.main" }}>
                Passwords do not match
              </Typography>
            </>
          )}
        </Box>
      )}

      {/* Password requirements */}
      {showStrength && (isFocused || value.length > 0) && !showMatchIndicator && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, ml: 1.5 }}>
          {[
            { met: hasMinLength, text: "At least 12 characters" },
            { met: hasUpperCase, text: "One uppercase letter" },
            { met: hasLowerCase, text: "One lowercase letter" },
            { met: hasNumber, text: "One number" },
            { met: hasSpecialChar, text: "One special character (!@#$%^&*)" },
          ].map(({ met, text }) => (
            <Box
              key={text}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.75,
              }}
            >
              {met ? (
                <CheckIcon sx={{ fontSize: 12, color: "success.main" }} />
              ) : (
                <CloseIcon sx={{ fontSize: 12, color: "text.secondary" }} />
              )}
              <Typography variant="caption" sx={{ color: met ? "success.main" : "text.secondary" }}>
                {text}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
