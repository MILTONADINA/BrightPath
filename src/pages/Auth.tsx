import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, GraduationCap, Mail } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { supabase } from "@/integrations/supabase/client";
import { getConfig } from "@/lib/config";
const COUNTRIES = [{
  code: "KE",
  name: "Kenya",
  currency: "KES"
}, {
  code: "UG",
  name: "Uganda",
  currency: "UGX"
}, {
  code: "TZ",
  name: "Tanzania",
  currency: "TZS"
}, {
  code: "RW",
  name: "Rwanda",
  currency: "RWF"
}, {
  code: "NG",
  name: "Nigeria",
  currency: "NGN"
}, {
  code: "GH",
  name: "Ghana",
  currency: "GHS"
}, {
  code: "ZA",
  name: "South Africa",
  currency: "ZAR"
}];
const INSTITUTION_LEVELS = [{
  value: "primary",
  label: "Primary School"
}, {
  value: "secondary",
  label: "Secondary School"
}, {
  value: "tvet",
  label: "TVET/Vocational"
}, {
  value: "university",
  label: "University/College"
}];
type AuthTab = "staff" | "parent" | "student";
function Auth() {
  const {
    signIn,
    signUp,
    user
  } = useAuth();
  const navigate = useNavigate();
  const {
    toast
  } = useToast();
  const config = getConfig();
  const [activeTab, setActiveTab] = useState<AuthTab>("staff");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [showEmailSent, setShowEmailSent] = useState(false);
  const [signupChoice, setSignupChoice] = useState<"group" | "standalone">("standalone");

  // Staff state
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [isStaffLoading, setIsStaffLoading] = useState(false);

  // Parent state
  const [parentContact, setParentContact] = useState("");
  const [parentContactType, setParentContactType] = useState<"email" | "phone">("phone");
  const [parentOtp, setParentOtp] = useState("");
  const [parentOtpSent, setParentOtpSent] = useState(false);
  const [isParentLoading, setIsParentLoading] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Student state
  const [studentMethod, setStudentMethod] = useState<"account" | "pin">("account");
  const [studentEmail, setStudentEmail] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [studentPin, setStudentPin] = useState("");
  const [studentDob, setStudentDob] = useState("");
  const [isStudentLoading, setIsStudentLoading] = useState(false);

  // Signup state (for staff creating new school)
  const [signupFirstName, setSignupFirstName] = useState("");
  const [signupLastName, setSignupLastName] = useState("");
  const [signupSchoolName, setSignupSchoolName] = useState("");
  const [signupCountry, setSignupCountry] = useState("KE");
  const [signupInstitutionLevel, setSignupInstitutionLevel] = useState("secondary");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirmPassword, setSignupConfirmPassword] = useState("");
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [emailVerifying, setEmailVerifying] = useState(false);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      navigate("/dashboard");
    }
  }, [user, navigate]);

  // OTP cooldown timer
  useEffect(() => {
    if (otpCooldown > 0) {
      const timer = setTimeout(() => setOtpCooldown(otpCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [otpCooldown]);

  // Staff login
  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsStaffLoading(true);
    try {
      const {
        error
      } = await signIn(staffEmail, staffPassword);
      if (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        toast({
          title: "Login failed",
          description: errorMessage || "Please check your credentials",
          variant: "destructive"
        });
        return;
      }
      toast({
        title: "Welcome back!",
        description: "Logged in successfully"
      });
      navigate("/dashboard");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "An unexpected error occurred",
        variant: "destructive"
      });
    } finally {
      setIsStaffLoading(false);
    }
  };

  // Email verification (for institutional emails)
  const handleVerifyEmail = async () => {
    if (!signupEmail) {
      toast({
        title: "Email Address Required",
        description: "Please enter your institutional email address",
        variant: "destructive"
      });
      return;
    }
    
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail)) {
      toast({
        title: "Invalid Email Format",
        description: "Please enter a valid email address (e.g., name@school.edu)",
        variant: "destructive"
      });
      return;
    }

    setEmailVerifying(true);
    try {
      // Check if email is whitelisted for staff signup
      const { data, error } = await supabase.rpc('is_email_whitelisted', {
        p_email: signupEmail,
        p_user_type: 'staff'
      });

      if (error) throw error;

      const result = data as any;
      
      if (result.whitelisted) {
        setEmailVerified(true);
        if (result.first_name) setSignupFirstName(result.first_name);
        if (result.last_name) setSignupLastName(result.last_name);
        toast({
          title: "Email Verified",
          description: "Your institutional email has been verified. Please complete your registration.",
        });
      } else {
        toast({
          title: "Email Not Approved",
          description: result.message || "This email has not been pre-approved by your institution.",
          variant: "destructive"
        });
      }
    } catch (error: any) {
      toast({
        title: "Verification Error",
        description: error.message || "Failed to verify email",
        variant: "destructive"
      });
    } finally {
      setEmailVerifying(false);
    }
  };

  // Password reset
  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsResettingPassword(true);
    
    try {
      if (!resetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail)) {
        toast({
          title: "Invalid Email",
          description: "Please enter a valid email address",
          variant: "destructive"
        });
        return;
      }

      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) throw error;

      toast({
        title: "Reset Email Sent",
        description: "Check your email for a password reset link"
      });
      
      setShowPasswordReset(false);
      setResetEmail("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to send reset email",
        variant: "destructive"
      });
    } finally {
      setIsResettingPassword(false);
    }
  };

  // Staff signup - NEW email confirmation flow
  const handleStaffSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Verify email is whitelisted before proceeding
    if (!emailVerified) {
      toast({
        title: "Email Verification Required",
        description: "Please verify your institutional email before signing up",
        variant: "destructive"
      });
      return;
    }
    
    setIsSigningUp(true);
    
    try {
      const fullName = `${signupFirstName} ${signupLastName}`.trim();
      
      const { data, error } = await supabase.functions.invoke("onboarding-signup", {
        body: {
          email: signupEmail,
          password: signupPassword,
          full_name: fullName,
          choice: signupChoice,
        },
      });

      if (error) throw error;

      setShowEmailSent(true);
      toast({
        title: "Check Your Email",
        description: "We've sent you a confirmation link. Please check your inbox.",
      });
    } catch (error: any) {
      console.error("Signup error:", error);
      toast({
        title: "Signup Failed",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    } finally {
      setIsSigningUp(false);
    }
  };

  // Legacy signup for existing flow
  const handleStaffSignupLegacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSigningUp(true);
    try {
      // Validate names
      if (!signupFirstName || signupFirstName.trim().length < 2) {
        toast({
          title: "First Name Required",
          description: "Please enter at least 2 characters for your first name",
          variant: "destructive"
        });
        return;
      }
      if (!signupLastName || signupLastName.trim().length < 2) {
        toast({
          title: "Last Name Required",
          description: "Please enter at least 2 characters for your last name",
          variant: "destructive"
        });
        return;
      }
      if (!signupSchoolName || signupSchoolName.trim().length < 2) {
        toast({
          title: "School Name Required",
          description: "Please enter at least 2 characters for your school name",
          variant: "destructive"
        });
        return;
      }

      // Verify email is approved
      if (!emailVerified) {
        toast({
          title: "Email Verification Required",
          description: "Please click the 'Verify' button to confirm your institutional email address",
          variant: "destructive"
        });
        return;
      }

      // Check password match
      if (signupPassword !== signupConfirmPassword) {
        toast({
          title: "Passwords Don't Match",
          description: "Please ensure both password fields are identical",
          variant: "destructive"
        });
        return;
      }

      // Enforce strong password policy
      const passwordErrors: string[] = [];
      const passwordChecks = {
        length: signupPassword.length >= 10,
        uppercase: /[A-Z]/.test(signupPassword),
        lowercase: /[a-z]/.test(signupPassword),
        number: /\d/.test(signupPassword),
        special: /[!@#$%^&*(),.?":{}|<>]/.test(signupPassword)
      };

      if (!passwordChecks.length) {
        passwordErrors.push('✗ At least 10 characters');
      }
      if (!passwordChecks.uppercase) {
        passwordErrors.push('✗ One uppercase letter (A-Z)');
      }
      if (!passwordChecks.lowercase) {
        passwordErrors.push('✗ One lowercase letter (a-z)');
      }
      if (!passwordChecks.number) {
        passwordErrors.push('✗ One number (0-9)');
      }
      if (!passwordChecks.special) {
        passwordErrors.push('✗ One special character (!@#$%^&*)');
      }

      if (passwordErrors.length > 0) {
        toast({
          title: "Password Requirements Not Met",
          description: passwordErrors.join('\n'),
          variant: "destructive"
        });
        return;
      }

      const selectedCountry = COUNTRIES.find(c => c.code === signupCountry);
      const fullName = `${signupFirstName} ${signupLastName}`;
      
      const { error } = await signUp(signupEmail, signupPassword, fullName, {
        schoolName: signupSchoolName,
        countryCode: signupCountry,
        currency: selectedCountry?.currency || "KES",
        schoolType: signupInstitutionLevel
      });

      if (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        toast({
          title: "Signup failed",
          description: errorMessage,
          variant: "destructive"
        });
        return;
      }

      // Mark email as used
      await supabase.rpc('mark_email_used', { p_email: signupEmail });

      // Send welcome email
      try {
        await supabase.functions.invoke('send-welcome-email', {
          body: {
            email: signupEmail,
            firstName: signupFirstName,
            lastName: signupLastName,
            schoolName: signupSchoolName
          }
        });
      } catch (emailError) {
        console.error("Failed to send welcome email:", emailError);
        // Don't block signup if email fails
      }

      toast({
        title: "Success!",
        description: "Account created! Please check your email for confirmation."
      });
      navigate("/dashboard");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "An unexpected error occurred",
        variant: "destructive"
      });
    } finally {
      setIsSigningUp(false);
    }
  };

  // Parent OTP request
  const handleParentSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsParentLoading(true);
    try {
      // Validate contact
      if (!parentContact || parentContact.trim().length === 0) {
        toast({
          title: "Validation Error",
          description: "Please enter your contact information",
          variant: "destructive"
        });
        return;
      }

      // Validate format
      if (parentContactType === 'email') {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(parentContact)) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid email address",
            variant: "destructive"
          });
          return;
        }
      } else {
        const phoneRegex = /^\+?[1-9]\d{7,14}$/;
        if (!phoneRegex.test(parentContact.replace(/\s/g, ''))) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid phone number",
            variant: "destructive"
          });
          return;
        }
      }

      // First, ensure parent has an auth account (use email-based approach)
      let parentUserId = user?.id;
      if (!parentUserId) {
        // Create proper parent account with actual contact
        const randomPassword = crypto.getRandomValues(new Uint8Array(16)).reduce((acc, byte) => acc + byte.toString(16).padStart(2, '0'), '');

        // Use actual email or generate verifiable one
        const parentEmail = parentContactType === 'email' ? parentContact : `parent_${crypto.getRandomValues(new Uint8Array(8)).reduce((acc, byte) => acc + byte.toString(16), '')}@schoolhub.app`;
        const {
          data: signUpData,
          error: signUpError
        } = await supabase.auth.signUp({
          email: parentEmail,
          password: randomPassword,
          options: {
            data: {
              full_name: 'Parent User',
              is_parent: true,
              contact_method: parentContactType,
              contact_value: parentContact
            }
          }
        });
        if (signUpError) throw signUpError;
        parentUserId = signUpData.user?.id;
        if (!parentUserId) throw new Error('Failed to create parent account');
      }

      // Now send OTP
      const {
        data,
        error
      } = await supabase.functions.invoke('send-parent-otp', {
        body: {
          parentId: parentUserId,
          method: parentContactType,
          contact: parentContact
        }
      });
      if (error) throw error;
      if (data?.error) {
        if (data.cooldownRemaining) {
          toast({
            title: "Please wait",
            description: `You can request a new code in ${data.cooldownRemaining} seconds`,
            variant: "destructive"
          });
          setOtpCooldown(data.cooldownRemaining);
        } else {
          throw new Error(data.error);
        }
        return;
      }
      toast({
        title: "Verification code sent",
        description: `A code has been sent to your ${parentContactType}`
      });
      setParentOtpSent(true);
      setOtpCooldown(60);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to send verification code",
        variant: "destructive"
      });
    } finally {
      setIsParentLoading(false);
    }
  };

  // Parent OTP verify
  const handleParentVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsParentLoading(true);
    try {
      const parentUserId = user?.id;
      if (!parentUserId) throw new Error('No parent account found');
      const {
        data,
        error
      } = await supabase.functions.invoke('verify-parent-otp', {
        body: {
          parentId: parentUserId,
          code: parentOtp,
          method: parentContactType
        }
      });
      if (error) throw error;
      if (data?.error) {
        if (data.lockedUntil) {
          toast({
            title: "Account temporarily locked",
            description: "Too many failed attempts. Please try again in 15 minutes.",
            variant: "destructive"
          });
        } else {
          toast({
            title: "Verification failed",
            description: data.error,
            variant: "destructive"
          });
        }
        return;
      }
      toast({
        title: "Verified!",
        description: "Access granted to parent portal"
      });
      navigate("/parent");
    } catch (error: any) {
      toast({
        title: "Verification failed",
        description: error.message || "Invalid or expired code",
        variant: "destructive"
      });
    } finally {
      setIsParentLoading(false);
    }
  };

  // Student login
  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsStudentLoading(true);
    try {
      if (studentMethod === "account") {
        // Validate email and password
        if (!studentEmail || !studentPassword) {
          toast({
            title: "Validation Error",
            description: "Please enter both email and password",
            variant: "destructive"
          });
          return;
        }
        const {
          error
        } = await signIn(studentEmail, studentPassword);
        if (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          toast({
            title: "Login failed",
            description: errorMessage,
            variant: "destructive"
          });
          return;
        }
      } else {
        // Validate PIN and DOB
        if (!studentPin || !/^\d{4,6}$/.test(studentPin)) {
          toast({
            title: "Validation Error",
            description: "Please enter a valid 4-6 digit PIN",
            variant: "destructive"
          });
          return;
        }
        if (!studentDob || !/^\d{4}-\d{2}-\d{2}$/.test(studentDob)) {
          toast({
            title: "Validation Error",
            description: "Please enter your date of birth",
            variant: "destructive"
          });
          return;
        }

        // Verify PIN + DOB using database function
        const {
          data,
          error
        } = await supabase.rpc('verify_student_pin', {
          p_admission_number: studentPin,
          p_pin: studentPin,
          p_date_of_birth: studentDob
        });
        if (error) {
          toast({
            title: "Verification failed",
            description: "Unable to verify credentials",
            variant: "destructive"
          });
          return;
        }

        // Parse JSON response
        interface VerifyPinResult {
          success: boolean;
          error?: string;
          studentId?: string;
          attemptsRemaining?: number;
          lockedUntil?: string;
        }
        const result: VerifyPinResult = typeof data === 'string' ? JSON.parse(data) : data;
        if (!result.success) {
          toast({
            title: "Verification failed",
            description: result.error || "Invalid PIN or date of birth",
            variant: "destructive"
          });
          if (result.attemptsRemaining) {
            toast({
              title: "Warning",
              description: `${result.attemptsRemaining} attempts remaining`,
              variant: "default"
            });
          }
          if (result.lockedUntil) {
            const lockMinutes = Math.ceil((new Date(result.lockedUntil).getTime() - Date.now()) / 60000);
            toast({
              title: "Account Locked",
              description: `Too many failed attempts. Try again in ${lockMinutes} minutes.`,
              variant: "destructive"
            });
          }
          return;
        }
        toast({
          title: "Login successful",
          description: "Welcome to your student portal"
        });
      }
      navigate("/dashboard");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "An unexpected error occurred",
        variant: "destructive"
      });
    } finally {
      setIsStudentLoading(false);
    }
  };
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-primary/10 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-2">
            <GraduationCap className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-2xl">Welcome to SchoolHub</CardTitle>
          <CardDescription>
            Choose how you want to sign in
          </CardDescription>
        </CardHeader>

        <CardContent>
          {/* Role Selection Tabs */}
          <Tabs value={activeTab} onValueChange={v => setActiveTab(v as AuthTab)} className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-6">
              <TabsTrigger value="staff">Staff</TabsTrigger>
              <TabsTrigger value="parent">Parent</TabsTrigger>
              <TabsTrigger value="student">Student</TabsTrigger>
            </TabsList>

            {/* STAFF TAB */}
            <TabsContent value="staff" className="space-y-4">
              {showEmailSent ? (
                <div className="text-center space-y-4 py-6">
                  <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                    <Mail className="h-8 w-8 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold">Check Your Email</h3>
                  <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                    We've sent a confirmation link to <strong>{signupEmail}</strong>. 
                    Please check your inbox and click the link to confirm your account.
                  </p>
                  <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 text-sm">
                    <p className="text-amber-800 dark:text-amber-200">
                      ⏰ <strong>The link expires in 24 hours.</strong>
                    </p>
                  </div>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => {
                      setShowEmailSent(false);
                      setMode("login");
                    }}
                  >
                    Back to Login
                  </Button>
                </div>
              ) : showPasswordReset ? (
                <form onSubmit={handlePasswordReset} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="reset-email">Email Address</Label>
                    <Input 
                      id="reset-email" 
                      type="email" 
                      placeholder="your.email@school.edu" 
                      value={resetEmail} 
                      onChange={e => setResetEmail(e.target.value)} 
                      required 
                    />
                    <p className="text-xs text-muted-foreground">
                      We'll send you a secure link to reset your password
                    </p>
                  </div>

                  <Button type="submit" className="w-full" disabled={isResettingPassword}>
                    {isResettingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Send Reset Link
                  </Button>

                  <div className="text-center">
                    <Button 
                      type="button" 
                      variant="link" 
                      className="text-sm" 
                      onClick={() => {
                        setShowPasswordReset(false);
                        setResetEmail("");
                      }}
                    >
                      Back to login
                    </Button>
                  </div>
                </form>
              ) : mode === "login" ? <form onSubmit={handleStaffLogin} className="space-y-4">
                  <div className="text-sm text-muted-foreground text-center mb-4">
                    School staff members and administrators
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="staff-email">Email Address</Label>
                    <Input id="staff-email" type="email" placeholder="your.email@school.edu" value={staffEmail} onChange={e => setStaffEmail(e.target.value)} required autoComplete="email" />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="staff-password">Password</Label>
                    <Input 
                      id="staff-password" 
                      type="password"
                      placeholder="Enter your password" 
                      value={staffPassword} 
                      onChange={e => setStaffPassword(e.target.value)} 
                      required 
                    />
                  </div>

                  <Button type="submit" className="w-full" disabled={isStaffLoading}>
                    {isStaffLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Sign In as Staff
                  </Button>

                  <div className="text-center space-y-2">
                    <Button type="button" variant="link" className="text-sm" onClick={() => setShowPasswordReset(true)}>
                      Forgot password?
                    </Button>
                    <div>
                      <Button type="button" variant="link" className="text-sm" onClick={() => setMode("signup")}>
                        Creating a new school? Sign up here
                      </Button>
                    </div>
                  </div>
                </form> : <form onSubmit={handleStaffSignup} className="space-y-4">
                  <div className="text-center mb-4">
                    <h3 className="font-semibold mb-2">Create your SchoolHub account</h3>
                    <p className="text-sm text-muted-foreground">Set up your school management system</p>
                  </div>

                  {/* Choice Selector: Group or Standalone */}
                  <div className="space-y-2">
                    <Label>Account Type</Label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSignupChoice("standalone")}
                        className={`p-4 border-2 rounded-lg text-left transition-all ${
                          signupChoice === "standalone"
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        <div className="font-semibold mb-1">Standalone School</div>
                        <div className="text-xs text-muted-foreground">
                          Single school management
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSignupChoice("group")}
                        className={`p-4 border-2 rounded-lg text-left transition-all ${
                          signupChoice === "group"
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        }`}
                      >
                        <div className="font-semibold mb-1">Group of Schools</div>
                        <div className="text-xs text-muted-foreground">
                          Multi-school organization
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="signup-first-name">First Name</Label>
                      <Input 
                        id="signup-first-name" 
                        type="text" 
                        placeholder="John" 
                        value={signupFirstName} 
                        onChange={e => setSignupFirstName(e.target.value)} 
                        required 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="signup-last-name">Last Name</Label>
                      <Input 
                        id="signup-last-name" 
                        type="text" 
                        placeholder="Doe" 
                        value={signupLastName} 
                        onChange={e => setSignupLastName(e.target.value)} 
                        required 
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email Address</Label>
                    <Input 
                      id="signup-email" 
                      type="email" 
                      placeholder="principal@school.edu" 
                      value={signupEmail} 
                      onChange={e => setSignupEmail(e.target.value)} 
                      required 
                    />
                    <p className="text-xs text-muted-foreground">
                      Use your professional email address
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Create Password</Label>
                    <PasswordInput 
                      id="signup-password" 
                      placeholder="Create a strong password" 
                      value={signupPassword} 
                      onChange={setSignupPassword} 
                      required 
                      showStrength={true} 
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-confirm-password">Confirm Password</Label>
                    <Input
                      id="signup-confirm-password"
                      type="password"
                      placeholder="Re-enter your password" 
                      value={signupConfirmPassword} 
                      onChange={e => setSignupConfirmPassword(e.target.value)} 
                      required 
                    />
                    {signupConfirmPassword && signupPassword !== signupConfirmPassword && (
                      <p className="text-xs text-destructive">
                        Passwords do not match
                      </p>
                    )}
                  </div>

                  <Button type="submit" className="w-full" disabled={isSigningUp}>
                    {isSigningUp && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Create Account
                  </Button>

                  <div className="text-center">
                    <Button type="button" variant="link" className="text-sm" onClick={() => setMode("login")}>
                      Already have an account? Sign in
                    </Button>
                  </div>
                </form>}
            </TabsContent>

            {/* PARENT TAB */}
            <TabsContent value="parent" className="space-y-4">
              <div className="text-sm text-muted-foreground text-center mb-4">
                Access your child's grades, fees, and attendance
              </div>

              {!parentOtpSent ? <form onSubmit={handleParentSendOtp} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Contact Method</Label>
                    <div className="flex gap-2">
                      <Button type="button" variant={parentContactType === "phone" ? "default" : "outline"} className="flex-1" onClick={() => setParentContactType("phone")}>
                        Phone
                      </Button>
                      <Button type="button" variant={parentContactType === "email" ? "default" : "outline"} className="flex-1" onClick={() => setParentContactType("email")}>
                        Email
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="parent-contact">
                      {parentContactType === "phone" ? "Phone Number" : "Email Address"}
                    </Label>
                    <Input id="parent-contact" type={parentContactType === "phone" ? "tel" : "email"} placeholder={parentContactType === "phone" ? config.locale.phonePlaceholder : "parent@example.com"} value={parentContact} onChange={e => setParentContact(e.target.value)} required />
                    {parentContactType === "phone" && <p className="text-xs text-muted-foreground">
                        Format: {config.locale.phonePlaceholder} ({config.locale.defaultCountryCode === '+254' ? 'Kenya' : 'Local'})
                      </p>}
                  </div>

                  <Button type="submit" className="w-full" disabled={isParentLoading}>
                    {isParentLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Send Verification Code
                  </Button>
                </form> : <form onSubmit={handleParentVerifyOtp} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="parent-otp">Verification Code</Label>
                    <Input id="parent-otp" type="text" placeholder="Enter 6-digit code" value={parentOtp} onChange={e => setParentOtp(e.target.value)} required maxLength={6} pattern="[0-9]{6}" />
                    <p className="text-xs text-muted-foreground">
                      Code sent to {parentContact}
                    </p>
                  </div>

                  <Button type="submit" className="w-full" disabled={isParentLoading}>
                    {isParentLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Verify & Sign In
                  </Button>

                  <div className="text-center">
                    <Button type="button" variant="link" className="text-sm" onClick={() => setParentOtpSent(false)} disabled={otpCooldown > 0}>
                      {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : "Didn't receive? Send again"}
                    </Button>
                  </div>
                </form>}
            </TabsContent>

            {/* STUDENT TAB */}
            <TabsContent value="student" className="space-y-4">
              <div className="text-sm text-muted-foreground text-center mb-4">
                View your grades, timetable, and assignments
              </div>

              <div className="space-y-2 mb-4">
                <Label>Login Method</Label>
                <div className="flex gap-2">
                  <Button type="button" variant={studentMethod === "account" ? "default" : "outline"} className="flex-1" onClick={() => setStudentMethod("account")}>
                    School Account
                  </Button>
                  <Button type="button" variant={studentMethod === "pin" ? "default" : "outline"} className="flex-1" onClick={() => setStudentMethod("pin")}>
                    PIN + DOB
                  </Button>
                </div>
              </div>

              <form onSubmit={handleStudentLogin} className="space-y-4">
                {studentMethod === "account" ? <>
                    <div className="space-y-2">
                      <Label htmlFor="student-email">Student Email</Label>
                      <Input id="student-email" type="email" placeholder="student@school.edu" value={studentEmail} onChange={e => setStudentEmail(e.target.value)} required />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="student-password">Password</Label>
                      <Input
                        id="student-password"
                        type="password"
                        placeholder="Your password" 
                        value={studentPassword} 
                        onChange={e => setStudentPassword(e.target.value)} 
                        required 
                      />
                    </div>
                  </> : <>
                    <div className="space-y-2">
                      <Label htmlFor="student-pin">Student PIN</Label>
                      <Input id="student-pin" type="password" placeholder="4-digit PIN" value={studentPin} onChange={e => setStudentPin(e.target.value)} required maxLength={4} pattern="[0-9]{4}" />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="student-dob">Date of Birth</Label>
                      <Input id="student-dob" type="date" value={studentDob} onChange={e => setStudentDob(e.target.value)} required />
                    </div>
                  </>}

                 <Button type="submit" className="w-full" disabled={isStudentLoading}>
                  {isStudentLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Sign In as Student
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

export default Auth;