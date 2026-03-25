import { useState } from "react";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import ChatIcon from "@mui/icons-material/Chat";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import PhoneIcon from "@mui/icons-material/Phone";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";

interface BulkMessagingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BulkMessagingDialog({
  open,
  onOpenChange,
}: BulkMessagingDialogProps) {
  const [channels, setChannels] = useState({
    email: true,
    sms: false,
    whatsapp: false,
  });
  const [message, setMessage] = useState("");

  // Mock recipient groups
  const recipientGroups = [
    { id: "form1", name: "Form 1 Students", count: 120 },
    { id: "form2", name: "Form 2 Students", count: 115 },
    { id: "form3", name: "Form 3 Students", count: 110 },
    { id: "form4", name: "Form 4 Students", count: 105 },
    { id: "all_parents", name: "All Parents", count: 450 },
    { id: "all_teachers", name: "All Teachers", count: 45 },
  ];

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case "email":
        return <MailIcon sx={{ height: 16, width: 16 }} />;
      case "sms":
        return <PhoneIcon sx={{ height: 16, width: 16 }} />;
      case "whatsapp":
        return <ChatBubbleIcon sx={{ height: 16, width: 16 }} />;
      default:
        return <ChatIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  const totalRecipients = 120; // Mock value based on selected group

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Bulk Messaging</DialogTitle>
          <DialogDescription>
            Send messages to multiple recipients at once
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Recipient Group</Label>
            <Select>
              <SelectTrigger>
                <SelectValue placeholder="Select recipient group" />
              </SelectTrigger>
              <SelectContent>
                {recipientGroups.map((group) => (
                  <SelectItem key={group.id} value={group.id}>
                    {group.name} ({group.count} recipients)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Communication Channels</Label>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                <Checkbox
                  id="email"
                  checked={channels.email}
                  onCheckedChange={(checked) =>
                    setChannels({ ...channels, email: checked as boolean })
                  }
                />
                <Box component="label"
                  htmlFor="email"
                  sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1, lineHeight: 1, cursor: 'pointer' }}
                >
                  {getChannelIcon("email")}
                  Email
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                <Checkbox
                  id="sms"
                  checked={channels.sms}
                  onCheckedChange={(checked) =>
                    setChannels({ ...channels, sms: checked as boolean })
                  }
                />
                <Box component="label"
                  htmlFor="sms"
                  sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1, lineHeight: 1, cursor: 'pointer' }}
                >
                  {getChannelIcon("sms")}
                  SMS
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                <Checkbox
                  id="whatsapp"
                  checked={channels.whatsapp}
                  onCheckedChange={(checked) =>
                    setChannels({ ...channels, whatsapp: checked as boolean })
                  }
                />
                <Box component="label"
                  htmlFor="whatsapp"
                  sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1, lineHeight: 1, cursor: 'pointer' }}
                >
                  {getChannelIcon("whatsapp")}
                  WhatsApp
                </Box>
              </Box>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="message">Message Content</Label>
            <Textarea
              id="message"
              placeholder="Type your message here..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={6}
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              {message.length} / 1000 characters
            </Box>
          </Box>

          <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PeopleIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
                <Box component="span" sx={{ fontWeight: 500 }}>Total Recipients:</Box>
              </Box>
              <Badge variant="default" sx={{ fontSize: '1.125rem' }}>
                {totalRecipients}
              </Badge>
            </Box>
            <Box sx={{ mt: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              Messages will be sent via:{" "}
              {Object.entries(channels)
                .filter(([_, enabled]) => enabled)
                .map(([channel]) => channel)
                .join(", ") || "No channels selected"}
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={
              !message.trim() ||
              !Object.values(channels).some((enabled) => enabled)
            }
          >
            Send Messages
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
