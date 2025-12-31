import { useState } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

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

export default function StandaloneSchool() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({
    schoolName: "",
    countryCode: "KE",
    region: "",
    institutionLevel: "",
    deputyEmail: "",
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

    setIsLoading(true);

    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) {
        throw new Error("No active session");
      }

      const { data, error } = await supabase.functions.invoke("onboarding-standalone", {
        body: {
          school_name: formData.schoolName,
          country_code: formData.countryCode,
          region: formData.region,
          institution_level: formData.institutionLevel,
          deputy_email: formData.deputyEmail || undefined,
        },
      });

      if (error) throw error;

      toast({
        title: "School Created Successfully",
        description: formData.deputyEmail
          ? `An invitation has been sent to ${formData.deputyEmail}`
          : "Your school is now ready",
      });

      // Navigate to dashboard or setup checklist
      navigate("/dashboard");
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error creating school:", error);
      toast({
        title: "Setup Failed",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <Button variant="ghost" onClick={() => navigate("/onboarding/welcome")} className="mb-6">
          <ArrowBackIcon className="h-4 w-4 mr-2" />
          Back
        </Button>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-lg bg-primary/10">
                <SchoolIcon className="h-6 w-6 text-primary" />
              </div>
              <CardTitle className="text-2xl">Set up your school</CardTitle>
            </div>
            <CardDescription>Enter your school's basic information to get started</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="schoolName">School name *</Label>
                <Input
                  id="schoolName"
                  placeholder="E.g., St. Mary's High School"
                  value={formData.schoolName}
                  onChange={(e) => setFormData({ ...formData, schoolName: e.target.value })}
                  required
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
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
                </div>

                <div className="space-y-2">
                  <Label htmlFor="region">Region/County</Label>
                  <Input
                    id="region"
                    placeholder="E.g., Nairobi"
                    value={formData.region}
                    onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="border-t pt-6">
                <h3 className="text-lg font-semibold mb-4">Invite Deputy Principal (Optional)</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Your deputy can help complete the setup and manage the school
                </p>
                <div className="space-y-2">
                  <Label htmlFor="deputyEmail">Deputy Principal Email</Label>
                  <Input
                    id="deputyEmail"
                    type="email"
                    placeholder="deputy@school.edu"
                    value={formData.deputyEmail}
                    onChange={(e) => setFormData({ ...formData, deputyEmail: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/onboarding/welcome")}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading} className="flex-1">
                  {isLoading ? "Creating School..." : "Continue"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
