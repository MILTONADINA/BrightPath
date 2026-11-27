import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";

import SchoolIcon from "@mui/icons-material/School";
// import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import * as z from "zod";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { InstitutionLevelSelect } from "@/components/institution/InstitutionLevelSelect";
import { isInstitutionLevel, type InstitutionLevel } from "@/lib/constants/institution-levels";

const setupSchema = z.object({
  schoolName: z.string().min(3, "School name must be at least 3 characters"),
  schoolType: z.enum(["primary", "secondary", "tertiary", "mixed"]),
  // schools.level of the new leaf (closed vocabulary), never derived from schoolType.
  institutionLevel: z.custom<InstitutionLevel>(
    (value) => isInstitutionLevel(value),
    "Please select the institution level",
  ),
  country: z.string().min(1, "Please select a country"),
  currency: z.string().min(1, "Currency is required"),
});

import { useInitializeTenant } from "@/hooks/useSetup";
import Box from "@mui/material/Box";

// ...

export default function PostSignupSetup() {
  const { user, refreshUserData } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const { mutateAsync: initializeTenant } = useInitializeTenant();

  const form = useForm<z.infer<typeof setupSchema>>({
    resolver: zodFormResolver(setupSchema),
    defaultValues: {
      schoolName: "",
      schoolType: "secondary",
      country: "KE",
      currency: "KES",
    },
  });

  // Auto-set currency based on country
  const handleCountryChange = (value: string) => {
    form.setValue("country", value);
    // African country currency mappings
    const currencyMap: Record<string, string> = {
      KE: "KES", UG: "UGX", TZ: "TZS", RW: "RWF",
      NG: "NGN", ZA: "ZAR", GH: "GHS", EG: "EGP"
    };
    form.setValue("currency", currencyMap[value] || "KES");
  };

  const onSubmit = async (values: z.infer<typeof setupSchema>) => {
    if (!user?.email) {
      toast.error("User email not found. Please sign in again.");
      return;
    }

    setIsLoading(true);
    try {
      // 1. Initialize Tenant & School via RPC
      await initializeTenant({
        p_school_name: values.schoolName,
        p_country_code: values.country,
        p_currency: values.currency,
        p_school_type: values.schoolType,
        p_institution_level: values.institutionLevel,
        p_full_name: user.user_metadata?.full_name || user.email.split("@")[0],
        p_email: user.email,
        p_user_id: user.id,
      });

      // 2. Poll for profile update (wait for DB trigger)
      // The RPC creates the tenant, but we need the local profile to reflect it for RBAC
      let retries = 0;
      const profileUpdated = false;

      while (retries < 5 && !profileUpdated) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await refreshUserData();
        // Check if we have the tenant_id in the newly refreshed profile?
        // We rely on AuthContext's refreshProfile updating the state.
        // For simplicity, we just wait a bit and assume success if no error thrown earlier.
        // Ideally we check `profile` from useAuth() but it might be stale in this closure.
        retries++;
      }

      toast.success("School setup complete!");
      // Force hard reload to ensure all contexts pick up the new tenant
      window.location.href = "/";

    } catch (error: unknown) {
      prodConsole.error("Setup error:", error);
      const message = error instanceof Error ? error.message : "Failed to setup school. Please try again.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'gray.50', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 'lg' }}>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <SchoolIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
            <CardTitle sx={{ fontSize: '1.5rem' }}>Complete Your School Setup</CardTitle>
          </Box>
          <CardDescription>
            You're almost there! We just need a few details to configure your school's workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert sx={{ mb: 3, bgcolor: 'primary.light', color: 'primary.main', borderColor: 'primary.light' }}>
             <AlertTitle>Account Created</AlertTitle>
             <AlertDescription>
               You have successfully signed in with {user?.email}. Please verify your school details below.
             </AlertDescription>
          </Alert>

          <Form {...form}>
            <Box component="form" onSubmit={(e) => { void form.handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <FormField
                control={form.control}
                name="schoolName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>School Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Springfield Academy" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(2, 1fr)' }, gap: 2 }}>
                <FormField
                  control={form.control}
                  name="schoolType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>School Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="primary">Primary / Elementary</SelectItem>
                          <SelectItem value="secondary">Secondary / High School</SelectItem>
                          <SelectItem value="tertiary">Tertiary / College</SelectItem>
                          <SelectItem value="mixed">Mixed / Combined</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country</FormLabel>
                      <Select onValueChange={handleCountryChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select country" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="KE">Kenya</SelectItem>
                          <SelectItem value="UG">Uganda</SelectItem>
                          <SelectItem value="TZ">Tanzania</SelectItem>
                          <SelectItem value="RW">Rwanda</SelectItem>
                          <SelectItem value="NG">Nigeria</SelectItem>
                          <SelectItem value="ZA">South Africa</SelectItem>
                          <SelectItem value="GH">Ghana</SelectItem>
                          <SelectItem value="EG">Egypt</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Box>

              <FormField
                control={form.control}
                name="institutionLevel"
                render={({ field, fieldState }) => (
                  <InstitutionLevelSelect
                    id="institutionLevel"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />

              <FormField
                control={form.control}
                name="currency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Currency</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                           <SelectValue placeholder="Select currency" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="KES">Kenyan Shilling (KES)</SelectItem>
                        <SelectItem value="UGX">Ugandan Shilling (UGX)</SelectItem>
                        <SelectItem value="TZS">Tanzanian Shilling (TZS)</SelectItem>
                        <SelectItem value="RWF">Rwandan Franc (RWF)</SelectItem>
                        <SelectItem value="NGN">Nigerian Naira (NGN)</SelectItem>
                        <SelectItem value="ZAR">South African Rand (ZAR)</SelectItem>
                        <SelectItem value="GHS">Ghanaian Cedi (GHS)</SelectItem>
                        <SelectItem value="EGP">Egyptian Pound (EGP)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" sx={{ width: '100%' }} disabled={isLoading}>
                {isLoading ? (
                  <>
                    <CircularProgress size={16} sx={{ mr: 1 }} />
                    Setting up your school...
                  </>
                ) : (
                  "Complete Setup"
                )}
              </Button>
            </Box>
          </Form>
        </CardContent>
      </Card>
    </Box>
  );
}
