/**
 * School Settings
 * Configure school profile, terms, channels, privacy
 */

import { useState, useEffect } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import PublicIcon from "@mui/icons-material/Public";
import SchoolIcon from "@mui/icons-material/School";
import SecurityIcon from "@mui/icons-material/Security";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  useAcademicYears,
  useCreateAcademicYear,
  useUpdateAcademicYear,
  useCreateTerm,
  useUpdateTerm,
} from "@/hooks/useAcademicData";

interface SchoolProfileForm {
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

export default function SchoolSettings() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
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
  const { data: schoolData, isLoading: isLoadingSchool } = useQuery({
    queryKey: ["school", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      const { data, error } = await supabase
        .from("schools")
        .select("id, name, type, region, address, phone, email, code, website, motto")
        .eq("id", profile.school_id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.school_id,
  });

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
        code: (schoolData as { code?: string }).code || "",
        website: (schoolData as { website?: string }).website || "",
        motto: (schoolData as { motto?: string }).motto || "",
      });
    }
  }, [schoolData]);

  // Save profile mutation
  const saveProfileMutation = useMutation({
    mutationFn: async (formData: SchoolProfileForm) => {
      if (!profile?.school_id) {
        throw new Error("School information not found");
      }

      const { error } = await supabase
        .from("schools")
        .update({
          name: formData.name.trim(),
          type: formData.type.trim() || null,
          region: formData.region.trim() || null,
          address: formData.address.trim() || null,
          phone: formData.phone.trim() || null,
          email: formData.email.trim() || null,
          code: formData.code.trim() || null,
          website: formData.website.trim() || null,
          motto: formData.motto.trim() || null,
        })
        .eq("id", profile.school_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["school", profile?.school_id] });
      toast.success("School profile settings saved successfully");
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save school settings:", error);
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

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

    setIsSaving(true);
    try {
      await saveProfileMutation.mutateAsync(profileForm);
    } catch (error) {
      // Error handled in mutation
    } finally {
      setIsSaving(false);
    }
  };

  // Academic Calendar state
  const [academicYearName, setAcademicYearName] = useState("");
  const [terms, setTerms] = useState([
    { termNumber: 1, name: "Term 1", startDate: "", endDate: "" },
    { termNumber: 2, name: "Term 2", startDate: "", endDate: "" },
    { termNumber: 3, name: "Term 3", startDate: "", endDate: "" },
  ]);

  // Load academic year and terms
  const { data: academicYears, isLoading: isLoadingAcademic } = useQuery({
    queryKey: ["academic_years", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("academic_years")
        .select("id, name, start_date, end_date, is_current")
        .eq("school_id", profile.school_id)
        .order("start_date", { ascending: false })
        .limit(1);

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id,
  });

  const currentAcademicYear = academicYears?.[0];

  // Load terms for current academic year
  const { data: existingTerms } = useQuery({
    queryKey: ["terms", currentAcademicYear?.id],
    queryFn: async () => {
      if (!currentAcademicYear?.id) return [];

      const { data, error } = await supabase
        .from("terms")
        .select("id, name, term_number, start_date, end_date, is_current")
        .eq("academic_year_id", currentAcademicYear.id)
        .order("term_number", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentAcademicYear?.id,
  });

  // Update form when data loads
  useEffect(() => {
    if (currentAcademicYear) {
      setAcademicYearName(currentAcademicYear.name || "");
    }
  }, [currentAcademicYear]);

  useEffect(() => {
    if (existingTerms && existingTerms.length > 0) {
      setTerms((prevTerms) =>
        prevTerms.map((term) => {
          const existing = existingTerms.find((t) => t.term_number === term.termNumber);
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
  }, [existingTerms]);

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
  const [communicationSettings, setCommunicationSettings] = useState({
    enableSMS: false,
    enableWhatsApp: false,
    enableEmail: true,
  });

  // Load communication settings
  const { data: commSettings, isLoading: isLoadingComm } = useQuery({
    queryKey: ["communication-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("communication_settings")
        .select("enable_sms, enable_whatsapp, enable_email")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error; // PGRST116 = no rows returned
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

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

  const handleSaveCommunication = async () => {
    if (!profile?.tenant_id) {
      toast.error("Tenant information not found");
      return;
    }

    setIsSaving(true);
    try {
      // Upsert communication settings
      const { error } = await supabase
        .from("communication_settings")
        .upsert(
          {
            tenant_id: profile.tenant_id,
            enable_sms: communicationSettings.enableSMS,
            enable_whatsapp: communicationSettings.enableWhatsApp,
            enable_email: communicationSettings.enableEmail,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "tenant_id",
          }
        );

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ["communication-settings", profile.tenant_id] });
      toast.success("Communication channel settings saved successfully");
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save communication settings:", error);
      toast.error(`Failed to save settings: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Privacy & Consent state
  const [privacySettings, setPrivacySettings] = useState({
    requireConsentForCommunications: true,
    allowDataExport: true,
    auditLogging: true,
  });

  // Load tenant config for privacy settings
  const { data: tenantConfig, isLoading: isLoadingPrivacy } = useQuery({
    queryKey: ["tenant-config", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("tenant_config")
        .select("config")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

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

      const { error } = await supabase
        .from("tenant_config")
        .upsert(
          {
            tenant_id: profile.tenant_id,
            config: updatedConfig,
          },
          {
            onConflict: "tenant_id",
          }
        );

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ["tenant-config", profile.tenant_id] });
      toast.success("Privacy settings updated successfully");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to update privacy settings";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to update privacy settings:", error);
      toast.error(`Failed to update privacy settings: ${errorMessage}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Localization state
  const [localizationSettings, setLocalizationSettings] = useState({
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

      const { error } = await supabase
        .from("tenant_config")
        .upsert(
          {
            tenant_id: profile.tenant_id,
            config: updatedConfig,
          },
          {
            onConflict: "tenant_id",
          }
        );

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ["tenant-config", profile.tenant_id] });
      toast.success("Localization preferences saved successfully");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to save preferences";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save localization settings:", error);
      toast.error(`Failed to save preferences: ${errorMessage}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="School Settings"
        description="Configure your school profile and preferences"
      />

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList>
          <TabsTrigger value="profile">
            <SchoolIcon className="h-4 w-4 mr-2" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="terms">
            <CalendarTodayIcon className="h-4 w-4 mr-2" />
            Academic Terms
          </TabsTrigger>
          <TabsTrigger value="channels">
            <ChatIcon className="h-4 w-4 mr-2" />
            Communication
          </TabsTrigger>
          <TabsTrigger value="privacy">
            <SecurityIcon className="h-4 w-4 mr-2" />
            Privacy & Consent
          </TabsTrigger>
          <TabsTrigger value="localization">
            <PublicIcon className="h-4 w-4 mr-2" />
            Localization
          </TabsTrigger>
        </TabsList>

        {/* School Profile */}
        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>School Information</CardTitle>
              <CardDescription>Basic details about your institution</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoadingSchool ? (
                <div className="flex items-center justify-center py-8">
                  <LoadingSpinner />
                </div>
              ) : (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="school-name">School Name *</Label>
                      <Input
                        id="school-name"
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        placeholder="Enter school name"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="school-type">School Type</Label>
                      <Input
                        id="school-type"
                        value={profileForm.type}
                        onChange={(e) => setProfileForm({ ...profileForm, type: e.target.value })}
                        placeholder="e.g., Secondary, Primary"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="region">Region</Label>
                      <Input
                        id="region"
                        value={profileForm.region}
                        onChange={(e) => setProfileForm({ ...profileForm, region: e.target.value })}
                        placeholder="e.g., Nairobi"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="address">Physical Address</Label>
                      <Input
                        id="address"
                        value={profileForm.address}
                        onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                        placeholder="Street address"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Main Phone</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                        placeholder="+254..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Official Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        placeholder="info@school.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="code">School Code</Label>
                      <Input
                        id="code"
                        value={profileForm.code}
                        onChange={(e) => setProfileForm({ ...profileForm, code: e.target.value })}
                        placeholder="e.g., SCH-001"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="website">Website</Label>
                      <Input
                        id="website"
                        type="url"
                        value={profileForm.website}
                        onChange={(e) => setProfileForm({ ...profileForm, website: e.target.value })}
                        placeholder="https://www.school.com"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="motto">School Motto</Label>
                      <Textarea
                        id="motto"
                        value={profileForm.motto}
                        onChange={(e) => setProfileForm({ ...profileForm, motto: e.target.value })}
                        placeholder="Enter school motto or tagline"
                        rows={2}
                      />
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <p>* Required field</p>
                  </div>
                  <Button onClick={handleSaveProfile} disabled={isSaving || saveProfileMutation.isPending}>
                    {isSaving || saveProfileMutation.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Academic Terms */}
        <TabsContent value="terms" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Academic Year & Terms</CardTitle>
              <CardDescription>Define your academic calendar structure</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoadingAcademic ? (
                <div className="flex items-center justify-center py-8">
                  <LoadingSpinner />
                </div>
              ) : (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="current-year">Academic Year Name *</Label>
                      <Input
                        id="current-year"
                        value={academicYearName}
                        onChange={(e) => setAcademicYearName(e.target.value)}
                        placeholder="e.g., 2025/2026"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="term-structure">Term Structure</Label>
                      <Input id="term-structure" value="3 terms per year" disabled />
                    </div>
                  </div>

                  <div className="space-y-4">
                    {terms.map((term, index) => (
                      <div key={term.termNumber} className="border rounded-lg p-4">
                        <h4 className="font-medium mb-3">{term.name}</h4>
                        <div className="grid gap-4 md:grid-cols-3">
                          <div className="space-y-2">
                            <Label htmlFor={`term${term.termNumber}-name`}>Term Name</Label>
                            <Input
                              id={`term${term.termNumber}-name`}
                              value={term.name}
                              onChange={(e) => {
                                const updated = [...terms];
                                updated[index].name = e.target.value;
                                setTerms(updated);
                              }}
                              placeholder={`Term ${term.termNumber}`}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`term${term.termNumber}-start`}>Start Date</Label>
                            <Input
                              id={`term${term.termNumber}-start`}
                              type="date"
                              value={term.startDate}
                              onChange={(e) => {
                                const updated = [...terms];
                                updated[index].startDate = e.target.value;
                                setTerms(updated);
                              }}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`term${term.termNumber}-end`}>End Date</Label>
                            <Input
                              id={`term${term.termNumber}-end`}
                              type="date"
                              value={term.endDate}
                              onChange={(e) => {
                                const updated = [...terms];
                                updated[index].endDate = e.target.value;
                                setTerms(updated);
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="text-sm text-muted-foreground">
                    <p>* Required field. Set dates for all terms to create a complete academic calendar.</p>
                  </div>

                  <Button onClick={handleUpdateCalendar} disabled={isSaving}>
                    {isSaving ? "Updating..." : "Update Academic Calendar"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Communication Channels */}
        <TabsContent value="channels" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Communication Channels</CardTitle>
              <CardDescription>Configure SMS, WhatsApp, and email settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {isLoadingComm ? (
                <div className="flex items-center justify-center py-8">
                  <LoadingSpinner />
                </div>
              ) : (
                <>
                  <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
                    <p className="font-medium mb-1">Channel Enablement</p>
                    <p>
                      Enable or disable communication channels. To configure SMS providers, WhatsApp Business API, or
                      email services, visit the Integrations page.
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>SMS Notifications</Label>
                      <p className="text-sm text-muted-foreground">Send notifications via SMS</p>
                    </div>
                    <Switch
                      checked={communicationSettings.enableSMS}
                      onCheckedChange={(checked) =>
                        setCommunicationSettings({ ...communicationSettings, enableSMS: checked })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>WhatsApp Messaging</Label>
                      <p className="text-sm text-muted-foreground">Enable WhatsApp for communication</p>
                    </div>
                    <Switch
                      checked={communicationSettings.enableWhatsApp}
                      onCheckedChange={(checked) =>
                        setCommunicationSettings({ ...communicationSettings, enableWhatsApp: checked })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Email Notifications</Label>
                      <p className="text-sm text-muted-foreground">Send notifications via email</p>
                    </div>
                    <Switch
                      checked={communicationSettings.enableEmail}
                      onCheckedChange={(checked) =>
                        setCommunicationSettings({ ...communicationSettings, enableEmail: checked })
                      }
                    />
                  </div>
                  <Button onClick={handleSaveCommunication} disabled={isSaving}>
                    {isSaving ? "Saving..." : "Save Settings"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Privacy & Consent */}
        <TabsContent value="privacy" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Privacy & Consent Settings</CardTitle>
              <CardDescription>Manage data protection and consent requirements</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {isLoadingPrivacy ? (
                <div className="flex items-center justify-center py-8">
                  <LoadingSpinner />
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Require Consent for Communications</Label>
                      <p className="text-sm text-muted-foreground">Users must opt-in to receive messages</p>
                    </div>
                    <Switch
                      checked={privacySettings.requireConsentForCommunications}
                      onCheckedChange={(checked) =>
                        setPrivacySettings({ ...privacySettings, requireConsentForCommunications: checked })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Allow Data Export</Label>
                      <p className="text-sm text-muted-foreground">Users can export their data</p>
                    </div>
                    <Switch
                      checked={privacySettings.allowDataExport}
                      onCheckedChange={(checked) =>
                        setPrivacySettings({ ...privacySettings, allowDataExport: checked })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Audit Logging</Label>
                      <p className="text-sm text-muted-foreground">Track all data access and changes</p>
                    </div>
                    <Switch
                      checked={privacySettings.auditLogging}
                      onCheckedChange={(checked) =>
                        setPrivacySettings({ ...privacySettings, auditLogging: checked })
                      }
                    />
                  </div>
                  <Button onClick={handleUpdatePrivacy} disabled={isSaving}>
                    {isSaving ? "Updating..." : "Update Privacy Settings"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Localization */}
        <TabsContent value="localization" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Localization Settings</CardTitle>
              <CardDescription>Configure language, currency, and regional preferences</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoadingPrivacy ? (
                <div className="flex items-center justify-center py-8">
                  <LoadingSpinner />
                </div>
              ) : (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="language">Default Language</Label>
                      <Input
                        id="language"
                        value={localizationSettings.language}
                        onChange={(e) =>
                          setLocalizationSettings({ ...localizationSettings, language: e.target.value })
                        }
                        placeholder="e.g., English"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="currency">Currency Code</Label>
                      <Input
                        id="currency"
                        value={localizationSettings.currency}
                        onChange={(e) =>
                          setLocalizationSettings({ ...localizationSettings, currency: e.target.value.toUpperCase() })
                        }
                        placeholder="e.g., KES"
                        maxLength={3}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="timezone">Timezone</Label>
                      <Input
                        id="timezone"
                        value={localizationSettings.timezone}
                        onChange={(e) =>
                          setLocalizationSettings({ ...localizationSettings, timezone: e.target.value })
                        }
                        placeholder="e.g., Africa/Nairobi"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="date-format">Date Format</Label>
                      <Input
                        id="date-format"
                        value={localizationSettings.dateFormat}
                        onChange={(e) =>
                          setLocalizationSettings({ ...localizationSettings, dateFormat: e.target.value })
                        }
                        placeholder="e.g., DD/MM/YYYY"
                      />
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <p>Common formats: DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD</p>
                  </div>
                  <Button onClick={handleSaveLocalization} disabled={isSaving}>
                    {isSaving ? "Saving..." : "Save Preferences"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
