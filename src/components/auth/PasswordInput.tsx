import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Check, X } from "lucide-react";
import { getPasswordStrength, checkPasswordRequirements } from "@/lib/validation";
import { useValidationRules } from "@/hooks/useValidation";

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  showStrength?: boolean;
}

export function PasswordInput({
  id,
  value,
  onChange,
  label = "Password",
  placeholder = "Enter password",
  required = false,
  showStrength = false,
}: PasswordInputProps) {
  const [showRequirements, setShowRequirements] = useState(false);
  const { data: rules } = useValidationRules();

  const strength = getPasswordStrength(value);
  const requirements = checkPasswordRequirements(value, rules?.password_rules);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="password"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setShowRequirements(true)}
        required={required}
      />

      {showStrength && showRequirements && value.length > 0 && (
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Strength:</span>
            <span className={strength.color}>{strength.label}</span>
          </div>
          <Progress value={(strength.score / 5) * 100} className="h-1" />

          <div className="space-y-1 mt-2">
            {Object.entries(requirements).map(([key, req]) => (
              <div key={key} className="flex items-center gap-2">
                {req.met ? (
                  <Check className="h-3 w-3 text-success" />
                ) : (
                  <X className="h-3 w-3 text-muted-foreground" />
                )}
                <span className={req.met ? "text-success" : "text-muted-foreground"}>
                  {req.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
