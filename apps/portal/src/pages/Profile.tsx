import { useState, useEffect, useCallback } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import MailIcon from "@mui/icons-material/Mail";
import PersonIcon from "@mui/icons-material/Person";

import SecurityIcon from "@mui/icons-material/Security";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { updateUserProfile } from "@/lib/api/settings";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { getUserIdentity } from "@/lib/auth/usernameAuth";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";

export default function Profile() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState<unknown>(null);
  const [isUsernameLoading, setIsUsernameLoading] = useState(false);

  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone: "",
  });

  // Load profile data
  useEffect(() => {
    if (profile) {
      setFormData({
        full_name: profile.full_name || "",
        email: profile.email || "",
        phone: profile.phone || "",
      });
    }

  }, [profile]);

  const loadUsername = useCallback(async () => {
    if (!user) return;
    setIsUsernameLoading(true);
    setUsernameError(null);
    try {
      const identity = await getUserIdentity(user.id);
      setUsername(identity?.username ?? "");
    } catch (error) {
      // INV-TRUTH-001: a failed identity read is not an account with no
      // username; keep the outage visible and retryable.
      setUsernameError(error);
    } finally {
      setIsUsernameLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadUsername();
  }, [loadUsername]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      // Only send fields the backend UpdateProfileDto whitelists AND the
      // profiles table actually stores. email changes require the Supabase
      // auth verification flow (not a plain profile PATCH), and the profiles
      // table has no date_of_birth/bio columns — sending any of those trips
      // the global forbidNonWhitelisted ValidationPipe and 400s the whole save.
      const updates: Record<string, string> = { full_name: formData.full_name };
      if (formData.phone) updates.phone = formData.phone;

      await updateUserProfile(updates);

      toast({
        title: "Profile Updated",
        description: "Your profile information has been updated successfully",
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isEmailTemporal = profile?.email?.includes('.temp.local');

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>My Profile</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage your personal information and account settings
          </Box>
        </div>

        {isEmailTemporal && (
          <Alert>
            <MailIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              <strong>Add your email address</strong> to enable email-based login and receive notifications.
              Currently, you can only login using your username.
            </AlertDescription>
          </Alert>
        )}

        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
          {/* Account Information */}
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SecurityIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                <CardTitle>Account Information</CardTitle>
              </Box>
              <CardDescription>
                Your account credentials and login details
              </CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {usernameError ? (
                <ErrorState
                  error={usernameError}
                  title="Username unavailable"
                  message="Your username could not be loaded."
                  retry={() => void loadUsername()}
                />
              ) : isUsernameLoading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                  <CircularProgress size={24} />
                </Box>
              ) : <div>
                <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Username</Label>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                  <Input value={username} disabled sx={{ fontFamily: 'monospace' }} />
                  <Badge variant="secondary">Cannot change</Badge>
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                  Use this to login to your account
                </Box>
              </div>}

              <Separator />

              <div>
                <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Login Methods</Label>
                <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="span" sx={{ fontSize: '0.875rem' }}>Username + Password</Box>
                    <Badge variant="default" sx={{ ml: 'auto' }}>Active</Badge>
                  </Box>
                  {!isEmailTemporal && formData.email && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <MailIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>Email + Password</Box>
                      <Badge variant="default" sx={{ ml: 'auto' }}>Active</Badge>
                    </Box>
                  )}
                </Box>
              </div>

              <Separator />

              <div>
                <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Account Created</Label>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                  <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>
                    {(profile as { created_at?: string }).created_at ? new Date((profile as { created_at: string }).created_at).toLocaleDateString() : "N/A"}
                  </Box>
                </Box>
              </div>

              <Button
                variant="outline"
                sx={{ width: '100%' }}
                onClick={() => window.location.href = "/settings?tab=security"}
              >
                <VpnKeyIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Change Password
              </Button>
            </CardContent>
          </Card>

          {/* Personal Information */}
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PersonIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                <CardTitle>Personal Information</CardTitle>
              </Box>
              <CardDescription>
                Update your personal details
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Box component="form" onSubmit={(e) => { void handleSubmit(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div>
                  <Label htmlFor="full_name">Full Name *</Label>
                  <Input
                    id="full_name"
                    value={formData.full_name}
                    onChange={(e) =>
                      setFormData({ ...formData, full_name: e.target.value })
                    }
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={isEmailTemporal ? "" : formData.email}
                    disabled
                    placeholder="your.email@example.com"
                  />
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                    {isEmailTemporal
                      ? "No email on file. Contact your administrator to add an email and enable email-based login."
                      : "Used for notifications and alternative login. Email changes are not available here."
                    }
                  </Box>
                </div>

                <div>
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="+254712345678"
                  />
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                    Include country code (e.g., +254)
                  </Box>
                </div>

                <Button type="submit" sx={{ width: '100%' }} disabled={isLoading}>
                  {isLoading && <CircularProgress size={16} sx={{ mr: 1 }} />}
                  Save Changes
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Box>
      </Box>
    </DashboardLayout>
  );
}
