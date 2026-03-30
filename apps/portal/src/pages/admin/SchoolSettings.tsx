/**
 * School Settings
 * Configure school profile, terms, channels, privacy
 */

import Box from "@mui/material/Box";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import PublicIcon from "@mui/icons-material/Public";
import SchoolIcon from "@mui/icons-material/School";
import SecurityIcon from "@mui/icons-material/Security";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useSchoolSettings } from "./hooks/useSchoolSettings";

export default function SchoolSettings() {
  const {
    isLoadingSchool,
    isLoadingAcademic,
    isLoadingComm,
    isLoadingPrivacy,
    isSaving,
    isSavingProfile,
    profileForm,
    setProfileForm,
    handleSaveProfile,
    academicYearName,
    setAcademicYearName,
    terms,
    setTerms,
    handleUpdateCalendar,
    communicationSettings,
    setCommunicationSettings,
    handleSaveCommunication,
    privacySettings,
    setPrivacySettings,
    handleUpdatePrivacy,
    localizationSettings,
    setLocalizationSettings,
    handleSaveLocalization,
  } = useSchoolSettings();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="School Settings"
        description="Configure your school profile and preferences"
      />

      <Tabs defaultValue="profile" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <TabsList>
          <TabsTrigger value="profile">
            <SchoolIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Profile
          </TabsTrigger>
          <TabsTrigger value="terms">
            <CalendarTodayIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Academic Terms
          </TabsTrigger>
          <TabsTrigger value="channels">
            <ChatIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Communication
          </TabsTrigger>
          <TabsTrigger value="privacy">
            <SecurityIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Privacy & Consent
          </TabsTrigger>
          <TabsTrigger value="localization">
            <PublicIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Localization
          </TabsTrigger>
        </TabsList>

        {/* School Profile */}
        <TabsContent value="profile" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>School Information</CardTitle>
              <CardDescription>Basic details about your institution</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {isLoadingSchool ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                  <LoadingSpinner />
                </Box>
              ) : (
                <>
                  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="school-name">School Name *</Label>
                      <Input
                        id="school-name"
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        placeholder="Enter school name"
                        required
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="school-type">School Type</Label>
                      <Input
                        id="school-type"
                        value={profileForm.type}
                        onChange={(e) => setProfileForm({ ...profileForm, type: e.target.value })}
                        placeholder="e.g., Secondary, Primary"
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="region">Region</Label>
                      <Input
                        id="region"
                        value={profileForm.region}
                        onChange={(e) => setProfileForm({ ...profileForm, region: e.target.value })}
                        placeholder="e.g., Nairobi"
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="address">Physical Address</Label>
                      <Input
                        id="address"
                        value={profileForm.address}
                        onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                        placeholder="Street address"
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="phone">Main Phone</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                        placeholder="+254..."
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="email">Official Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        placeholder="info@school.com"
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="code">School Code</Label>
                      <Input
                        id="code"
                        value={profileForm.code}
                        onChange={(e) => setProfileForm({ ...profileForm, code: e.target.value })}
                        placeholder="e.g., SCH-001"
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="website">Website</Label>
                      <Input
                        id="website"
                        type="url"
                        value={profileForm.website}
                        onChange={(e) => setProfileForm({ ...profileForm, website: e.target.value })}
                        placeholder="https://www.school.com"
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, gridColumn: { md: 'span 2' } }}>
                      <Label htmlFor="motto">School Motto</Label>
                      <Textarea
                        id="motto"
                        value={profileForm.motto}
                        onChange={(e) => setProfileForm({ ...profileForm, motto: e.target.value })}
                        placeholder="Enter school motto or tagline"
                        rows={2}
                      />
                    </Box>
                  </Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    <p>* Required field</p>
                  </Box>
                  <Button onClick={handleSaveProfile} disabled={isSaving || isSavingProfile}>
                    {isSaving || isSavingProfile ? "Saving..." : "Save Changes"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Academic Terms */}
        <TabsContent value="terms" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Academic Year & Terms</CardTitle>
              <CardDescription>Define your academic calendar structure</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {isLoadingAcademic ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                  <LoadingSpinner />
                </Box>
              ) : (
                <>
                  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="current-year">Academic Year Name *</Label>
                      <Input
                        id="current-year"
                        value={academicYearName}
                        onChange={(e) => setAcademicYearName(e.target.value)}
                        placeholder="e.g., 2025/2026"
                        required
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="term-structure">Term Structure</Label>
                      <Input id="term-structure" value="3 terms per year" disabled />
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {terms.map((term, index) => (
                      <Box key={term.termNumber} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
                        <Box component="h4" sx={{ fontWeight: 500, mb: 1.5 }}>{term.name}</Box>
                        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                          </Box>
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                          </Box>
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                          </Box>
                        </Box>
                      </Box>
                    ))}
                  </Box>

                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    <p>* Required field. Set dates for all terms to create a complete academic calendar.</p>
                  </Box>

                  <Button onClick={handleUpdateCalendar} disabled={isSaving}>
                    {isSaving ? "Updating..." : "Update Academic Calendar"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Communication Channels */}
        <TabsContent value="channels" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Communication Channels</CardTitle>
              <CardDescription>Configure SMS, WhatsApp, and email settings</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {isLoadingComm ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                  <LoadingSpinner />
                </Box>
              ) : (
                <>
                  <Box sx={{ borderRadius: 1, border: 1, borderColor: 'info.light', bgcolor: 'info.lighter', p: 2, fontSize: '0.875rem', color: 'info.dark' }}>
                    <Box component="p" sx={{ fontWeight: 500, mb: 0.5 }}>Channel Enablement</Box>
                    <p>
                      Enable or disable communication channels. To configure SMS providers, WhatsApp Business API, or
                      email services, visit the Integrations page.
                    </p>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      <Label>SMS Notifications</Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Send notifications via SMS</Box>
                    </Box>
                    <Switch
                      checked={communicationSettings.enableSMS}
                      onCheckedChange={(checked) =>
                        setCommunicationSettings({ ...communicationSettings, enableSMS: checked })
                      }
                    />
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      <Label>WhatsApp Messaging</Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Enable WhatsApp for communication</Box>
                    </Box>
                    <Switch
                      checked={communicationSettings.enableWhatsApp}
                      onCheckedChange={(checked) =>
                        setCommunicationSettings({ ...communicationSettings, enableWhatsApp: checked })
                      }
                    />
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      <Label>Email Notifications</Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Send notifications via email</Box>
                    </Box>
                    <Switch
                      checked={communicationSettings.enableEmail}
                      onCheckedChange={(checked) =>
                        setCommunicationSettings({ ...communicationSettings, enableEmail: checked })
                      }
                    />
                  </Box>
                  <Button onClick={handleSaveCommunication} disabled={isSaving}>
                    {isSaving ? "Saving..." : "Save Settings"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Privacy & Consent */}
        <TabsContent value="privacy" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Privacy & Consent Settings</CardTitle>
              <CardDescription>Manage data protection and consent requirements</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {isLoadingPrivacy ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                  <LoadingSpinner />
                </Box>
              ) : (
                <>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      <Label>Require Consent for Communications</Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Users must opt-in to receive messages</Box>
                    </Box>
                    <Switch
                      checked={privacySettings.requireConsentForCommunications}
                      onCheckedChange={(checked) =>
                        setPrivacySettings({ ...privacySettings, requireConsentForCommunications: checked })
                      }
                    />
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      <Label>Allow Data Export</Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Users can export their data</Box>
                    </Box>
                    <Switch
                      checked={privacySettings.allowDataExport}
                      onCheckedChange={(checked) =>
                        setPrivacySettings({ ...privacySettings, allowDataExport: checked })
                      }
                    />
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      <Label>Audit Logging</Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Track all data access and changes</Box>
                    </Box>
                    <Switch
                      checked={privacySettings.auditLogging}
                      onCheckedChange={(checked) =>
                        setPrivacySettings({ ...privacySettings, auditLogging: checked })
                      }
                    />
                  </Box>
                  <Button onClick={handleUpdatePrivacy} disabled={isSaving}>
                    {isSaving ? "Updating..." : "Update Privacy Settings"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Localization */}
        <TabsContent value="localization" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Localization Settings</CardTitle>
              <CardDescription>Configure language, currency, and regional preferences</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {isLoadingPrivacy ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                  <LoadingSpinner />
                </Box>
              ) : (
                <>
                  <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="language">Default Language</Label>
                      <Input
                        id="language"
                        value={localizationSettings.language}
                        onChange={(e) =>
                          setLocalizationSettings({ ...localizationSettings, language: e.target.value })
                        }
                        placeholder="e.g., English"
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="timezone">Timezone</Label>
                      <Input
                        id="timezone"
                        value={localizationSettings.timezone}
                        onChange={(e) =>
                          setLocalizationSettings({ ...localizationSettings, timezone: e.target.value })
                        }
                        placeholder="e.g., Africa/Nairobi"
                      />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Label htmlFor="date-format">Date Format</Label>
                      <Input
                        id="date-format"
                        value={localizationSettings.dateFormat}
                        onChange={(e) =>
                          setLocalizationSettings({ ...localizationSettings, dateFormat: e.target.value })
                        }
                        placeholder="e.g., DD/MM/YYYY"
                      />
                    </Box>
                  </Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    <p>Common formats: DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD</p>
                  </Box>
                  <Button onClick={handleSaveLocalization} disabled={isSaving}>
                    {isSaving ? "Saving..." : "Save Preferences"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
