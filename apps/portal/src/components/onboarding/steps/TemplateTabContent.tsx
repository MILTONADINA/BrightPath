import CircularProgress from "@mui/material/CircularProgress";
import SendIcon from "@mui/icons-material/Send";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Box } from "@mui/material";

interface SmsTemplateProps {
  value: string;
  onChange: (value: string) => void;
  onTest: (template: string) => void;
  isTesting: boolean;
  maxLength?: number;
}

export function SmsTemplateCard({ value, onChange, onTest, isTesting, maxLength = 160 }: SmsTemplateProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: '1rem' }}>SMS Template</CardTitle>
        {maxLength && <CardDescription>Max {maxLength} characters</CardDescription>}
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          maxLength={maxLength}
        />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {value.length}/{maxLength} characters
          </Box>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onTest(value)}
            disabled={isTesting}
          >
            {isTesting ? (
              <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
            ) : (
              <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
            )}
            Test SMS
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

interface EmailTemplateProps {
  subject: string;
  body: string;
  onSubjectChange: (value: string) => void;
  onBodyChange: (value: string) => void;
  onTest: (template: { subject: string; body: string }) => void;
  isTesting: boolean;
}

export function EmailTemplateCard({ subject, body, onSubjectChange, onBodyChange, onTest, isTesting }: EmailTemplateProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: '1rem' }}>Email Template</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Subject</Label>
          <Textarea
            value={subject}
            onChange={(e) => onSubjectChange(e.target.value)}
            rows={1}
          />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Body</Label>
          <Textarea
            value={body}
            onChange={(e) => onBodyChange(e.target.value)}
            rows={8}
          />
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onTest({ subject, body })}
            disabled={isTesting}
          >
            {isTesting ? (
              <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
            ) : (
              <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
            )}
            Test Email
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
