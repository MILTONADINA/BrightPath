/**
 * PhoneInput Component
 * Phone input with a dial-code picker.
 *
 * FR-004 (BP-LOCALE-CONTACT-001): there is no national default. The dial code
 * comes from the caller (`countryCode`) or, when the caller gives none, from
 * the tenant's selected country profile (feature 11 hooks). When neither is
 * known the picker stays empty and the user chooses; the component never
 * assumes Kenya (+254) or any other country. Validity is decided by the
 * server's profile rules (POST /settings/locale/validate-contact), never by a
 * pattern here.
 */

import { forwardRef, useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCountries, type CanonicalCountry } from "@/hooks/useCountries";
import { useTenantCountryProfile } from "@/features/country-profiles/hooks";
import { Box } from "@mui/material";

interface PhoneInputProps extends Omit<React.ComponentProps<"input">, "type"> {
  label?: string;
  /** Dial code chosen by the caller, e.g. "+233". Omit to use the profile. */
  countryCode?: string;
  onCountryCodeChange?: (code: string) => void;
  error?: string;
}

/** Dial code of `countryCode` (ISO 3166-1 alpha-2) in the list, or "". */
export function dialCodeForCountry(
  countries: readonly CanonicalCountry[],
  countryCode: string | null | undefined,
): string {
  if (!countryCode) return "";
  const wanted = countryCode.trim().toUpperCase();
  return countries.find((country) => country.code === wanted)?.phoneCode ?? "";
}

interface PhoneInputViewProps extends Omit<PhoneInputProps, "countryCode"> {
  dialCode: string;
  countries: readonly CanonicalCountry[];
}

const PhoneInputView = forwardRef<HTMLInputElement, PhoneInputViewProps>(
  (
    { label, dialCode, countries, onCountryCodeChange, error, className, ...props },
    ref
  ) => {
    const [selectedCode, setSelectedCode] = useState(dialCode);

    // Follow the caller/profile value when it becomes known or changes; an
    // empty value never overwrites a code the user already chose.
    useEffect(() => {
      if (dialCode) {
        setSelectedCode(dialCode);
      }
    }, [dialCode]);

    const handleCodeChange = (code: string) => {
      setSelectedCode(code);
      onCountryCodeChange?.(code);
    };

    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {label && <Label htmlFor={props.id}>{label}</Label>}
        <Box sx={{ display: "flex", gap: 1 }}>
          <Select value={selectedCode} onValueChange={handleCodeChange}>
            <SelectTrigger sx={{ width: 120, minHeight: 48 }} aria-label="Country dialling code">
              <SelectValue placeholder="Code" />
            </SelectTrigger>
            <SelectContent>
              {countries.map((country) => (
                <SelectItem key={country.code} value={country.phoneCode}>
                  {country.code} {country.phoneCode}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            ref={ref}
            type="tel"
            className={className}
            sx={{
              flex: 1,
              minHeight: 48,
              ...(error && { borderColor: "error.main" }),
            }}
            placeholder="Phone number"
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? `${props.id}-error` : undefined}
            {...props}
          />
        </Box>
        {error && (
          <Box
            component="p"
            id={`${props.id}-error`}
            sx={{ fontSize: "0.875rem", color: "error.main" }}
            role="alert"
          >
            {error}
          </Box>
        )}
      </Box>
    );
  }
);
PhoneInputView.displayName = "PhoneInputView";

/** No caller code: take the dial code from the selected country profile. */
const ProfilePhoneInput = forwardRef<HTMLInputElement, Omit<PhoneInputProps, "countryCode">>(
  (props, ref) => {
    const { countries } = useCountries();
    const selection = useTenantCountryProfile();
    const dialCode = dialCodeForCountry(
      countries,
      selection.data?.profile?.country_code ?? null,
    );
    return <PhoneInputView ref={ref} dialCode={dialCode} countries={countries} {...props} />;
  }
);
ProfilePhoneInput.displayName = "ProfilePhoneInput";

/** Caller supplied the dial code: no profile read is needed. */
const CallerPhoneInput = forwardRef<HTMLInputElement, PhoneInputProps & { countryCode: string }>(
  ({ countryCode, ...props }, ref) => {
    const { countries } = useCountries();
    return <PhoneInputView ref={ref} dialCode={countryCode} countries={countries} {...props} />;
  }
);
CallerPhoneInput.displayName = "CallerPhoneInput";

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  ({ countryCode, ...props }, ref) =>
    countryCode ? (
      <CallerPhoneInput ref={ref} countryCode={countryCode} {...props} />
    ) : (
      <ProfilePhoneInput ref={ref} {...props} />
    )
);
PhoneInput.displayName = "PhoneInput";
