import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Box, CircularProgress } from "@mui/material";
import { SocialSignupButtons } from "./SocialSignupButtons";
import { hasOAuthProviders } from "@/lib/auth/oauthProviders";
import { SignupSchoolFields } from "./SignupSchoolFields";

// Define a flexible interface for formData to handle the optional fields logic in parent
interface SignupFormData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  schoolName: string;
  schoolType: string;
  country: string;
}

interface SignupFormProps {
  setupType: "standalone" | "group";
  formData: SignupFormData;
  setFormData: (data: SignupFormData) => void;
  errors: Record<string, string>;
  isLoading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onChangeSetupType: () => void;
  onSocialSignup: (provider: "google" | "azure" | "facebook" | "twitter") => void;
}

export function SignupForm({
  setupType,
  formData,
  setFormData,
  errors,
  isLoading,
  onSubmit,
  onChangeSetupType,
  onSocialSignup,
}: SignupFormProps) {
  const navigate = useNavigate();

  return (
    <>
      <Box sx={{ mb: 2, display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: 1 }}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onChangeSetupType}
        >
          ← Change Setup Type
        </Button>
        <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
          {setupType === "standalone"
            ? "Standalone School"
            : "Group of Schools"}
        </Box>
      </Box>

      {hasOAuthProviders() && (
        <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
          <SocialSignupButtons onSocialSignup={onSocialSignup} />

          <Box sx={{ position: 'relative' }}>
            <Box sx={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', alignItems: 'center' }}>
              <Separator sx={{ width: '100%' }} />
            </Box>
            <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', fontSize: '0.75rem', textTransform: 'uppercase' }}>
              <Box component="span" sx={{ bgcolor: 'background.default', px: 1, color: 'text.secondary' }}>
                Or continue with email
              </Box>
            </Box>
          </Box>
        </Box>
      )}

      <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }} noValidate>
        <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { sm: 2 } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="firstName" sx={{ fontSize: { sm: '1rem' } }}>
              First name *
            </Label>
            <Input
              id="firstName"
              type="text"
              placeholder="John"
              value={formData.firstName}
              onChange={(e) =>
                setFormData({ ...formData, firstName: e.target.value })
              }
              sx={{ height: { sm: 48 }, fontSize: '1rem' }}
              required
            />
            {errors.firstName && (
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                {errors.firstName}
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="lastName" sx={{ fontSize: { sm: '1rem' } }}>
              Last name *
            </Label>
            <Input
              id="lastName"
              type="text"
              placeholder="Doe"
              value={formData.lastName}
              onChange={(e) =>
                setFormData({ ...formData, lastName: e.target.value })
              }
              sx={{ height: { sm: 48 }, fontSize: '1rem' }}
              required
            />
            {errors.lastName && (
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                {errors.lastName}
              </Box>
            )}
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="email" sx={{ fontSize: { sm: '1rem' } }}>
            Email address *
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="admin@yourschool.edu"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
            sx={{ height: { sm: 48 }, fontSize: '1rem' }}
            required
          />
          {errors.email && (
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
              {errors.email}
            </Box>
          )}
        </Box>

        <PasswordInput
          id="password"
          label="Password *"
          value={formData.password}
          onChange={(value) =>
            setFormData({ ...formData, password: value })
          }
          placeholder="At least 8 characters"
          required
          showStrength={true}
        />

        <PasswordInput
          id="confirmPassword"
          label="Confirm Password *"
          value={formData.confirmPassword}
          onChange={(value) =>
            setFormData({ ...formData, confirmPassword: value })
          }
          placeholder="Re-enter your password"
          required
          showStrength={false}
          matchValue={formData.password}
          showMatchIndicator={true}
        />

        {setupType === "standalone" && (
          <SignupSchoolFields
            schoolName={formData.schoolName}
            schoolType={formData.schoolType}
            country={formData.country}
            errors={errors}
            onSchoolNameChange={(value) => setFormData({ ...formData, schoolName: value })}
            onSchoolTypeChange={(value) => setFormData({ ...formData, schoolType: value })}
            onCountryChange={(value) => setFormData({ ...formData, country: value })}
          />
        )}

        <Button
          type="submit"
          sx={{ width: '100%', height: { sm: 48 }, fontSize: '1rem' }}
          disabled={isLoading}
        >
          {isLoading && (
            <CircularProgress size={16} sx={{ mr: 1 }} />
          )}
          Create Account &amp; Continue
        </Button>
      </Box>

      <Box sx={{ mt: { sm: 3 }, textAlign: 'center' }}>
        <Button
          type="button"
          variant="link"
          sx={{ fontSize: { sm: '1rem' } }}
          onClick={() => { void navigate("/auth"); /* void: router navigation does not reject unhandled */ }}
        >
          Already have an account? Sign in
        </Button>
      </Box>

      <Box sx={{ mt: 1, textAlign: 'center', fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
        <p>By creating an account, you agree to our Terms of Service</p>
      </Box>
    </>
  );
}
