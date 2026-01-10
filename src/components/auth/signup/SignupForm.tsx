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
import { CircularProgress } from "@mui/material";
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
      <div className="mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onChangeSetupType}
          className="touch-target-sm"
        >
          ← Change Setup Type
        </Button>
        <span className="text-xs sm:text-sm text-muted-foreground">
          {setupType === "standalone"
            ? "Standalone School"
            : "Group of Schools"}
        </span>
      </div>

      <div className="space-y-3 sm:space-y-4">
        <SocialSignupButtons onSocialSignup={onSocialSignup} />

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <Separator className="w-full" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">
              Or continue with email
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4 mt-4" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div className="space-y-2">
            <Label htmlFor="firstName" className="text-sm sm:text-base">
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
              className="h-11 sm:h-12 text-base touch-manipulation"
              required
            />
            {errors.firstName && (
              <p className="text-xs sm:text-sm text-destructive">
                {errors.firstName}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="lastName" className="text-sm sm:text-base">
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
              className="h-11 sm:h-12 text-base touch-manipulation"
              required
            />
            {errors.lastName && (
              <p className="text-xs sm:text-sm text-destructive">
                {errors.lastName}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email" className="text-sm sm:text-base">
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
            className="h-11 sm:h-12 text-base touch-manipulation"
            required
          />
          {errors.email && (
            <p className="text-xs sm:text-sm text-destructive">
              {errors.email}
            </p>
          )}
        </div>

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
            <div className="space-y-2">
              <Label
                htmlFor="schoolName"
                className="text-sm sm:text-base"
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
                className="h-11 sm:h-12 text-base touch-manipulation"
                required
              />
              {errors.schoolName && (
                <p className="text-xs sm:text-sm text-destructive">
                  {errors.schoolName}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="schoolType">School Type *</Label>
                <Select
                  value={formData.schoolType}
                  onValueChange={(value) =>
                    setFormData({ ...formData, schoolType: value })
                  }
                >
                  <SelectTrigger id="schoolType" className="h-11 sm:h-12">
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
                  <p className="text-xs sm:text-sm text-destructive">
                    {errors.schoolType}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="country">Country *</Label>
                <Select
                  value={formData.country}
                  onValueChange={(value) =>
                    setFormData({ ...formData, country: value })
                  }
                >
                  <SelectTrigger id="country" className="h-11 sm:h-12">
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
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
                  <p className="text-xs sm:text-sm text-destructive">
                    {errors.country}
                  </p>
                )}
                {/* Currency & Timezone auto-populated from selected country */}
                {formData.country && (
                  <div className="mt-2 sm:mt-3 p-2 sm:p-3 bg-primary/5 rounded-md border border-primary/20">
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">Currency</p>
                        <p className="text-sm sm:text-base font-semibold text-primary">
                          {getCurrencyForCountry(formData.country)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Timezone</p>
                        <p className="text-xs sm:text-sm font-medium text-foreground">
                          {getTimezoneForCountry(formData.country)}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/50">
                      Auto-detected: {getCountryPreset(formData.country)?.name}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        <Button
          type="submit"
          className="w-full h-11 sm:h-12 text-base touch-manipulation"
          disabled={isLoading}
        >
          {isLoading && (
            <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
          )}
          Create Account & Continue
        </Button>
      </form>

      <div className="mt-5 sm:mt-6 text-center">
        <Button
          type="button"
          variant="link"
          className="text-sm sm:text-base touch-target-sm"
          onClick={() => navigate("/auth")}
        >
          Already have an account? Sign in
        </Button>
      </div>

      <div className="mt-2 text-center text-xs sm:text-sm text-muted-foreground">
        <p>By creating an account, you agree to our Terms of Service</p>
      </div>
    </>
  );
}
