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
        return <MailIcon className="h-4 w-4" />;
      case "sms":
        return <PhoneIcon className="h-4 w-4" />;
      case "whatsapp":
        return <ChatBubbleIcon className="h-4 w-4" />;
      default:
        return <ChatIcon className="h-4 w-4" />;
    }
  };

  const totalRecipients = 120; // Mock value based on selected group

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Bulk Messaging</DialogTitle>
          <DialogDescription>
            Send messages to multiple recipients at once
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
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
          </div>

          <div className="space-y-2">
            <Label>Communication Channels</Label>
            <div className="flex flex-wrap gap-4">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="email"
                  checked={channels.email}
                  onCheckedChange={(checked) =>
                    setChannels({ ...channels, email: checked as boolean })
                  }
                />
                <label
                  htmlFor="email"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 flex items-center gap-2"
                >
                  {getChannelIcon("email")}
                  Email
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="sms"
                  checked={channels.sms}
                  onCheckedChange={(checked) =>
                    setChannels({ ...channels, sms: checked as boolean })
                  }
                />
                <label
                  htmlFor="sms"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 flex items-center gap-2"
                >
                  {getChannelIcon("sms")}
                  SMS
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="whatsapp"
                  checked={channels.whatsapp}
                  onCheckedChange={(checked) =>
                    setChannels({ ...channels, whatsapp: checked as boolean })
                  }
                />
                <label
                  htmlFor="whatsapp"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 flex items-center gap-2"
                >
                  {getChannelIcon("whatsapp")}
                  WhatsApp
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="message">Message Content</Label>
            <Textarea
              id="message"
              placeholder="Type your message here..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={6}
            />
            <p className="text-xs text-muted-foreground">
              {message.length} / 1000 characters
            </p>
          </div>

          <div className="rounded-lg bg-muted p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PeopleIcon className="h-5 w-5 text-muted-foreground" />
                <span className="font-medium">Total Recipients:</span>
              </div>
              <Badge variant="default" className="text-lg">
                {totalRecipients}
              </Badge>
            </div>
            <div className="mt-2 text-sm text-muted-foreground">
              Messages will be sent via:{" "}
              {Object.entries(channels)
                .filter(([_, enabled]) => enabled)
                .map(([channel]) => channel)
                .join(", ") || "No channels selected"}
            </div>
          </div>
        </div>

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
