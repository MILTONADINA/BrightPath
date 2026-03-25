import { useState, useRef, useEffect } from "react";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Box } from "@mui/material";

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
  onClear?: () => void; // Callback for explicit clearing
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
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // SECURITY: Explicit memory clearing on unmount (defense in depth)
  // SECURITY: Explicit memory clearing on unmount (defense in depth)
  // Use refs to track latest values without triggering re-runs
  const valueRef = useRef(value);
  const onClearRef = useRef(onClear);

  useEffect(() => {
    valueRef.current = value;
    onClearRef.current = onClear;
  }, [value, onClear]);

  useEffect(() => {
    // Capture ref value at mount to avoid stale closure (actually, we use refs now)
    const currentInput = inputRef.current;

    return () => {
      // Clear password from state on unmount
      if (valueRef.current && onClearRef.current) {
        onClearRef.current();
      }
      // Clear input field value from DOM
      if (currentInput) {
        currentInput.value = '';
        currentInput.type = 'text'; // Temporarily change type to clear
        currentInput.type = 'password'; // Restore type
      }
    };
  }, []);

  // Password requirements
  const hasMinLength = value.length >= 8;
  const hasUpperCase = /[A-Z]/.test(value);
  const hasLowerCase = /[a-z]/.test(value);
  const hasNumber = /[0-9]/.test(value);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(value);

  // Check if passwords match
  const passwordsMatch = matchValue ? value === matchValue && value.length > 0 : null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {label && <Label htmlFor={id}>{label}</Label>}
      <Box sx={{ position: 'relative' }}>
        <Input
          ref={inputRef}
          id={id}
          type={showPassword ? "text" : "password"}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          required={required}
          sx={{ pr: 5 }}
          autoComplete="new-password"
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          sx={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: 'text.secondary', transition: 'color 150ms, background-color 150ms', background: 'none', border: 'none', cursor: 'pointer', '&:hover': { color: 'text.primary' } }}
          aria-label={showPassword ? "Hide password" : "Show password"}
          tabIndex={-1}
        >
          {showPassword ? (
            <VisibilityOffIcon sx={{ height: 16, width: 16 }} />
          ) : (
            <VisibilityIcon sx={{ height: 16, width: 16 }} />
          )}
        </button>
      </Box>

      {/* Password match indicator */}
      {showMatchIndicator && value.length > 0 && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
          {passwordsMatch ? (
            <>
              <CheckIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              <Box component="span" sx={{ color: 'success.main', fontWeight: 500 }}>Passwords match</Box>
            </>
          ) : (
            <>
              <CloseIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              <Box component="span" sx={{ color: 'error.main' }}>Passwords do not match</Box>
            </>
          )}
        </Box>
      )}

      {/* Password requirements */}
      {showStrength && (isFocused || value.length > 0) && !showMatchIndicator && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, fontSize: '0.75rem' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, transition: 'color 150ms', color: hasMinLength ? 'success.main' : 'text.secondary' }}>
            {hasMinLength ? (
              <CheckIcon sx={{ height: 12, width: 12 }} />
            ) : (
              <CloseIcon sx={{ height: 12, width: 12 }} />
            )}
            <span>At least 8 characters</span>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, transition: 'color 150ms', color: hasUpperCase ? 'success.main' : 'text.secondary' }}>
            {hasUpperCase ? (
              <CheckIcon sx={{ height: 12, width: 12 }} />
            ) : (
              <CloseIcon sx={{ height: 12, width: 12 }} />
            )}
            <span>One uppercase letter</span>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, transition: 'color 150ms', color: hasLowerCase ? 'success.main' : 'text.secondary' }}>
            {hasLowerCase ? (
              <CheckIcon sx={{ height: 12, width: 12 }} />
            ) : (
              <CloseIcon sx={{ height: 12, width: 12 }} />
            )}
            <span>One lowercase letter</span>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, transition: 'color 150ms', color: hasNumber ? 'success.main' : 'text.secondary' }}>
            {hasNumber ? (
              <CheckIcon sx={{ height: 12, width: 12 }} />
            ) : (
              <CloseIcon sx={{ height: 12, width: 12 }} />
            )}
            <span>One number</span>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, transition: 'color 150ms', color: hasSpecialChar ? 'success.main' : 'text.secondary' }}>
            {hasSpecialChar ? (
              <CheckIcon sx={{ height: 12, width: 12 }} />
            ) : (
              <CloseIcon sx={{ height: 12, width: 12 }} />
            )}
            <span>One special character (!@#$%^&*)</span>
          </Box>
        </Box>
      )}
    </Box>
  );
}
