import CircularProgress from "@mui/material/CircularProgress";
import { Alert, Box, Button, TextField } from "@mui/material";
import type { FormEvent } from "react";
import type { ValidationErrors } from "../acceptInvitationHelpers";

export interface AcceptInvitationFormValues {
  email: string;
  password: string;
  confirmPassword: string;
}

interface AcceptInvitationFormProps {
  values: AcceptInvitationFormValues;
  validationErrors: ValidationErrors;
  error: string | null;
  submitting: boolean;
  onChange: (field: keyof AcceptInvitationFormValues, value: string) => void;
  onSubmit: (event: FormEvent) => void;
}

const FIELDS: Array<{
  field: keyof AcceptInvitationFormValues;
  label: string;
  type: string;
  autoComplete: string;
  placeholder: string;
}> = [
  {
    field: "email",
    label: "Your email address",
    type: "email",
    autoComplete: "email",
    placeholder: "The address this invitation was sent to",
  },
  {
    field: "password",
    label: "Create password",
    type: "password",
    autoComplete: "new-password",
    placeholder: "Minimum 12 characters",
  },
  {
    field: "confirmPassword",
    label: "Confirm password",
    type: "password",
    autoComplete: "new-password",
    placeholder: "Re-enter your password",
  },
];

/**
 * The invitee types their own address: the portal only ever holds the masked
 * one (FR-009). The backend refuses any address other than the bound one with
 * the same generic failure as every other invalid cause.
 */
export function AcceptInvitationForm({
  values,
  validationErrors,
  error,
  submitting,
  onChange,
  onSubmit,
}: AcceptInvitationFormProps) {
  return (
    <Box
      component="form"
      noValidate
      onSubmit={onSubmit}
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      {error && (
        <Alert severity="error" role="alert">
          {error}
        </Alert>
      )}
      {FIELDS.map(({ field, label, type, autoComplete, placeholder }) => {
        const fieldError = validationErrors[field];
        return (
          <TextField
            key={field}
            id={field}
            name={field}
            label={label}
            type={type}
            autoComplete={autoComplete}
            placeholder={placeholder}
            required
            fullWidth
            value={values[field]}
            onChange={(e) => onChange(field, e.target.value)}
            error={!!fieldError}
            helperText={fieldError || undefined}
          />
        );
      })}
      <Button
        type="submit"
        variant="contained"
        sx={{ width: '100%', minHeight: '44px' }}
        disabled={submitting}
      >
        {submitting ? (
          <>
            <CircularProgress size={16} sx={{ mr: 1 }} aria-hidden />
            Creating Account...
          </>
        ) : (
          "Accept Invitation & Create Account"
        )}
      </Button>
    </Box>
  );
}
