import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { fetchUserProfile } from "@/lib/api/auth";
import { fetchCountryPresetById } from "@/lib/api/settings";
import { initializeTenantForSignup } from "@/lib/services/rpcService";
import { backendApi } from "@/lib/backend-api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { CountrySelectionStep } from "@/components/onboarding/CountrySelectionStep";
import { PlanSelectionStep } from "@/components/onboarding/PlanSelectionStep";
import { getErrorMessage } from "@/lib/error-utils";
import { subscribeToPlan } from "@/lib/entitlements/planService";
import { Box } from "@mui/material";
import { SetupWizardSchoolForm } from "./SetupWizardSchoolForm";

export function SetupWizard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const metadata = (user?.user_metadata || {}) as { setup_type?: string };
  const isGroup = metadata.setup_type === "group";
  const [step, setStep] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCountry, setSelectedCountry] = useState("");
  const [selectedPlan, setSelectedPlan] = useState("");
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
        const profile = await fetchUserProfile(user.id);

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

    void fetchUserData(); // void: fetchUserData catches and logs its own errors
  }, [user]);

  const handleCountrySelect = (countryId: string) => {
    setSelectedCountry(countryId);
    setStep(1);
  };

  const handlePlanSelect = (planId: string, isCustom?: boolean) => {
    if (isCustom) {
      void navigate("/contact"); // void: router navigation does not reject unhandled
      return;
    }
    setSelectedPlan(planId);
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!selectedPlan) {
      toast.error("Choose a subscription plan before continuing.");
      return;
    }

    setIsLoading(true);
    try {
      // Get country preset data
      const countryPreset = await fetchCountryPresetById(selectedCountry);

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

      const data = await initializeTenantForSignup({
        schoolName: schoolName,
        countryCode: selectedCountry,
        currency: currency,
        schoolType: schoolType,
        fullName: fullName,
        email: user.email || "",
      });

      // Apply country-specific settings
      const result = Array.isArray(data) ? data[0] : data;
      if (!result?.tenant_id) {
        throw new Error("Organization setup did not return a tenant identifier.");
      }

      // The backend activates zero-cost Starter or starts a 30-day paid trial.
      // Do not complete setup until that subscription row is persisted.
      await subscribeToPlan(result.tenant_id, selectedPlan, true);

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
              // tenant is derived server-side from the JWT; sending
              // tenant_id/school_id here would be rejected by the backend's
              // forbidNonWhitelisted validation (GradeScaleBandDto omits them).
              backendApi.post('/grade-scale-settings', {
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

        // 3. Country preset is already persisted on the tenant by
        // POST /organization/initialize (countryPresetId -> tenants
        // .country_preset_id, see OrganizationInitService). The former
        // followup PATCH /tenants/:id had no backend route (404) and was
        // redundant, so it has been removed.
      }

      // Wait a moment for database to propagate
      await new Promise((resolve) => setTimeout(resolve, 1000));

      toast.success(
        "Setup complete! Your school is configured with country-specific settings."
      );
      void navigate("/dashboard"); // void: router navigation does not reject unhandled
      window.location.reload();
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Setup wizard failed:", error);
      toast.error(getErrorMessage(error) || "Failed to complete setup");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2, bgcolor: 'background.default' }}>
      <Card sx={{ width: '100%', maxWidth: '6xl' }}>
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
            <SetupWizardSchoolForm
              formData={formData}
              setFormData={setFormData}
              isGroup={isGroup}
              isLoading={isLoading}
              onBack={() => setStep(1)}
              onSubmit={(e) => { void handleSubmit(e); }}
            />
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
