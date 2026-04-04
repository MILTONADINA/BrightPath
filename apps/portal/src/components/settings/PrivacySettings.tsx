import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface PrivacySettingsProps {
  profileVisibility: string;
  dataSharing: boolean;
  analyticsTracking: boolean;
  onChange: (field: string, value: string | boolean) => void;
}

export function PrivacySettings({
  profileVisibility,
  dataSharing,
  analyticsTracking,
  onChange,
}: PrivacySettingsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Privacy Settings</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="profileVisibility">Profile Visibility</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Control who can see your profile
              </Box>
            </Box>
            <Select
              value={profileVisibility}
              onValueChange={(value) => onChange("profileVisibility", value)}
            >
              <SelectTrigger id="profileVisibility" sx={{ width: 160 }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                <SelectItem value="public">Public</SelectItem>
                <SelectItem value="school">School Only</SelectItem>
                <SelectItem value="private">Private</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="dataSharing">Data Sharing</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Allow data sharing for research purposes
              </Box>
            </Box>
            <Switch
              id="dataSharing"
              checked={dataSharing}
              onCheckedChange={(checked) => onChange("dataSharing", checked)}
            />
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="analyticsTracking">Analytics Tracking</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Help improve the platform with usage analytics
              </Box>
            </Box>
            <Switch
              id="analyticsTracking"
              checked={analyticsTracking}
              onCheckedChange={(checked) => onChange("analyticsTracking", checked)}
            />
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
