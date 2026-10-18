/**
 * Parent Profile Page
 * Update contact information and consent preferences
 */

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { studentPortalService } from "@/lib/api/student-portal";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { ProfileContactCard, type ProfileData } from "./ProfileContactCard";
import { ProfileConsentCard, type ConsentPreferences } from "./ProfileConsentCard";

const ParentProfile = () => {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();

  const [profileData, setProfileData] = useState<ProfileData>({
    full_name: "",
    email: "",
    phone: "",
  });

  const [consentPreferences, setConsentPreferences] = useState<ConsentPreferences>({
    email_notifications: true,
    sms_notifications: true,
    whatsapp_notifications: false,
    marketing_emails: false,
    photo_consent: false,
    data_sharing_consent: false,
  });

  const { data: profileDetails, isLoading: profileLoading, error: profileError, refetch: refetchProfile } = useQuery({
    queryKey: ["parent-profile", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      return studentPortalService.getParentProfile(user.id);
    },
    enabled: !!user?.id,
  });

  const { data: savedPreferences, isLoading: preferencesLoading, error: preferencesError, refetch: refetchPreferences } = useQuery({
    queryKey: ["parent-preferences", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      return studentPortalService.getNotificationPreferences(user.id);
    },
    enabled: !!user?.id,
  });

  useEffect(() => {
    if (profileDetails) {
      setProfileData({
        full_name: profileDetails.full_name || "",
        email: profileDetails.email || "",
        phone: profileDetails.phone || "",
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

  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileData) => {
      if (!user?.id) throw new Error("Not authenticated");
      await studentPortalService.updateParentProfile(user.id, {
        full_name: data.full_name,
        phone: data.phone,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["parent-profile"] });
      toast.success("Profile updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update profile: ${error.message}`);
    },
  });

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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["parent-preferences"] });
      toast.success("Preferences updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update preferences: ${error.message}`);
    },
  });

  const isLoading = profileLoading || preferencesLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
          <Skeleton sx={{ height: 256, width: '100%' }} />
          <Skeleton sx={{ height: 256, width: '100%' }} />
        </Box>
      </Box>
    );
  }

  // INV-TRUTH-001 / INV-TRUTH-005: read failures are not blank profile data,
  // and the local consent defaults must never become saveable persisted state
  // while the real preferences are unavailable.
  const readError = profileError ?? preferencesError;
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchProfile(), refetchPreferences()]); }} />;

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

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 3 }}>
        <ProfileContactCard
          profileData={profileData}
          onChange={setProfileData}
          onSave={() => updateProfileMutation.mutate(profileData)}
          isSaving={updateProfileMutation.isPending}
        />
        <ProfileConsentCard
          preferences={consentPreferences}
          onChange={setConsentPreferences}
          onSave={() => updatePreferencesMutation.mutate(consentPreferences)}
          isSaving={updatePreferencesMutation.isPending}
        />
      </Box>
    </Box>
  );
};

export default ParentProfile;
