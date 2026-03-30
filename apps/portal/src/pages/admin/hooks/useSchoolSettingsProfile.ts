/**
 * School profile form state and save handler.
 */
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useSchoolProfile, useUpdateSchoolProfile } from "@/hooks/useAdmin";

export interface SchoolProfileForm {
  name: string; type: string; region: string; address: string;
  phone: string; email: string; code: string; website: string; motto: string;
}

export function useSchoolSettingsProfile() {
  const { profile } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [profileForm, setProfileForm] = useState<SchoolProfileForm>({
    name: "", type: "", region: "", address: "", phone: "", email: "", code: "", website: "", motto: "",
  });

  const { data: schoolProfile, isLoading: isLoadingSchool } = useSchoolProfile(profile?.school_id || "");
  const { mutateAsync: updateSchoolProfile, isPending: isSavingProfile } = useUpdateSchoolProfile();

  useEffect(() => {
    if (schoolProfile) {
      setProfileForm({
        name: schoolProfile.name || "", type: schoolProfile.type || "", region: schoolProfile.city || "",
        address: schoolProfile.address || "", phone: schoolProfile.phone || "", email: schoolProfile.email || "",
        code: schoolProfile.code || "", website: schoolProfile.website || "", motto: (schoolProfile.settings as Record<string, string>)?.motto || "",
      });
    }
  }, [schoolProfile]);

  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      await updateSchoolProfile({ id: profile?.school_id || "", data: {
        name: profileForm.name, type: profileForm.type, city: profileForm.region,
        address: profileForm.address, phone: profileForm.phone, email: profileForm.email,
        code: profileForm.code, website: profileForm.website,
        settings: { ...(schoolProfile?.settings as Record<string, unknown> || {}), motto: profileForm.motto },
      }});
      toast.success("School profile updated");
    } catch { toast.error("Failed to save profile"); }
    finally { setIsSaving(false); }
  };

  return { profileForm, setProfileForm, isLoadingSchool, isSaving, isSavingProfile, handleSaveProfile, profile };
}
