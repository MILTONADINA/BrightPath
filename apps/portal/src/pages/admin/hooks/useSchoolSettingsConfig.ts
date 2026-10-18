/**
 * Communication, privacy, and localization settings.
 *
 * INV-TRUTH-005: none of these editors may write a placeholder back as though
 * the operator had configured it.
 *
 * The localization form used to seed `{ language: "en", currency: "KES",
 * timezone: "Africa/Nairobi", dateFormat: "DD/MM/YYYY" }` and hydrate with
 * `|| "KES"` / `|| "Africa/Nairobi"` fallbacks. `useTenantConfig` surfaces no
 * error, so on a failed read the effect never fired and the seed survived — and
 * even on a SUCCESSFUL read an unset column was replaced by the Kenyan
 * placeholder. "Save Localization Settings" then PATCHed it unconditionally, so
 * a Nigerian tenant's currency became KES (it drives invoicing and money
 * formatting) and its timezone became Africa/Nairobi (it drives attendance day
 * boundaries) because someone opened the tab.
 *
 * The privacy form had the same shape with a second failure mode: on an
 * unloaded config, `{ ...config, settings: { ...storedSettings, ... } }` spread
 * an EMPTY envelope, so saving would have erased every other stored tenant
 * setting alongside writing three invented flags.
 *
 * Both now refuse to save until the tenant config has actually been read, and
 * localization refuses to save a currency or timezone nobody chose.
 */
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { backendApi } from "@/lib/api/backendApi";
import { useCommunicationSettings, useUpdateCommunicationSettings, useTenantConfig, useUpdateTenantConfig } from "@/hooks/useAdmin";

export interface CommunicationSettingsForm { enableSMS: boolean; enableWhatsApp: boolean; enableEmail: boolean; }
export interface PrivacySettingsForm { requireConsentForCommunications: boolean; allowDataExport: boolean; auditLogging: boolean; }
export interface LocalizationSettingsForm { language: string; currency: string; timezone: string; dateFormat: string; }

/** Nothing is known about this tenant's regional settings until the read lands. */
export const UNKNOWN_LOCALIZATION: LocalizationSettingsForm = { language: "", currency: "", timezone: "", dateFormat: "" };

export function useSchoolSettingsConfig() {
  const { profile } = useAuth();

  // Communication
  const [communicationSettings, setCommunicationSettings] = useState<CommunicationSettingsForm>({ enableSMS: false, enableWhatsApp: false, enableEmail: true });
  const { data: commData } = useCommunicationSettings(profile?.tenant_id || "");
  const { mutateAsync: updateCommSettings } = useUpdateCommunicationSettings();
  const communicationSettingsLoaded = commData != null;

  useEffect(() => {
    if (commData) setCommunicationSettings({ enableSMS: commData.sms_enabled ?? false, enableWhatsApp: commData.whatsapp_enabled ?? false, enableEmail: commData.email_enabled ?? true });
  }, [commData]);

  const handleSaveCommunication = async () => {
    if (!communicationSettingsLoaded) {
      toast.error("This school's communication settings could not be loaded, so nothing was saved. Reload before changing channels.");
      return;
    }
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
  /** The tenant's stored config envelope has actually been read back. */
  const tenantConfigLoaded = !!tenantConfig?.config;

  useEffect(() => {
    if (tenantConfig?.config) {
      const s = (tenantConfig.config.settings as Record<string, unknown> | undefined) ?? {};
      setPrivacySettings({ requireConsentForCommunications: (s.require_consent as boolean) ?? true, allowDataExport: (s.allow_data_export as boolean) ?? true, auditLogging: (s.audit_logging as boolean) ?? true });
    }
  }, [tenantConfig]);

  const handleUpdatePrivacy = async () => {
    if (!tenantConfigLoaded) {
      toast.error("This school's settings could not be loaded, so nothing was saved. Reload before changing privacy settings.");
      return;
    }
    try {
      await updateTenantConfig({ tenantId: profile?.tenant_id || "", config: { ...config, settings: { ...storedSettings, require_consent: privacySettings.requireConsentForCommunications, allow_data_export: privacySettings.allowDataExport, audit_logging: privacySettings.auditLogging } } });
      toast.success("Privacy settings updated");
    } catch { toast.error("Failed to save privacy settings"); }
  };

  // Localization
  const [localizationSettings, setLocalizationSettings] = useState<LocalizationSettingsForm>({ ...UNKNOWN_LOCALIZATION });

  useEffect(() => {
    if (tenantConfig?.config) {
      const s = (tenantConfig.config.settings as Record<string, string> | undefined) ?? {};
      // No `|| "KES"` / `|| "Africa/Nairobi"`: an unset column stays unset so the
      // operator can see it is unset and choose, rather than being shown a
      // Kenyan placeholder that the next save turns into their real setting.
      setLocalizationSettings({ language: s.language || "", currency: (tenantConfig.config.currency as string) || "", timezone: (tenantConfig.config.timezone as string) || "", dateFormat: s.date_format || "" });
    }
  }, [tenantConfig]);

  const handleSaveLocalization = async () => {
    if (!tenantConfigLoaded) {
      toast.error("This school's settings could not be loaded, so nothing was saved. Reload before changing localization settings.");
      return;
    }
    if (!localizationSettings.currency.trim() || !localizationSettings.timezone.trim()) {
      toast.error("Choose a currency and a timezone before saving — BrightPath will not assume one for you.");
      return;
    }
    try {
      // Only fields the operator actually has a value for are written; an empty
      // optional preference is left absent rather than persisted as "".
      const settings: Record<string, unknown> = { ...storedSettings };
      if (localizationSettings.language.trim()) settings.language = localizationSettings.language;
      if (localizationSettings.dateFormat.trim()) settings.date_format = localizationSettings.dateFormat;
      await backendApi.patch(`/settings/tenants`, { timezone: localizationSettings.timezone, currency: localizationSettings.currency, settings });
      toast.success("Localization settings updated");
    } catch { toast.error("Failed to save localization settings"); }
  };

  return {
    communicationSettings, setCommunicationSettings, handleSaveCommunication,
    communicationSettingsLoaded,
    privacySettings, setPrivacySettings, handleUpdatePrivacy,
    localizationSettings, setLocalizationSettings, handleSaveLocalization,
    tenantConfigLoaded,
  };
}
