import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Box } from "@mui/material";

interface SmsTemplateProps {
  value: string;
  onChange: (value: string) => void;
  onPreview: (template: string) => void;
  maxLength?: number;
}

export function SmsTemplateCard({ value, onChange, onPreview, maxLength = 160 }: SmsTemplateProps) {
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
            onClick={() => onPreview(value)}
          >
            <VisibilityIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Preview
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
  onPreview: (template: { subject: string; body: string }) => void;
}

export function EmailTemplateCard({ subject, body, onSubjectChange, onBodyChange, onPreview }: EmailTemplateProps) {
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
            onClick={() => onPreview({ subject, body })}
          >
            <VisibilityIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Preview
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
