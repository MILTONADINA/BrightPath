/**
 * useSchoolSettings — all state, queries, mutations, and handlers
 * for the SchoolSettings page.
 */

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/api/backendApi";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  useAcademicYears,
  useCreateAcademicYear,
  useUpdateAcademicYear,
  useCreateTerm,
  useUpdateTerm,
} from "@/hooks/useAcademicData";
import {
  useSchoolProfile,
  useUpdateSchoolProfile,
  useCommunicationSettings,
  useUpdateCommunicationSettings,
  useTenantConfig,
  useUpdateTenantConfig,
  useTerms as useAdminTerms,
  type Term,
} from "@/hooks/useAdmin";

export interface SchoolProfileForm {
  name: string;
  type: string;
  region: string;
  address: string;
  phone: string;
  email: string;
  code: string;
  website: string;
  motto: string;
}

export interface TermFormEntry {
  termNumber: number;
  name: string;
  startDate: string;
  endDate: string;
}

export interface CommunicationSettingsForm {
  enableSMS: boolean;
  enableWhatsApp: boolean;
  enableEmail: boolean;
}

export interface PrivacySettingsForm {
  requireConsentForCommunications: boolean;
  allowDataExport: boolean;
  auditLogging: boolean;
}

export interface LocalizationSettingsForm {
  language: string;
  currency: string;
  timezone: string;
  dateFormat: string;
}

export function useSchoolSettings() {
  const { profile } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [profileForm, setProfileForm] = useState<SchoolProfileForm>({
    name: "",
    type: "",
    region: "",
    address: "",
    phone: "",
    email: "",
    code: "",
    website: "",
    motto: "",
  });

  // Load existing school data
  const { data: schoolData, isLoading: isLoadingSchool } = useSchoolProfile(profile?.school_id || undefined);

  // Save profile mutation
  const { mutateAsync: updateSchoolProfile, isPending: isSavingProfile } = useUpdateSchoolProfile();

  // Update form when school data loads
  useEffect(() => {
    if (schoolData) {
      setProfileForm({
        name: schoolData.name || "",
        type: schoolData.type || "",
        region: schoolData.region || "",
        address: schoolData.address || "",
        phone: schoolData.phone || "",
        email: schoolData.email || "",
        code: schoolData.code || "",
        website: schoolData.website || "",
        motto: schoolData.motto || "",
      });
    }
  }, [schoolData]);

  const handleSaveProfile = async () => {
    // Validation
    if (!profileForm.name.trim()) {
      toast.error("School name is required");
      return;
    }

    if (profileForm.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileForm.email)) {
      toast.error("Please enter a valid email address");
      return;
    }

    if (!profile?.school_id) return;

    setIsSaving(true);
    try {
      await updateSchoolProfile({
          schoolId: profile.school_id,
          data: profileForm
      });
      toast.success("School profile settings saved successfully");
    } catch {
       // Error handled by hook or global handler usually, but toast here for UX
       // Hook onError handles toast
    } finally {
      setIsSaving(false);
    }
  };

  // Academic Calendar state
  const [academicYearName, setAcademicYearName] = useState("");
  const [terms, setTerms] = useState<TermFormEntry[]>([
    { termNumber: 1, name: "Term 1", startDate: "", endDate: "" },
    { termNumber: 2, name: "Term 2", startDate: "", endDate: "" },
    { termNumber: 3, name: "Term 3", startDate: "", endDate: "" },
  ]);

  // Load academic years (hook uses profile.school_id automatically)
  const { data: academicYears, isLoading: isLoadingAcademic } = useAcademicYears();
  const currentAcademicYear = academicYears?.[0];

  // Load all terms for tenant (used for matching existing terms during calendar save)
  const { data: allTerms } = useAdminTerms(profile?.tenant_id || undefined);
  const existingTerms = allTerms?.filter(t => t.academic_year_id === currentAcademicYear?.id || (currentAcademicYear && !t.academic_year_id));

  // Load terms for current academic year via backendApi
  const { data: termsForYear } = useQuery({
      queryKey: ["terms", currentAcademicYear?.id],
      queryFn: async () => {
          if (!currentAcademicYear?.id) return [];
          const { data } = await backendApi.get<Term[]>(`/academic/terms`, { params: { academic_year_id: currentAcademicYear.id } });
          return data;
      },
      enabled: !!currentAcademicYear?.id
  });

  // Update form when data loads
  useEffect(() => {
    if (currentAcademicYear) {
      setAcademicYearName(currentAcademicYear.name || "");
    }
  }, [currentAcademicYear]);

  useEffect(() => {
    if (termsForYear && termsForYear.length > 0) {
      setTerms((prevTerms) =>
        prevTerms.map((term) => {
          // Check for term with matching number (assuming backend returns term_number)
          const existing = termsForYear.find((t) => t.term_number === term.termNumber);
          return existing
            ? {
                ...term,
                name: existing.name || term.name,
                startDate: existing.start_date || "",
                endDate: existing.end_date || "",
              }
            : term;
        })
      );
    }
  }, [termsForYear]);

  const { mutateAsync: createAcademicYear } = useCreateAcademicYear();
  const { mutateAsync: updateAcademicYear } = useUpdateAcademicYear();
  const { mutateAsync: createTerm } = useCreateTerm();
  const { mutateAsync: updateTerm } = useUpdateTerm();

  const handleUpdateCalendar = async () => {
    if (!profile?.school_id || !profile?.tenant_id) {
      toast.error("School information not found");
      return;
    }

    // Validation
    if (!academicYearName.trim()) {
      toast.error("Academic year name is required");
      return;
    }

    for (const term of terms) {
      if (term.startDate && term.endDate) {
        if (new Date(term.startDate) >= new Date(term.endDate)) {
          toast.error(`${term.name}: Start date must be before end date`);
          return;
        }
      }
    }

    setIsSaving(true);
    try {
      let academicYearId = currentAcademicYear?.id;

      // Create or update academic year
      if (academicYearId) {
        await updateAcademicYear({
          id: academicYearId,
          data: {
            name: academicYearName.trim(),
            is_current: true,
          },
        });
      } else {
        // Create new academic year - use first term's dates if available
        const firstTerm = terms.find((t) => t.startDate);
        const lastTerm = [...terms].reverse().find((t) => t.endDate);

        if (!firstTerm?.startDate || !lastTerm?.endDate) {
          toast.error("Please set at least the first and last term dates to create an academic year");
          return;
        }

        const newYear = await createAcademicYear({
          name: academicYearName.trim(),
          start_date: firstTerm.startDate,
          end_date: lastTerm.endDate,
          is_current: true,
        });
        academicYearId = newYear.id;
      }

      // Create or update terms
      for (const term of terms) {
        if (term.startDate && term.endDate && academicYearId) {
          const existing = existingTerms?.find((t) => t.term_number === term.termNumber);

          if (existing) {
            await updateTerm({
              id: existing.id,
              data: {
                name: term.name.trim(),
                start_date: term.startDate,
                end_date: term.endDate,
              },
            });
          } else {
            await createTerm({
              academic_year_id: academicYearId,
              name: term.name.trim(),
              term_number: term.termNumber,
              start_date: term.startDate,
              end_date: term.endDate,
              is_current: term.termNumber === 1, // First term is current by default
            });
          }
        }
      }

      toast.success("Academic calendar updated successfully");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to update calendar";
      toast.error(`Failed to update calendar: ${errorMessage}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Communication Channels state
  const [communicationSettings, setCommunicationSettings] = useState<CommunicationSettingsForm>({
    enableSMS: false,
    enableWhatsApp: false,
    enableEmail: true,
  });

  // Load communication settings
  const { data: commSettings, isLoading: isLoadingComm } = useCommunicationSettings(profile?.tenant_id || undefined);

  // Update state when settings load
  useEffect(() => {
    if (commSettings) {
      setCommunicationSettings({
        enableSMS: commSettings.enable_sms ?? false,
        enableWhatsApp: commSettings.enable_whatsapp ?? false,
        enableEmail: commSettings.enable_email ?? true,
      });
    }
  }, [commSettings]);

  const { mutateAsync: saveCommSettings } = useUpdateCommunicationSettings();

  const handleSaveCommunication = async () => {
    if (!profile?.tenant_id) {
      toast.error("Tenant information not found");
      return;
    }

    setIsSaving(true);
    try {
      await saveCommSettings({
          tenantId: profile.tenant_id,
          settings: {
              enable_sms: communicationSettings.enableSMS,
              enable_whatsapp: communicationSettings.enableWhatsApp,
              enable_email: communicationSettings.enableEmail,
          }
      });
      toast.success("Communication channel settings saved successfully");
    } catch (error) {
       // Hook handles global error logging if configured, manual toast for now
       // The hook onError currently invalidates queries, we can add more handling if needed.
       const errorMessage = error instanceof Error ? error.message : "Failed to save";
       toast.error(`Failed to save settings: ${errorMessage}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Privacy & Consent state
  const [privacySettings, setPrivacySettings] = useState<PrivacySettingsForm>({
    requireConsentForCommunications: true,
    allowDataExport: true,
    auditLogging: true,
  });

  // Load tenant config for privacy and localization
  const { data: tenantConfig, isLoading: isLoadingPrivacy } = useTenantConfig(profile?.tenant_id || undefined);

  // Update privacy state when config loads
  useEffect(() => {
    if (tenantConfig?.config) {
      const config = tenantConfig.config as Record<string, unknown>;
      const privacy = config.privacy as Record<string, unknown> | undefined;
      if (privacy) {
        setPrivacySettings({
          requireConsentForCommunications: (privacy.require_consent_for_communications as boolean) ?? true,
          allowDataExport: (privacy.allow_data_export as boolean) ?? true,
          auditLogging: (privacy.audit_logging as boolean) ?? true,
        });
      }
    }
  }, [tenantConfig]);

  const { mutateAsync: updateTenantConfigMutation } = useUpdateTenantConfig();

  const handleUpdatePrivacy = async () => {
    if (!profile?.tenant_id) {
      toast.error("Tenant information not found");
      return;
    }

    setIsSaving(true);
    try {
      const currentConfig = (tenantConfig?.config as Record<string, unknown>) || {};
      const updatedConfig = {
        ...currentConfig,
        privacy: {
          require_consent_for_communications: privacySettings.requireConsentForCommunications,
          allow_data_export: privacySettings.allowDataExport,
          audit_logging: privacySettings.auditLogging,
        },
      };

      await updateTenantConfigMutation({ tenantId: profile.tenant_id, config: updatedConfig });
      toast.success("Privacy settings updated successfully");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to update privacy settings";
      toast.error(`Failed to update privacy settings: ${errorMessage}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Localization state
  const [localizationSettings, setLocalizationSettings] = useState<LocalizationSettingsForm>({
    language: "English",
    currency: "KES",
    timezone: "Africa/Nairobi",
    dateFormat: "DD/MM/YYYY",
  });

  useEffect(() => {
    if (tenantConfig?.config) {
      const config = tenantConfig.config as Record<string, unknown>;
      const locale = config.locale as Record<string, unknown> | undefined;
      const currency = config.currency as Record<string, unknown> | undefined;
      if (locale) {
        setLocalizationSettings({
          language: (locale.language as string) || "English",
          currency: (currency?.code as string) || "KES",
          timezone: (locale.timezone as string) || "Africa/Nairobi",
          dateFormat: (locale.date_format as string) || "DD/MM/YYYY",
        });
      }
    }
  }, [tenantConfig]);

  const handleSaveLocalization = async () => {
    if (!profile?.tenant_id) {
      toast.error("Tenant information not found");
      return;
    }

    setIsSaving(true);
    try {
      const currentConfig = (tenantConfig?.config as Record<string, unknown>) || {};
      const updatedConfig = {
        ...currentConfig,
        locale: {
          ...((currentConfig.locale as Record<string, unknown>) || {}),
          language: localizationSettings.language.toLowerCase(),
          timezone: localizationSettings.timezone,
          date_format: localizationSettings.dateFormat,
        },
        currency: {
          ...((currentConfig.currency as Record<string, unknown>) || {}),
          code: localizationSettings.currency,
        },
      };

      await updateTenantConfigMutation({ tenantId: profile.tenant_id, config: updatedConfig });
      toast.success("Localization preferences saved successfully");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to save preferences";
      toast.error(`Failed to save preferences: ${errorMessage}`);
    } finally {
      setIsSaving(false);
    }
  };

  return {
    // Loading states
    isLoadingSchool,
    isLoadingAcademic,
    isLoadingComm,
    isLoadingPrivacy,
    isSaving,
    isSavingProfile,

    // Profile
    profileForm,
    setProfileForm,
    handleSaveProfile,

    // Academic Calendar
    academicYearName,
    setAcademicYearName,
    terms,
    setTerms,
    handleUpdateCalendar,

    // Communication
    communicationSettings,
    setCommunicationSettings,
    handleSaveCommunication,

    // Privacy
    privacySettings,
    setPrivacySettings,
    handleUpdatePrivacy,

    // Localization
    localizationSettings,
    setLocalizationSettings,
    handleSaveLocalization,
  };
}
