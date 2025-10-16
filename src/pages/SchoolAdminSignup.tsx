import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Loader2, GraduationCap, Building2, Building } from "lucide-react";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";
import { CleanupTestUsers } from "@/components/admin/CleanupTestUsers";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaInstagram, FaXTwitter } from "react-icons/fa6";
import { cn } from "@/lib/utils";

const createSignupSchema = (setupType: 'standalone' | 'group' | null) => {
  const baseSchema = z.object({
    firstName: z.string().trim().min(2, "First name must be at least 2 characters"),
    lastName: z.string().trim().min(2, "Last name must be at least 2 characters"),
    email: z.string().trim().email("Please enter a valid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Please confirm your password"),
    schoolName: setupType === 'standalone' 
      ? z.string().trim().min(2, "School name must be at least 2 characters")
      : z.string().optional(),
  }).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
  
  return baseSchema;
};

function SchoolAdminSignup() {
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [setupType, setSetupType] = useState<'standalone' | 'group' | null>(null);
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
    schoolName: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    try {
      const schema = createSignupSchema(setupType);
      schema.parse(formData);
      setErrors({});
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {};
        error.errors.forEach((err) => {
          if (err.path[0]) {
            fieldErrors[err.path[0] as string] = err.message;
          }
        });
        setErrors(fieldErrors);
      }
      return false;
    }
  };

  const handleSocialSignup = async (provider: 'google' | 'azure' | 'facebook' | 'twitter') => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: provider,
        options: {
          redirectTo: `${window.location.origin}/onboarding/school-admin`,
        }
      });

      if (error) throw error;
    } catch (error: any) {
      console.error(`${provider} signup error:`, error);
      toast({
        title: "Social Signup Failed",
        description: `Failed to sign up with ${provider}. Please try again.`,
        variant: "destructive"
      });
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please check the form for errors",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    
    try {
      // Combine first and last name
      const fullName = `${formData.firstName} ${formData.lastName}`.trim();

      // Sign up the user
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: `${window.location.origin}/onboarding/school-admin`,
          data: {
            full_name: fullName,
            school_name: setupType === 'standalone' ? formData.schoolName : undefined,
            setup_type: setupType,
          }
        }
      });

      if (signUpError) throw signUpError;
      if (!authData.user) throw new Error("Failed to create account");

      // Only initialize tenant for standalone schools
      // Group schools will go through organization setup flow
      if (setupType === 'standalone') {
        const { data: setupData, error: setupError } = await supabase.rpc(
          'initialize_tenant_for_signup',
          {
            p_school_name: formData.schoolName,
            p_country_code: 'KE', // Default to Kenya, can be changed in onboarding
            p_currency: 'KES', // Kenya Shilling, can be changed in onboarding
            p_school_type: 'secondary', // Default, can be changed in onboarding
            p_full_name: fullName,
            p_email: formData.email
          }
        );

        if (setupError) throw setupError;

        // Verify profile is set up before redirecting
        // Wait for profile to be available with retry logic
        let retries = 0;
        const maxRetries = 10;
        while (retries < maxRetries) {
          const { data: profileCheck } = await supabase
            .from('profiles')
            .select('tenant_id, school_id')
            .eq('id', authData.user.id)
            .maybeSingle();
          
          if (profileCheck?.tenant_id && profileCheck?.school_id) {
            break;
          }
          
          await new Promise(resolve => setTimeout(resolve, 200));
          retries++;
        }

        // Defer toast to avoid render-phase update warning
        setTimeout(() => {
          toast({
            title: "Success!",
            description: "Your school has been set up. Completing onboarding..."
          });
        }, 0);
      } else {
        // For group setup, show different message
        setTimeout(() => {
          toast({
            title: "Account Created!",
            description: "Now let's set up your organization..."
          });
        }, 0);
      }

      // Redirect to onboarding
      navigate("/onboarding/school-admin");
      
    } catch (error: any) {
      console.error("Signup error:", error);
      
      let errorMessage = "Failed to create account. Please try again.";
      
      if (error.message?.includes("already registered")) {
        errorMessage = "This email is already registered. Please sign in instead.";
      } else if (error.message?.includes("invalid")) {
        errorMessage = "Please check your email and password.";
      }
      
      // Defer toast to avoid render-phase update warning
      setTimeout(() => {
        toast({
          title: "Signup Failed",
          description: errorMessage,
          variant: "destructive"
        });
      }, 0);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      <div className="absolute top-4 right-4">
        <CleanupTestUsers />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <div className="flex justify-center mb-4">
            <GraduationCap className="h-12 w-12 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold">Setup Your School</CardTitle>
          <CardDescription>
            Create your school administrator account to get started
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!setupType ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground text-center mb-6">
                Choose how you want to set up your account
              </p>
              
              <div className="grid gap-4">
                <Card 
                  className={cn(
                    "cursor-pointer transition-all hover:border-primary hover:shadow-md",
                    "border-2"
                  )}
                  onClick={() => setSetupType('standalone')}
                >
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-lg bg-primary/10">
                        <Building className="h-6 w-6 text-primary" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg mb-2">Standalone School</h3>
                        <p className="text-sm text-muted-foreground">
                          Perfect for individual schools. Set up and manage a single school with full administrative control.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card 
                  className={cn(
                    "cursor-pointer transition-all hover:border-primary hover:shadow-md",
                    "border-2"
                  )}
                  onClick={() => setSetupType('group')}
                >
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-lg bg-primary/10">
                        <Building2 className="h-6 w-6 text-primary" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg mb-2">Group of Schools</h3>
                        <p className="text-sm text-muted-foreground">
                          Ideal for managing multiple schools under one organization with centralized oversight and reporting.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="mt-6 text-center">
                <Button
                  type="button"
                  variant="link"
                  onClick={() => navigate("/auth")}
                >
                  Already have an account? Sign in
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSetupType(null)}
                >
                  ← Change Setup Type
                </Button>
                <span className="text-sm text-muted-foreground">
                  {setupType === 'standalone' ? 'Standalone School' : 'Group of Schools'}
                </span>
              </div>
              
              <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup('google')}
                className="w-full"
              >
                <FcGoogle className="mr-2 h-5 w-5" />
                Google
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup('azure')}
                className="w-full"
              >
                <FaMicrosoft className="mr-2 h-4 w-4 text-[#00A4EF]" />
                Microsoft
              </Button>
            </div>
            
            <div className="grid grid-cols-3 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup('facebook')}
                className="w-full"
              >
                <FaFacebook className="h-5 w-5 text-[#1877F2]" />
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => toast({
                  title: "Coming Soon",
                  description: "Instagram login will be available soon",
                })}
                className="w-full"
              >
                <FaInstagram className="h-5 w-5 text-[#E4405F]" />
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSocialSignup('twitter')}
                className="w-full"
              >
                <FaXTwitter className="h-5 w-5" />
              </Button>
            </div>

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

          <form onSubmit={handleSignup} className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name *</Label>
                <Input
                  id="firstName"
                  type="text"
                  placeholder="John"
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  required
                />
                {errors.firstName && (
                  <p className="text-sm text-destructive">{errors.firstName}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name *</Label>
                <Input
                  id="lastName"
                  type="text"
                  placeholder="Doe"
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  required
                />
                {errors.lastName && (
                  <p className="text-sm text-destructive">{errors.lastName}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                type="email"
                placeholder="admin@yourschool.edu"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password *</Label>
              <PasswordInput
                id="password"
                value={formData.password}
                onChange={(value) => setFormData({ ...formData, password: value })}
                placeholder="At least 8 characters"
                required
              />
              {errors.password && (
                <p className="text-sm text-destructive">{errors.password}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm Password *</Label>
              <PasswordInput
                id="confirmPassword"
                value={formData.confirmPassword}
                onChange={(value) => setFormData({ ...formData, confirmPassword: value })}
                placeholder="Re-enter your password"
                required
              />
              {errors.confirmPassword && (
                <p className="text-sm text-destructive">{errors.confirmPassword}</p>
              )}
            </div>

            {setupType === 'standalone' && (
              <div className="space-y-2">
                <Label htmlFor="schoolName">School Name *</Label>
                <Input
                  id="schoolName"
                  type="text"
                  placeholder="Green Valley High School"
                  value={formData.schoolName}
                  onChange={(e) => setFormData({ ...formData, schoolName: e.target.value })}
                  required
                />
                {errors.schoolName && (
                  <p className="text-sm text-destructive">{errors.schoolName}</p>
                )}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Account & Continue
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Button
              type="button"
              variant="link"
              onClick={() => navigate("/auth")}
            >
              Already have an account? Sign in
            </Button>
          </div>

              <div className="mt-2 text-center text-xs text-muted-foreground">
                <p>By creating an account, you agree to our Terms of Service</p>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default SchoolAdminSignup;
