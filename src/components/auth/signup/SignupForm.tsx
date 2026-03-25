import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Box, CircularProgress } from "@mui/material";
import { getCurrencyForCountry, getCountryPreset, getTimezoneForCountry } from "@/lib/constants/countryMappings";
import { SocialSignupButtons } from "./SocialSignupButtons";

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
          <>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label
                htmlFor="schoolName"
                sx={{ fontSize: { sm: '1rem' } }}
              >
                School name *
              </Label>
              <Input
                id="schoolName"
                type="text"
                placeholder="Green Valley High School"
                value={formData.schoolName}
                onChange={(e) =>
                  setFormData({ ...formData, schoolName: e.target.value })
                }
                sx={{ height: { sm: 48 }, fontSize: '1rem' }}
                required
              />
              {errors.schoolName && (
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                  {errors.schoolName}
                </Box>
              )}
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="schoolType">School Type *</Label>
                <Select
                  value={formData.schoolType}
                  onValueChange={(value) =>
                    setFormData({ ...formData, schoolType: value })
                  }
                >
                  <SelectTrigger id="schoolType" sx={{ height: { sm: 48 } }}>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="primary">Primary</SelectItem>
                    <SelectItem value="secondary">Secondary</SelectItem>
                    <SelectItem value="tertiary">Tertiary/College</SelectItem>
                    <SelectItem value="vocational">Vocational</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                {errors.schoolType && (
                  <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                    {errors.schoolType}
                  </Box>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="country">Country *</Label>
                <Select
                  value={formData.country}
                  onValueChange={(value) =>
                    setFormData({ ...formData, country: value })
                  }
                >
                  <SelectTrigger id="country" sx={{ height: { sm: 48 } }}>
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent sx={{ maxHeight: '300px' }}>
                    {/* All 54 African Countries */}
                    <SelectItem value="DZ">Algeria</SelectItem>
                    <SelectItem value="AO">Angola</SelectItem>
                    <SelectItem value="BJ">Benin</SelectItem>
                    <SelectItem value="BW">Botswana</SelectItem>
                    <SelectItem value="BF">Burkina Faso</SelectItem>
                    <SelectItem value="BI">Burundi</SelectItem>
                    <SelectItem value="CV">Cabo Verde</SelectItem>
                    <SelectItem value="CM">Cameroon</SelectItem>
                    <SelectItem value="CF">Central African Republic</SelectItem>
                    <SelectItem value="TD">Chad</SelectItem>
                    <SelectItem value="KM">Comoros</SelectItem>
                    <SelectItem value="CG">Congo</SelectItem>
                    <SelectItem value="CD">Congo (DRC)</SelectItem>
                    <SelectItem value="CI">Côte d'Ivoire</SelectItem>
                    <SelectItem value="DJ">Djibouti</SelectItem>
                    <SelectItem value="EG">Egypt</SelectItem>
                    <SelectItem value="GQ">Equatorial Guinea</SelectItem>
                    <SelectItem value="ER">Eritrea</SelectItem>
                    <SelectItem value="SZ">Eswatini</SelectItem>
                    <SelectItem value="ET">Ethiopia</SelectItem>
                    <SelectItem value="GA">Gabon</SelectItem>
                    <SelectItem value="GM">Gambia</SelectItem>
                    <SelectItem value="GH">Ghana</SelectItem>
                    <SelectItem value="GN">Guinea</SelectItem>
                    <SelectItem value="GW">Guinea-Bissau</SelectItem>
                    <SelectItem value="KE">Kenya</SelectItem>
                    <SelectItem value="LS">Lesotho</SelectItem>
                    <SelectItem value="LR">Liberia</SelectItem>
                    <SelectItem value="LY">Libya</SelectItem>
                    <SelectItem value="MG">Madagascar</SelectItem>
                    <SelectItem value="MW">Malawi</SelectItem>
                    <SelectItem value="ML">Mali</SelectItem>
                    <SelectItem value="MR">Mauritania</SelectItem>
                    <SelectItem value="MU">Mauritius</SelectItem>
                    <SelectItem value="MA">Morocco</SelectItem>
                    <SelectItem value="MZ">Mozambique</SelectItem>
                    <SelectItem value="NA">Namibia</SelectItem>
                    <SelectItem value="NE">Niger</SelectItem>
                    <SelectItem value="NG">Nigeria</SelectItem>
                    <SelectItem value="RW">Rwanda</SelectItem>
                    <SelectItem value="ST">São Tomé and Príncipe</SelectItem>
                    <SelectItem value="SN">Senegal</SelectItem>
                    <SelectItem value="SC">Seychelles</SelectItem>
                    <SelectItem value="SL">Sierra Leone</SelectItem>
                    <SelectItem value="SO">Somalia</SelectItem>
                    <SelectItem value="ZA">South Africa</SelectItem>
                    <SelectItem value="SS">South Sudan</SelectItem>
                    <SelectItem value="SD">Sudan</SelectItem>
                    <SelectItem value="TZ">Tanzania</SelectItem>
                    <SelectItem value="TG">Togo</SelectItem>
                    <SelectItem value="TN">Tunisia</SelectItem>
                    <SelectItem value="UG">Uganda</SelectItem>
                    <SelectItem value="ZM">Zambia</SelectItem>
                    <SelectItem value="ZW">Zimbabwe</SelectItem>
                  </SelectContent>
                </Select>
                {errors.country && (
                  <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                    {errors.country}
                  </Box>
                )}
                {/* Currency & Timezone auto-populated from selected country */}
                {formData.country && (
                  <Box sx={{ mt: { sm: 1.5 }, p: { sm: 1.5 }, borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: { sm: 1.5 } }}>
                      <div>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Currency</Box>
                        <Box component="p" sx={{ fontSize: { sm: '1rem' }, fontWeight: 600, color: 'primary.main' }}>
                          {getCurrencyForCountry(formData.country)}
                        </Box>
                      </div>
                      <div>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Timezone</Box>
                        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500, color: 'text.primary' }}>
                          {getTimezoneForCountry(formData.country)}
                        </Box>
                      </div>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
                      Auto-detected: {getCountryPreset(formData.country)?.name}
                    </Box>
                  </Box>
                )}
              </Box>
            </Box>
          </>
        )}

        <Button
          type="submit"
          sx={{ width: '100%', height: { sm: 48 }, fontSize: '1rem' }}
          disabled={isLoading}
        >
          {isLoading && (
            <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
          )}
          Create Account & Continue
        </Button>
      </Box>

      <Box sx={{ mt: { sm: 3 }, textAlign: 'center' }}>
        <Button
          type="button"
          variant="link"
          sx={{ fontSize: { sm: '1rem' } }}
          onClick={() => navigate("/auth")}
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
