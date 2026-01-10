import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import DescriptionIcon from "@mui/icons-material/Description";
import { MessageChannel, MESSAGE_TEMPLATES } from "./types";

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
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Quick Templates</CardTitle>
          <CardDescription>Pre-written message templates</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {MESSAGE_TEMPLATES.filter(
            (t) => t.channel === channel || channel === "email"
          ).map((template) => (
            <Button
              key={template.id}
              variant="outline"
              className="w-full justify-start"
              onClick={() => onSelect(template.id)}
            >
              <DescriptionIcon className="mr-2 h-4 w-4" />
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
            <CardContent className="space-y-2">
              {quotaStatus.unlimited ? (
                <p className="text-sm text-muted-foreground">Unlimited</p>
              ) : (
                <>
                  <div className="flex items-center justify-between text-sm">
                    <span>Used</span>
                    <span className="font-medium">
                      {quotaStatus.current} / {quotaStatus.limit}
                    </span>
                  </div>
                  <Progress value={quotaStatus.percentUsed || 0} />
                  {quotaStatus.available !== undefined && (
                    <p className="text-xs text-muted-foreground">
                      {quotaStatus.available} remaining
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        )}
    </div>
  );
}
