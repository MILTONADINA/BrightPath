import { Fragment } from "react";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import { Link as RouterLink } from "react-router-dom";
import { CONSENT_DEFINITIONS } from "@/lib/constants/consents";

interface SignupConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}

/**
 * GDPR consent capture for signup. The user must tick this to accept the
 * Privacy Policy + Terms of Service before the account can be created. The
 * accepted versions are recorded into public.user_consents on submit.
 */
export function SignupConsentCheckbox({
  checked,
  onChange,
  error,
}: SignupConsentCheckboxProps) {
  return (
    <FormControl error={!!error} sx={{ width: "100%", mb: 2.5 }}>
      <FormControlLabel
        control={
          <Checkbox
            id="acceptedTerms"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            size="small"
            sx={{ pt: 0.25, alignSelf: "flex-start" }}
            inputProps={{ "aria-label": "Accept Privacy Policy and Terms of Service" }}
          />
        }
        sx={{ alignItems: "flex-start", m: 0 }}
        label={
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            I have read and agree to the{" "}
            {CONSENT_DEFINITIONS.map((definition, index) => (
              <Fragment key={definition.purpose}>
                {index > 0 &&
                  (index === CONSENT_DEFINITIONS.length - 1 ? " and " : ", ")}
                <Link
                  component={RouterLink}
                  to={definition.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ fontWeight: 600 }}
                >
                  {definition.label}
                </Link>
              </Fragment>
            ))}
            .
          </Typography>
        }
      />
      {error && (
        <FormHelperText sx={{ ml: 0 }}>{error}</FormHelperText>
      )}
    </FormControl>
  );
}
