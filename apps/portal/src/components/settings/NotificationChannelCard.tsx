import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Box } from "@mui/material";
import type { SvgIconComponent } from "@mui/icons-material";

interface NotificationItem {
  key: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

interface NotificationChannelCardProps {
  title: string;
  icon: SvgIconComponent;
  items: NotificationItem[];
  /** Whether to use responsive styles (for email card) */
  responsive?: boolean;
}

export function NotificationChannelCard({ title, icon: Icon, items, responsive }: NotificationChannelCardProps) {
  return (
    <Card>
      <CardHeader sx={{ p: { md: 3 } }}>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.25rem' } }}>
          <Icon sx={{ height: { md: 20 }, width: { md: 20 } }} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, p: { md: 3 } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {items.map((item, index) => (
            <Box key={item.key}>
              {index > 0 && <Separator sx={{ mb: 2 }} />}
              <Box sx={{ display: 'flex', alignItems: responsive ? { sm: 'center' } : 'center', justifyContent: 'space-between', gap: responsive ? { sm: 1.5 } : undefined }}>
                <Box sx={{ display: responsive ? { sm: 'flex' } : 'flex', flexDirection: responsive ? { sm: 'column' } : 'column', gap: responsive ? { sm: 0.25 } : 0.25, flex: 1 }}>
                  <Label sx={responsive ? { fontSize: { md: '1rem' } } : undefined}>{item.label}</Label>
                  <Box component="p" sx={responsive ? { fontSize: { md: '0.875rem' }, color: 'text.secondary' } : { fontSize: '0.875rem', color: 'text.secondary' }}>
                    {item.description}
                  </Box>
                </Box>
                <Switch
                  checked={item.checked}
                  onCheckedChange={item.onChange}
                  sx={responsive ? { touchAction: 'manipulation' } : undefined}
                />
              </Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
