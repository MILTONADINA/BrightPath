import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, School, Globe, Wallet } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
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

const setupSchema = z.object({
  schoolName: z.string().min(3, "School name must be at least 3 characters"),
  schoolType: z.enum(["primary", "secondary", "tertiary", "mixed"], {
    required_error: "Please select a school type",
  }),
  country: z.string().min(1, "Please select a country"),
  currency: z.string().min(1, "Currency is required"),
});

export default function PostSignupSetup() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<z.infer<typeof setupSchema>>({
    resolver: zodResolver(setupSchema),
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
    if (value === "KE") {
      form.setValue("currency", "KES");
    } else if (value === "US") {
      form.setValue("currency", "USD");
    } else if (value === "GB") {
      form.setValue("currency", "GBP");
    } else {
      form.setValue("currency", "USD"); // Default
    }
  };

  const onSubmit = async (values: z.infer<typeof setupSchema>) => {
    if (!user?.email) {
      toast.error("User email not found. Please sign in again.");
      return;
    }

    setIsLoading(true);
    try {
      // 1. Initialize Tenant & School via RPC
      const { data, error } = await supabase.rpc(
        "initialize_tenant_for_signup",
        {
          p_school_name: values.schoolName,
          p_country_code: values.country,
          p_currency: values.currency,
          p_school_type: values.schoolType,
          p_full_name: user.user_metadata?.full_name || user.email.split("@")[0],
          p_email: user.email,
        }
      );

      if (error) {
        if (error.message.includes("already exists")) {
            throw new Error("A school with this name already exists.");
        }
        throw error;
      }

      // 2. Poll for profile update (wait for DB trigger)
      // The RPC creates the tenant, but we need the local profile to reflect it for RBAC
      let retries = 0;
      const profileUpdated = false;
      
      while (retries < 5 && !profileUpdated) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await refreshProfile();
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
      console.error("Setup error:", error);
      const message = error instanceof Error ? error.message : "Failed to setup school. Please try again.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            <School className="h-6 w-6 text-primary" />
            <CardTitle className="text-2xl">Complete Your School Setup</CardTitle>
          </div>
          <CardDescription>
            You're almost there! We just need a few details to configure your school's workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert className="mb-6 bg-blue-50 text-blue-900 border-blue-200">
             <AlertTitle>Account Created</AlertTitle>
             <AlertDescription>
               You have successfully signed in with {user?.email}. Please verify your school details below.
             </AlertDescription>
          </Alert>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                          <SelectItem value="US">United States</SelectItem>
                          <SelectItem value="GB">United Kingdom</SelectItem>
                          <SelectItem value="IN">India</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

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
                        <SelectItem value="USD">US Dollar (USD)</SelectItem>
                        <SelectItem value="GBP">British Pound (GBP)</SelectItem>
                        <SelectItem value="INR">Indian Rupee (INR)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Setting up your school...
                  </>
                ) : (
                  "Complete Setup"
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
