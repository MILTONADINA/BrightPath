/**
 * Parent Profile Page
 * Update contact information and consent preferences
 */

import { useState, useEffect } from "react";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import MailIcon from "@mui/icons-material/Mail";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PersonIcon from "@mui/icons-material/Person";
import PhoneIcon from "@mui/icons-material/Phone";
import SaveIcon from "@mui/icons-material/Save";
import SecurityIcon from "@mui/icons-material/Security";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ProfileData {
  full_name: string;
  email: string;
  phone: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  emergency_contact_relationship: string;
}

interface ConsentPreferences {
  email_notifications: boolean;
  sms_notifications: boolean;
  whatsapp_notifications: boolean;
  marketing_emails: boolean;
  photo_consent: boolean;
  data_sharing_consent: boolean;
}

const ParentProfile = () => {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();

  // Form state
  const [profileData, setProfileData] = useState<ProfileData>({
    full_name: "",
    email: "",
    phone: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
    emergency_contact_relationship: "",
  });

  const [consentPreferences, setConsentPreferences] = useState<ConsentPreferences>({
    email_notifications: true,
    sms_notifications: true,
    whatsapp_notifications: false,
    marketing_emails: false,
    photo_consent: false,
    data_sharing_consent: false,
  });

  // Load profile data
  const { data: profileDetails, isLoading: profileLoading } = useQuery({
    queryKey: ["parent-profile", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Load consent preferences
  const { data: savedPreferences, isLoading: preferencesLoading } = useQuery({
    queryKey: ["parent-preferences", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      const { data, error } = await supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Update form when data loads
  useEffect(() => {
    if (profileDetails) {
      setProfileData({
        full_name: profileDetails.full_name || "",
        email: profileDetails.email || "",
        phone: profileDetails.phone || "",
        emergency_contact_name: "",
        emergency_contact_phone: "",
        emergency_contact_relationship: "",
      });
    }
  }, [profileDetails]);

  useEffect(() => {
    if (savedPreferences) {
      setConsentPreferences({
        email_notifications: savedPreferences.email_enabled ?? true,
        sms_notifications: savedPreferences.sms_enabled ?? true,
        whatsapp_notifications: savedPreferences.whatsapp_enabled ?? false,
        marketing_emails: savedPreferences.marketing_enabled ?? false,
        photo_consent: savedPreferences.photo_consent ?? false,
        data_sharing_consent: savedPreferences.data_sharing_consent ?? false,
      });
    }
  }, [savedPreferences]);

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileData) => {
      if (!user?.id) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: data.full_name,
          phone: data.phone,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent-profile"] });
      toast.success("Profile updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update profile: ${error.message}`);
    },
  });

  // Update preferences mutation
  const updatePreferencesMutation = useMutation({
    mutationFn: async (prefs: ConsentPreferences) => {
      if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("notification_preferences")
        .upsert({
          user_id: user.id,
          tenant_id: profile.tenant_id,
          email_enabled: prefs.email_notifications,
          sms_enabled: prefs.sms_notifications,
          whatsapp_enabled: prefs.whatsapp_notifications,
          marketing_enabled: prefs.marketing_emails,
          photo_consent: prefs.photo_consent,
          data_sharing_consent: prefs.data_sharing_consent,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent-preferences"] });
      toast.success("Preferences updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update preferences: ${error.message}`);
    },
  });

  const handleSaveProfile = () => {
    updateProfileMutation.mutate(profileData);
  };

  const handleSavePreferences = () => {
    updatePreferencesMutation.mutate(consentPreferences);
  };

  const isLoading = profileLoading || preferencesLoading;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">My Profile</h1>
          <p className="text-muted-foreground">
            Update contact information and consent preferences
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Contact Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PersonIcon className="h-5 w-5" />
              Contact Information
            </CardTitle>
            <CardDescription>Keep your details up to date</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
                value={profileData.full_name}
                onChange={(e) => setProfileData({ ...profileData, full_name: e.target.value })}
                placeholder="Enter your full name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <div className="flex items-center gap-2">
                <MailIcon className="h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={profileData.email}
                  disabled
                  className="bg-muted"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Contact support to change your email address
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <div className="flex items-center gap-2">
                <PhoneIcon className="h-4 w-4 text-muted-foreground" />
                <Input
                  id="phone"
                  type="tel"
                  value={profileData.phone}
                  onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                  placeholder="+254 7XX XXX XXX"
                />
              </div>
            </div>

            <div className="pt-4 border-t">
              <h4 className="font-medium mb-3">Emergency Contact</h4>
              
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="emergencyName">Contact Name</Label>
                  <Input
                    id="emergencyName"
                    value={profileData.emergency_contact_name}
                    onChange={(e) => setProfileData({ ...profileData, emergency_contact_name: e.target.value })}
                    placeholder="Emergency contact name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="emergencyPhone">Contact Phone</Label>
                  <Input
                    id="emergencyPhone"
                    type="tel"
                    value={profileData.emergency_contact_phone}
                    onChange={(e) => setProfileData({ ...profileData, emergency_contact_phone: e.target.value })}
                    placeholder="+254 7XX XXX XXX"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="emergencyRelationship">Relationship</Label>
                  <Input
                    id="emergencyRelationship"
                    value={profileData.emergency_contact_relationship}
                    onChange={(e) => setProfileData({ ...profileData, emergency_contact_relationship: e.target.value })}
                    placeholder="e.g., Spouse, Sibling"
                  />
                </div>
              </div>
            </div>

            <Button
              onClick={handleSaveProfile}
              disabled={updateProfileMutation.isPending}
              className="w-full"
            >
              {updateProfileMutation.isPending ? (
                <>
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <SaveIcon className="mr-2 h-4 w-4" />
                  Save Contact Information
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Consent Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SecurityIcon className="h-5 w-5" />
              Consent & Preferences
            </CardTitle>
            <CardDescription>Manage how the school can contact you</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Communication Channels */}
            <div className="space-y-4">
              <h4 className="font-medium flex items-center gap-2">
                <NotificationsIcon className="h-4 w-4" />
                Communication Channels
              </h4>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="emailNotif">Email Notifications</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive updates and announcements via email
                    </p>
                  </div>
                  <Switch
                    id="emailNotif"
                    checked={consentPreferences.email_notifications}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, email_notifications: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="smsNotif">SMS Notifications</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive urgent alerts via SMS
                    </p>
                  </div>
                  <Switch
                    id="smsNotif"
                    checked={consentPreferences.sms_notifications}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, sms_notifications: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Label htmlFor="whatsappNotif">WhatsApp Notifications</Label>
                      <ChatIcon className="h-4 w-4 text-green-600" />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Receive messages via WhatsApp
                    </p>
                  </div>
                  <Switch
                    id="whatsappNotif"
                    checked={consentPreferences.whatsapp_notifications}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, whatsapp_notifications: checked })
                    }
                  />
                </div>
              </div>
            </div>

            {/* Privacy Consents */}
            <div className="space-y-4 pt-4 border-t">
              <h4 className="font-medium">Privacy & Consent</h4>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="photoConsent">Photo/Video Consent</Label>
                    <p className="text-sm text-muted-foreground">
                      Allow school to use my child's photos in newsletters/website
                    </p>
                  </div>
                  <Switch
                    id="photoConsent"
                    checked={consentPreferences.photo_consent}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, photo_consent: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="dataConsent">Data Sharing Consent</Label>
                    <p className="text-sm text-muted-foreground">
                      Allow sharing data with educational partners
                    </p>
                  </div>
                  <Switch
                    id="dataConsent"
                    checked={consentPreferences.data_sharing_consent}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, data_sharing_consent: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="marketingConsent">Marketing Communications</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive newsletters and promotional content
                    </p>
                  </div>
                  <Switch
                    id="marketingConsent"
                    checked={consentPreferences.marketing_emails}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, marketing_emails: checked })
                    }
                  />
                </div>
              </div>
            </div>

            <Button
              onClick={handleSavePreferences}
              disabled={updatePreferencesMutation.isPending}
              className="w-full"
            >
              {updatePreferencesMutation.isPending ? (
                <>
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircleIcon className="mr-2 h-4 w-4" />
                  Save Preferences
                </>
              )}
            </Button>

            <Alert>
              <SecurityIcon className="h-4 w-4" />
              <AlertDescription>
                Your preferences are saved securely and you can change them at any time.
                Required school communications will always be sent regardless of preferences.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ParentProfile;
