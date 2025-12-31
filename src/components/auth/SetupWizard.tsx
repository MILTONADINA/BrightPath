import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { backendApi } from "@/lib/backend-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { CountrySelectionStep } from "@/components/onboarding/CountrySelectionStep";
import { PlanSelectionStep } from "@/components/onboarding/PlanSelectionStep";
import { getErrorMessage } from "@/lib/error-utils";

export function SetupWizard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const metadata = (user?.user_metadata || {}) as { setup_type?: string };
  const isGroup = metadata.setup_type === "group";
  const [step, setStep] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCountry, setSelectedCountry] = useState("");
  const [, setSelectedPlan] = useState("");
  const [formData, setFormData] = useState({
    schoolName: "",
    currency: "KES",
    schoolType: "secondary",
    firstName: "",
    lastName: "",
  });

  // Fetch existing user data and pre-fill form
  useEffect(() => {
    const fetchUserData = async () => {
      if (!user) return;

      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", user.id)
          .single();

        if (profile?.full_name) {
          // Split full name into first and last name
          const nameParts = profile.full_name.trim().split(" ");
          const firstName = nameParts[0] || "";
          const lastName = nameParts.slice(1).join(" ") || "";

          setFormData((prev) => ({
            ...prev,
            firstName,
            lastName,
          }));
        } else if (user.user_metadata?.full_name) {
          const nameParts = user.user_metadata.full_name.trim().split(" ");
          const firstName = nameParts[0] || "";
          const lastName = nameParts.slice(1).join(" ") || "";

          setFormData((prev) => ({
            ...prev,
            firstName,
            lastName,
          }));
        }

        // Try to get school name from user metadata if available
        if (user.user_metadata?.school_name) {
          setFormData((prev) => ({
            ...prev,
            schoolName: user.user_metadata.school_name,
          }));
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error fetching user data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUserData();
  }, [user]);

  const handleCountrySelect = (countryId: string) => {
    setSelectedCountry(countryId);
    setStep(1);
  };

  const handlePlanSelect = (planId: string) => {
    setSelectedPlan(planId);
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsLoading(true);
    try {
      // Get country preset data
      const { data: countryPreset, error: countryError } = await supabase
        .from("country_presets")
        .select(
          `
          id,
          name,
          currency,
          grading_system,
          academic_structure
        `
        )
        .eq("id", selectedCountry)
        .maybeSingle();

      if (countryError) throw countryError;
      if (!countryPreset) {
        throw new Error(
          "Selected country configuration not found. Please try again or contact support."
        );
      }

      // Extract currency from preset (now a simple string)
      const currency = countryPreset.currency || "KES";

      // Initialize tenant and school
      const fullName = `${formData.firstName} ${formData.lastName}`.trim();
      const schoolName = formData.schoolName; // Use actual name for both standalone and group setups
      const schoolType = isGroup ? "secondary" : formData.schoolType;

      const { data, error } = await supabase.rpc(
        "initialize_tenant_for_signup",
        {
          p_school_name: schoolName,
          p_country_code: selectedCountry,
          p_currency: currency,
          p_school_type: schoolType,
          p_full_name: fullName,
          p_email: user.email || "",
        }
      );

      if (error) throw error;

      // Apply country-specific settings
      const result = Array.isArray(data) ? data[0] : data;
      if (result?.school_id && result?.tenant_id) {
        // 1. Create grade scale from country preset
        interface GradeScale {
          grade: string;
          min: number;
          max: number;
          points: number;
        }

        // Define types for the new JSON columns
        interface GradingSystem {
          gradeScales?: GradeScale[];
        }
        interface AcademicStructure {
          defaultCalendar?: { start: string; end: string };
        }

        const gradingSystem =
          (countryPreset.grading_system as unknown as GradingSystem) || null;
        const gradeScales = gradingSystem?.gradeScales || [];

        if (gradeScales.length > 0) {
          await Promise.all(
            gradeScales.map((scale) =>
              backendApi.post('/grade-scale-settings', {
                tenant_id: result.tenant_id,
                school_id: result.school_id,
                grade: scale.grade,
                min_score: scale.min,
                max_score: scale.max,
                points: scale.points,
                description: `${scale.grade} grade`,
                is_active: true,
              })
            )
          );
        }

        // 2. Create academic year based on country calendar
        const academicStructure =
          (countryPreset.academic_structure as unknown as AcademicStructure) ||
          null;
        const calendar = academicStructure?.defaultCalendar;

        if (calendar) {
          const currentYear = new Date().getFullYear();
          await backendApi.post('/academic-years', {
            tenant_id: result.tenant_id,
            school_id: result.school_id,
            name: `${currentYear}/${currentYear + 1}`,
            start_date: `${currentYear}-${calendar.start}`,
            end_date: `${currentYear + 1}-${calendar.end}`,
            is_current: true,
          });
        }

        // 3. Update tenant with country preset reference
        await supabase
          .from("tenants")
          .update({ country_preset_id: selectedCountry })
          .eq("id", result.tenant_id);
      }

      // Wait a moment for database to propagate
      await new Promise((resolve) => setTimeout(resolve, 1000));

      toast.success(
        "Setup complete! Your school is configured with country-specific settings."
      );
      navigate("/dashboard");
      window.location.reload();
    } catch (error: unknown) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error("Setup wizard failed:", error);
      });
      toast.error(getErrorMessage(error) || "Failed to complete setup");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-6xl">
        <CardHeader>
          <CardTitle>Complete Your Setup</CardTitle>
          <CardDescription>
            Step {step + 1} of 3 -{" "}
            {step === 0
              ? "Country"
              : step === 1
              ? "Plan"
              : isGroup
              ? "Organization Details"
              : "School Details"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 0 && <CountrySelectionStep onNext={handleCountrySelect} />}
          {step === 1 && (
            <PlanSelectionStep
              onNext={handlePlanSelect}
              onBack={() => setStep(0)}
            />
          )}
          {step === 2 && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    value={formData.firstName}
                    onChange={(e) =>
                      setFormData({ ...formData, firstName: e.target.value })
                    }
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    value={formData.lastName}
                    onChange={(e) =>
                      setFormData({ ...formData, lastName: e.target.value })
                    }
                    required
                  />
                </div>
              </div>
              {!isGroup && (
                <>
                  <div>
                    <Label htmlFor="schoolName">School Name</Label>
                    <Input
                      id="schoolName"
                      value={formData.schoolName}
                      onChange={(e) =>
                        setFormData({ ...formData, schoolName: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="schoolType">School Type</Label>
                    <Select
                      value={formData.schoolType}
                      onValueChange={(value) =>
                        setFormData({ ...formData, schoolType: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-background z-50">
                        <SelectItem value="kindergarten">
                          Kindergarten
                        </SelectItem>
                        <SelectItem value="preschool">Preschool</SelectItem>
                        <SelectItem value="primary">Primary School</SelectItem>
                        <SelectItem value="middle">Middle School</SelectItem>
                        <SelectItem value="secondary">
                          Secondary School / High School
                        </SelectItem>
                        <SelectItem value="college">College</SelectItem>
                        <SelectItem value="university">University</SelectItem>
                        <SelectItem value="vocational">
                          Vocational / Technical School
                        </SelectItem>
                        <SelectItem value="postgraduate">
                          Postgraduate Institution
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
              <div className="flex gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                >
                  Back
                </Button>
                <Button type="submit" disabled={isLoading} className="flex-1">
                  {isLoading ? (
                    <>
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                      Setting up...
                    </>
                  ) : (
                    "Complete Setup"
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
