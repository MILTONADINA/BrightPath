/**
 * Consent & preferences card for ParentProfile page
 */
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SecurityIcon from "@mui/icons-material/Security";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Box from "@mui/material/Box";

export interface ConsentPreferences {
  email_notifications: boolean;
  sms_notifications: boolean;
  whatsapp_notifications: boolean;
  marketing_emails: boolean;
  photo_consent: boolean;
  data_sharing_consent: boolean;
}

interface ProfileConsentCardProps {
  preferences: ConsentPreferences;
  onChange: (prefs: ConsentPreferences) => void;
  onSave: () => void;
  isSaving: boolean;
}

export function ProfileConsentCard({ preferences, onChange, onSave, isSaving }: ProfileConsentCardProps) {
  return (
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
                checked={preferences.email_notifications}
                onCheckedChange={(checked) =>
                  onChange({ ...preferences, email_notifications: checked })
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
                checked={preferences.sms_notifications}
                onCheckedChange={(checked) =>
                  onChange({ ...preferences, sms_notifications: checked })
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
                checked={preferences.whatsapp_notifications}
                onCheckedChange={(checked) =>
                  onChange({ ...preferences, whatsapp_notifications: checked })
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
                checked={preferences.photo_consent}
                onCheckedChange={(checked) =>
                  onChange({ ...preferences, photo_consent: checked })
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
                checked={preferences.data_sharing_consent}
                onCheckedChange={(checked) =>
                  onChange({ ...preferences, data_sharing_consent: checked })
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
                checked={preferences.marketing_emails}
                onCheckedChange={(checked) =>
                  onChange({ ...preferences, marketing_emails: checked })
                }
              />
            </Box>
          </Box>
        </Box>

        <Button
          onClick={onSave}
          disabled={isSaving}
          sx={{ width: '100%' }}
        >
          {isSaving ? (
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
  );
}
