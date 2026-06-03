import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import DescriptionIcon from "@mui/icons-material/Description";
import { MessageChannel, MESSAGE_TEMPLATES } from "./types";
import { Box } from "@mui/material";

interface MessageTemplatesProps {
  channel: MessageChannel;
  onSelect: (templateId: string) => void;
  quotaStatus?: {
    unlimited: boolean;
    current: number;
    limit: number;
    percentUsed?: number;
    available?: number;
    status: unknown;
  } | null;
}

export function MessageTemplates({ channel, onSelect, quotaStatus }: MessageTemplatesProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <CardTitle>Quick Templates</CardTitle>
          <CardDescription>Pre-written message templates</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {MESSAGE_TEMPLATES.filter(
            (t) => t.channel === channel || channel === "email"
          ).map((template) => (
            <Button
              key={template.id}
              variant="outline"
              sx={{ width: '100%', justifyContent: 'flex-start' }}
              onClick={() => onSelect(template.id)}
            >
              <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {template.name}
            </Button>
          ))}
        </CardContent>
      </Card>

      {/* Quota Status */}
      {(channel === "sms" ||
        channel === "whatsapp" ||
        channel === "email") &&
        quotaStatus && (
          <Card>
            <CardHeader>
              <CardTitle>Quota Status</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {quotaStatus.unlimited ? (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Unlimited</Box>
              ) : (
                <>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <span>Used</span>
                    <Box component="span" sx={{ fontWeight: 500 }}>
                      {quotaStatus.current} / {quotaStatus.limit}
                    </Box>
                  </Box>
                  <Progress value={quotaStatus.percentUsed || 0} />
                  {quotaStatus.available !== undefined && (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {quotaStatus.available} remaining
                    </Box>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        )}
    </Box>
  );
}
