/**
 * Communication, privacy, and localization settings.
 */
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { backendApi } from "@/lib/api/backendApi";
import { useCommunicationSettings, useUpdateCommunicationSettings, useTenantConfig, useUpdateTenantConfig } from "@/hooks/useAdmin";

export interface CommunicationSettingsForm { enableSMS: boolean; enableWhatsApp: boolean; enableEmail: boolean; }
export interface PrivacySettingsForm { requireConsentForCommunications: boolean; allowDataExport: boolean; auditLogging: boolean; }
export interface LocalizationSettingsForm { language: string; currency: string; timezone: string; dateFormat: string; }

export function useSchoolSettingsConfig() {
  const { profile } = useAuth();

  // Communication
  const [communicationSettings, setCommunicationSettings] = useState<CommunicationSettingsForm>({ enableSMS: false, enableWhatsApp: false, enableEmail: true });
  const { data: commData } = useCommunicationSettings(profile?.tenant_id || "");
  const { mutateAsync: updateCommSettings } = useUpdateCommunicationSettings();

  useEffect(() => {
    if (commData) setCommunicationSettings({ enableSMS: commData.sms_enabled ?? false, enableWhatsApp: commData.whatsapp_enabled ?? false, enableEmail: commData.email_enabled ?? true });
  }, [commData]);

  const handleSaveCommunication = async () => {
    try {
      await updateCommSettings({ tenantId: profile?.tenant_id || "", settings: { sms_enabled: communicationSettings.enableSMS, whatsapp_enabled: communicationSettings.enableWhatsApp, email_enabled: communicationSettings.enableEmail } });
      toast.success("Communication settings updated");
    } catch { toast.error("Failed to save communication settings"); }
  };

  // Privacy
  const [privacySettings, setPrivacySettings] = useState<PrivacySettingsForm>({ requireConsentForCommunications: true, allowDataExport: true, auditLogging: true });
  const { data: tenantConfig } = useTenantConfig(profile?.tenant_id || "");
  const { mutateAsync: updateTenantConfig } = useUpdateTenantConfig();
  const config = tenantConfig?.config ?? {};
  const storedSettings = (config.settings as Record<string, unknown> | undefined) ?? {};

  useEffect(() => {
    if (tenantConfig?.config) {
      const s = (tenantConfig.config.settings as Record<string, unknown> | undefined) ?? {};
      setPrivacySettings({ requireConsentForCommunications: (s.require_consent as boolean) ?? true, allowDataExport: (s.allow_data_export as boolean) ?? true, auditLogging: (s.audit_logging as boolean) ?? true });
    }
  }, [tenantConfig]);

  const handleUpdatePrivacy = async () => {
    try {
      await updateTenantConfig({ tenantId: profile?.tenant_id || "", config: { ...config, settings: { ...storedSettings, require_consent: privacySettings.requireConsentForCommunications, allow_data_export: privacySettings.allowDataExport, audit_logging: privacySettings.auditLogging } } });
      toast.success("Privacy settings updated");
    } catch { toast.error("Failed to save privacy settings"); }
  };

  // Localization
  const [localizationSettings, setLocalizationSettings] = useState<LocalizationSettingsForm>({ language: "en", currency: "KES", timezone: "Africa/Nairobi", dateFormat: "DD/MM/YYYY" });

  useEffect(() => {
    if (tenantConfig?.config) {
      const s = (tenantConfig.config.settings as Record<string, string> | undefined) ?? {};
      setLocalizationSettings({ language: s.language || "en", currency: (tenantConfig.config.currency as string) || "KES", timezone: (tenantConfig.config.timezone as string) || "Africa/Nairobi", dateFormat: s.date_format || "DD/MM/YYYY" });
    }
  }, [tenantConfig]);

  const handleSaveLocalization = async () => {
    try {
      await backendApi.patch(`/settings/tenants`, { timezone: localizationSettings.timezone, currency: localizationSettings.currency, settings: { ...storedSettings, language: localizationSettings.language, date_format: localizationSettings.dateFormat } });
      toast.success("Localization settings updated");
    } catch { toast.error("Failed to save localization settings"); }
  };

  return {
    communicationSettings, setCommunicationSettings, handleSaveCommunication,
    privacySettings, setPrivacySettings, handleUpdatePrivacy,
    localizationSettings, setLocalizationSettings, handleSaveLocalization,
  };
}
