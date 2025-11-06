import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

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
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  // Password requirements
  const hasMinLength = value.length >= 8;
  const hasUpperCase = /[A-Z]/.test(value);
  const hasLowerCase = /[a-z]/.test(value);
  const hasNumber = /[0-9]/.test(value);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(value);

  // Check if passwords match
  const passwordsMatch = matchValue ? value === matchValue && value.length > 0 : null;

  const allRequirementsMet = hasMinLength && hasUpperCase && hasLowerCase && hasNumber && hasSpecialChar;

  return (
    <div className="space-y-2">
      {label && <Label htmlFor={id}>{label}</Label>}
      <div className="relative">
        <Input
          id={id}
          type={showPassword ? "text" : "password"}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          required={required}
          className="pr-10"
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          aria-label={showPassword ? "Hide password" : "Show password"}
          tabIndex={-1}
        >
          {showPassword ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Password match indicator */}
      {showMatchIndicator && value.length > 0 && (
        <div className="flex items-center gap-2 text-sm">
          {passwordsMatch ? (
            <>
              <Check className="h-4 w-4 text-success" />
              <span className="text-success font-medium">Passwords match</span>
            </>
          ) : (
            <>
              <X className="h-4 w-4 text-destructive" />
              <span className="text-destructive">Passwords do not match</span>
            </>
          )}
        </div>
      )}

      {/* Password requirements */}
      {showStrength && (isFocused || value.length > 0) && !showMatchIndicator && (
        <div className="space-y-1.5 text-xs">
          <div className={cn(
            "flex items-center gap-2 transition-colors",
            hasMinLength ? "text-success" : "text-muted-foreground"
          )}>
            {hasMinLength ? (
              <Check className="h-3 w-3" />
            ) : (
              <X className="h-3 w-3" />
            )}
            <span>At least 8 characters</span>
          </div>

          <div className={cn(
            "flex items-center gap-2 transition-colors",
            hasUpperCase ? "text-success" : "text-muted-foreground"
          )}>
            {hasUpperCase ? (
              <Check className="h-3 w-3" />
            ) : (
              <X className="h-3 w-3" />
            )}
            <span>One uppercase letter</span>
          </div>

          <div className={cn(
            "flex items-center gap-2 transition-colors",
            hasLowerCase ? "text-success" : "text-muted-foreground"
          )}>
            {hasLowerCase ? (
              <Check className="h-3 w-3" />
            ) : (
              <X className="h-3 w-3" />
            )}
            <span>One lowercase letter</span>
          </div>

          <div className={cn(
            "flex items-center gap-2 transition-colors",
            hasNumber ? "text-success" : "text-muted-foreground"
          )}>
            {hasNumber ? (
              <Check className="h-3 w-3" />
            ) : (
              <X className="h-3 w-3" />
            )}
            <span>One number</span>
          </div>

          <div className={cn(
            "flex items-center gap-2 transition-colors",
            hasSpecialChar ? "text-success" : "text-muted-foreground"
          )}>
            {hasSpecialChar ? (
              <Check className="h-3 w-3" />
            ) : (
              <X className="h-3 w-3" />
            )}
            <span>One special character (!@#$%^&*)</span>
          </div>
        </div>
      )}
    </div>
  );
}
