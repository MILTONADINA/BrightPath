/**
 * InviteSuccessView — displays invitation link and temp password after successful creation.
 */
import { useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";

interface InviteSuccessViewProps {
  inviteLink: string;
  tempPassword: string;
  onClose: () => void;
}

export function InviteSuccessView({ inviteLink, tempPassword, onClose }: InviteSuccessViewProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copied!",
      description: "Content copied to clipboard",
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Alert>
        <AlertDescription>
          <Box component="p" sx={{ fontWeight: 600, mb: 1 }}>Invitation created successfully!</Box>
          <Box component="p" sx={{ fontSize: '0.875rem' }}>Share these details with the user:</Box>
        </AlertDescription>
      </Alert>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <div>
          <Label>Invitation Link</Label>
          <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
            <Input value={inviteLink} readOnly sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }} />
            <Button
              size="icon"
              variant="outline"
              onClick={() => handleCopy(inviteLink)}
              aria-label="Copy invitation link"
            >
              {copied ? <CheckIcon sx={{ height: 16, width: 16 }} /> : <ContentCopyIcon sx={{ height: 16, width: 16 }} />}
            </Button>
          </Box>
        </div>

        <div>
          <Label>Temporary Password</Label>
          <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
            <Input value={tempPassword} readOnly sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }} />
            <Button
              size="icon"
              variant="outline"
              onClick={() => handleCopy(tempPassword)}
              aria-label="Copy temporary password"
            >
              <ContentCopyIcon sx={{ height: 16, width: 16 }} />
            </Button>
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            The user must change this password on first login
          </Box>
        </div>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 2 }}>
        <Button onClick={onClose}>Done</Button>
      </Box>
    </Box>
  );
}
