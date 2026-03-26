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
import { studentPortalService } from "@/lib/api/student-portal";
import { toast } from "sonner";
import Box from "@mui/material/Box";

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
      return studentPortalService.getParentProfile(user.id);
    },
    enabled: !!user?.id,
  });

  // Load consent preferences
  const { data: savedPreferences, isLoading: preferencesLoading } = useQuery({
    queryKey: ["parent-preferences", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      return studentPortalService.getNotificationPreferences(user.id);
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
      await studentPortalService.updateParentProfile(user.id, {
        full_name: data.full_name,
        phone: data.phone,
      });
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
      await studentPortalService.upsertNotificationPreferences(user.id, profile.tenant_id, {
        email_enabled: prefs.email_notifications,
        sms_enabled: prefs.sms_notifications,
        whatsapp_enabled: prefs.whatsapp_notifications,
        marketing_enabled: prefs.marketing_emails,
        photo_consent: prefs.photo_consent,
        data_sharing_consent: prefs.data_sharing_consent,
      });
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Skeleton sx={{ height: 256, width: '100%' }} />
          <Skeleton sx={{ height: 256, width: '100%' }} />
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>My Profile</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Update contact information and consent preferences
          </Box>
        </div>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
        {/* Contact Information */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonIcon sx={{ height: 20, width: 20 }} />
              Contact Information
            </CardTitle>
            <CardDescription>Keep your details up to date</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
                value={profileData.full_name}
                onChange={(e) => setProfileData({ ...profileData, full_name: e.target.value })}
                placeholder="Enter your full name"
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="email">Email Address</Label>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MailIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                <Input
                  id="email"
                  type="email"
                  value={profileData.email}
                  disabled
                  sx={{ bgcolor: 'grey.100' }}
                />
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Contact support to change your email address
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="phone">Phone Number</Label>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PhoneIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                <Input
                  id="phone"
                  type="tel"
                  value={profileData.phone}
                  onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                  placeholder="+254 7XX XXX XXX"
                />
              </Box>
            </Box>

            <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
              <Box component="h4" sx={{ fontWeight: 500, mb: 1.5 }}>Emergency Contact</Box>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="emergencyName">Contact Name</Label>
                  <Input
                    id="emergencyName"
                    value={profileData.emergency_contact_name}
                    onChange={(e) => setProfileData({ ...profileData, emergency_contact_name: e.target.value })}
                    placeholder="Emergency contact name"
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="emergencyPhone">Contact Phone</Label>
                  <Input
                    id="emergencyPhone"
                    type="tel"
                    value={profileData.emergency_contact_phone}
                    onChange={(e) => setProfileData({ ...profileData, emergency_contact_phone: e.target.value })}
                    placeholder="+254 7XX XXX XXX"
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="emergencyRelationship">Relationship</Label>
                  <Input
                    id="emergencyRelationship"
                    value={profileData.emergency_contact_relationship}
                    onChange={(e) => setProfileData({ ...profileData, emergency_contact_relationship: e.target.value })}
                    placeholder="e.g., Spouse, Sibling"
                  />
                </Box>
              </Box>
            </Box>

            <Button
              onClick={handleSaveProfile}
              disabled={updateProfileMutation.isPending}
              sx={{ width: '100%' }}
            >
              {updateProfileMutation.isPending ? (
                <>
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  Saving...
                </>
              ) : (
                <>
                  <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Save Contact Information
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Consent Preferences */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <SecurityIcon sx={{ height: 20, width: 20 }} />
              Consent & Preferences
            </CardTitle>
            <CardDescription>Manage how the school can contact you</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Communication Channels */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h4" sx={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
                <NotificationsIcon sx={{ height: 16, width: 16 }} />
                Communication Channels
              </Box>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    <Label htmlFor="emailNotif">Email Notifications</Label>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Receive updates and announcements via email
                    </Box>
                  </Box>
                  <Switch
                    id="emailNotif"
                    checked={consentPreferences.email_notifications}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, email_notifications: checked })
                    }
                  />
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    <Label htmlFor="smsNotif">SMS Notifications</Label>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Receive urgent alerts via SMS
                    </Box>
                  </Box>
                  <Switch
                    id="smsNotif"
                    checked={consentPreferences.sms_notifications}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, sms_notifications: checked })
                    }
                  />
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Label htmlFor="whatsappNotif">WhatsApp Notifications</Label>
                      <ChatIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Receive messages via WhatsApp
                    </Box>
                  </Box>
                  <Switch
                    id="whatsappNotif"
                    checked={consentPreferences.whatsapp_notifications}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, whatsapp_notifications: checked })
                    }
                  />
                </Box>
              </Box>
            </Box>

            {/* Privacy Consents */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
              <Box component="h4" sx={{ fontWeight: 500 }}>Privacy & Consent</Box>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    <Label htmlFor="photoConsent">Photo/Video Consent</Label>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Allow school to use my child's photos in newsletters/website
                    </Box>
                  </Box>
                  <Switch
                    id="photoConsent"
                    checked={consentPreferences.photo_consent}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, photo_consent: checked })
                    }
                  />
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    <Label htmlFor="dataConsent">Data Sharing Consent</Label>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Allow sharing data with educational partners
                    </Box>
                  </Box>
                  <Switch
                    id="dataConsent"
                    checked={consentPreferences.data_sharing_consent}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, data_sharing_consent: checked })
                    }
                  />
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                    <Label htmlFor="marketingConsent">Marketing Communications</Label>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Receive newsletters and promotional content
                    </Box>
                  </Box>
                  <Switch
                    id="marketingConsent"
                    checked={consentPreferences.marketing_emails}
                    onCheckedChange={(checked) =>
                      setConsentPreferences({ ...consentPreferences, marketing_emails: checked })
                    }
                  />
                </Box>
              </Box>
            </Box>

            <Button
              onClick={handleSavePreferences}
              disabled={updatePreferencesMutation.isPending}
              sx={{ width: '100%' }}
            >
              {updatePreferencesMutation.isPending ? (
                <>
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Save Preferences
                </>
              )}
            </Button>

            <Alert>
              <SecurityIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Your preferences are saved securely and you can change them at any time.
                Required school communications will always be sent regardless of preferences.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default ParentProfile;
