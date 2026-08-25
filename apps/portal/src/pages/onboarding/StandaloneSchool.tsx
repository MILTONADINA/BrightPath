import { useState } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/auth/supabase-client";
import { useToast } from "@/hooks/useToast";
import {
  invokeOnboardingStandalone,
  type StandaloneSchoolType,
} from "@/lib/services/edgeFunctionService";
import Box from "@mui/material/Box";

const COUNTRIES = [
  { code: "KE", name: "Kenya", currency: "KES" },
  { code: "UG", name: "Uganda", currency: "UGX" },
  { code: "TZ", name: "Tanzania", currency: "TZS" },
  { code: "RW", name: "Rwanda", currency: "RWF" },
];

const INSTITUTION_LEVELS = [
  { value: "primary", label: "Primary School" },
  { value: "secondary", label: "Secondary School" },
  { value: "tertiary", label: "Tertiary/College" },
  { value: "combined", label: "Combined (Primary & Secondary)" },
];

// Map this form's institution-level values to the edge function's
// school_type enum. tertiary/combined have no 1:1 member, so map explicitly.
const LEVEL_TO_SCHOOL_TYPE: Record<string, StandaloneSchoolType> = {
  primary: "primary",
  secondary: "secondary",
  tertiary: "university",
  combined: "mixed",
};

export default function StandaloneSchool() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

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
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const user = session.session?.user;
      if (!user) {
        throw new Error("No active session");
      }

      // The edge function requires admin_email + admin_name. Derive both from
      // the authenticated session/metadata (the form never collects them).
      const adminEmail = user.email;
      if (!adminEmail) {
        throw new Error("Your account has no email address on file");
      }
      const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
      const adminName =
        (typeof metadata.full_name === "string" && metadata.full_name.trim()) ||
        (typeof metadata.name === "string" && metadata.name.trim()) ||
        adminEmail.split("@")[0];

      // region is not part of the function contract; pass it via `address`.
      await invokeOnboardingStandalone({
        school_name: formData.schoolName,
        school_type: schoolType,
        country: formData.countryCode,
        admin_email: adminEmail,
        admin_name: adminName,
        address: formData.region || undefined,
      });

      toast({
        title: "School Created Successfully",
        description: "Your school is now ready",
      });

      // Navigate to dashboard or setup checklist
      navigate("/dashboard");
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
        <Button variant="ghost" onClick={() => navigate("/onboarding/welcome")} sx={{ mb: 3 }}>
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
            <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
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
                      {COUNTRIES.map((country) => (
                        <SelectItem key={country.code} value={country.code}>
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

              <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/onboarding/welcome")}
                  sx={{ flex: 1 }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading} sx={{ flex: 1 }}>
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
