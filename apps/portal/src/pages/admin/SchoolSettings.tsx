/**
 * School Settings — orchestrator with tab navigation.
 * Each tab is a separate component. Logic lives in hooks.
 */
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import PublicIcon from "@mui/icons-material/Public";
import ReplayIcon from "@mui/icons-material/Replay";
import SchoolIcon from "@mui/icons-material/School";
import SecurityIcon from "@mui/icons-material/Security";
import { PageHeader } from "@/components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSchoolSettings } from "./hooks/useSchoolSettings";
import { useTour } from "@/components/onboarding/TourProvider";
import { SchoolSettingsProfileTab } from "./SchoolSettingsProfileTab";
import { SchoolSettingsAcademicTab } from "./SchoolSettingsAcademicTab";
import { SchoolSettingsChannelsTab } from "./SchoolSettingsChannelsTab";
import { SchoolSettingsPrivacyTab } from "./SchoolSettingsPrivacyTab";
import { SchoolSettingsLocalizationTab } from "./SchoolSettingsLocalizationTab";

export default function SchoolSettings() {
  const s = useSchoolSettings();
  const { resetTours } = useTour();
  const [toursReset, setToursReset] = useState(false);

  const handleResetTours = () => {
    resetTours();
    setToursReset(true);
    setTimeout(() => setToursReset(false), 3000);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="School Settings" description="Configure your school profile and preferences" />
      <Tabs defaultValue="profile" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <TabsList>
          <TabsTrigger value="profile"><SchoolIcon sx={{ height: 16, width: 16, mr: 1 }} />Profile</TabsTrigger>
          <TabsTrigger value="terms"><CalendarTodayIcon sx={{ height: 16, width: 16, mr: 1 }} />Academic Terms</TabsTrigger>
          <TabsTrigger value="channels"><ChatIcon sx={{ height: 16, width: 16, mr: 1 }} />Communication</TabsTrigger>
          <TabsTrigger value="privacy"><SecurityIcon sx={{ height: 16, width: 16, mr: 1 }} />Privacy &amp; Consent</TabsTrigger>
          <TabsTrigger value="localization"><PublicIcon sx={{ height: 16, width: 16, mr: 1 }} />Localization</TabsTrigger>
        </TabsList>

        <TabsContent value="profile"><SchoolSettingsProfileTab isLoadingSchool={s.isLoadingSchool} isSaving={s.isSaving} isSavingProfile={s.isSavingProfile} profileForm={s.profileForm} setProfileForm={s.setProfileForm} handleSaveProfile={() => { void s.handleSaveProfile(); /* handleSaveProfile catches its own errors */ }} /></TabsContent>
        <TabsContent value="terms"><SchoolSettingsAcademicTab isLoadingAcademic={false} isSaving={s.isSaving} academicYearName={s.academicYearName} setAcademicYearName={s.setAcademicYearName} terms={s.terms} setTerms={s.setTerms} handleUpdateCalendar={() => { void s.handleUpdateCalendar(); /* handleUpdateCalendar catches its own errors */ }} /></TabsContent>
        <TabsContent value="channels"><SchoolSettingsChannelsTab settingsLoaded={s.communicationSettingsLoaded} communicationSettings={s.communicationSettings} setCommunicationSettings={s.setCommunicationSettings} handleSaveCommunication={() => { void s.handleSaveCommunication(); /* handleSaveCommunication catches its own errors */ }} /></TabsContent>
        <TabsContent value="privacy"><SchoolSettingsPrivacyTab settingsLoaded={s.tenantConfigLoaded} privacySettings={s.privacySettings} setPrivacySettings={s.setPrivacySettings} handleUpdatePrivacy={() => { void s.handleUpdatePrivacy(); /* handleUpdatePrivacy catches its own errors */ }} /></TabsContent>
        <TabsContent value="localization"><SchoolSettingsLocalizationTab settingsLoaded={s.tenantConfigLoaded} localizationSettings={s.localizationSettings} setLocalizationSettings={s.setLocalizationSettings} handleSaveLocalization={() => { void s.handleSaveLocalization(); /* handleSaveLocalization catches its own errors */ }} /></TabsContent>
      </Tabs>

      {/* Onboarding Tours */}
      <Paper variant="outlined" sx={{ p: 3, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Onboarding Tours
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Reset guided tours to see them again on each page. Useful if you want a refresher on features.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<ReplayIcon />}
          onClick={handleResetTours}
          disabled={toursReset}
          sx={{ textTransform: "none", whiteSpace: "nowrap" }}
        >
          {toursReset ? "Tours Reset" : "Reset All Tours"}
        </Button>
      </Paper>
    </Box>
  );
}
