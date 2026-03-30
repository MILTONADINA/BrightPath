/**
 * School Settings — orchestrator with tab navigation.
 * Each tab is a separate component. Logic lives in hooks.
 */
import Box from "@mui/material/Box";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import PublicIcon from "@mui/icons-material/Public";
import SchoolIcon from "@mui/icons-material/School";
import SecurityIcon from "@mui/icons-material/Security";
import { PageHeader } from "@/components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSchoolSettings } from "./hooks/useSchoolSettings";
import { SchoolSettingsProfileTab } from "./SchoolSettingsProfileTab";
import { SchoolSettingsAcademicTab } from "./SchoolSettingsAcademicTab";
import { SchoolSettingsChannelsTab } from "./SchoolSettingsChannelsTab";
import { SchoolSettingsPrivacyTab } from "./SchoolSettingsPrivacyTab";
import { SchoolSettingsLocalizationTab } from "./SchoolSettingsLocalizationTab";

export default function SchoolSettings() {
  const s = useSchoolSettings();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="School Settings" description="Configure your school profile and preferences" />
      <Tabs defaultValue="profile" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <TabsList>
          <TabsTrigger value="profile"><SchoolIcon sx={{ height: 16, width: 16, mr: 1 }} />Profile</TabsTrigger>
          <TabsTrigger value="terms"><CalendarTodayIcon sx={{ height: 16, width: 16, mr: 1 }} />Academic Terms</TabsTrigger>
          <TabsTrigger value="channels"><ChatIcon sx={{ height: 16, width: 16, mr: 1 }} />Communication</TabsTrigger>
          <TabsTrigger value="privacy"><SecurityIcon sx={{ height: 16, width: 16, mr: 1 }} />Privacy & Consent</TabsTrigger>
          <TabsTrigger value="localization"><PublicIcon sx={{ height: 16, width: 16, mr: 1 }} />Localization</TabsTrigger>
        </TabsList>

        <TabsContent value="profile"><SchoolSettingsProfileTab isLoadingSchool={s.isLoadingSchool} isSaving={s.isSaving} isSavingProfile={s.isSavingProfile} profileForm={s.profileForm} setProfileForm={s.setProfileForm} handleSaveProfile={s.handleSaveProfile} /></TabsContent>
        <TabsContent value="terms"><SchoolSettingsAcademicTab isLoadingAcademic={false} isSaving={s.isSaving} academicYearName={s.academicYearName} setAcademicYearName={s.setAcademicYearName} terms={s.terms} setTerms={s.setTerms} handleUpdateCalendar={s.handleUpdateCalendar} /></TabsContent>
        <TabsContent value="channels"><SchoolSettingsChannelsTab communicationSettings={s.communicationSettings} setCommunicationSettings={s.setCommunicationSettings} handleSaveCommunication={s.handleSaveCommunication} /></TabsContent>
        <TabsContent value="privacy"><SchoolSettingsPrivacyTab privacySettings={s.privacySettings} setPrivacySettings={s.setPrivacySettings} handleUpdatePrivacy={s.handleUpdatePrivacy} /></TabsContent>
        <TabsContent value="localization"><SchoolSettingsLocalizationTab localizationSettings={s.localizationSettings} setLocalizationSettings={s.setLocalizationSettings} handleSaveLocalization={s.handleSaveLocalization} /></TabsContent>
      </Tabs>
    </Box>
  );
}
