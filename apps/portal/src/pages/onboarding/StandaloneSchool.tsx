import { useState } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { setupService } from "@/lib/api/setup";
import { isInstitutionLevel } from "@/lib/constants/institution-levels";
import { fetchCountries } from "@/lib/api/settings";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";

const INSTITUTION_LEVELS = [
  { value: "primary", label: "Primary School" },
  { value: "secondary", label: "Secondary School" },
  { value: "tertiary", label: "Tertiary/College" },
  { value: "combined", label: "Combined (Primary & Secondary)" },
];

const LEVEL_TO_SCHOOL_TYPE: Record<string, string> = {
  primary: "primary",
  secondary: "secondary",
  tertiary: "university",
  combined: "mixed",
};

export default function StandaloneSchool() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, profile } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const {
    data: countries = [],
    isLoading: countriesLoading,
    error: countriesError,
  } = useQuery({
    queryKey: ["country-presets", "onboarding"],
    queryFn: fetchCountries,
  });

  const [formData, setFormData] = useState({
    schoolName: "",
    countryCode: "KE",
    region: "",
    institutionLevel: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.schoolName || !formData.countryCode || !formData.institutionLevel) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    const schoolType = LEVEL_TO_SCHOOL_TYPE[formData.institutionLevel];
    if (!schoolType) {
      toast({
        title: "Missing Information",
        description: "Please select a valid institution level",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      if (!user) {
        throw new Error("No active session");
      }

      const country = countries.find((candidate) => candidate.id === formData.countryCode);
      if (!country) {
        throw new Error("The selected country is no longer available");
      }
      const currency = typeof country.currency === "string"
        ? country.currency
        : country.currency.code;
      if (!currency) {
        throw new Error("The selected country has no configured currency");
      }

      const adminEmail = user.email ?? profile?.email;
      if (!adminEmail) {
        throw new Error("Your account has no email address on file");
      }
      const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
      const adminName =
        profile?.full_name?.trim() ||
        (typeof metadata.full_name === "string" && metadata.full_name.trim()) ||
        (typeof metadata.name === "string" && metadata.name.trim()) ||
        adminEmail.split("@")[0];

      await setupService.initializeTenant({
        p_user_id: user.id,
        p_school_name: formData.schoolName,
        p_country_code: country.id,
        p_currency: currency,
        p_school_type: schoolType,
        p_full_name: adminName,
        p_email: adminEmail,
        p_timezone: country.timezone,
        p_address: formData.region || undefined,
        // The chosen level is written to schools.level as-is; "combined" has no
        // single closed-vocabulary level, so it is omitted (null, fail closed).
        ...(isInstitutionLevel(formData.institutionLevel)
          ? { p_institution_level: formData.institutionLevel }
          : {}),
      });

      toast({
        title: "School Created Successfully",
        description: "Your school is now ready",
      });

      // Navigate to dashboard or setup checklist
      void navigate("/dashboard"); // void: navigate does not reject
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error creating school:", error);
      const message =
        error instanceof Error ? error.message : "Please try again";
      toast({
        title: "Setup Failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', p: { xs: 2, md: 4 } }}>
      <Box sx={{ maxWidth: '48rem', mx: 'auto' }}>
        <Button variant="ghost" onClick={() => { void navigate("/onboarding/welcome"); }} sx={{ mb: 3 }}>
          <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Back
        </Button>

        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
              <Box sx={{ p: 1, borderRadius: '8px', bgcolor: 'primary.light', opacity: 0.1 }}>
                <SchoolIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
              </Box>
              <CardTitle sx={{ fontSize: '1.5rem' }}>Set up your school</CardTitle>
            </Box>
            <CardDescription>Enter your school's basic information to get started</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="form" onSubmit={(e) => { void handleSubmit(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="schoolName">School name *</Label>
                <Input
                  id="schoolName"
                  placeholder="E.g., St. Mary's High School"
                  value={formData.schoolName}
                  onChange={(e) => setFormData({ ...formData, schoolName: e.target.value })}
                  required
                />
              </Box>

              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="country">Country *</Label>
                  <Select
                    value={formData.countryCode}
                    onValueChange={(value) => setFormData({ ...formData, countryCode: value })}
                  >
                    <SelectTrigger id="country">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {countries.map((country) => (
                        <SelectItem key={country.id} value={country.id}>
                          {country.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="region">Region/County</Label>
                  <Input
                    id="region"
                    placeholder="E.g., Nairobi"
                    value={formData.region}
                    onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                  />
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="level">Institution Level *</Label>
                <Select
                  value={formData.institutionLevel}
                  onValueChange={(value) => setFormData({ ...formData, institutionLevel: value })}
                >
                  <SelectTrigger id="level">
                    <SelectValue placeholder="Select level" />
                  </SelectTrigger>
                  <SelectContent>
                    {INSTITUTION_LEVELS.map((level) => (
                      <SelectItem key={level.value} value={level.value}>
                        {level.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>

              {countriesLoading && (
                <Box role="status" sx={{ color: "text.secondary" }}>Loading supported countries…</Box>
              )}
              {countriesError && (
                <Box role="alert" sx={{ color: "error.main" }}>
                  Supported countries could not be loaded. Reload before continuing.
                </Box>
              )}

              <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { void navigate("/onboarding/welcome"); }}
                  sx={{ flex: 1 }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading || countriesLoading || !!countriesError} sx={{ flex: 1 }}>
                  {isLoading ? "Creating School..." : "Continue"}
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
